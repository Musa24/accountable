import { Tooltip as RadixTooltip } from 'radix-ui'
import { useEffect, useRef, useState } from 'react'

export const TooltipProvider = RadixTooltip.Provider

/** The pause before a tooltip shows on hover, as the provider's delayDuration in main.tsx. */
const HOVER_DELAY_MS = 300
/** Just after one tooltip closes, the next one shows without the pause, as Radix does. */
const SKIP_DELAY_MS = 300

type Tip = { text: string; rect: DOMRect }

/**
 * One tooltip for the whole app, for every element with `data-tooltip` (icon buttons set it to
 * their label). It shows after a short pause on hover, and at once when the keyboard moves the
 * focus there. Radix still draws, places and dismisses it, anchored to an invisible box laid over
 * the element.
 *
 * A Radix tooltip on each button cost about 4 ms a row in dev mode. A table page has 50 icon
 * buttons, which pushed its rows past the 300 ms limit in spec 7.6; with one shared tooltip, a
 * page shows in about 100 ms less.
 */
export function TooltipLayer() {
  const [tip, setTip] = useState<Tip | null>(null)
  const current = useRef<HTMLElement | null>(null)
  const closedAt = useRef(0)
  const timer = useRef(0)

  function show(element: HTMLElement) {
    window.clearTimeout(timer.current)
    current.current = element
    setTip({ text: element.dataset.tooltip ?? '', rect: element.getBoundingClientRect() })
  }

  function hide() {
    window.clearTimeout(timer.current)
    if (current.current) closedAt.current = performance.now()
    current.current = null
    setTip(null)
  }

  useEffect(() => {
    const owner = (node: EventTarget | null) =>
      node instanceof Element ? node.closest<HTMLElement>('[data-tooltip]') : null

    function onPointerOver(event: PointerEvent) {
      if (event.pointerType === 'touch') return
      const element = owner(event.target)
      if (!element || element === current.current) return
      window.clearTimeout(timer.current)
      if (current.current || performance.now() - closedAt.current < SKIP_DELAY_MS) show(element)
      else timer.current = window.setTimeout(() => show(element), HOVER_DELAY_MS)
    }
    function onPointerOut(event: PointerEvent) {
      const element = owner(event.target)
      if (!element || element.contains(event.relatedTarget as Node | null)) return
      if (element === current.current) hide()
      else window.clearTimeout(timer.current)
    }
    function onFocusIn(event: FocusEvent) {
      const element = owner(event.target)
      // Only for the keyboard: a click focuses the button too, and the tooltip would be in the way.
      if (element?.matches(':focus-visible')) show(element)
      else if (current.current) hide()
    }
    function onFocusOut(event: FocusEvent) {
      if (event.target === current.current) hide()
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && current.current) hide()
    }

    const listeners = [
      ['pointerover', onPointerOver],
      ['pointerout', onPointerOut],
      ['focusin', onFocusIn],
      ['focusout', onFocusOut],
      ['keydown', onKeyDown],
      ['pointerdown', hide],
      ['scroll', hide],
    ] as const
    for (const [type, listener] of listeners) document.addEventListener(type, listener as EventListener, true)
    return () => {
      window.clearTimeout(timer.current)
      for (const [type, listener] of listeners) document.removeEventListener(type, listener as EventListener, true)
    }
  }, [])

  return (
    <RadixTooltip.Root open={tip !== null} onOpenChange={(open) => !open && hide()}>
      <RadixTooltip.Trigger asChild>
        <span
          aria-hidden="true"
          className="pointer-events-none fixed"
          style={
            tip
              ? { left: tip.rect.left, top: tip.rect.top, width: tip.rect.width, height: tip.rect.height }
              : { left: 0, top: 0 }
          }
        />
      </RadixTooltip.Trigger>
      <RadixTooltip.Portal>
        <RadixTooltip.Content
          sideOffset={6}
          className="z-50 rounded-lg bg-midnight px-2.5 py-1.5 text-[12.5px] font-medium text-white"
        >
          {tip?.text}
        </RadixTooltip.Content>
      </RadixTooltip.Portal>
    </RadixTooltip.Root>
  )
}
