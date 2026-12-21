import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getSession } from '@/lib/auth'
import { EVENT_TYPE_LABEL, formatDateTime, formatPence } from '@/lib/format'
import { StatusBadge } from '@/components/StatusBadge'
import type { Application, EventRow, Settings } from '@/lib/types'

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { supabase, user } = await getSession()
  const { data: event } = await supabase.from('events').select('*').eq('id', id).maybeSingle()
  if (!event) notFound()
  const ev = event as EventRow

  let application: Application | null = null
  let settings: Settings | null = null
  if (user) {
    const [{ data: a }, { data: s }] = await Promise.all([
      supabase.from('applications').select('*').eq('event_id', id).eq('user_id', user.id).maybeSingle(),
      supabase.from('settings').select('*').single(),
    ])
    application = a as Application | null
    settings = s as Settings | null
  }
  const payHours = settings?.payment_window_hours ?? 48
  const cutoffHours = settings?.cancellation_cutoff_hours ?? 72
  const closed = ev.status !== 'published' || (ev.apply_by && new Date(ev.apply_by) < new Date())

  return (
    <main className="mx-auto flex max-w-2xl flex-col">
      <section className="flex flex-col gap-3 bg-ink px-5 py-8 text-white">
        <span className="text-xs font-semibold tracking-widest text-[#ffb59e] uppercase">{EVENT_TYPE_LABEL[ev.type]}</span>
        <h1 className="text-3xl font-bold">{ev.title}</h1>
        {ev.description && <p className="text-[15px] leading-relaxed text-[#d6d3dc]">{ev.description}</p>}
      </section>
      <section className="flex flex-col gap-4 px-5 py-6">
        <dl className="card divide-y divide-[#efebe4] py-1">
          <Row term="When" value={formatDateTime(ev.starts_at)} />
          <Row term="Where" value={`${ev.venue_area} (full address once confirmed)`} />
          <Row term="Price" value={`${formatPence(ev.price_pence)} by bank transfer`} />
          {(ev.age_min || ev.age_max) && <Row term="Ages" value={`${ev.age_min ?? 18}–${ev.age_max ?? '+'}`} />}
          <Row term="Places" value={ev.admission === 'approval' ? 'By application' : 'First come, first served'} />
        </dl>

        <h2 className="text-lg font-semibold">How it works</h2>
        <ol className="list-decimal space-y-1.5 pl-5 text-[15px] leading-relaxed">
          <li>Register interest{ev.admission === 'approval' ? ' and answer a few questions.' : '.'}</li>
          {ev.admission === 'approval' && <li>We review applications and send invites.</li>}
          <li>If you’re invited, pay within {payHours} hours to confirm your place.</li>
          <li>The full venue address unlocks once you’re confirmed.</li>
        </ol>
        <p className="text-sm text-muted">You can cancel up to {cutoffHours} hours before the event for a full refund.</p>

        {application ? (
          <div className="card flex flex-wrap items-center justify-between gap-3">
            <StatusBadge status={application.status} />
            <Link href="/my-events" className="btn-secondary">View in My events</Link>
          </div>
        ) : closed ? (
          <p className="card text-muted">Applications for this event are closed.</p>
        ) : (
          <div className="flex flex-col gap-2">
            <Link href={`/events/${ev.id}/apply`} className="btn-primary min-h-13 text-base">Register interest</Link>
            <span className="text-center text-xs text-muted">Registering isn’t a booking. Nothing to pay yet.</span>
          </div>
        )}
      </section>
    </main>
  )
}

function Row({ term, value }: { term: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 py-3 text-[15px]">
      <dt className="text-muted">{term}</dt>
      <dd className="text-right font-semibold">{value}</dd>
    </div>
  )
}
