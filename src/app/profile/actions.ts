'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { requireUser, safeNext } from '@/lib/auth'
import { collectAnswers } from '@/lib/answers'
import type { ActionState, Question } from '@/lib/types'

export async function saveProfile(_prev: ActionState | null, form: FormData): Promise<ActionState> {
  const { supabase, user } = await requireUser('/profile')
  const first_name = String(form.get('first_name') ?? '').trim()
  const last_name = String(form.get('last_name') ?? '').trim()
  const date_of_birth = String(form.get('date_of_birth') ?? '')
  const gender = String(form.get('gender') ?? '').trim()
  const marketing_opt_in = form.get('marketing_opt_in') === 'on'

  const errors: string[] = []
  if (!first_name) errors.push('Please add your first name')
  if (!last_name) errors.push('Please add your last name')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date_of_birth)) errors.push('Please add your date of birth')
  if (!gender) errors.push('Please choose your gender')

  const { data: qs } = await supabase
    .from('questions').select('*').eq('question_set', 'profile').is('archived_at', null).order('sort_order')
  const { rows, errors: answerErrors } = collectAnswers((qs ?? []) as Question[], form, user.id)
  errors.push(...answerErrors)
  if (errors.length) return { ok: false, errors }

  const { error } = await supabase
    .from('profiles')
    .update({ first_name, last_name, date_of_birth, gender, marketing_opt_in, marketing_opt_in_source: 'profile' })
    .eq('id', user.id)
  if (error) {
    return { ok: false, errors: [error.message.includes('18') ? 'You must be 18 or over to join.' : error.message] }
  }
  if (rows.length) {
    const { error: answersError } = await supabase.from('answers').upsert(rows)
    if (answersError) return { ok: false, errors: [answersError.message] }
  }

  revalidatePath('/', 'layout')
  const next = safeNext(form.get('next'), '')
  if (next) redirect(next)
  return { ok: true, message: 'Saved' }
}
