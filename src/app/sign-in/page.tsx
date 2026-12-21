import { redirect } from 'next/navigation'
import { getSession, safeNext } from '@/lib/auth'
import { SignInForm } from './SignInForm'

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams
  const target = safeNext(next)
  const { user } = await getSession()
  if (user) redirect(target)

  return (
    <main className="mx-auto flex max-w-sm flex-col gap-5 px-5 py-12">
      <h1 className="text-3xl font-bold">Sign in or sign up</h1>
      <SignInForm next={target} />
    </main>
  )
}
