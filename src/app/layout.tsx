import type { Metadata } from 'next'
import { Inter, Space_Grotesk } from 'next/font/google'
import Link from 'next/link'
import { getSession } from '@/lib/auth'
import './globals.css'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' })
const spaceGrotesk = Space_Grotesk({ subsets: ['latin'], variable: '--font-space-grotesk' })

export const metadata: Metadata = {
  title: '[App name]',
  description: 'Games nights, singles nights and matchmaking events',
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { user, profile } = await getSession()
  const isAdmin = profile?.role === 'admin' || profile?.role === 'owner'

  return (
    <html lang="en-GB" className={`${inter.variable} ${spaceGrotesk.variable}`}>
      <body className="min-h-screen font-sans antialiased">
        <header className="border-b border-line bg-white">
          <nav aria-label="Main" className="mx-auto flex max-w-5xl flex-wrap items-center gap-4 px-5 py-3 text-sm">
            <Link href="/" className="mr-auto font-display text-lg font-bold text-ink no-underline">
              [App name]
            </Link>
            <Link href="/" className="text-ink no-underline">Events</Link>
            {user ? (
              <>
                <Link href="/my-events" className="text-ink no-underline">My events</Link>
                <Link href="/matches" className="text-ink no-underline">Matches</Link>
                <Link href="/profile" className="text-ink no-underline">Profile</Link>
                {isAdmin && <Link href="/admin" className="font-semibold no-underline">Admin</Link>}
                <form action="/auth/sign-out" method="post">
                  <button className="text-muted">Sign out</button>
                </form>
              </>
            ) : (
              <Link href="/sign-in" className="btn-dark">Sign in</Link>
            )}
          </nav>
        </header>
        {children}
      </body>
    </html>
  )
}
