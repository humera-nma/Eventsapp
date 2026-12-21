import { redirect } from 'next/navigation'
import { createClient } from './supabase/server'
import type { Profile } from './types'

export async function getSession() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { supabase, user: null, profile: null as Profile | null }
  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single()
  return { supabase, user, profile: (profile as Profile | null) ?? null }
}

export async function requireUser(next = '/') {
  const ctx = await getSession()
  if (!ctx.user || !ctx.profile) redirect(`/sign-in?next=${encodeURIComponent(next)}`)
  return { ...ctx, user: ctx.user, profile: ctx.profile }
}

export async function requireAdmin() {
  const ctx = await requireUser('/admin')
  if (ctx.profile.role !== 'admin' && ctx.profile.role !== 'owner') redirect('/')
  return ctx
}

export async function requireOwner() {
  const ctx = await requireUser('/admin')
  if (ctx.profile.role !== 'owner') redirect('/admin')
  return ctx
}

/** The four required profile basics. */
export function isProfileComplete(p: Profile | null): boolean {
  return !!(p && p.first_name && p.last_name && p.date_of_birth && p.gender)
}

/** Only allow relative in-app redirects. */
export function safeNext(next: FormDataEntryValue | string | null | undefined, fallback = '/'): string {
  const v = typeof next === 'string' ? next : ''
  return v.startsWith('/') && !v.startsWith('//') ? v : fallback
}
