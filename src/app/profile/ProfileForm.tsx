'use client'

import { useActionState } from 'react'
import { QuestionField } from '@/components/QuestionField'
import { FormMessages } from '@/components/FormMessages'
import type { AnswerValue, Profile, Question } from '@/lib/types'
import { saveProfile } from './actions'

const GENDERS = ['Woman', 'Man', 'Non-binary', 'Prefer to self-describe']

interface Props {
  profile: Profile
  questions: Question[]
  answers: Record<string, AnswerValue>
  next: string
}

export function ProfileForm({ profile, questions, answers, next }: Props) {
  const [state, action, pending] = useActionState(saveProfile, null)

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <div className="flex gap-3">
        <label className="label flex-1">
          First name
          <input name="first_name" required autoComplete="given-name" className="field font-normal" defaultValue={profile.first_name ?? ''} />
        </label>
        <label className="label flex-1">
          Last name
          <input name="last_name" required autoComplete="family-name" className="field font-normal" defaultValue={profile.last_name ?? ''} />
        </label>
      </div>
      <label className="label">
        Date of birth
        <input type="date" name="date_of_birth" required className="field font-normal" defaultValue={profile.date_of_birth ?? ''} />
        <span className="text-xs font-normal text-muted">You must be 18 or over.</span>
      </label>
      <label className="label">
        Gender
        <select name="gender" required className="field font-normal" defaultValue={profile.gender ?? ''}>
          <option value="" disabled>Select</option>
          {GENDERS.map((g) => <option key={g}>{g}</option>)}
        </select>
      </label>
      <label className="label">
        Email
        <input value={profile.email} readOnly className="field bg-[#faf8f5] font-normal text-muted" />
      </label>

      {questions.map((q) => (
        <QuestionField key={q.id} question={q} value={answers[q.id]} />
      ))}

      {/* TODO (phase 1): photo upload to the private `profile-photos` bucket, up to 3. */}

      <label className="flex items-start gap-3 text-sm leading-relaxed">
        <input type="checkbox" name="marketing_opt_in" defaultChecked={profile.marketing_opt_in} className="mt-0.5 size-5 shrink-0" />
        Email me about upcoming events (optional). You can stop these any time.
      </label>

      <FormMessages state={state} />
      <button className="btn-primary" disabled={pending}>{pending ? 'Saving…' : next ? 'Save and continue' : 'Save profile'}</button>
    </form>
  )
}
