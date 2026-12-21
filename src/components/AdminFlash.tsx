'use client'

import { useSearchParams } from 'next/navigation'

/** Shows the ?error= message that admin actions redirect back with. */
export function AdminFlash() {
  const error = useSearchParams().get('error')
  if (!error) return null
  return (
    <p role="alert" className="rounded-xl bg-accent-soft px-4 py-3 text-sm text-accent-dark">
      {error}
    </p>
  )
}
