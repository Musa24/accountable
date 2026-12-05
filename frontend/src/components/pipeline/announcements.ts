/** What screen readers hear while a card moves (spec 6). */

import type { StageKey } from '../../api/types.ts'
import { type Items, placeOf } from '../../lib/pipeline.ts'
import { STAGE_LABELS } from '../../lib/stages.ts'

/** "Proposal, position 3 of 7". */
export function where(items: Items, id: number): string {
  const place = placeOf(items, id)
  if (!place) return ''
  return `${STAGE_LABELS[place.stage as StageKey]}, position ${place.index + 1} of ${place.count}`
}

export const say = {
  pickedUp: (name: string, items: Items, id: number) => `Picked up ${name}. ${where(items, id)}.`,
  moved: (items: Items, id: number) => `${where(items, id)}.`,
  dropped: (name: string, items: Items, id: number) => `Dropped ${name}. ${where(items, id)}.`,
  cancelled: (name: string, items: Items, id: number) => `Move cancelled. ${name} is back in ${where(items, id)}.`,
}

export const INSTRUCTIONS =
  'To move a deal, press Space to pick it up, use the arrow keys to move it within a column or to another column, ' +
  'then press Space to drop it, or Escape to cancel. Press Enter to open the deal.'
