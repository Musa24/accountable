/**
 * The four forms: what they hold, their plain error messages, and what they send.
 * The messages match the backend's, so a form reads the same whichever side catches a mistake.
 */

import { z } from 'zod'
import type { ActivityInput, ContactInput, DealInput, OrganizationInput } from '../api/types.ts'

export const NAME_MAX = 200
/** Something@something.something, the same pattern as the backend. */
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MONEY_MAX = 1_000_000_000_000

export const MESSAGES = {
  name: 'Enter a name',
  nameLength: `Keep the name to ${NAME_MAX} characters or fewer`,
  email: 'Enter an email address, like name@company.com',
  organization: 'Choose an organization',
  value: 'Enter a whole number of dollars, 0 or more',
  probability: 'Enter a whole percent from 0 to 100',
  closeDate: 'Enter a close date',
  description: 'Enter a description',
  occurredAt: 'Enter when it happened',
} as const

/** A choice in a picker: its id, and the name it shows. */
export const option = z.object({ id: z.number(), label: z.string(), detail: z.string().nullish() })
export type Option = z.infer<typeof option>

const blankToNull = (text: string) => (text.trim() === '' ? null : text.trim())
const name = z.string().trim().min(1, { error: MESSAGES.name }).max(NAME_MAX, { error: MESSAGES.nameLength })
const optionalText = z.string().transform(blankToNull)

// Organization

export const organizationSchema = z
  .object({ name, website: optionalText, industry: optionalText, notes: optionalText })
  .transform((v): OrganizationInput => v)
export type OrganizationValues = z.input<typeof organizationSchema>

// Contact

export const STATUSES = ['lead', 'qualified', 'customer'] as const

export const contactSchema = z
  .object({
    name,
    email: z
      .string()
      .trim()
      .refine((text) => text === '' || EMAIL_PATTERN.test(text), { error: MESSAGES.email }),
    phone: optionalText,
    job_title: optionalText,
    organization: option.nullable(),
    status: z.enum(STATUSES),
  })
  .transform(
    (v): ContactInput => ({
      name: v.name,
      email: blankToNull(v.email),
      phone: v.phone,
      job_title: v.job_title,
      organization_id: v.organization?.id ?? null,
      status: v.status,
    }),
  )
export type ContactValues = z.input<typeof contactSchema>

// Deal

export const STAGES = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'] as const

/** "$12,500", "12500" and "12 500" all read as 12500. */
export function readWholeNumber(text: string): number | null {
  const plain = text.replace(/[$,\s]/g, '')
  return /^\d+$/.test(plain) ? Number(plain) : null
}

export const dealSchema = z
  .object({
    name,
    organization: option.nullable().refine((v) => v !== null, { error: MESSAGES.organization }),
    contact: option.nullable(),
    stage: z.enum(STAGES),
    value: z.string().refine(
      (text) => {
        const n = readWholeNumber(text)
        return n !== null && n <= MONEY_MAX
      },
      { error: MESSAGES.value },
    ),
    probability: z.string().refine(
      (text) => {
        const n = readWholeNumber(text.replace('%', ''))
        return n !== null && n <= 100
      },
      { error: MESSAGES.probability },
    ),
    close_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { error: MESSAGES.closeDate }),
  })
  .transform(
    (v): DealInput => ({
      name: v.name,
      organization_id: v.organization!.id,
      contact_id: v.contact?.id ?? null,
      stage: v.stage,
      value: readWholeNumber(v.value)!,
      probability: readWholeNumber(v.probability.replace('%', ''))!,
      close_date: v.close_date,
    }),
  )
export type DealValues = z.input<typeof dealSchema>

// Activity

export const ACTIVITY_TYPES = ['note', 'call', 'email'] as const

export const activitySchema = z
  .object({
    type: z.enum(ACTIVITY_TYPES),
    description: z.string().trim().min(1, { error: MESSAGES.description }),
    /** From a datetime-local input: "2026-12-05T14:30", this computer's time. */
    occurred_at: z
      .string()
      .refine((text) => text !== '' && !Number.isNaN(new Date(text).getTime()), { error: MESSAGES.occurredAt }),
    follow_up_date: z.string(),
    done: z.boolean(),
  })
  .transform(
    (v): Omit<ActivityInput, 'contact_id' | 'deal_id'> => ({
      type: v.type,
      description: v.description,
      occurred_at: new Date(v.occurred_at).toISOString(),
      follow_up_date: v.follow_up_date || null,
      done: v.follow_up_date ? v.done : false,
    }),
  )
export type ActivityValues = z.input<typeof activitySchema>

/** The backend names some fields differently from the forms. */
export const SERVER_FIELDS: Record<string, string> = { organization_id: 'organization', contact_id: 'contact' }
