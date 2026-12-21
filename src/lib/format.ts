import type { ApplicationStatus, EventType } from './types'

const TZ = 'Europe/London'

export function formatPence(pence: number | null | undefined): string {
  if (pence == null) return ''
  return new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' }).format(pence / 100)
}

/** Parses "35", "35.5" or "£35.00" into pence. Returns null if invalid. */
export function parsePounds(input: string): number | null {
  const cleaned = input.replace(/[£,\s]/g, '')
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null
  return Math.round(parseFloat(cleaned) * 100)
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return ''
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(iso))
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return ''
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(iso))
}

/** Age in whole years on `on` (default today) from a YYYY-MM-DD date of birth. */
export function ageFrom(dob: string | null | undefined, on: Date = new Date()): number | null {
  if (!dob) return null
  const [y, m, d] = dob.split('-').map(Number)
  let age = on.getUTCFullYear() - y
  const beforeBirthday = on.getUTCMonth() + 1 < m || (on.getUTCMonth() + 1 === m && on.getUTCDate() < d)
  if (beforeBirthday) age -= 1
  return age
}

/**
 * Converts a `datetime-local` value ("2027-01-24T19:00"), meant as UK time,
 * to a UTC ISO string. Handles GMT and BST.
 */
export function londonLocalToUtcIso(local: string): string {
  const asUtc = new Date(`${local}:00Z`)
  if (Number.isNaN(asUtc.getTime())) throw new Error(`Invalid date: ${local}`)
  const offsetName =
    new Intl.DateTimeFormat('en-GB', { timeZone: TZ, timeZoneName: 'shortOffset' })
      .formatToParts(asUtc)
      .find((p) => p.type === 'timeZoneName')?.value ?? 'GMT'
  const match = offsetName.match(/GMT([+-]\d+)?/)
  const offsetHours = match?.[1] ? parseInt(match[1], 10) : 0
  return new Date(asUtc.getTime() - offsetHours * 3_600_000).toISOString()
}

export const EVENT_TYPE_LABEL: Record<EventType, string> = {
  games: 'Games night',
  singles: 'Singles night',
  matchmaking: 'Matchmaking',
}

export const STATUS_LABEL: Record<ApplicationStatus, string> = {
  applied: 'Application received',
  waitlisted: 'Waitlisted',
  invited: 'Invited · awaiting payment',
  confirmed: 'Confirmed',
  declined: 'Not this time',
  released: 'Place released',
  withdrawn: 'Withdrawn',
  cancelled: 'Cancelled',
  attended: 'Attended',
  no_show: 'No-show',
}
