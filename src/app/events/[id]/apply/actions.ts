'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { isProfileComplete, requireUser } from '@/lib/auth'
import { collectAnswers } from '@/lib/answers'
import type { ActionState, Question, QuestionSet } from '@/lib/types'

export async function submitApplication(_prev: ActionState | null, form: FormData): Promise<ActionState> {
  const eventId = String(form.get('event_id') ?? '')
  const { supabase, user, profile } = await requireUser(`/events/${eventId}/apply`)
  if (!isProfileComplete(profile)) redirect(`/profile?next=/events/${eventId}/apply`)

  const { data: sets } = await supabase.from('event_question_sets').select('question_set').eq('event_id', eventId)
  const setNames = (sets ?? []).map((s: { question_set: QuestionSet }) => s.question_set)
  const { data: qs } = setNames.length
    ? await supabase.from('questions').select('*').in('question_set', setNames).is('archived_at', null).order('sort_order')
    : { data: [] }
  const questions = (qs ?? []) as Question[]

  const { rows, errors } = collectAnswers(questions, form, user.id)
  const needsConsent = questions.some((q) => q.sensitive) && !profile.special_category_consent_at
  if (needsConsent && form.get('consent') !== 'on') {
    errors.push('Please tick the box to agree to how we use your matching answers')
  }
  if (errors.length) return { ok: false, errors }

  if (rows.length) {
    const { error } = await supabase.from('answers').upsert(rows)
    if (error) return { ok: false, errors: [error.message] }
  }
  if (needsConsent) {
    await supabase.from('profiles').update({ special_category_consent_at: new Date().toISOString() }).eq('id', user.id)
  }

  const { error } = await supabase.from('applications').insert({ event_id: eventId, user_id: user.id })
  if (error) {
    if (error.code === '23505') return { ok: false, errors: ['You’ve already registered for this event.'] }
    return { ok: false, errors: [error.message] }
  }

  revalidatePath('/my-events')
  redirect('/my-events?applied=1')
}
