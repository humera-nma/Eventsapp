import type { ActionState } from '@/lib/types'

export function FormMessages({ state }: { state: ActionState | null | undefined }) {
  if (!state) return null
  if (state.errors?.length) {
    return (
      <div role="alert" className="rounded-xl bg-accent-soft px-4 py-3 text-sm text-accent-dark">
        <ul className="list-disc pl-5">
          {state.errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      </div>
    )
  }
  if (state.message) {
    return (
      <p role="status" className={`rounded-xl px-4 py-3 text-sm ${state.ok ? 'bg-teal-soft text-[#0f4f49]' : 'bg-accent-soft text-accent-dark'}`}>
        {state.message}
      </p>
    )
  }
  return null
}
