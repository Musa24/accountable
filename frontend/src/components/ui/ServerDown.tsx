import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Button } from './Button.tsx'

/** Shown when the backend can't be reached (spec 4.9). */
export function ServerDown() {
  const client = useQueryClient()
  const [trying, setTrying] = useState(false)

  async function tryAgain() {
    setTrying(true)
    try {
      await client.refetchQueries({ predicate: (q) => q.state.status === 'error' })
    } finally {
      setTrying(false)
    }
  }

  return (
    <div role="alert" className="mx-auto mt-16 max-w-xl rounded-panel bg-panel p-8 text-center">
      <h1 className="text-xl font-semibold">Accountable's server isn't responding.</h1>
      <p className="mt-2 text-[15px] text-muted">
        Check that <code className="num rounded-md bg-well px-1.5 py-0.5 text-ink">npm run dev</code> is still running.
      </p>
      <Button className="mt-6" onClick={tryAgain} disabled={trying}>
        {trying ? 'Trying again' : 'Try again'}
      </Button>
    </div>
  )
}
