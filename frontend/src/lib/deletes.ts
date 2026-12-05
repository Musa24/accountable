/**
 * The question a delete dialog asks (spec 3.8): it names the record and says what
 * happens to linked records, with numbers. Parts with a count of zero are left out.
 */

import type { ActivityType, ContactPreview, DealPreview, OrganizationPreview } from '../api/types.ts'
import { count } from './format.ts'

const CANT_UNDO = "You can't undo this."

/** "4 contacts, 3 deals and 27 activities". */
export function listOf(parts: string[]): string {
  if (parts.length <= 1) return parts.join('')
  return `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`
}

function alsoDeletes(parts: [number, string, string?][]): string | null {
  const named = parts.filter(([n]) => n > 0).map(([n, one, many]) => count(n, one, many))
  return named.length ? `This also deletes ${listOf(named)}.` : null
}

function sentence(name: string, ...rest: (string | null)[]): string {
  return [`Delete ${name}?`, ...rest.filter(Boolean), CANT_UNDO].join(' ')
}

export function organizationQuestion(preview: OrganizationPreview): string {
  return sentence(
    preview.name,
    alsoDeletes([
      [preview.contacts, 'contact'],
      [preview.deals, 'deal'],
      [preview.activities, 'activity', 'activities'],
    ]),
  )
}

export function contactQuestion(preview: ContactPreview): string {
  const stay =
    preview.deals > 0
      ? `${count(preview.deals, 'deal')} ${preview.deals === 1 ? 'stays' : 'stay'}, with no main contact.`
      : null
  return sentence(preview.name, alsoDeletes([[preview.activities, 'activity', 'activities']]), stay)
}

export function dealQuestion(preview: DealPreview): string {
  return sentence(preview.name, alsoDeletes([[preview.activities, 'activity', 'activities']]))
}

export function activityQuestion(type: Exclude<ActivityType, 'stage_change'>): string {
  return `Delete this ${type}? ${CANT_UNDO}`
}
