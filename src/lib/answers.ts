import type { AnswerValue, Question } from './types'

/** Form field name for a question. number_range uses `${name}_min` / `${name}_max`. */
export const fieldName = (q: Pick<Question, 'id'>) => `q_${q.id}`

/**
 * Reads one question's answer from submitted form data.
 * Returns null when unanswered, or throws an Error with a member-friendly message.
 */
export function readAnswer(q: Question, form: FormData): AnswerValue | null {
  const name = fieldName(q)
  const text = (v: FormDataEntryValue | null) => (typeof v === 'string' ? v.trim() : '')

  switch (q.type) {
    case 'short_text':
    case 'long_text': {
      const v = text(form.get(name))
      if (!v) return null
      if (q.validation.max_length && v.length > q.validation.max_length) {
        throw new Error(`"${q.label}" must be ${q.validation.max_length} characters or fewer`)
      }
      return v
    }
    case 'single_choice': {
      const v = text(form.get(name))
      if (!v) return null
      if (!q.options.includes(v)) throw new Error(`Please pick an option for "${q.label}"`)
      return v
    }
    case 'multi_choice': {
      const vs = form.getAll(name).map(text).filter((v) => v && q.options.includes(v))
      return vs.length ? vs : null
    }
    case 'yes_no': {
      const v = text(form.get(name))
      if (!v) return null
      return v === 'yes'
    }
    case 'scale':
    case 'number': {
      const v = text(form.get(name))
      if (!v) return null
      const n = Number(v)
      if (!Number.isFinite(n)) throw new Error(`"${q.label}" must be a number`)
      checkBounds(q, n)
      return n
    }
    case 'number_range': {
      const a = text(form.get(`${name}_min`))
      const b = text(form.get(`${name}_max`))
      if (!a && !b) return null
      const min = Number(a)
      const max = Number(b)
      if (!Number.isFinite(min) || !Number.isFinite(max)) throw new Error(`Please fill in both parts of "${q.label}"`)
      if (min > max) throw new Error(`In "${q.label}" the first number must be the smaller one`)
      checkBounds(q, min)
      checkBounds(q, max)
      return { min, max }
    }
    case 'date': {
      const v = text(form.get(name))
      if (!v) return null
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new Error(`"${q.label}" must be a date`)
      return v
    }
  }
}

function checkBounds(q: Question, n: number) {
  const { min, max } = q.validation
  if (min != null && n < min) throw new Error(`"${q.label}" must be at least ${min}`)
  if (max != null && n > max) throw new Error(`"${q.label}" must be at most ${max}`)
}

/** Validates all questions; returns rows to upsert plus any error messages. */
export function collectAnswers(questions: Question[], form: FormData, userId: string) {
  const rows: { user_id: string; question_id: string; question_version: number; value: AnswerValue }[] = []
  const errors: string[] = []
  for (const q of questions) {
    try {
      const value = readAnswer(q, form)
      if (value === null) {
        if (q.required) errors.push(`Please answer "${q.label}"`)
        continue
      }
      rows.push({ user_id: userId, question_id: q.id, question_version: q.version, value })
    } catch (e) {
      errors.push((e as Error).message)
    }
  }
  return { rows, errors }
}
