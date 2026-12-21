import Link from 'next/link'
import { EVENT_TYPE_LABEL, formatPence } from '@/lib/format'
import type { EventRow } from '@/lib/types'

export function EventCard({ event }: { event: EventRow }) {
  const d = new Date(event.starts_at)
  const part = (opts: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', ...opts }).format(d)
  const ages = event.age_min || event.age_max ? `Ages ${event.age_min ?? 18}–${event.age_max ?? '+'}` : 'Everyone welcome'

  return (
    <Link href={`/events/${event.id}`} className="card flex gap-4 text-ink no-underline shadow-[0_1px_0_var(--color-line)]">
      <div className="flex w-16 shrink-0 flex-col items-center justify-center rounded-xl bg-ink py-2 text-white">
        <span className="text-xs font-semibold tracking-wider uppercase">{part({ weekday: 'short' })}</span>
        <span className="font-display text-2xl font-bold leading-tight">{part({ day: 'numeric' })}</span>
        <span className="text-xs">{part({ month: 'short' })}</span>
      </div>
      <div className="flex min-w-0 flex-col gap-1">
        <span className="text-xs font-semibold tracking-wider text-accent uppercase">{EVENT_TYPE_LABEL[event.type]}</span>
        <h3 className="text-lg font-semibold leading-snug">{event.title}</h3>
        <span className="text-sm text-muted">{event.venue_area} · {ages}</span>
        <div className="mt-1 flex items-center gap-2">
          <span className="text-sm font-semibold">{formatPence(event.price_pence)}</span>
          <span className="rounded-lg bg-[#f1eee8] px-2 py-0.5 text-xs text-[#4a4652]">
            {event.admission === 'approval' ? 'By application' : 'First come, first served'}
          </span>
        </div>
      </div>
    </Link>
  )
}
