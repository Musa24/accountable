import type { ReactNode } from 'react'
import { Skeleton } from '../ui/Skeleton.tsx'

/** A record's fields as label and value pairs. */
export function DetailList({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    // One column in a narrow panel; side by side when the panel runs the full width.
    <dl className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-x-6 gap-y-4">
      {items.map((item) => (
        <div key={item.label} className="grid gap-0.5">
          <dt className="text-[12.5px] font-semibold text-muted">{item.label}</dt>
          <dd className="min-w-0 text-[15px] break-words">{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** A figure in a white tile, such as "Open pipeline (USD)  $84,000". */
export function FigureTile({
  label,
  value,
  detail,
  title,
}: {
  label: string
  value: ReactNode
  detail?: ReactNode
  title?: string
}) {
  return (
    <div className="rounded-tile bg-panel px-5 py-4">
      <p className="text-[13px] font-semibold text-muted">{label}</p>
      <p className="num mt-1 text-[26px] leading-tight font-semibold" title={title}>
        {value}
      </p>
      {detail && <div className="mt-1 text-[13px] text-muted">{detail}</div>}
    </div>
  )
}

export const Empty = ({ children = '–' }: { children?: ReactNode }) => <span className="text-muted">{children}</span>

/** The record page's shape while it loads. */
export function RecordSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="grid gap-6">
      <Skeleton className="h-10 w-80" />
      <div className="grid grid-cols-3 gap-4">
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
      <Skeleton className="h-64" />
    </div>
  )
}
