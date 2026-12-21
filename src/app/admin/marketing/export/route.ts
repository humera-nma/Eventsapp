import { NextResponse, type NextRequest } from 'next/server'
import { getSession } from '@/lib/auth'
import { toCsv } from '@/lib/csv'
import { getMarketingList, type MarketingFilters } from '@/lib/marketing'

/** Owners only: download the filtered marketing list as CSV, and log the export. */
export async function GET(request: NextRequest) {
  const { supabase, user, profile } = await getSession()
  if (!user || profile?.role !== 'owner') return new NextResponse('Not allowed', { status: 403 })

  const sp = request.nextUrl.searchParams
  const attended = sp.get('attended') ?? ''
  const filters: MarketingFilters = {
    attended: (['games', 'singles', 'matchmaking', 'any'].includes(attended) ? attended : '') as MarketingFilters['attended'],
    inactiveMonths: sp.get('inactive') ? Number(sp.get('inactive')) : undefined,
  }
  const rows = await getMarketingList(supabase, filters)

  await supabase.from('audit_log').insert({
    actor_id: user.id,
    entity: 'marketing',
    action: 'export',
    after: { filters, rows: rows.length },
  })

  const csv = toCsv(rows, ['email', 'first_name', 'last_name', 'opted_in_at', 'tags'])
  const date = new Date().toISOString().slice(0, 10)
  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="marketing-list-${date}.csv"`,
      'Cache-Control': 'no-store',
    },
  })
}
