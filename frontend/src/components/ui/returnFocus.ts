import { useLayoutEffect, useRef } from 'react'

type Handover = { element: HTMLElement; taken: boolean }

/**
 * Left for a moment by a dialog that unmounts while open. An edit form shows a loading dialog
 * first, then swaps in the form's own dialog once the record is in. By then the focus was inside
 * the loading dialog, which has gone, so the form's dialog takes the opener from here.
 */
let left: Handover | null = null

/**
 * Radix gives the focus back only to its own Trigger, and our dialogs open from
 * ordinary buttons. This remembers what had the focus when the dialog opened and
 * gives it back on close (spec 6).
 */
export function useReturnFocus(open: boolean) {
  const opener = useRef<HTMLElement | null>(null)
  const passedOn = useRef<Handover | null>(null)

  useLayoutEffect(() => {
    // Runs before Radix moves the focus into the dialog.
    if (!open) return
    const active = document.activeElement
    if (active instanceof HTMLElement && active !== document.body) {
      opener.current = active
    } else if (left?.element.isConnected) {
      opener.current = left.element
      left.taken = true
    }
  }, [open])

  // Unmounting while open: closing a form dialog (the page unmounts it) or being swapped for
  // another dialog. React runs this before the next dialog's effect above, in the same commit.
  useLayoutEffect(
    () => () => {
      if (!opener.current) return
      const handover = { element: opener.current, taken: false }
      passedOn.current = handover
      left = handover
      queueMicrotask(() => {
        if (left === handover) left = null
      })
    },
    [],
  )

  return (event: Event) => {
    const target = opener.current
    opener.current = null
    // The next dialog has the opener now, and the focus: leave it there.
    if (passedOn.current?.taken) {
      event.preventDefault()
      return
    }
    if (target?.isConnected) {
      event.preventDefault()
      target.focus()
    }
  }
}
