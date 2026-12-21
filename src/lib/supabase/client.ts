import { createBrowserClient } from '@supabase/ssr'

/** Supabase client for Client Components (e.g. photo uploads, later). */
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  )
}
