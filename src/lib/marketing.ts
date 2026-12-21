import type { createClient } from './supabase/server'
import type { EventType } from './types'

type Client = Awaited<ReturnType<typeof createClient>>

export interface MarketingRow {
  email: string
  first_name: string
  last_name: string
  opted_in_at: string
  tags: string[]
  last_event: string | null
}

export interface MarketingFilters {
  attended?: EventType | 'any' | ''
  inactiveMonths?: number
}

/** Opted-in members, tagged with the event types they've attended. */
export async function getMarketingList(supabase: Client, filters: MarketingFilters = {}): Promise<MarketingRow[]> {
  const { data: people } = await supabase
    .from('profiles')
    .select('id, email, first_name, last_name, marketing_opt_in_at')
    .eq('marketing_opt_in', true)
    .is('blocked_at', null)
  const { data: attended } = await supabase
    .from('applications')
    .select('user_id, events(type, starts_at)')
    .eq('status', 'attended')

  const history = new Map<string, { types: Set<string>; last: string | null }>()
  for (const a of (attended ?? []) as unknown as { user_id: string; events: { type: string; starts_at: string } }[]) {
    const h = history.get(a.user_id) ?? { types: new Set<string>(), last: null }
    h.types.add(a.events.type)
    if (!h.last || a.events.starts_at > h.last) h.last = a.events.starts_at
    history.set(a.user_id, h)
  }

  const cutoff = filters.inactiveMonths ? new Date(Date.now() - filters.inactiveMonths * 30 * 86_400_000).toISOString() : null

  return (people ?? [])
    .map((p) => {
      const h = history.get(p.id)
      return {
        email: p.email,
        first_name: p.first_name ?? '',
        last_name: p.last_name ?? '',
        opted_in_at: p.marketing_opt_in_at ?? '',
        tags: h ? [...h.types].sort() : [],
        last_event: h?.last ?? null,
      }
    })
    .filter((r) => {
      if (filters.attended === 'any' && r.tags.length === 0) return false
      if (filters.attended && filters.attended !== 'any' && !r.tags.includes(filters.attended)) return false
      if (cutoff && r.last_event && r.last_event > cutoff) return false
      return true
    })
}
