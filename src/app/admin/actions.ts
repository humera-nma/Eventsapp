'use server'

import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { requireAdmin, requireOwner } from '@/lib/auth'
import { extractEmails } from '@/lib/csv'
import { londonLocalToUtcIso, parsePounds } from '@/lib/format'
import type { ApplicationStatus, EventType, QuestionSet, QuestionType } from '@/lib/types'

// On a validation or database error, admin actions redirect back with ?error=
// (shown by <AdminFlash />). Unexpected errors fall through to app/admin/error.tsx.
// The database enforces the same rules (RLS + triggers), so these checks are
// for clear errors, not the only line of defence.

const str = (form: FormData, key: string) => String(form.get(key) ?? '').trim()
/** Sends the admin back to the page they came from with the message shown in a banner. */
async function fail(message: string): Promise<never> {
  const referer = (await headers()).get('referer')
  const url = new URL(referer ?? '/admin', 'http://local')
  url.searchParams.set('error', message)
  redirect(`${url.pathname}${url.search}`)
}

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------
export async function createEvent(form: FormData) {
  const { supabase, user } = await requireAdmin()

  const type = str(form, 'type') as EventType
  const price = parsePounds(str(form, 'price'))
  const capacity = parseInt(str(form, 'capacity'), 10)
  if (!str(form, 'title')) await fail('Add a title')
  if (!['games', 'singles', 'matchmaking'].includes(type)) await fail('Choose an event type')
  if (price === null) await fail('Enter a price, e.g. 35 or 35.00')
  if (!Number.isInteger(capacity) || capacity < 1) await fail('Capacity must be a whole number above 0')
  if (!str(form, 'starts_at')) await fail('Add a start date and time')

  const intOrNull = (k: string) => (str(form, k) ? parseInt(str(form, k), 10) : null)
  const status = form.get('intent') === 'publish' ? 'published' : 'draft'

  const { data: event, error } = await supabase
    .from('events')
    .insert({
      title: str(form, 'title'),
      type,
      description: str(form, 'description') || null,
      starts_at: londonLocalToUtcIso(str(form, 'starts_at')),
      ends_at: str(form, 'ends_at') ? londonLocalToUtcIso(str(form, 'ends_at')) : null,
      venue_area: str(form, 'venue_area') || await fail('Add the venue area'),
      capacity,
      price_pence: price,
      age_min: intOrNull('age_min'),
      age_max: intOrNull('age_max'),
      admission: form.get('admission') === 'first_come' ? 'first_come' : 'approval',
      apply_by: str(form, 'apply_by') ? londonLocalToUtcIso(str(form, 'apply_by')) : null,
      match_picks_enabled: type === 'matchmaking' && form.get('match_picks_enabled') === 'on',
      status,
      created_by: user.id,
    })
    .select('id')
    .single()
  if (error) await fail(error.message)

  const sets = (['matchmaking', 'general'] as QuestionSet[]).filter((s) => form.get(`set_${s}`) === 'on')
  if (sets.length) {
    const { error: setsError } = await supabase
      .from('event_question_sets')
      .insert(sets.map((question_set) => ({ event_id: event!.id, question_set })))
    if (setsError) await fail(setsError.message)
  }
  const { error: addrError } = await supabase
    .from('event_private')
    .insert({ event_id: event!.id, venue_address: str(form, 'venue_address') || null })
  if (addrError) await fail(addrError.message)

  revalidatePath('/admin')
  revalidatePath('/')
  redirect('/admin')
}

export async function setEventStatus(form: FormData) {
  const { supabase } = await requireAdmin()
  const status = str(form, 'status')
  if (!['draft', 'published', 'closed'].includes(status)) await fail('Unknown status')
  const { error } = await supabase.from('events').update({ status }).eq('id', str(form, 'event_id'))
  if (error) await fail(error.message)
  revalidatePath('/admin')
  revalidatePath('/')
}

