import type { HTMLAttributes, ReactNode } from 'react'

type Props = HTMLAttributes<HTMLElement> & {
  title?: ReactNode
  subtitle?: ReactNode
  action?: ReactNode
  /** The id of the title, for aria-labelledby. */
  titleId?: string
}

/** A white, rounded panel with no outline and no shadow (spec 5.2). */
export function Panel({ title, subtitle, action, titleId, className = '', children, ...rest }: Props) {
  return (
    <section className={`min-w-0 rounded-panel bg-panel p-6 ${className}`} aria-labelledby={title ? titleId : undefined} {...rest}>
      {(title || action) && (
        <div className="mb-4 flex items-start justify-between gap-4">
          <div className="min-w-0">
            {title && (
              <h2 id={titleId} className="text-base font-semibold">
                {title}
              </h2>
            )}
            {subtitle && <div className="mt-0.5 text-[13px] text-muted">{subtitle}</div>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}
