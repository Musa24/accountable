import type { ReactNode } from 'react'

/** Says what's missing and offers the next step, such as "No contacts yet" with "Add contact". */
export function EmptyState({
  message,
  action,
  className = '',
}: {
  message: string
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={`flex flex-col items-center gap-3 rounded-panel px-6 py-10 text-center ${className}`}>
      <p className="text-[15px] text-muted">{message}</p>
      {action}
    </div>
  )
}
