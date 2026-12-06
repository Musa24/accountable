import { AlertDialog } from 'radix-ui'
import type { ReactNode } from 'react'
import { useReturnFocus } from './returnFocus.ts'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: ReactNode
  confirmLabel: string
  cancelLabel?: string
  onConfirm: () => void
  busy?: boolean
  /** Raspberry for deleting; Midnight for other questions. */
  tone?: 'danger' | 'plain'
}

/** Asks first. Cancel has the focus when it opens, and Escape closes it. */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  onConfirm,
  busy = false,
  tone = 'danger',
}: Props) {
  const returnFocus = useReturnFocus(open)
  const confirmLook = tone === 'danger' ? 'bg-raspberry-dark text-white' : 'bg-midnight text-white'
  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-50 bg-scrim" />
        <AlertDialog.Content
          onCloseAutoFocus={returnFocus}
          className="fixed top-1/2 left-1/2 z-50 w-[calc(100vw-48px)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-panel bg-raised p-7 focus:outline-none"
        >
          <AlertDialog.Title className="text-lg font-semibold">{title}</AlertDialog.Title>
          <AlertDialog.Description className="mt-2 text-[15px] text-ink">{description}</AlertDialog.Description>
          <div className="mt-6 flex justify-end gap-3">
            <AlertDialog.Cancel className="rounded-full bg-midnight-soft px-[18px] py-2.5 font-semibold text-ink hover:bg-midnight-tint">
              {cancelLabel}
            </AlertDialog.Cancel>
            <AlertDialog.Action
              className={`rounded-full px-[18px] py-2.5 font-semibold hover:brightness-95 disabled:opacity-60 ${confirmLook}`}
              disabled={busy}
              onClick={(event) => {
                // Stay open until the caller closes it, so a failed delete can say so.
                event.preventDefault()
                onConfirm()
              }}
            >
              {confirmLabel}
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
