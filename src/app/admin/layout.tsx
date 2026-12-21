import Link from 'next/link'
import { Suspense } from 'react'
import { requireAdmin } from '@/lib/auth'
import { AdminFlash } from '@/components/AdminFlash'

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireAdmin()
  const isOwner = profile.role === 'owner'

  const links = [
    { href: '/admin', label: 'Events' },
    { href: '/admin/questions', label: 'Question builder' },
    ...(isOwner
      ? [
          { href: '/admin/refunds', label: 'Refunds' },
          { href: '/admin/marketing', label: 'Marketing list' },
          { href: '/admin/settings', label: 'Settings' },
        ]
      : []),
  ]

  return (
    <div className="flex min-h-[calc(100vh-57px)] flex-wrap">
      <nav aria-label="Admin" className="flex min-w-[200px] max-w-[232px] flex-[1_1_200px] flex-col gap-1 bg-ink px-4 py-6">
        <span className="px-3 pb-4 font-display text-lg font-bold text-white">Admin</span>
        {links.map((l) => (
          <Link key={l.href} href={l.href} className="flex min-h-10 items-center rounded-lg px-3 text-sm text-[#d6d3dc] no-underline hover:bg-white/10">
            {l.label}
          </Link>
        ))}
        <span className="mt-auto px-3 pt-6 text-xs text-[#b9b5c2]">Signed in as {profile.role}</span>
      </nav>
      <main className="flex min-w-0 flex-[999_1_560px] flex-col gap-5 px-6 py-7 md:px-8">
        <Suspense>
          <AdminFlash />
        </Suspense>
        {children}
      </main>
    </div>
  )
}
