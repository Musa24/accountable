import { ChevronLeft, ChevronRight } from 'lucide-react'
import { number } from '../../lib/format.ts'
import { PAGE_SIZES } from '../../lib/tableState.ts'

type Props = {
  /** Such as "Deals", for the labels screen readers hear. */
  noun: string
  page: number
  pageSize: number
  total: number
  onPage: (page: number) => void
  onPageSize: (size: number) => void
}

/** Page numbers to show: the first, the last, and two either side of the current one. */
export function pageNumbers(page: number, last: number): (number | 'gap')[] {
  const wanted = new Set([1, last, page - 2, page - 1, page, page + 1, page + 2].filter((n) => n >= 1 && n <= last))
  const sorted = [...wanted].sort((a, b) => a - b)
  const out: (number | 'gap')[] = []
  for (const n of sorted) {
    const before = out.at(-1)
    if (typeof before === 'number' && n - before === 2) out.push(n - 1)
    else if (typeof before === 'number' && n - before > 2) out.push('gap')
    out.push(n)
  }
  return out
}

const STEP = 'inline-flex h-8 min-w-8 items-center justify-center gap-1 rounded-full px-2.5 font-semibold'

/** "1–25 of 312", Previous, Next, page numbers and the page size. */
export function Pager({ noun, page, pageSize, total, onPage, onPageSize }: Props) {
  const last = Math.max(1, Math.ceil(total / pageSize))
  const first = total === 0 ? 0 : (page - 1) * pageSize + 1
  const end = Math.min(total, page * pageSize)
  const sizeId = `${noun.toLowerCase().replace(/\W+/g, '-')}-page-size`

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
      <p className="num text-[13px] text-muted" aria-live="polite">
        {number(first)}–{number(end)} of {number(total)}
      </p>
      <nav aria-label={`${noun} pages`} className="flex items-center gap-1">
        <button
          type="button"
          className={`${STEP} text-ink hover:bg-well disabled:text-edge disabled:hover:bg-transparent`}
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          <ChevronLeft size={16} aria-hidden="true" />
          Previous
        </button>
        {pageNumbers(page, last).map((n, i) =>
          n === 'gap' ? (
            <span key={`gap-${i}`} className="px-1 text-muted" aria-hidden="true">
              …
            </span>
          ) : (
            <button
              key={n}
              type="button"
              aria-label={`Page ${n}`}
              aria-current={n === page ? 'page' : undefined}
              onClick={() => onPage(n)}
              className={`${STEP} num ${n === page ? 'bg-midnight text-white' : 'text-ink hover:bg-well'}`}
            >
              {n}
            </button>
          ),
        )}
        <button
          type="button"
          className={`${STEP} text-ink hover:bg-well disabled:text-edge disabled:hover:bg-transparent`}
          disabled={page >= last}
          onClick={() => onPage(page + 1)}
        >
          Next
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </nav>
      <div className="flex items-center gap-2 text-[13px] text-muted">
        <label htmlFor={sizeId}>Rows a page</label>
        <select
          id={sizeId}
          value={pageSize}
          onChange={(event) => onPageSize(Number(event.target.value))}
          className="input w-auto py-1.5 pr-8"
        >
          {PAGE_SIZES.map((size) => (
            <option key={size} value={size}>
              {size}
            </option>
          ))}
        </select>
      </div>
    </div>
  )
}