/** Cancels an event: confirmed guests get a full refund marked as due. */
export async function cancelEvent(form: FormData) {
  const { supabase } = await requireAdmin()
  const eventId = str(form, 'event_id')
  const reason = str(form, 'reason') || 'Event cancelled'

  const { error } = await supabase.from('events').update({ status: 'cancelled', cancelled_reason: reason }).eq('id', eventId)
  if (error) await fail(error.message)

  const { data: paid } = await supabase
    .from('applications').select('id, paid_amount_pence, amount_due_pence').eq('event_id', eventId).eq('status', 'confirmed')
  for (const a of paid ?? []) {
    const { error: e } = await supabase
      .from('applications')
      .update({
        status: 'cancelled',
        cancelled_at: new Date().toISOString(),
        cancellation_reason: reason,
        refund_status: 'due',
        refund_amount_pence: a.paid_amount_pence ?? a.amount_due_pence,
      })
      .eq('id', a.id)
    if (e) await fail(e.message)
  }
  await supabase
    .from('applications')
    .update({ status: 'cancelled', cancelled_at: new Date().toISOString(), cancellation_reason: reason })
    .eq('event_id', eventId)
    .in('status', ['applied', 'waitlisted', 'invited'])

  // TODO (phase 3): email every applicant.
  revalidatePath('/admin')
  revalidatePath('/admin/refunds')
}

// ---------------------------------------------------------------------------
// Applications
// ---------------------------------------------------------------------------
export async function setApplicationStatus(form: FormData) {
  const { supabase } = await requireAdmin()
  const status = str(form, 'status') as ApplicationStatus
  if (!['invited', 'waitlisted', 'declined', 'released'].includes(status)) await fail('Unknown status')
  const ids = form.getAll('application_id').map(String).filter(Boolean)
  if (!ids.length) await fail('Select at least one applicant')
  const { error } = await supabase.from('applications').update({ status }).in('id', ids)
  if (error) await fail(error.message)
  // TODO (phase 2): email invite (with bank details + reference) / decline / waitlist notices.
  revalidatePath(`/admin/events/${str(form, 'event_id')}`, 'layout')
}

/** Owners only: record a bank transfer and confirm the place. */
export async function markPaid(form: FormData) {
  const { supabase, user } = await requireOwner()
  const amount = parsePounds(str(form, 'amount'))
  if (amount === null) await fail('Enter the amount received')
  const { error } = await supabase
    .from('applications')
    .update({
      status: 'confirmed',
      paid_amount_pence: amount,
      paid_on: str(form, 'paid_on') || new Date().toISOString().slice(0, 10),
      paid_note: str(form, 'note') || null,
      paid_confirmed_at: new Date().toISOString(),
      paid_confirmed_by: user.id,
    })
    .eq('id', str(form, 'application_id'))
    .eq('status', 'invited')
  if (error) await fail(error.message)
  // TODO (phase 3): email confirmation with the full venue address.
  revalidatePath(`/admin/events/${str(form, 'event_id')}`, 'layout')
}

export async function toggleCheckIn(form: FormData) {
  const { supabase } = await requireAdmin()
  const arrived = form.get('arrived') === 'true'
  const { error } = await supabase
    .from('applications')
    .update(arrived ? { status: 'attended', checked_in_at: new Date().toISOString() } : { status: 'confirmed', checked_in_at: null })
    .eq('id', str(form, 'application_id'))
  if (error) await fail(error.message)
  revalidatePath(`/admin/events/${str(form, 'event_id')}`, 'layout')
}

/** After the event: unarrived guests become no-shows; match picks open if enabled. */
export async function endEvent(form: FormData) {
  const { supabase } = await requireAdmin()
  const eventId = str(form, 'event_id')
  const { error } = await supabase.from('applications').update({ status: 'no_show' }).eq('event_id', eventId).eq('status', 'confirmed')
  if (error) await fail(error.message)

  const { data: ev } = await supabase.from('events').select('match_picks_enabled').eq('id', eventId).single()
  const { data: s } = await supabase.from('settings').select('match_picks_window_hours').single()
  const update: Record<string, unknown> = { status: 'closed' }
  if (ev?.match_picks_enabled) {
    update.match_picks_close_at = new Date(Date.now() + (s?.match_picks_window_hours ?? 72) * 3_600_000).toISOString()
  }
  const { error: evError } = await supabase.from('events').update(update).eq('id', eventId)
  if (evError) await fail(evError.message)
  revalidatePath(`/admin/events/${eventId}`, 'layout')
}

