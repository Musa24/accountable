import { describe, expect, it } from 'vitest'
import type { z } from 'zod'
import { activitySchema, contactSchema, dealSchema, organizationSchema } from './schemas.ts'

/** Each field's first message, as the form shows it. */
function errors(schema: z.ZodType, values: unknown): Record<string, string> {
  const result = schema.safeParse(values)
  if (result.success) return {}
  const out: Record<string, string> = {}
  for (const issue of result.error.issues) {
    const key = issue.path.join('.')
    out[key] ??= issue.message
  }
  return out
}

const NORTHWIND = { id: 1, label: 'Northwind Logistics' }

describe('organization', () => {
  it('needs a name', () => {
    expect(errors(organizationSchema, { name: '  ', website: '', industry: '', notes: '' })).toEqual({
      name: 'Enter a name',
    })
  })

  it('keeps names to 200 characters', () => {
    const long = { name: 'x'.repeat(201), website: '', industry: '', notes: '' }
    expect(errors(organizationSchema, long).name).toBe('Keep the name to 200 characters or fewer')
  })

  it('sends blank optional fields as null', () => {
    expect(organizationSchema.parse({ name: ' Northwind ', website: '', industry: 'Logistics', notes: ' ' })).toEqual({
      name: 'Northwind',
      website: null,
      industry: 'Logistics',
      notes: null,
    })
  })
})

describe('contact', () => {
  const contact = { name: 'Ana Ruiz', email: '', phone: '', job_title: '', organization: null, status: 'lead' }

  it('needs a name', () => {
    expect(errors(contactSchema, { ...contact, name: '' })).toEqual({ name: 'Enter a name' })
  })

  it('accepts .example addresses and refuses ones that are not email addresses', () => {
    expect(errors(contactSchema, { ...contact, email: 'ana.ruiz@northwind.example' })).toEqual({})
    expect(errors(contactSchema, { ...contact, email: 'ana at northwind' })).toEqual({
      email: 'Enter an email address, like name@company.com',
    })
    expect(errors(contactSchema, { ...contact, email: 'ana@northwind' }).email).toBeDefined()
  })

  it('sends the organization as its id', () => {
    expect(contactSchema.parse({ ...contact, organization: NORTHWIND })).toMatchObject({
      organization_id: 1,
      email: null,
    })
  })
})

describe('deal', () => {
  const deal = {
    name: 'Annual subscription, 40 seats',
    organization: NORTHWIND,
    contact: null,
    stage: 'new',
    value: '12500',
    probability: '10',
    close_date: '2027-01-04',
  }

  it('needs a name, an organization and a close date', () => {
    expect(errors(dealSchema, { ...deal, name: '', organization: null, close_date: '' })).toEqual({
      name: 'Enter a name',
      organization: 'Choose an organization',
      close_date: 'Enter a close date',
    })
  })

  it('takes value as a whole number of 0 or more', () => {
    const message = 'Enter a whole number of dollars, 0 or more'
    expect(errors(dealSchema, { ...deal, value: '0' })).toEqual({})
    expect(errors(dealSchema, { ...deal, value: '$12,500' })).toEqual({})
    expect(errors(dealSchema, { ...deal, value: '-5' })).toEqual({ value: message })
    expect(errors(dealSchema, { ...deal, value: '12.50' })).toEqual({ value: message })
    expect(errors(dealSchema, { ...deal, value: '' })).toEqual({ value: message })
    expect(dealSchema.parse({ ...deal, value: '$12,500' }).value).toBe(12500)
  })

  it('takes probability from 0 to 100', () => {
    const message = 'Enter a whole percent from 0 to 100'
    expect(errors(dealSchema, { ...deal, probability: '0' })).toEqual({})
    expect(errors(dealSchema, { ...deal, probability: '100' })).toEqual({})
    expect(errors(dealSchema, { ...deal, probability: '75%' })).toEqual({})
    expect(errors(dealSchema, { ...deal, probability: '101' })).toEqual({ probability: message })
    expect(errors(dealSchema, { ...deal, probability: '-1' })).toEqual({ probability: message })
    expect(errors(dealSchema, { ...deal, probability: '' })).toEqual({ probability: message })
  })

  it('sends every field', () => {
    expect(dealSchema.parse({ ...deal, contact: { id: 7, label: 'Ana Ruiz' } })).toEqual({
      name: 'Annual subscription, 40 seats',
      organization_id: 1,
      contact_id: 7,
      stage: 'new',
      value: 12500,
      probability: 10,
      close_date: '2027-01-04',
    })
  })
})

describe('activity', () => {
  const activity = {
    type: 'call',
    description: 'Talked pricing',
    occurred_at: '2026-12-05T14:30',
    follow_up_date: '',
    done: false,
  }

  it('needs a description and when it happened', () => {
    expect(errors(activitySchema, { ...activity, description: ' ', occurred_at: '' })).toEqual({
      description: 'Enter a description',
      occurred_at: 'Enter when it happened',
    })
  })

  it('sends the time with its zone, and done only with a follow-up date', () => {
    const sent = activitySchema.parse({ ...activity, done: true })
    expect(sent.occurred_at).toBe(new Date('2026-12-05T14:30').toISOString())
    expect(sent.follow_up_date).toBeNull()
    expect(sent.done).toBe(false)
    expect(activitySchema.parse({ ...activity, follow_up_date: '2026-12-10', done: true }).done).toBe(true)
  })
})
