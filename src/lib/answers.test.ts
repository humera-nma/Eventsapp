import { describe, expect, it } from 'vitest'
import { collectAnswers, fieldName, readAnswer } from './answers'
import type { Question } from './types'

const base: Question = {
  id: 'q1',
  key: 'k',
  question_set: 'matchmaking',
  label: 'Label',
  help_text: null,
  type: 'short_text',
  options: [],
  validation: {},
  required: false,
  sensitive: false,
  ai_usable: false,
  locked: false,
  sort_order: 0,
  version: 1,
  archived_at: null,
}

const form = (entries: [string, string][]) => {
  const f = new FormData()
  entries.forEach(([k, v]) => f.append(k, v))
  return f
}

describe('readAnswer', () => {
  it('reads single choice only from the listed options', () => {
    const q = { ...base, type: 'single_choice' as const, options: ['Men', 'Women'] }
    expect(readAnswer(q, form([[fieldName(q), 'Women']]))).toBe('Women')
    expect(() => readAnswer(q, form([[fieldName(q), 'Other']]))).toThrow()
  })

  it('reads multi choice as a list', () => {
    const q = { ...base, type: 'multi_choice' as const, options: ['A', 'B', 'C'] }
    expect(readAnswer(q, form([[fieldName(q), 'A'], [fieldName(q), 'C']]))).toEqual(['A', 'C'])
  })

  it('reads and checks a number range', () => {
    const q = { ...base, type: 'number_range' as const, validation: { min: 18, max: 99 } }
    const n = fieldName(q)
    expect(readAnswer(q, form([[`${n}_min`, '28'], [`${n}_max`, '38']]))).toEqual({ min: 28, max: 38 })
    expect(() => readAnswer(q, form([[`${n}_min`, '40'], [`${n}_max`, '30']]))).toThrow()
    expect(() => readAnswer(q, form([[`${n}_min`, '16'], [`${n}_max`, '30']]))).toThrow()
  })

  it('enforces max length on text', () => {
    const q = { ...base, validation: { max_length: 5 } }
    expect(() => readAnswer(q, form([[fieldName(q), 'too long']]))).toThrow()
  })
})

describe('collectAnswers', () => {
  it('flags missing required answers and skips empty optional ones', () => {
    const required = { ...base, id: 'r', required: true, label: 'Required one' }
    const optional = { ...base, id: 'o' }
    const { rows, errors } = collectAnswers([required, optional], form([]), 'user-1')
    expect(rows).toEqual([])
    expect(errors).toEqual(['Please answer "Required one"'])
  })
})
