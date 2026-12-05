import { type ReactNode, useEffect } from 'react'

type Props = { title: string; subtitle?: ReactNode; action?: ReactNode; children?: ReactNode }

/** The page's title and its main action, such as "Add deal". Also sets the tab's title. */
export function PageHeader({ title, subtitle, action, children }: Props) {
  usePageTitle(title)
  return (
    <header className="mb-6 flex items-end justify-between gap-6">
      <div className="min-w-0">
        <h1 className="text-[28px] leading-tight font-bold tracking-[-0.02em]">{title}</h1>
        {subtitle && <div className="mt-0.5 text-muted">{subtitle}</div>}
        {children}
      </div>
      {action && <div className="flex shrink-0 items-center gap-3">{action}</div>}
    </header>
  )
}

export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = `${title} · Accountable`
  }, [title])
}
