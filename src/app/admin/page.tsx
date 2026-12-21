import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import { EVENT_TYPE_LABEL, formatDateTime, formatPence } from '@/lib/format'
import type { EventRow } from '@/lib/types'
import { ConfirmButton } from '@/components/ConfirmButton'
import { cancelEvent, setEventStatus } from './actions'

export default async function AdminEventsPage() {
  const { supabase } = await requireAdmin()
  const { data } = await supabase.from('events').select('*, applications(status)').order('starts_at', { ascending: false })
  const events = (data ?? []) as (EventRow & { applications: { status: string }[] })[]

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-3xl font-bold">Events</h1>
        <Link href="/admin/events/new" className="btn-primary">New event</Link>
      </div>
      <div className="overflow-x-auto rounded-2xl bg-white">
        <table className="w-full min-w-[820px] border-separate border-spacing-0 text-sm">
          <thead>
            <tr className="bg-[#faf8f5] text-left text-xs text-muted">
              <th scope="col" className="border-b border-[#efebe4] p-3 font-semibold">Event</th>
              <th scope="col" className="border-b border-[#efebe4] p-3 font-semibold">When</th>
              <th scope="col" className="border-b border-[#efebe4] p-3 font-semibold">Status</th>
              <th scope="col" className="border-b border-[#efebe4] p-3 font-semibold">Applied</th>
              <th scope="col" className="border-b border-[#efebe4] p-3 font-semibold">Confirmed</th>
              <th scope="col" className="border-b border-[#efebe4] p-3 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {events.map((e) => {
              const count = (s: string[]) => e.applications.filter((a) => s.includes(a.status)).length
              return (
                <tr key={e.id}>
                  <th scope="row" className="border-b border-[#efebe4] p-3 text-left font-semibold">
                    {e.title}
                    <div className="text-xs font-normal text-muted">{EVENT_TYPE_LABEL[e.type]} · {formatPence(e.price_pence)} · cap {e.capacity}</div>
                  </th>
                  <td className="border-b border-[#efebe4] p-3">{formatDateTime(e.starts_at)}</td>
                  <td className="border-b border-[#efebe4] p-3 capitalize">{e.status}</td>
                  <td className="border-b border-[#efebe4] p-3">{count(['applied', 'waitlisted'])}</td>
                  <td className="border-b border-[#efebe4] p-3">{count(['confirmed', 'attended'])} / {e.capacity}</td>
                  <td className="border-b border-[#efebe4] p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/admin/events/${e.id}/applicants`} className="btn-secondary min-h-9">Applicants</Link>
                      <Link href={`/admin/events/${e.id}/guests`} className="btn-secondary min-h-9">Guests</Link>
                      {e.status === 'draft' && (
                        <form action={setEventStatus}>
                          <input type="hidden" name="event_id" value={e.id} />
                          <input type="hidden" name="status" value="published" />
                          <button className="btn-dark min-h-9">Publish</button>
                        </form>
                      )}
                      {e.status === 'published' && (
                        <form action={cancelEvent}>
                          <input type="hidden" name="event_id" value={e.id} />
                          <ConfirmButton
                            message="Cancel this event? Everyone is told, and confirmed guests are marked for a full refund."
                            className="text-sm font-semibold text-accent underline"
                          >
                            Cancel event
                          </ConfirmButton>
                        </form>
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </>
  )
}
