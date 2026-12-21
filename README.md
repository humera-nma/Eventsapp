# [App name]: events app starter

Mobile-friendly web app for games nights, singles nights and matchmaking events.
Members build a profile and register interest. Admins review applicants and run
the night. Owners confirm bank-transfer payments and refunds, manage settings and
export the marketing list.

Built from the MVP spec and the mockup. Stack: **Next.js 15 (App Router) +
Supabase (Postgres, Auth, Storage) + Tailwind CSS v4**, TypeScript throughout.

> Placeholders: the app name, brand colours and bank details are placeholders.
> Search the code for `[App name]` and change the tokens in `src/app/globals.css`.

---

## Getting started (local)

You need **Node 20+** and **Docker** (for the local Supabase stack).

```bash
npm install
cp .env.example .env.local

# Start Postgres, Auth, Storage and a local email inbox.
# This applies supabase/migrations and runs supabase/seed.sql.
npx supabase start
```

`supabase start` prints an **API URL** and an **anon key**. Put them in
`.env.local`, then:

```bash
npm run dev
```

Open http://localhost:3000.

- **Sign-in emails** go to the local inbox at http://127.0.0.1:54324. The email
  has a 6-digit code and a link; either works.
- **Make yourself an owner.** Sign in once, then open Supabase Studio
  (http://127.0.0.1:54323), go to SQL editor and run:

  ```sql
  update profiles set role = 'owner' where email = 'you@example.com';
  ```

  (Role changes are blocked for API users unless they're an owner. The SQL
  editor runs without a signed-in user, so this bootstrap works.)
- **Reset the database** (re-runs migrations and seed): `npm run db:reset`.
- **Generate exact DB types** (optional): `npm run db:types`, then pass the
  `Database` type to the Supabase clients in `src/lib/supabase/`.

If `supabase start` rejects `supabase/config.toml`, run `npx supabase init`,
keep the `migrations`, `templates` and `seed.sql` files, and copy the `[auth]`,
`[auth.email]`, email template and `[db.seed]` sections across.

## Deploying

1. Create a Supabase project in the **London (eu-west-2)** region.
2. `npx supabase link --project-ref <ref>` then `npx supabase db push`.
3. In the Supabase dashboard:
   - **Auth → URL configuration**: set the Site URL to your domain and add
     `https://<domain>/auth/callback` to the redirect URLs.
   - **Auth → Email templates**: paste in `supabase/templates/magic_link.html`
     and `confirmation.html`, so emails include the code.
   - **Auth → SMTP**: use your own email provider (e.g. Resend or Postmark) for
     reliable delivery.
4. Deploy to Vercel with the three env vars from `.env.example`, with
   `NEXT_PUBLIC_SITE_URL` set to your domain.

---

## What's in here

```
supabase/
  migrations/20261216000000_init.sql  Schema, access rules (RLS), triggers, RPCs, storage bucket
  seed.sql                            Starting question sets + 3 sample events
  templates/                          Sign-in emails with the 6-digit code
src/
  middleware.ts                       Session refresh; protects member and admin routes
  lib/
    supabase/{server,client,middleware}.ts
    auth.ts                           getSession, requireUser/Admin/Owner, isProfileComplete
    answers.ts                        Reads + validates builder answers from forms
    format.ts                         Money, dates (UK time), age
    csv.ts                            CSV export + email extraction for unsubscribe import
    marketing.ts                      Opted-in list with event-type tags
    types.ts                          Row types
  components/                         QuestionField, StatusBadge, EventCard, …
  app/
    page.tsx                          Events list (filter by type)
    events/[id]/                      Event page; /apply = question sets + submit
    sign-in/                          Passwordless: email → 6-digit code
    auth/callback, auth/sign-out
    profile/                          Required basics + extra profile questions + marketing opt-in
    my-events/                        Status, bank details + reference, withdraw / cancel
    matches/                          Phase 4 placeholder
    admin/
      page.tsx                        Events: publish, cancel, links to applicants / guests
      events/new/                     Create event (admission mode, question sets, match picks)
      events/[id]/applicants/         Review, filter, gender/age mix, bulk invite/waitlist/decline
      events/[id]/guests/             Owner: mark paid · release overdue · check-in · end event
      questions/                      Question builder: Profile / Matchmaking / General
      refunds/                        Owner: refunds due, mark refunded
      marketing/                      Owner: filters, CSV export, unsubscribe import
      settings/                       Owner: bank details, 48h / 72h / picks window, retention
```

### Rules the database enforces

The database applies the rules as well as the UI, so a bug or a crafted request
can't get round them.

- Members only read and write their own profile, answers and applications.
  Admins read everyone's.
- Full venue address (`event_private`) is readable only by admins and that
  event's confirmed guests.
- Applying needs the four profile basics and an 18+ date of birth. The status
  is forced to `applied`, or to `invited` / `waitlisted` for first-come events
  based on capacity.
- Only admins change applications. **Only owners** can confirm a payment, change
  paid amounts or mark a refund as refunded.
- Inviting someone sets `pay_by` from the owner's payment window (48 hours by default).
- `cancel_my_application()`: members withdraw before paying, or cancel a paid
  place up to the cut-off (72 hours by default), which sets the refund to "due".
- Locked questions keep their type and options. Changing a question's options bumps its `version`.
- Only owners change roles.
- Every change to applications, events, settings and questions is written to `audit_log`.
- Mutual matches are created automatically when two attendees pick each other.

---

## Build status against the roadmap

| Phase | Done here | Still to do |
| --- | --- | --- |
| 1. Foundations | Passwordless sign-in, profile basics, 18+ check, roles, RLS, marketing opt-in | Photo upload to the `profile-photos` bucket (bucket and policies exist); sign in with Google/Apple (later) |
| 2. Events | Create/publish/cancel events, question builder (3 sets), apply flow with saved answers + consent, applicant review | Edit an existing event; transactional emails (invite, decline, waitlist) |
| 3. Guest list | Payment references, owner mark-paid, release overdue, check-in, end event / no-shows, member cancel + refunds, marketing export/import, settings | Emails (confirmation, refund, reminders); scheduled job for payment reminders and the retention rule; auto-invite next waitlisted person |
| 4. Matching | Tables + rules for match picks, mutual matches, contact shares, AI suggestions | Match picks UI, "It's a match" + Share my details, AI suggestions (Claude API, server-side, minimised fields) |

Search the code for `TODO` to find each gap.

---

## Checking it works

### Automated (run these yourself)

```bash
npm run typecheck   # TypeScript
npm test            # Vitest: lib/format, lib/csv, lib/answers
npm run build       # production build
npm run db:reset    # migration + seed apply cleanly
```

These haven't been run yet. The code was written and reviewed, but not compiled or executed.

### Manual checks

1. Sign up with a new email. The code arrives in the local inbox, and you land on the page you started from.
2. Try a date of birth under 18. You get "You must be 18 or over".
3. Register for the matchmaking event. You're asked to complete your profile first, then the Matchmaking questions. Consent is required because of the sensitive question.
4. Register for a second matchmaking event. Your previous answers are pre-filled.
5. Register for the first-come games night. The status is "Invited · awaiting payment" straight away, with bank details and a reference.
6. As an admin who isn't an owner: invite an applicant (pay-by is set to now + 48h). Try to mark someone as paid: the button isn't shown, and the database refuses it anyway.
7. As an owner: mark paid. The member sees "Confirmed" and the full venue address.
8. As the member: cancel the confirmed place more than 72 hours out. It shows as Refund due on `/admin/refunds`. Mark it refunded.
9. Check in a guest, undo it, then end the event. Guests who weren't checked in become no-shows.
10. Question builder: add a question, archive it, and check a locked question's options can't be edited.
11. Marketing: opt in on the profile, export the CSV and check the columns. Import a CSV containing that email and check the member is opted out.
12. Signed out, `/admin` and `/my-events` redirect to sign-in. As a member, `/admin` redirects home.
