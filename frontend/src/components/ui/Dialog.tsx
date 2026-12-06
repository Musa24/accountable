import { Dialog as RadixDialog } from 'radix-ui'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { useReturnFocus } from './returnFocus.ts'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  /** Every dialog has a description, for screen readers (and so Radix doesn't warn). */
  description: string
  children: ReactNode
  width?: string
}

const FIELD =
  'input:not([disabled]):not([type="hidden"]), textarea:not([disabled]), select:not([disabled]), button[role="combobox"]:not([disabled])'

/**
 * Starts on the first field, so you can type straight away. Radix would pick the first thing
 * you can tab to, which is the Close button above the fields. A dialog with no fields (one
 * that's still loading) keeps Radix's choice.
 */
function focusFirstField(event: Event) {
  const field = (event.currentTarget as HTMLElement | null)?.querySelector<HTMLElement>(FIELD)
  if (!field) return
  event.preventDefault()
  field.focus()
}

/** A dialog over the current page. It takes the focus, keeps it inside, and closes with Escape. */
export function Dialog({ open, onOpenChange, title, description, children, width = 'max-w-lg' }: Props) {
  const returnFocus = useReturnFocus(open)
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="fixed inset-0 z-40 bg-scrim" />
        <RadixDialog.Content
          onOpenAutoFocus={focusFirstField}
          onCloseAutoFocus={returnFocus}
          className={`fixed top-1/2 left-1/2 z-50 max-h-[calc(100vh-48px)] w-[calc(100vw-48px)] ${width} -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-panel bg-raised p-7 focus:outline-none`}
        >
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <RadixDialog.Title className="text-xl font-semibold">{title}</RadixDialog.Title>
              <RadixDialog.Description className="mt-1 text-[13px] text-muted">{description}</RadixDialog.Description>
            </div>
            <RadixDialog.Close
              aria-label="Close"
              className="inline-grid size-8 shrink-0 place-items-center rounded-full text-muted hover:bg-well hover:text-ink"
            >
              <X size={18} aria-hidden="true" />
            </RadixDialog.Close>
          </div>
          {children}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  )
}
