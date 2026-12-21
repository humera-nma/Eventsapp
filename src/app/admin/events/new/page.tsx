import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import { createEvent } from '../../actions'

export default async function NewEventPage() {
  const { supabase } = await requireAdmin()
  const { data: settings } = await supabase.from('settings').select('payment_window_hours, cancellation_cutoff_hours, match_picks_window_hours').single()

  return (
    <form action={createEvent} className="flex max-w-3xl flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <Link href="/admin" className="text-sm font-semibold">← All events</Link>
          <h1 className="text-3xl font-bold">New event</h1>
        </div>
        <div className="flex gap-2">
          <button name="intent" value="draft" className="btn-secondary">Save draft</button>
          <button name="intent" value="publish" className="btn-primary">Publish</button>
        </div>
      </div>

      <section className="card flex flex-col gap-4 p-5">
        <h2 className="text-lg font-semibold">Basics</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="label">Title<input name="title" required className="field font-normal" /></label>
          <label className="label">Event type
            <select name="type" required className="field font-normal">
              <option value="matchmaking">Matchmaking</option>
              <option value="singles">Singles night</option>
              <option value="games">Games night</option>
            </select>
          </label>
          <label className="label">Starts (UK time)<input type="datetime-local" name="starts_at" required className="field font-normal" /></label>
          <label className="label">Ends (UK time)<input type="datetime-local" name="ends_at" className="field font-normal" /></label>
        </div>
        <label className="label">Description<textarea name="description" rows={3} className="field font-normal" /></label>
      </section>

      <section className="card flex flex-col gap-4 p-5">
        <h2 className="text-lg font-semibold">Venue</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="label">Area (shown to everyone)<input name="venue_area" required className="field font-normal" placeholder="e.g. Jewellery Quarter" /></label>
          <label className="label">Full address (confirmed guests only)<input name="venue_address" className="field font-normal" /></label>
        </div>
      </section>

      <section className="card flex flex-col gap-4 p-5">
        <h2 className="text-lg font-semibold">Places and who can come</h2>
        <div className="grid gap-4 sm:grid-cols-4">
          <label className="label">Capacity<input type="number" name="capacity" min={1} required className="field font-normal" /></label>
          <label className="label">Price (£)<input name="price" inputMode="decimal" required className="field font-normal" placeholder="35.00" /></label>
          <label className="label">Min age<input type="number" name="age_min" min={18} className="field font-normal" /></label>
          <label className="label">Max age<input type="number" name="age_max" min={18} className="field font-normal" /></label>
        </div>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-semibold">How people get a place</legend>
          <div className="flex flex-wrap gap-3">
            <label className="flex flex-[1_1_240px] items-start gap-3 rounded-xl border border-[#d9d5cc] p-3 text-sm has-[:checked]:border-2 has-[:checked]:border-ink">
              <input type="radio" name="admission" value="approval" defaultChecked className="mt-1" />
              <span><strong>Admin approval</strong><br />You review and invite each applicant.</span>
            </label>
            <label className="flex flex-[1_1_240px] items-start gap-3 rounded-xl border border-[#d9d5cc] p-3 text-sm has-[:checked]:border-2 has-[:checked]:border-ink">
              <input type="radio" name="admission" value="first_come" className="mt-1" />
              <span><strong>First come, first served</strong><br />Invited automatically until full, then waitlisted.</span>
            </label>
          </div>
        </fieldset>
        <label className="label max-w-xs">Applications close (optional)<input type="datetime-local" name="apply_by" className="field font-normal" /></label>
      </section>

      <section className="card flex flex-col gap-3 p-5">
        <h2 className="text-lg font-semibold">Questions and matching</h2>
        <p className="text-sm text-muted">Profile basics are always required. Pick the extra sets this event asks for.</p>
        <div className="flex flex-wrap gap-5">
          <label className="flex items-center gap-2"><input type="checkbox" name="set_matchmaking" className="size-4" /> Matchmaking questions</label>
          <label className="flex items-center gap-2"><input type="checkbox" name="set_general" className="size-4" /> General questions</label>
          <label className="flex items-center gap-2">
            <input type="checkbox" name="match_picks_enabled" className="size-4" /> Run match picks afterwards (matchmaking only, open {settings?.match_picks_window_hours ?? 72} hours)
          </label>
        </div>
        <p className="text-sm text-muted">
          Payment window ({settings?.payment_window_hours ?? 48} hours) and cancellation cut-off ({settings?.cancellation_cutoff_hours ?? 72} hours) come from Settings.
        </p>
      </section>
    </form>
  )
}
