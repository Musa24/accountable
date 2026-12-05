import { describe, expect, it } from 'vitest'
import { activityQuestion, contactQuestion, dealQuestion, listOf, organizationQuestion } from './deletes.ts'

describe('the examples in spec 3.8', () => {
  it('organization', () => {
    expect(organizationQuestion({ name: 'Northwind Logistics', contacts: 4, deals: 3, activities: 27 })).toBe(
      "Delete Northwind Logistics? This also deletes 4 contacts, 3 deals and 27 activities. You can't undo this.",
    )
  })

  it('contact', () => {
    expect(contactQuestion({ name: 'Ana Ruiz', activities: 6, deals: 2 })).toBe(
      "Delete Ana Ruiz? This also deletes 6 activities. 2 deals stay, with no main contact. You can't undo this.",
    )
  })

  it('deal', () => {
    expect(dealQuestion({ name: 'Annual subscription, 40 seats', activities: 5 })).toBe(
      "Delete Annual subscription, 40 seats? This also deletes 5 activities. You can't undo this.",
    )
  })

  it('activity', () => {
    expect(activityQuestion('call')).toBe("Delete this call? You can't undo this.")
    expect(activityQuestion('note')).toBe("Delete this note? You can't undo this.")
  })
})

describe('counts of zero are left out', () => {
  it('organization with some parts at zero', () => {
    expect(organizationQuestion({ name: 'Acme', contacts: 0, deals: 3, activities: 0 })).toBe(
      "Delete Acme? This also deletes 3 deals. You can't undo this.",
    )
    expect(organizationQuestion({ name: 'Acme', contacts: 2, deals: 0, activities: 9 })).toBe(
      "Delete Acme? This also deletes 2 contacts and 9 activities. You can't undo this.",
    )
  })

  it('nothing linked at all', () => {
    expect(organizationQuestion({ name: 'Acme', contacts: 0, deals: 0, activities: 0 })).toBe(
      "Delete Acme? You can't undo this.",
    )
    expect(contactQuestion({ name: 'Ana Ruiz', activities: 0, deals: 0 })).toBe("Delete Ana Ruiz? You can't undo this.")
    expect(dealQuestion({ name: 'Pilot', activities: 0 })).toBe("Delete Pilot? You can't undo this.")
  })

  it('a contact with deals but no activities', () => {
    expect(contactQuestion({ name: 'Ana Ruiz', activities: 0, deals: 2 })).toBe(
      "Delete Ana Ruiz? 2 deals stay, with no main contact. You can't undo this.",
    )
  })
})

it('uses the singular for one', () => {
  expect(organizationQuestion({ name: 'Acme', contacts: 1, deals: 1, activities: 1 })).toBe(
    "Delete Acme? This also deletes 1 contact, 1 deal and 1 activity. You can't undo this.",
  )
  expect(contactQuestion({ name: 'Ana Ruiz', activities: 1, deals: 1 })).toBe(
    "Delete Ana Ruiz? This also deletes 1 activity. 1 deal stays, with no main contact. You can't undo this.",
  )
})

it('joins a list with commas and "and"', () => {
  expect(listOf([])).toBe('')
  expect(listOf(['3 deals'])).toBe('3 deals')
  expect(listOf(['3 deals', '27 activities'])).toBe('3 deals and 27 activities')
})
