'use client'

import { useActionState } from 'react'
import { FormMessages } from '@/components/FormMessages'
import { cancelBooking } from './actions'

export function CancelButton({ applicationId, label, confirmText }: { applicationId: string; label: string; confirmText: string }) {
  const [state, action, pending] = useActionState(cancelBooking, null)
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!window.confirm(confirmText)) e.preventDefault()
      }}
      className="flex flex-col gap-2"
    >
      <input type="hidden" name="application_id" value={applicationId} />
      <button className="self-start text-sm font-semibold text-accent underline" disabled={pending}>
        {pending ? 'Working…' : label}
      </button>
      <FormMessages state={state} />
    </form>
  )
}
