import { Button } from '../ui/Button.tsx'

/** "No deals match 'acme'", with a button to clear the search. */
export function NoResults({ noun, q, onClear }: { noun: string; q: string; onClear: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
      <p className="text-[15px] text-muted">
        No {noun} match '{q}'
      </p>
      <Button variant="secondary" size="sm" onClick={onClear}>
        Clear search
      </Button>
    </div>
  )
}