/** Owners only: record a refund sent from the bank. */
export async function markRefunded(form: FormData) {
  const { supabase, user } = await requireOwner()
  const amount = parsePounds(str(form, 'amount'))
  if (amount === null) await fail('Enter the amount refunded')
  const { error } = await supabase
    .from('applications')
    .update({ refund_status: 'refunded', refund_amount_pence: amount, refunded_at: new Date().toISOString(), refunded_by: user.id })
    .eq('id', str(form, 'application_id'))
    .eq('refund_status', 'due')
  if (error) await fail(error.message)
  // TODO (phase 3): email the member.
  revalidatePath('/admin/refunds')
}

// ---------------------------------------------------------------------------
// Question builder
// ---------------------------------------------------------------------------
export async function saveQuestion(form: FormData) {
  const { supabase } = await requireAdmin()
  const id = str(form, 'id')
  const set = str(form, 'question_set') as QuestionSet
  const options = str(form, 'options').split('\n').map((o) => o.trim()).filter(Boolean)
  const num = (k: string) => (str(form, k) ? Number(str(form, k)) : undefined)
  const validation = { min: num('min'), max: num('max'), max_length: num('max_length') }

  const fields = {
    label: str(form, 'label') || await fail('Add the question text'),
    help_text: str(form, 'help_text') || null,
    required: form.get('required') === 'on',
    sensitive: form.get('sensitive') === 'on',
    ai_usable: form.get('ai_usable') === 'on',
    sort_order: num('sort_order') ?? 0,
  }

  if (id) {
    const { data: existing } = await supabase.from('questions').select('locked').eq('id', id).single()
    const update = existing?.locked ? fields : { ...fields, options, validation }
    const { error } = await supabase.from('questions').update(update).eq('id', id)
    if (error) await fail(error.message)
  } else {
    const type = str(form, 'type') as QuestionType
    const key = `${set}_${str(form, 'label').toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 40)}_${Date.now().toString(36)}`
    const { error } = await supabase
      .from('questions')
      .insert({ ...fields, key, question_set: set, type, options, validation })
    if (error) await fail(error.message)
  }
  revalidatePath('/admin/questions')
}

export async function setQuestionArchived(form: FormData) {
  const { supabase } = await requireAdmin()
  const archived = form.get('archived') === 'true'
  const { error } = await supabase
    .from('questions')
    .update({ archived_at: archived ? new Date().toISOString() : null })
    .eq('id', str(form, 'id'))
    .eq('locked', false)
  if (error) await fail(error.message)
  revalidatePath('/admin/questions')
}

// ---------------------------------------------------------------------------
// Owner settings and marketing
// ---------------------------------------------------------------------------
export async function saveSettings(form: FormData) {
  const { supabase } = await requireOwner()
  const hours = async (k: string) => {
    const n = parseInt(str(form, k), 10)
    return Number.isInteger(n) && n >= 0 ? n : await fail(`${k.replace(/_/g, ' ')} must be a whole number`)
  }
  const { error } = await supabase
    .from('settings')
    .update({
      payment_window_hours: await hours('payment_window_hours'),
      cancellation_cutoff_hours: await hours('cancellation_cutoff_hours'),
      match_picks_window_hours: await hours('match_picks_window_hours'),
      matchmaking_retention_months: await hours('matchmaking_retention_months'),
      bank_account_name: str(form, 'bank_account_name') || null,
      bank_sort_code: str(form, 'bank_sort_code') || null,
      bank_account_number: str(form, 'bank_account_number') || null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', true)
  if (error) await fail(error.message)
  revalidatePath('/admin/settings')
}

/** Upload the email tool's unsubscribe export; those members are opted out here too. */
export async function importUnsubscribes(form: FormData) {
  const { supabase, user } = await requireOwner()
  const file = form.get('file')
  if (!(file instanceof File) || file.size === 0) await fail('Choose a CSV file')
  const emails = extractEmails(await (file as File).text())
  if (!emails.length) await fail('No email addresses found in that file')

  const { data: updated, error } = await supabase
    .from('profiles')
    .update({ marketing_opt_in: false })
    .in('email', emails)
    .eq('marketing_opt_in', true)
    .select('id')
  if (error) await fail(error.message)

  await supabase.from('audit_log').insert({
    actor_id: user.id,
    entity: 'marketing',
    action: 'import_unsubscribes',
    after: { emails_in_file: emails.length, opted_out: updated?.length ?? 0 },
  })
  revalidatePath('/admin/marketing')
  redirect(`/admin/marketing?imported=${updated?.length ?? 0}`)
}
