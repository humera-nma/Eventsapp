'use server'

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { safeNext } from '@/lib/auth'

export interface SignInState {
  stage: 'email' | 'code'
  email?: string
  error?: string
}

/** Step 1: email a one-time code (and magic link). Creates the account if it's new. */
export async function sendCode(_prev: SignInState, form: FormData): Promise<SignInState> {
  const email = String(form.get('email') ?? '').trim().toLowerCase()
  const next = safeNext(form.get('next'))
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { stage: 'email', error: 'Please enter a valid email address' }
  }
  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      shouldCreateUser: true,
      emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/callback?next=${encodeURIComponent(next)}`,
    },
  })
  if (error) return { stage: 'email', error: error.message }
  return { stage: 'code', email }
}

/** Step 2: check the 6-digit code, then go where the member was heading. */
export async function verifyCode(prev: SignInState, form: FormData): Promise<SignInState> {
  const email = String(form.get('email') ?? prev.email ?? '')
  const token = String(form.get('code') ?? '').replace(/\s/g, '')
  const next = safeNext(form.get('next'))
  const supabase = await createClient()
  const { error } = await supabase.auth.verifyOtp({ email, token, type: 'email' })
  if (error) return { stage: 'code', email, error: 'That code didn’t work. Check it or request a new one.' }
  redirect(next)
}
