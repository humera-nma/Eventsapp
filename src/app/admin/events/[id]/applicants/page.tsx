import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireAdmin } from '@/lib/auth'
import { ageFrom, EVENT_TYPE_LABEL, formatDateTime } from '@/lib/format'
import { StatusBadge } from '@/components/StatusBadge'
import type { AnswerValue, ApplicationWithProfile, EventRow, Question } from '@/lib/types'
import { setApplicationStatus } from '../../../actions'

const show = (v: AnswerValue): string => {
  if (Array.isArray(v)) return v.join(', ')
  if (typeof v === 'boolean') return v ? 'Yes' : 'No'
  if (typeof v === 'object') return `${v.min}–${v.max}`
  return String(v)
}

export default async function ApplicantsPage({ params, searchParams }: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ status?: string; gender?: string }>
}) {
  const { id } = await params
  const filters = await searchParams
  const { supabase } = await requireAdmin()

  const { data: event } = await supabase.from('events').select('*').eq('id', id).maybeSingle()
  if (!event) notFound()
  const ev = event as EventRow

  const { data: apps } = await supabase
    .from('applications').select('*, profiles!applications_user_id_fkey(*)').eq('event_id', id).order('created_at')
  const all = (apps ?? []) as ApplicationWithProfile[]

  const { data: sets } = await supabase.from('event_question_sets').select('question_set').eq('event_id', id)
  const setNames = (sets ?? []).map((s: { question_set: string }) => s.question_set)
  const { data: qs } = setNames.length
    ? await supabase.from('questions').select('*').in('question_set', setNames).order('question_set').order('sort_order')
    : { data: [] }
  const questions = (qs ?? []) as Question[]
  const userIds = all.map((a) => a.user_id)
  const { data: ans } = userIds.length && questions.length
    ? await supabase.from('answers').select('user_id, question_id, value').in('user_id', userIds).in('question_id', questions.map((q) => q.id))
    : { data: [] }
  const answersBy = new Map<string, Map<string, AnswerValue>>()
  for (const a of (ans ?? []) as { user_id: string; question_id: string; value: AnswerValue }[]) {
    if (!answersBy.has(a.user_id)) answersBy.set(a.user_id, new Map())
    answersBy.get(a.user_id)!.set(a.question_id, a.value)
  }

  const count = (s: string[]) => all.filter((a) => s.includes(a.status)).length
  const room = all.filter((a) => ['invited', 'confirmed', 'attended'].includes(a.status))
  const genders = room.reduce<Record<string, number>>((acc, a) => {
    const g = a.profiles.gender ?? 'Unknown'
    acc[g] = (acc[g] ?? 0) + 1
    return acc
  }, {})
  const ages = room.map((a) => ageFrom(a.profiles.date_of_birth)).filter((n): n is number => n !== null)

  const visible = all.filter(
    (a) => (!filters.status || a.status === filters.status) && (!filters.gender || a.profiles.gender === filters.gender),
  )

  return (
    <>
      <div className="flex flex-col gap-1">
        <span className="text-sm text-muted">{EVENT_TYPE_LABEL[ev.type]} · {formatDateTime(ev.starts_at)} · Capacity {ev.capacity}</span>
        <h1 className="text-3xl font-bold">{ev.title}: applicants</h1>
        <Link href={`/admin/events/${id}/guests`} className="text-sm font-semibold">Guest list and payments →</Link>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Applied" value={count(['applied'])} />
        <Stat label="Invited" value={count(['invited'])} />
        <Stat label="Confirmed" value={`${count(['confirmed', 'attended'])} of ${ev.capacity}`} />
        <div className="card flex flex-col gap-1">
          <span className="text-sm text-muted">Invited + confirmed mix</span>
          <span className="text-sm font-semibold leading-relaxed">
            {Object.entries(genders).map(([g, n]) => `${n} ${g}`).join(' · ') || '—'}
            {ages.length > 0 && ` · ages ${Math.min(...ages)}–${Math.max(...ages)}`}
          </span>
        </div>
      </div>

      <form className="flex flex-wrap gap-2">
        <select name="status" defaultValue={filters.status ?? ''} className="field w-auto" aria-label="Filter by status">
          <option value="">All statuses</option>
          {['applied', 'waitlisted', 'invited', 'confirmed', 'declined', 'withdrawn'].map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select name="gender" defaultValue={filters.gender ?? ''} className="field w-auto" aria-label="Filter by gender">
          <option value="">All genders</option>
          {['Woman', 'Man', 'Non-binary', 'Prefer to self-describe'].map((g) => <option key={g}>{g}</option>)}
        </select>
        <button className="btn-secondary">Filter</button>
      </form>

      <form action={setApplicationStatus} className="flex flex-col gap-3">
        <input type="hidden" name="event_id" value={id} />
        <div className="flex flex-wrap gap-2">
          <button name="status" value="invited" className="btn-primary">Invite selected</button>
          <button name="status" value="waitlisted" className="btn-secondary">Waitlist selected</button>
          <button name="status" value="declined" className="btn-secondary">Decline selected</button>
          {/* TODO (phase 4): "Suggest matches (AI)" for matchmaking events. */}
        </div>

        <div className="overflow-x-auto rounded-2xl bg-white">
          <table className="w-full min-w-[860px] border-separate border-spacing-0 text-sm">
            <thead>
              <tr className="bg-[#faf8f5] text-left text-xs text-muted">
                <th scope="col" className="w-[28%] border-b border-[#efebe4] p-3 font-semibold">Applicant</th>
                <th scope="col" className="w-[8%] border-b border-[#efebe4] p-3 font-semibold">Age</th>
                <th scope="col" className="w-[14%] border-b border-[#efebe4] p-3 font-semibold">Gender</th>
                <th scope="col" className="w-[34%] border-b border-[#efebe4] p-3 font-semibold">Answers</th>
                <th scope="col" className="w-[16%] border-b border-[#efebe4] p-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((a) => {
                const mine = answersBy.get(a.user_id)
                const canSelect = ['applied', 'waitlisted', 'invited'].includes(a.status)
                return (
                  <tr key={a.id}>
                    <th scope="row" className="border-b border-[#efebe4] p-3 text-left font-semibold">
                      <label className="flex items-center gap-3">
                        <input type="checkbox" name="application_id" value={a.id} disabled={!canSelect} className="size-4"
                          aria-label={`Select ${a.profiles.first_name} ${a.profiles.last_name}`} />
                        <span>
                          {a.profiles.first_name} {a.profiles.last_name}
                          <span className="block text-xs font-normal text-muted">{a.profiles.email}</span>
                        </span>
                      </label>
                    </th>
                    <td className="border-b border-[#efebe4] p-3">{ageFrom(a.profiles.date_of_birth)}</td>
                    <td className="border-b border-[#efebe4] p-3">{a.profiles.gender}</td>
                    <td className="border-b border-[#efebe4] p-3">
                      {mine?.size ? (
                        <details>
                          <summary className="cursor-pointer text-accent">{mine.size} answers</summary>
                          <dl className="mt-2 flex flex-col gap-1">
                            {questions.filter((q) => mine.has(q.id)).map((q) => (
                              <div key={q.id}>
                                <dt className="text-xs text-muted">{q.label}</dt>
                                <dd>{show(mine.get(q.id)!)}</dd>
                              </div>
                            ))}
                          </dl>
                        </details>
                      ) : <span className="text-muted">—</span>}
                    </td>
                    <td className="border-b border-[#efebe4] p-3"><StatusBadge status={a.status} /></td>
                  </tr>
                )
              })}
              {visible.length === 0 && (
                <tr><td colSpan={5} className="p-6 text-center text-muted">No applicants match.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </form>
    </>
  )
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="card flex flex-col gap-1">
      <span className="text-sm text-muted">{label}</span>
      <span className="font-display text-2xl font-bold">{value}</span>
    </div>
  )
}
