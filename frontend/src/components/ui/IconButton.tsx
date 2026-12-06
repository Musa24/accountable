import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** What screen readers hear and the tooltip shows, such as "Edit Northwind Logistics". */
  label: string
  icon: ReactNode
  tone?: 'plain' | 'danger'
  ref?: Ref<HTMLButtonElement>
}

/** A 32px square button with a label for screen readers and a tooltip (spec 5.5), shown by `TooltipLayer`. */
export function IconButton({ label, icon, tone = 'plain', className = '', type, ref, ...rest }: Props) {
  const colour =
    tone === 'danger'
      ? 'text-muted hover:bg-raspberry-tint hover:text-raspberry-dark'
      : 'text-muted hover:bg-well hover:text-ink'
  return (
    <button
      ref={ref}
      type={type ?? 'button'}
      aria-label={label}
      data-tooltip={label}
      className={`inline-grid size-8 shrink-0 place-items-center rounded-full transition ${colour} ${className}`}
      {...rest}
    >
      {icon}
    </button>
  )
}
