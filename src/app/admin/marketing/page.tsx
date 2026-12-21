import { requireOwner } from '@/lib/auth'
import { formatDate } from '@/lib/format'
import { getMarketingList, type MarketingFilters } from '@/lib/marketing'
import { importUnsubscribes } from '../actions'

export default async function MarketingPage({ searchParams }: {
  searchParams: Promise<{ attended?: string; inactive?: string; imported?: string }>
}) {
  const sp = await searchParams
  const { supabase } = await requireOwner()
  const filters: MarketingFilters = {
    attended: (['games', 'singles', 'matchmaking', 'any'].includes(sp.attended ?? '') ? sp.attended : '') as MarketingFilters['attended'],
    inactiveMonths: sp.inactive ? Number(sp.inactive) : undefined,
  }
  const rows = await getMarketingList(supabase, filters)
  const exportQuery = new URLSearchParams(Object.entries({ attended: sp.attended ?? '', inactive: sp.inactive ?? '' }).filter(([, v]) => v))

  const { data: lastImport } = await supabase
    .from('audit_log').select('created_at').eq('entity', 'marketing').eq('action', 'import_unsubscribes')
    .order('created_at', { ascending: false }).limit(1).maybeSingle()
  const staleDays = lastImport ? Math.floor((Date.now() - new Date(lastImport.created_at).getTime()) / 86_400_000) : null

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-sm text-muted">Owners only · opted-in members</span>
          <h1 className="text-3xl font-bold">Marketing list</h1>
        </div>
        <a href={`/admin/marketing/export?${exportQuery}`} className="btn-primary">Export {rows.length} to CSV</a>
      </div>

      {sp.imported && <p role="status" className="rounded-xl bg-teal-soft px-4 py-3 text-sm text-[#0f4f49]">{sp.imported} members opted out from your import.</p>}
      {(staleDays === null || staleDays > 7) && (
        <p className="rounded-xl bg-amber-soft px-4 py-3 text-sm text-[#5c3f00]">
          {staleDays === null ? 'You haven’t imported unsubscribes yet.' : `Last unsubscribe import was ${staleDays} days ago.`}{' '}
          Import the latest list from your email tool before exporting, so nobody who opted out gets emailed.
        </p>
      )}

      <form action={importUnsubscribes} className="card flex flex-wrap items-end gap-3">
        <label className="label">Unsubscribes CSV from your email tool
          <input type="file" name="file" accept=".csv,text/csv,text/plain" required className="text-sm font-normal" />
        </label>
        <button className="btn-secondary">Import unsubscribes</button>
      </form>

      <form className="flex flex-wrap gap-2">
        <select name="attended" defaultValue={sp.attended ?? ''} className="field w-auto" aria-label="Attended">
          <option value="">Everyone opted in</option>
          <option value="any">Attended any event</option>
          <option value="games">Attended a games night</option>
          <option value="singles">Attended a singles night</option>
          <option value="matchmaking">Attended matchmaking</option>
        </select>
        <select name="inactive" defaultValue={sp.inactive ?? ''} className="field w-auto" aria-label="Last attended">
          <option value="">Any time</option>
          <option value="6">No event in 6 months</option>
        </select>
        <button className="btn-secondary">Filter</button>
      </form>

      <div className="overflow-x-auto rounded-2xl bg-white">
        <table className="w-full min-w-[760px] border-separate border-spacing-0 text-sm">
          <thead>
            <tr className="bg-[#faf8f5] text-left text-xs text-muted">
              <th scope="col" className="border-b border-[#efebe4] p-3 font-semibold">Name</th>
              <th scope="col" className="border-b border-[#efebe4] p-3 font-semibold">Email</th>
              <th scope="col" className="border-b border-[#efebe4] p-3 font-semibold">Opted in</th>
              <th scope="col" className="border-b border-[#efebe4] p-3 font-semibold">Tags</th>
              <th scope="col" className="border-b border-[#efebe4] p-3 font-semibold">Last event</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, 200).map((r) => (
              <tr key={r.email}>
                <th scope="row" className="border-b border-[#efebe4] p-3 text-left font-semibold">{r.first_name} {r.last_name}</th>
                <td className="border-b border-[#efebe4] p-3">{r.email}</td>
                <td className="border-b border-[#efebe4] p-3">{formatDate(r.opted_in_at)}</td>
                <td className="border-b border-[#efebe4] p-3">{r.tags.join(', ') || '—'}</td>
                <td className="border-b border-[#efebe4] p-3">{formatDate(r.last_event)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-sm text-muted">
        The CSV has the columns email, first_name, last_name, opted_in_at and tags, ready for Mailchimp, Brevo or MailerLite. Every export is logged.
      </p>
    </>
  )
}
