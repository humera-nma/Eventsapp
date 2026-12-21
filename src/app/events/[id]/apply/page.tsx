import { notFound, redirect } from 'next/navigation'
import { isProfileComplete, requireUser } from '@/lib/auth'
import type { AnswerValue, EventRow, Question, QuestionSet } from '@/lib/types'
import { ApplyForm } from './ApplyForm'

export default async function ApplyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { supabase, user, profile } = await requireUser(`/events/${id}/apply`)
  if (!isProfileComplete(profile)) redirect(`/profile?next=/events/${id}/apply`)

  const { data: event } = await supabase.from('events').select('*').eq('id', id).maybeSingle()
  if (!event) notFound()
  const ev = event as EventRow

  const { data: existing } = await supabase
    .from('applications').select('id').eq('event_id', id).eq('user_id', user.id).maybeSingle()
  if (existing) redirect('/my-events')

  const { data: sets } = await supabase.from('event_question_sets').select('question_set').eq('event_id', id)
  const setNames = (sets ?? []).map((s: { question_set: QuestionSet }) => s.question_set)
  const { data: qs } = setNames.length
    ? await supabase.from('questions').select('*').in('question_set', setNames).is('archived_at', null).order('question_set').order('sort_order')
    : { data: [] }
  const questions = (qs ?? []) as Question[]

  const { data: saved } = questions.length
    ? await supabase.from('answers').select('question_id, value').eq('user_id', user.id).in('question_id', questions.map((q) => q.id))
    : { data: [] }
  const answers: Record<string, AnswerValue> = {}
  for (const a of (saved ?? []) as { question_id: string; value: AnswerValue }[]) answers[a.question_id] = a.value

  const needsConsent = questions.some((q) => q.sensitive) && !profile.special_category_consent_at

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-5 px-5 py-8">
      <div className="flex flex-col gap-1">
        <span className="text-sm text-muted">{ev.title}</span>
        <h1 className="text-3xl font-bold">{questions.length ? 'A few questions' : 'Register interest'}</h1>
      </div>
      <ApplyForm
        eventId={id}
        questions={questions}
        answers={answers}
        needsConsent={needsConsent}
        hasSavedAnswers={Object.keys(answers).length > 0}
      />
    </main>
  )
}
