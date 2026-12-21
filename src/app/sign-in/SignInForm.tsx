'use client'

import { useActionState } from 'react'
import { sendCode, verifyCode, type SignInState } from './actions'

export function SignInForm({ next }: { next: string }) {
  const [sent, send, sending] = useActionState(sendCode, { stage: 'email' } as SignInState)
  const [checked, verify, verifying] = useActionState(verifyCode, { stage: 'code' } as SignInState)

  if (sent.stage === 'email') {
    return (
      <form action={send} className="flex flex-col gap-4">
        <input type="hidden" name="next" value={next} />
        <label className="label">
          Email
          <input type="email" name="email" autoComplete="email" required className="field font-normal" placeholder="you@example.com" />
        </label>
        {sent.error && <p role="alert" className="text-sm text-accent-dark">{sent.error}</p>}
        <button className="btn-primary" disabled={sending}>{sending ? 'Sending…' : 'Email me a code'}</button>
        <p className="text-xs text-muted">No password needed. New here? This creates your account.</p>
      </form>
    )
  }

  return (
    <form action={verify} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <input type="hidden" name="email" value={sent.email} />
      <p className="text-sm text-muted">We sent a 6-digit code to <strong className="text-ink">{sent.email}</strong>. You can also tap the link in the email.</p>
      <label className="label">
        Code
        <input name="code" inputMode="numeric" autoComplete="one-time-code" required maxLength={6} className="field font-normal tracking-[0.3em]" />
      </label>
      {checked.error && <p role="alert" className="text-sm text-accent-dark">{checked.error}</p>}
      <button className="btn-primary" disabled={verifying}>{verifying ? 'Checking…' : 'Sign in'}</button>
    </form>
  )
}
