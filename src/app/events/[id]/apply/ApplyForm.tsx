'use client'

import { useActionState } from 'react'
import { QuestionField } from '@/components/QuestionField'
import { FormMessages } from '@/components/FormMessages'
import type { AnswerValue, Question } from '@/lib/types'
import { submitApplication } from './actions'

interface Props {
  eventId: string
  questions: Question[]
  answers: Record<string, AnswerValue>
  needsConsent: boolean
  hasSavedAnswers: boolean
}

export function ApplyForm({ eventId, questions, answers, needsConsent, hasSavedAnswers }: Props) {
  const [state, action, pending] = useActionState(submitApplication, null)

  return (
    <form action={action} className="flex flex-col gap-5">
      <input type="hidden" name="event_id" value={eventId} />
      {hasSavedAnswers && (
        <p className="rounded-xl bg-teal-soft px-4 py-3 text-sm text-[#0f4f49]">
          We’ve filled in your answers from last time. Check them and update anything that’s changed.
        </p>
      )}
      {questions.map((q) => (
        <QuestionField key={q.id} question={q} value={answers[q.id]} />
      ))}
      {needsConsent && (
        <label className="flex items-start gap-3 rounded-xl border border-line bg-white p-4 text-sm leading-relaxed">
          <input type="checkbox" name="consent" required className="mt-0.5 size-5 shrink-0" />
          I agree that you can keep my answers marked as sensitive (such as who I’d like to meet or accessibility needs) and use them to organise events and matches.
        </label>
      )}
      <FormMessages state={state} />
      <button className="btn-primary min-h-13 text-base" disabled={pending}>
        {pending ? 'Sending…' : 'Submit application'}
      </button>
    </form>
  )
}
