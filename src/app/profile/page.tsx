import { requireUser, safeNext } from '@/lib/auth'
import type { AnswerValue, Question } from '@/lib/types'
import { ProfileForm } from './ProfileForm'

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams
  const { supabase, user, profile } = await requireUser('/profile')

  const { data: qs } = await supabase
    .from('questions').select('*').eq('question_set', 'profile').is('archived_at', null).order('sort_order')
  const questions = (qs ?? []) as Question[]
  const { data: saved } = await supabase.from('answers').select('question_id, value').eq('user_id', user.id)
  const answers: Record<string, AnswerValue> = {}
  for (const a of (saved ?? []) as { question_id: string; value: AnswerValue }[]) answers[a.question_id] = a.value

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-5 px-5 py-8">
      <h1 className="text-3xl font-bold">Your profile</h1>
      {next && <p className="text-sm text-muted">Complete your profile to register for events.</p>}
      <ProfileForm profile={profile} questions={questions} answers={answers} next={safeNext(next, '')} />
    </main>
  )
}
