/**
 * Keyboard moves on the board (spec 4.7). dnd-kit's own keyboard getter finds the
 * next place by measuring the screen, which is unreliable when each column scrolls
 * on its own. This one works on the board data instead: up and down move within a
 * column, left and right move to the same row in the next column.
 */

import type { KeyboardCoordinateGetter } from '@dnd-kit/core'
import type { StageKey } from '../../api/types.ts'
import { type Items, placeOf } from '../../lib/pipeline.ts'

export const STAGE_ORDER: StageKey[] = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost']
const ARROWS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'] as const
type Arrow = (typeof ARROWS)[number]

export function isArrow(code: string): code is Arrow {
  return (ARROWS as readonly string[]).includes(code)
}

/** Where the deal goes for an arrow key, or null at the edge of the board. */
export function keyboardMove(items: Items, id: number, arrow: Arrow): Items | null {
  const place = placeOf(items, id)
  if (!place) return null
  const column = items[place.stage]

  if (arrow === 'ArrowUp' || arrow === 'ArrowDown') {
    const to = place.index + (arrow === 'ArrowUp' ? -1 : 1)
    if (to < 0 || to >= column.length) return null
    const next = [...column]
    next.splice(place.index, 1)
    next.splice(to, 0, id)
    return { ...items, [place.stage]: next }
  }

  const stage = STAGE_ORDER[STAGE_ORDER.indexOf(place.stage) + (arrow === 'ArrowLeft' ? -1 : 1)]
  if (!stage) return null
  const target = [...items[stage]]
  target.splice(Math.min(place.index, target.length), 0, id)
  return { ...items, [place.stage]: column.filter((other) => other !== id), [stage]: target }
}

/**
 * The getter dnd-kit's KeyboardSensor calls for each key. It moves the card in the
 * data and leaves the coordinates alone: the card is drawn in its new place.
 */
export function boardKeyboardGetter(onArrow: (arrow: Arrow) => void): KeyboardCoordinateGetter {
  return (event) => {
    if (!isArrow(event.code)) return undefined
    event.preventDefault()
    onArrow(event.code)
    return undefined
  }
}
