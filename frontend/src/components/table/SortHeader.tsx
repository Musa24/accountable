import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'
import type { ReactNode } from 'react'

type Props = {
  label: ReactNode
  /** false when unsorted. */
  sorted: false | 'asc' | 'desc'
  onSort?: (event: unknown) => void
  numeric?: boolean
}

/** A heading that sorts. The <th> around it carries aria-sort. */
export function SortHeader({ label, sorted, onSort, numeric = false }: Props) {
  if (!onSort) return <span className={numeric ? 'block text-right' : undefined}>{label}</span>
  const Arrow = sorted === 'asc' ? ArrowUp : sorted === 'desc' ? ArrowDown : ArrowUpDown
  return (
    <button
      type="button"
      onClick={onSort}
      className={`inline-flex items-center gap-1.5 rounded-md font-semibold hover:text-ink ${
        sorted ? 'text-ink' : ''
      } ${numeric ? 'flex-row-reverse text-right' : 'text-left'}`}
    >
      {label}
      <Arrow size={14} aria-hidden="true" className={`shrink-0 ${sorted ? 'text-ink' : 'text-edge'}`} />
    </button>
  )
}

export function ariaSort(sorted: false | 'asc' | 'desc'): 'ascending' | 'descending' | 'none' {
  return sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : 'none'
}
