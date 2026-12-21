import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireAdmin } from '@/lib/auth'
import { formatDateTime, formatPence } from '@/lib/format'
import { StatusBadge } from '@/components/StatusBadge'
import { ConfirmButton } from '@/components/ConfirmButton'
import type { ApplicationWithProfile, EventRow } from '@/lib/types'
import { endEvent, markPaid, setApplicationStatus, toggleCheckIn } from '../../../actions'

export default async function GuestsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { supabase, profile } = await requireAdmin()
  const isOwner = profile.role === 'owner'

  const { data: event } = await supabase.from('events').select('*').eq('id', id).maybeSingle()
  if (!event) notFound()
  const ev = event as EventRow

  const { data: apps } = await supabase
    .from('applications').select('*, profiles!applications_user_id_fkey(*)').eq('event_id', id)
    .in('status', ['invited', 'confirmed', 'attended', 'no_show']).order('created_at')
  const all = (apps ?? []) as ApplicationWithProfile[]
  const awaiting = all.filter((a) => a.status === 'invited')
  const guests = all.filter((a) => ['confirmed', 'attended', 'no_show'].includes(a.status))
  const arrived = guests.filter((a) => a.status === 'attended').length
  const now = Date.now()
  const name = (a: ApplicationWithProfile) => `${a.profiles.first_name} ${a.profiles.last_name}`

  return (
    <>
      <div className="flex flex-col gap-1">
        <span className="text-sm text-muted">{formatDateTime(ev.starts_at)}</span>
        <h1 className="text-3xl font-bold">{ev.title}: guests</h1>
        <Link href={`/admin/events/${id}/applicants`} className="text-sm font-semibold">← Applicants</Link>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">Awaiting payment ({awaiting.length})</h2>
        {!isOwner && <p className="text-sm text-muted">Only owners can confirm payments.</p>}
        {awaiting.length === 0 && <p className="card text-muted">Nobody is waiting to pay.</p>}
        {awaiting.map((a) => {
          const overdue = a.pay_by && new Date(a.pay_by).getTime() < now
          return (
            <div key={a.id} className="card flex flex-wrap items-end gap-4">
              <div className="flex min-w-[200px] flex-1 flex-col gap-1">
                <span className="font-semibold">{name(a)}</span>
                <span className="font-display text-sm font-semibold tracking-wider">{a.payment_reference}</span>
                <span className={`text-xs ${overdue ? 'font-semibold text-accent-dark' : 'text-muted'}`}>
                  {formatPence(a.amount_due_pence)} · pay by {formatDateTime(a.pay_by)}{overdue ? ' · overdue' : ''}
                </span>
              </div>
              {isOwner && (
                <form action={markPaid} className="flex flex-wrap items-end gap-2">
                  <input type="hidden" name="application_id" value={a.id} />
                  <input type="hidden" name="event_id" value={id} />
                  <label className="label text-xs">Amount (£)
                    <input name="amount" defaultValue={(a.amount_due_pence / 100).toFixed(2)} className="field w-28 font-normal" />
                  </label>
                  <label className="label text-xs">Received on
                    <input type="date" name="paid_on" defaultValue={new Date().toISOString().slice(0, 10)} className="field w-40 font-normal" />
                  </label>
                  <label className="label text-xs">Note
                    <input name="note" className="field w-44 font-normal" placeholder="Optional" />
                  </label>
                  <button className="btn-primary bg-teal hover:bg-teal">Mark paid</button>
                </form>
              )}
              {overdue && (
                <form action={setApplicationStatus}>
                  <input type="hidden" name="application_id" value={a.id} />
                  <input type="hidden" name="event_id" value={id} />
                  <input type="hidden" name="status" value="released" />
                  <ConfirmButton message={`Release ${name(a)}'s place?`} className="btn-secondary">Release spot</ConfirmButton>
                </form>
              )}
            </div>
          )
        })}
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">Check-in · {arrived} of {guests.length} arrived</h2>
          {ev.status !== 'closed' && guests.length > 0 && (
            <form action={endEvent}>
              <input type="hidden" name="event_id" value={id} />
              <ConfirmButton message="End the event? Anyone not checked in is marked as a no-show." className="btn-secondary">
                End event and mark no-shows
              </ConfirmButton>
            </form>
          )}
        </div>
        <ul className="flex flex-col gap-2">
          {guests.map((a) => (
            <li key={a.id} className="card flex items-center gap-3">
              <div className="flex flex-1 flex-col">
                <span className="font-semibold">{name(a)}</span>
                <span className="text-xs text-muted">
                  {a.checked_in_at ? `Arrived ${formatDateTime(a.checked_in_at)}` : `Paid ${formatPence(a.paid_amount_pence)}`}
                </span>
              </div>
              <StatusBadge status={a.status} />
              {a.status !== 'no_show' && (
                <form action={toggleCheckIn}>
                  <input type="hidden" name="application_id" value={a.id} />
                  <input type="hidden" name="event_id" value={id} />
                  <input type="hidden" name="arrived" value={a.status === 'attended' ? 'false' : 'true'} />
                  <button className={a.status === 'attended' ? 'text-sm font-semibold text-accent underline' : 'btn-primary bg-teal hover:bg-teal'}>
                    {a.status === 'attended' ? 'Undo' : 'Check in'}
                  </button>
                </form>
              )}
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}
