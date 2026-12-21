import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import type { Question, QuestionSet } from '@/lib/types'
import { saveQuestion, setQuestionArchived } from '../actions'

const SETS: { set: QuestionSet; label: string; note: string }[] = [
  { set: 'profile', label: 'Profile', note: 'Asked of everyone, on top of first name, last name, date of birth and gender (always required).' },
  { set: 'matchmaking', label: 'Matchmaking', note: 'Asked when someone registers for an event with the Matchmaking set ticked.' },
  { set: 'general', label: 'General', note: 'Asked when someone registers for an event with the General set ticked.' },
]
const TYPES = [
  ['short_text', 'Short text'], ['long_text', 'Long text'], ['single_choice', 'Single choice'],
  ['multi_choice', 'Multiple choice'], ['scale', 'Scale'], ['number', 'Number'],
  ['number_range', 'Number range'], ['date', 'Date'], ['yes_no', 'Yes / no'],
] as const

export default async function QuestionsPage({ searchParams }: { searchParams: Promise<{ set?: string }> }) {
  const { set: setParam } = await searchParams
  const active = SETS.find((s) => s.set === setParam) ?? SETS[1]
  const { supabase } = await requireAdmin()
  const { data } = await supabase.from('questions').select('*').order('sort_order')
  const all = (data ?? []) as Question[]
  const questions = all.filter((q) => q.question_set === active.set)

  return (
    <>
      <h1 className="text-3xl font-bold">Question builder</h1>
      <nav aria-label="Question sets" className="flex gap-1 self-start rounded-xl bg-[#ede9e2] p-1">
        {SETS.map((s) => (
          <Link key={s.set} href={`/admin/questions?set=${s.set}`} aria-current={s.set === active.set ? 'page' : undefined}
            className={`rounded-lg px-4 py-2 text-sm text-ink no-underline ${s.set === active.set ? 'bg-white font-semibold' : ''}`}>
            {s.label} · {all.filter((q) => q.question_set === s.set && !q.archived_at).length}
          </Link>
        ))}
      </nav>
      <p className="text-sm text-muted">{active.note}</p>

      <ol className="flex flex-col gap-3">
        {questions.map((q) => (
          <li key={q.id} className={`card ${q.archived_at ? 'opacity-60' : ''}`}>
            <details>
              <summary className="flex cursor-pointer flex-wrap items-center gap-2">
                <span className="flex-1 font-semibold">{q.label}</span>
                <span className="text-xs text-muted">{TYPES.find(([t]) => t === q.type)?.[1]}</span>
                {q.required && <Tag>Required</Tag>}
                {q.locked && <Tag>Locked</Tag>}
                {q.sensitive && <Tag tone="amber">Sensitive</Tag>}
                {q.ai_usable && <Tag tone="teal">Used by AI</Tag>}
                {q.archived_at && <Tag>Archived</Tag>}
              </summary>
              <QuestionForm question={q} set={active.set} />
              {!q.locked && (
                <form action={setQuestionArchived} className="mt-3">
                  <input type="hidden" name="id" value={q.id} />
                  <input type="hidden" name="archived" value={q.archived_at ? 'false' : 'true'} />
                  <button className="text-sm font-semibold text-accent underline">
                    {q.archived_at ? 'Restore' : 'Archive (past answers are kept)'}
                  </button>
                </form>
              )}
            </details>
          </li>
        ))}
        {questions.length === 0 && <li className="card text-muted">No questions in this set yet.</li>}
      </ol>

      <section className="card p-5">
        <h2 className="mb-3 text-lg font-semibold">Add a {active.label.toLowerCase()} question</h2>
        <QuestionForm set={active.set} />
      </section>
    </>
  )
}

function QuestionForm({ question: q, set }: { question?: Question; set: QuestionSet }) {
  return (
    <form action={saveQuestion} className="mt-4 flex flex-col gap-3">
      <input type="hidden" name="question_set" value={set} />
      {q && <input type="hidden" name="id" value={q.id} />}
      <label className="label">Question<input name="label" required defaultValue={q?.label} className="field font-normal" /></label>
      <label className="label">Help text (optional)<input name="help_text" defaultValue={q?.help_text ?? ''} className="field font-normal" /></label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="label">Answer type
          <select name="type" defaultValue={q?.type ?? 'single_choice'} disabled={!!q} className="field font-normal">
            {TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          {q && <span className="text-xs font-normal text-muted">The type can’t change once a question exists. Archive it and add a new one instead.</span>}
        </label>
        <label className="label">Order<input type="number" name="sort_order" defaultValue={q?.sort_order ?? 100} className="field font-normal" /></label>
      </div>
      <label className="label">Options (one per line, for choice questions)
        <textarea name="options" rows={3} defaultValue={q?.options.join('\n')} disabled={q?.locked} className="field font-normal" />
        {q?.locked && <span className="text-xs font-normal text-muted">Locked: matching depends on these options.</span>}
      </label>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="label">Min<input type="number" name="min" defaultValue={q?.validation.min} disabled={q?.locked} className="field font-normal" /></label>
        <label className="label">Max<input type="number" name="max" defaultValue={q?.validation.max} disabled={q?.locked} className="field font-normal" /></label>
        <label className="label">Max characters<input type="number" name="max_length" defaultValue={q?.validation.max_length} disabled={q?.locked} className="field font-normal" /></label>
      </div>
      <div className="flex flex-wrap gap-5 text-sm">
        <label className="flex items-center gap-2"><input type="checkbox" name="required" defaultChecked={q?.required} className="size-4" /> Required</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="ai_usable" defaultChecked={q?.ai_usable} className="size-4" /> AI can use this answer</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="sensitive" defaultChecked={q?.sensitive} className="size-4" /> Sensitive (asks for explicit consent)</label>
      </div>
      <button className="btn-dark self-start">{q ? 'Save' : 'Add question'}</button>
    </form>
  )
}

function Tag({ children, tone }: { children: React.ReactNode; tone?: 'amber' | 'teal' }) {
  const cls = tone === 'amber' ? 'bg-amber-soft text-[#7a5300]' : tone === 'teal' ? 'bg-teal-soft text-[#0f4f49]' : 'bg-[#f1eee8] text-[#4a4652]'
  return <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${cls}`}>{children}</span>
}
