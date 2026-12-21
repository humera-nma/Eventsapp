import { requireUser } from '@/lib/auth'

// Phase 4: post-event match picks and mutual matches.
// Tables and access rules already exist: match_picks, mutual_matches, contact_shares.
// TODO:
//  - list events where this member attended and match picks are open
//  - pick screen (other attendees' first names + optional photo)
//  - "It's a match" list from mutual_matches, with Share my details (contact_shares)
export default async function MatchesPage() {
  await requireUser('/matches')
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 px-5 py-8">
      <h1 className="text-3xl font-bold">Your matches</h1>
      <p className="card text-muted">After a matchmaking event, your mutual matches will appear here.</p>
    </main>
  )
}
