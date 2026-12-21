import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { EventCard } from '@/components/EventCard'
import type { EventRow, EventType } from '@/lib/types'

const FILTERS: { label: string; type?: EventType }[] = [
  { label: 'All' },
  { label: 'Games nights', type: 'games' },
  { label: 'Singles', type: 'singles' },
  { label: 'Matchmaking', type: 'matchmaking' },
]

export default async function EventsPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const { type } = await searchParams
  const supabase = await createClient()
  let query = supabase
    .from('events')
    .select('*')
    .eq('status', 'published')
    .gte('starts_at', new Date().toISOString())
    .order('starts_at')
  if (type === 'games' || type === 'singles' || type === 'matchmaking') query = query.eq('type', type)
  const { data: events } = await query

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 px-5 py-8">
      <h1 className="text-3xl font-bold">Upcoming events</h1>
      <nav aria-label="Filter events" className="flex gap-2 overflow-x-auto">
        {FILTERS.map((f) => {
          const active = (f.type ?? undefined) === (type ?? undefined)
          return (
            <Link
              key={f.label}
              href={f.type ? `/?type=${f.type}` : '/'}
              className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium no-underline ${active ? 'bg-ink text-white' : 'border border-[#d9d5cc] bg-white text-ink'}`}
              aria-current={active ? 'page' : undefined}
            >
              {f.label}
            </Link>
          )
        })}
      </nav>
      {(events as EventRow[] | null)?.length ? (
        (events as EventRow[]).map((e) => <EventCard key={e.id} event={e} />)
      ) : (
        <p className="card text-muted">No upcoming events yet. Check back soon.</p>
      )}
    </main>
  )
}
