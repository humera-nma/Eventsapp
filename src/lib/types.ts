// Hand-written row types. Once the database is running you can generate exact
// types with `npm run db:types` and switch the Supabase clients over to them.

export type UserRole = 'member' | 'admin' | 'owner'
export type EventType = 'games' | 'singles' | 'matchmaking'
export type EventStatus = 'draft' | 'published' | 'closed' | 'cancelled'
export type AdmissionMode = 'approval' | 'first_come'
export type QuestionSet = 'profile' | 'matchmaking' | 'general'
export type QuestionType =
  | 'short_text'
  | 'long_text'
  | 'single_choice'
  | 'multi_choice'
  | 'scale'
  | 'number'
  | 'number_range'
  | 'date'
  | 'yes_no'
export type ApplicationStatus =
  | 'applied'
  | 'waitlisted'
  | 'invited'
  | 'confirmed'
  | 'declined'
  | 'released'
  | 'withdrawn'
  | 'cancelled'
  | 'attended'
  | 'no_show'
export type RefundStatus = 'none' | 'due' | 'refunded' | 'declined'

export interface Profile {
  id: string
  email: string
  first_name: string | null
  last_name: string | null
  date_of_birth: string | null
  gender: string | null
  photos: string[]
  role: UserRole
  marketing_opt_in: boolean
  marketing_opt_in_at: string | null
  marketing_opt_out_at: string | null
  special_category_consent_at: string | null
  blocked_at: string | null
  created_at: string
}

export interface EventRow {
  id: string
  title: string
  type: EventType
  description: string | null
  starts_at: string
  ends_at: string | null
  venue_area: string
  capacity: number
  price_pence: number
  age_min: number | null
  age_max: number | null
  admission: AdmissionMode
  apply_by: string | null
  status: EventStatus
  match_picks_enabled: boolean
  match_picks_close_at: string | null
  cancelled_reason: string | null
}

export interface Question {
  id: string
  key: string
  question_set: QuestionSet
  label: string
  help_text: string | null
  type: QuestionType
  options: string[]
  validation: { min?: number; max?: number; max_length?: number }
  required: boolean
  sensitive: boolean
  ai_usable: boolean
  locked: boolean
  sort_order: number
  version: number
  archived_at: string | null
}

export type AnswerValue = string | number | boolean | string[] | { min: number; max: number }

export interface Application {
  id: string
  event_id: string
  user_id: string
  status: ApplicationStatus
  payment_reference: string
  amount_due_pence: number
  invited_at: string | null
  pay_by: string | null
  paid_confirmed_at: string | null
  paid_amount_pence: number | null
  paid_on: string | null
  checked_in_at: string | null
  cancelled_at: string | null
  refund_status: RefundStatus
  refund_amount_pence: number | null
  refunded_at: string | null
  created_at: string
}

export interface Settings {
  payment_window_hours: number
  cancellation_cutoff_hours: number
  match_picks_window_hours: number
  matchmaking_retention_months: number
  bank_account_name: string | null
  bank_sort_code: string | null
  bank_account_number: string | null
}

/** Shape returned by `select('*, events(*)')` / `select('*, profiles(*)')`. */
export type ApplicationWithEvent = Application & { events: EventRow }
export type ApplicationWithProfile = Application & { profiles: Profile }

export interface ActionState {
  ok: boolean
  message?: string
  errors?: string[]
}
