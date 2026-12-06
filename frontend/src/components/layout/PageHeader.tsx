import { type ReactNode, useEffect } from 'react'

type Props = {
  title: string
  subtitle?: ReactNode
  action?: ReactNode
  /** Where the action sits beside the title: centred (mockup C), or level with the bottom of what's below the title. */
  align?: 'center' | 'end'
  children?: ReactNode
}

/** The page's title and its main action, such as "Add deal". Also sets the tab's title. */
export function PageHeader({ title, subtitle, action, align = 'center', children }: Props) {
  usePageTitle(title)
  return (
    <header className={`mb-6 flex justify-between gap-6 ${align === 'end' ? 'items-end' : 'items-center'}`}>
      <div className="min-w-0">
        <h1 className="text-[28px] leading-[1.15] font-bold tracking-[-0.02em]">{title}</h1>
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
