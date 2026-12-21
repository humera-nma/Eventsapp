import { requireOwner } from '@/lib/auth'
import { formatDate, formatPence } from '@/lib/format'
import type { Application, EventRow, Profile } from '@/lib/types'
import { markRefunded } from '../actions'

type Row = Application & { events: EventRow; profiles: Profile; cancellation_reason: string | null }

export default async function RefundsPage() {
  const { supabase } = await requireOwner()
  const { data } = await supabase
    .from('applications')
    .select('*, events(*), profiles!applications_user_id_fkey(*)')
    .in('refund_status', ['due', 'refunded'])
    .order('cancelled_at', { ascending: false })
  const rows = (data ?? []) as Row[]
  const due = rows.filter((r) => r.refund_status === 'due')
  const done = rows.filter((r) => r.refund_status === 'refunded').slice(0, 20)
  const totalDue = due.reduce((sum, r) => sum + (r.refund_amount_pence ?? 0), 0)

  return (
    <>
      <div>
        <span className="text-sm text-muted">Owners only · all events</span>
        <h1 className="text-3xl font-bold">Refunds</h1>
      </div>
      <p className="card text-[15px]"><strong>{due.length}</strong> due · <strong>{formatPence(totalDue)}</strong> to send back</p>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">Due</h2>
        {due.length === 0 && <p className="card text-muted">No refunds due.</p>}
        {due.map((r) => (
          <div key={r.id} className="card flex flex-wrap items-end gap-4">
            <div className="flex min-w-[220px] flex-1 flex-col gap-1">
              <span className="font-semibold">{r.profiles.first_name} {r.profiles.last_name}</span>
              <span className="text-sm">{r.events.title} · {formatDate(r.events.starts_at)}</span>
              <span className="text-xs text-muted">
                {r.events.status === 'cancelled' ? 'Event cancelled by you' : `Member cancelled ${formatDate(r.cancelled_at)}`}
                {' · '}paid {formatPence(r.paid_amount_pence)} · ref {r.payment_reference}
              </span>
            </div>
            <form action={markRefunded} className="flex flex-wrap items-end gap-2">
              <input type="hidden" name="application_id" value={r.id} />
              <label className="label text-xs">Amount sent (£)
                <input name="amount" defaultValue={((r.refund_amount_pence ?? 0) / 100).toFixed(2)} className="field w-28 font-normal" />
              </label>
              <button className="btn-primary bg-teal hover:bg-teal">Mark as refunded</button>
            </form>
          </div>
        ))}
        <p className="text-sm text-muted">Send refunds from the bank to the account the payment came from. The app never stores members’ bank details.</p>
      </section>

      {done.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-xl font-semibold">Recently refunded</h2>
          <ul className="card divide-y divide-[#efebe4] py-1">
            {done.map((r) => (
              <li key={r.id} className="flex justify-between gap-4 py-2 text-sm">
                <span>{r.profiles.first_name} {r.profiles.last_name} · {r.events.title}</span>
                <span className="text-muted">{formatPence(r.refund_amount_pence)} · {formatDate(r.refunded_at)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
