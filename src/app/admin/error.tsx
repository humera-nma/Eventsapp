'use client'

export default function AdminError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div role="alert" className="card flex flex-col gap-3">
      <h2 className="text-lg font-semibold">That didn’t work</h2>
      <p className="text-sm text-muted">{error.message}</p>
      <button onClick={reset} className="btn-secondary self-start">Try again</button>
    </div>
  )
}
