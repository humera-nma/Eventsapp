import { requireOwner } from '@/lib/auth'
import type { Profile, Settings } from '@/lib/types'
import { saveSettings } from '../actions'

export default async function SettingsPage() {
  const { supabase } = await requireOwner()
  const [{ data: s }, { data: team }] = await Promise.all([
    supabase.from('settings').select('*').single(),
    supabase.from('profiles').select('id, first_name, last_name, email, role').in('role', ['admin', 'owner']).order('role'),
  ])
  const settings = s as Settings

  return (
    <form action={saveSettings} className="flex max-w-3xl flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-sm text-muted">Owners only</span>
          <h1 className="text-3xl font-bold">Settings</h1>
        </div>
        <button className="btn-primary">Save changes</button>
      </div>

      <section className="card flex flex-col gap-4 p-5">
        <h2 className="text-lg font-semibold">Payments</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="label">Account name<input name="bank_account_name" defaultValue={settings.bank_account_name ?? ''} className="field font-normal" /></label>
          <label className="label">Sort code<input name="bank_sort_code" defaultValue={settings.bank_sort_code ?? ''} className="field font-normal" placeholder="00-00-00" /></label>
          <label className="label">Account number<input name="bank_account_number" defaultValue={settings.bank_account_number ?? ''} className="field font-normal" /></label>
        </div>
        <p className="text-sm text-muted">Shown to invited members with their payment reference.</p>
        <Hours name="payment_window_hours" value={settings.payment_window_hours} before="Time to pay after an invite" after="hours" />
      </section>

      <section className="card flex flex-col gap-3 p-5">
        <h2 className="text-lg font-semibold">Cancellations and refunds</h2>
        <Hours name="cancellation_cutoff_hours" value={settings.cancellation_cutoff_hours} before="Members can cancel up to" after="hours before an event" />
        <p className="text-sm text-muted">Applies to every event. Changes affect future cancellations only.</p>
      </section>

      <section className="card flex flex-col gap-3 p-5">
        <h2 className="text-lg font-semibold">Match picks</h2>
        <Hours name="match_picks_window_hours" value={settings.match_picks_window_hours} before="Picks stay open for" after="hours after a matchmaking event" />
      </section>

      <section className="card flex flex-col gap-3 p-5">
        <h2 className="text-lg font-semibold">Data</h2>
        <Hours name="matchmaking_retention_months" value={settings.matchmaking_retention_months} before="Delete matchmaking answers" after="months after a member’s last event" />
        {/* TODO: scheduled job (Supabase cron) that applies this retention rule. */}
      </section>

      <section className="card flex flex-col gap-2 p-5">
        <h2 className="text-lg font-semibold">Team</h2>
        {((team ?? []) as Pick<Profile, 'id' | 'first_name' | 'last_name' | 'email' | 'role'>[]).map((p) => (
          <div key={p.id} className="flex items-center justify-between border-b border-[#efebe4] py-2 last:border-0">
            <span className="font-semibold">{p.first_name ?? p.email} {p.last_name ?? ''}</span>
            <span className="rounded-md bg-ink px-2 py-0.5 text-xs font-semibold text-white capitalize">{p.role}</span>
          </div>
        ))}
        <p className="text-sm text-muted">
          Admins run events and review applicants. Only owners confirm payments and refunds, export the marketing list and change these settings.
          {/* TODO: invite admin / change role (owner-only; the database already blocks non-owners from changing roles). */}
        </p>
      </section>
    </form>
  )
}

function Hours({ name, value, before, after }: { name: string; value: number; before: string; after: string }) {
  return (
    <label className="flex flex-wrap items-center gap-3 text-[15px] font-semibold">
      {before}
      <input type="number" name={name} min={0} defaultValue={value} className="field w-20 text-center font-normal" />
      <span className="font-normal">{after}</span>
    </label>
  )
}
