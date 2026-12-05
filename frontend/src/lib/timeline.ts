/** How a timeline entry reads, and what can be done with it (spec 3.4, 3.5). */

import type { Activity, ActivityType } from '../api/types.ts'
import { STAGE_LABELS } from './stages.ts'

export type LoggedType = Exclude<ActivityType, 'stage_change'>

export const ACTIVITY_LABELS: Record<LoggedType, string> = { note: 'Note', call: 'Call', email: 'Email' }

type Entry = Pick<Activity, 'type' | 'from_stage' | 'to_stage'>

/** "Call", or for an entry the app wrote, "Moved from Proposal to Negotiation". */
export function entryLabel(entry: Entry): string {
  if (entry.type === 'stage_change') {
    const to = entry.to_stage ? STAGE_LABELS[entry.to_stage] : 'another stage'
    return entry.from_stage ? `Moved from ${STAGE_LABELS[entry.from_stage]} to ${to}` : `Moved to ${to}`
  }
  return ACTIVITY_LABELS[entry.type]
}

/** Notes, calls and emails can be edited and deleted. Stage-change entries are a record of what happened. */
export function canEdit<T extends Entry>(entry: T): entry is T & { type: LoggedType } {
  return entry.type !== 'stage_change'
}

/** A follow-up that still needs doing, and is due before today. */
export function isOverdue(entry: Pick<Activity, 'follow_up_date' | 'done'>, today: string): boolean {
  return entry.follow_up_date !== null && !entry.done && entry.follow_up_date < today
}
