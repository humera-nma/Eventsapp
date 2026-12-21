import Link from 'next/link'
import { requireUser } from '@/lib/auth'
import { formatDateTime, formatPence } from '@/lib/format'
import { StatusBadge } from '@/components/StatusBadge'
import type { ApplicationWithEvent, Settings } from '@/lib/types'
import { CancelButton } from './CancelButton'

export default async function MyEventsPage({ searchParams }: { searchParams: Promise<{ applied?: string }> }) {
  const { applied } = await searchParams
  const { supabase, user } = await requireUser('/my-events')

  const [{ data: apps }, { data: s }, { data: addresses }] = await Promise.all([
    supabase.from('applications').select('*, events(*)').eq('user_id', user.id).order('created_at', { ascending: false }),
    supabase.from('settings').select('*').single(),
    // RLS only returns addresses for events where this member is confirmed.
    supabase.from('event_private').select('event_id, venue_address'),
  ])
  const settings = s as Settings
  const addressFor = new Map((addresses ?? []).map((a: { event_id: string; venue_address: string | null }) => [a.event_id, a.venue_address]))
  const list = ((apps ?? []) as ApplicationWithEvent[]).sort(
    (a, b) => new Date(a.events.starts_at).getTime() - new Date(b.events.starts_at).getTime(),
  )

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 px-5 py-8">
      <h1 className="text-3xl font-bold">My events</h1>
      {applied && <p role="status" className="rounded-xl bg-teal-soft px-4 py-3 text-sm text-[#0f4f49]">Thanks, your application is in.</p>}
      {list.length === 0 && (
        <p className="card text-muted">Nothing yet. <Link href="/">Browse upcoming events</Link>.</p>
      )}

      {list.map((a) => {
        const ev = a.events
        const cutoff = new Date(ev.starts_at).getTime() - settings.cancellation_cutoff_hours * 3_600_000
        const canCancelPaid = a.status === 'confirmed' && Date.now() < cutoff
        const canWithdraw = ['applied', 'waitlisted', 'invited'].includes(a.status)

        return (
          <article key={a.id} className={`card flex flex-col gap-3 ${a.status === 'invited' ? 'border-2 border-accent' : ''}`}>
            <div className="flex items-center justify-between gap-2">
              <StatusBadge status={a.status} />
              <span className="text-sm text-muted">{formatDateTime(ev.starts_at)}</span>
            </div>
            <h2 className="text-xl font-semibold"><Link href={`/events/${ev.id}`} className="text-ink no-underline">{ev.title}</Link></h2>

            {a.status === 'invited' && (
              <>
                <p className="text-sm leading-relaxed">
                  Pay <strong>{formatPence(a.amount_due_pence)}</strong> by bank transfer by <strong>{formatDateTime(a.pay_by)}</strong> to confirm your place.
                </p>
                <dl className="divide-y divide-line rounded-xl bg-ground px-3 text-sm">
                  <Bank term="Account name" value={settings.bank_account_name} />
                  <Bank term="Sort code" value={settings.bank_sort_code} />
                  <Bank term="Account no." value={settings.bank_account_number} />
                  <div className="flex items-center justify-between py-2">
                    <dt className="text-muted">Reference</dt>
                    <dd className="font-display text-base font-bold tracking-wider">{a.payment_reference}</dd>
                  </div>
                </dl>
                <p className="text-xs text-muted">Use the reference exactly. We’ll confirm your place once the payment reaches us.</p>
              </>
            )}

            {(a.status === 'confirmed' || a.status === 'attended') && (
              <p className="text-sm">{addressFor.get(ev.id) ?? ev.venue_area}</p>
            )}
            {a.status === 'applied' && <p className="text-sm text-muted">We’ll email you once we’ve reviewed applications.</p>}
            {a.refund_status === 'due' && <p className="text-sm text-muted">Refund of {formatPence(a.refund_amount_pence)} on its way.</p>}
            {a.refund_status === 'refunded' && <p className="text-sm text-muted">Refunded {formatPence(a.refund_amount_pence)}.</p>}

            {canWithdraw && (
              <CancelButton applicationId={a.id} label="Withdraw" confirmText="Withdraw your application for this event?" />
            )}
            {canCancelPaid && (
              <CancelButton
                applicationId={a.id}
                label="Cancel booking"
                confirmText={`Cancel your place? You'll get a refund of ${formatPence(a.paid_amount_pence ?? a.amount_due_pence)}.`}
              />
            )}
          </article>
        )
      })}
    </main>
  )
}

function Bank({ term, value }: { term: string; value: string | null }) {
  return (
    <div className="flex justify-between py-2">
      <dt className="text-muted">{term}</dt>
      <dd className="font-semibold">{value ?? '—'}</dd>
    </div>
  )
}
