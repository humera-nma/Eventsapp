import { fieldName } from '@/lib/answers'
import type { AnswerValue, Question } from '@/lib/types'

/** Renders one builder question as plain form inputs. Works in server and client components. */
export function QuestionField({ question: q, value }: { question: Question; value?: AnswerValue }) {
  const name = fieldName(q)
  const legend = (
    <>
      {q.label}
      {q.required ? '' : <span className="font-normal text-muted"> (optional)</span>}
    </>
  )
  const help = q.help_text ? <span className="text-xs font-normal text-muted">{q.help_text}</span> : null

  switch (q.type) {
    case 'short_text':
      return (
        <label className="label">
          {legend}
          {help}
          <input name={name} className="field font-normal" maxLength={q.validation.max_length}
            defaultValue={typeof value === 'string' ? value : ''} required={q.required} />
        </label>
      )
    case 'long_text':
      return (
        <label className="label">
          {legend}
          {help}
          <textarea name={name} rows={3} className="field font-normal" maxLength={q.validation.max_length}
            defaultValue={typeof value === 'string' ? value : ''} required={q.required} />
        </label>
      )
    case 'single_choice':
    case 'yes_no': {
      const options = q.type === 'yes_no' ? ['yes', 'no'] : q.options
      const current = q.type === 'yes_no' && typeof value === 'boolean' ? (value ? 'yes' : 'no') : value
      return (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-semibold">{legend}</legend>
          {help}
          <div className="flex flex-wrap gap-2">
            {options.map((opt) => (
              <label key={opt} className="flex min-h-11 items-center gap-2 rounded-xl border border-[#d9d5cc] bg-white px-3 text-[15px] has-[:checked]:border-2 has-[:checked]:border-ink">
                <input type="radio" name={name} value={opt} defaultChecked={current === opt} required={q.required} />
                {q.type === 'yes_no' ? (opt === 'yes' ? 'Yes' : 'No') : opt}
              </label>
            ))}
          </div>
        </fieldset>
      )
    }
    case 'multi_choice': {
      const picked = Array.isArray(value) ? value : []
      return (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-semibold">{legend}</legend>
          {help}
          <div className="flex flex-wrap gap-2">
            {q.options.map((opt) => (
              <label key={opt} className="flex min-h-11 items-center gap-2 rounded-xl border border-[#d9d5cc] bg-white px-3 text-[15px] has-[:checked]:border-2 has-[:checked]:border-ink">
                <input type="checkbox" name={name} value={opt} defaultChecked={picked.includes(opt)} />
                {opt}
              </label>
            ))}
          </div>
        </fieldset>
      )
    }
    case 'scale': {
      const max = q.validation.max ?? 5
      const min = q.validation.min ?? 1
      return (
        <label className="label">
          {legend}
          {help}
          <select name={name} className="field font-normal" defaultValue={typeof value === 'number' ? String(value) : ''} required={q.required}>
            <option value="">Choose</option>
            {Array.from({ length: max - min + 1 }, (_, i) => min + i).map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </label>
      )
    }
    case 'number':
      return (
        <label className="label">
          {legend}
          {help}
          <input type="number" name={name} className="field font-normal" min={q.validation.min} max={q.validation.max}
            defaultValue={typeof value === 'number' ? value : ''} required={q.required} />
        </label>
      )
    case 'number_range': {
      const range = value && typeof value === 'object' && !Array.isArray(value) ? value : undefined
      return (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-semibold">{legend}</legend>
          {help}
          <div className="flex gap-3">
            <label className="label flex-1 font-normal text-muted">From
              <input type="number" name={`${name}_min`} className="field text-ink" min={q.validation.min} max={q.validation.max}
                defaultValue={range?.min ?? ''} required={q.required} />
            </label>
            <label className="label flex-1 font-normal text-muted">To
              <input type="number" name={`${name}_max`} className="field text-ink" min={q.validation.min} max={q.validation.max}
                defaultValue={range?.max ?? ''} required={q.required} />
            </label>
          </div>
        </fieldset>
      )
    }
    case 'date':
      return (
        <label className="label">
          {legend}
          {help}
          <input type="date" name={name} className="field font-normal"
            defaultValue={typeof value === 'string' ? value : ''} required={q.required} />
        </label>
      )
  }
}
