import { STATUS_LABEL } from '@/lib/format'
import type { ApplicationStatus } from '@/lib/types'

const TONE: Record<ApplicationStatus, string> = {
  applied: 'bg-[#f1eee8] text-[#4a4652]',
  waitlisted: 'bg-amber-soft text-[#7a5300]',
  invited: 'bg-accent-soft text-accent-dark',
  confirmed: 'bg-teal-soft text-[#0f4f49]',
  attended: 'bg-teal-soft text-[#0f4f49]',
  declined: 'bg-[#f1eee8] text-[#4a4652]',
  released: 'bg-[#f1eee8] text-[#4a4652]',
  withdrawn: 'bg-[#f1eee8] text-[#4a4652]',
  cancelled: 'bg-[#f1eee8] text-[#4a4652]',
  no_show: 'bg-amber-soft text-[#7a5300]',
}

export function StatusBadge({ status }: { status: ApplicationStatus }) {
  return (
    <span className={`inline-block rounded-lg px-2.5 py-1 text-xs font-semibold ${TONE[status]}`}>
      {STATUS_LABEL[status]}
    </span>
  )
}
