'use server'

import { revalidatePath } from 'next/cache'
import { requireUser } from '@/lib/auth'
import type { ActionState } from '@/lib/types'

/** Withdraw (before paying) or cancel (after paying, before the cut-off). */
export async function cancelBooking(_prev: ActionState | null, form: FormData): Promise<ActionState> {
  const { supabase } = await requireUser('/my-events')
  const applicationId = String(form.get('application_id') ?? '')
  const reason = String(form.get('reason') ?? '').trim() || null
  const { error } = await supabase.rpc('cancel_my_application', {
    p_application_id: applicationId,
    p_reason: reason,
  })
  if (error) return { ok: false, message: error.message }
  revalidatePath('/my-events')
  // TODO (phase 3): send a confirmation email.
  return { ok: true, message: 'Done.' }
}
