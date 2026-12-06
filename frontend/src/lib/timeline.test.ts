import { describe, expect, it } from 'vitest'
import { canEdit, entryLabel, isOverdue } from './timeline.ts'

const STAGE_CHANGE = { type: 'stage_change', from_stage: 'proposal', to_stage: 'negotiation' } as const

describe('timeline entries', () => {
  it('a stage-change entry reads "Moved from Proposal to Negotiation" and cannot be edited', () => {
    expect(entryLabel(STAGE_CHANGE)).toBe('Moved from Proposal to Negotiation')
    expect(entryLabel({ ...STAGE_CHANGE, from_stage: 'negotiation', to_stage: 'won' })).toBe(
      'Moved from Negotiation to Won',
    )
    expect(canEdit(STAGE_CHANGE)).toBe(false)
  })

  it('a stage-change entry missing a stage still reads as a move', () => {
    expect(entryLabel({ ...STAGE_CHANGE, from_stage: null, to_stage: 'won' })).toBe('Moved to Won')
    expect(entryLabel({ ...STAGE_CHANGE, to_stage: null })).toBe('Moved from Proposal to another stage')
  })

  it('notes, calls and emails get their labels and can be edited', () => {
    for (const [type, label] of [
      ['note', 'Note'],
      ['call', 'Call'],
      ['email', 'Email'],
    ] as const) {
      const entry = { type, from_stage: null, to_stage: null }
      expect(entryLabel(entry)).toBe(label)
      expect(canEdit(entry)).toBe(true)
    }
  })

  it('a follow-up is overdue only before today and while not done', () => {
    const today = '2026-12-05'
    expect(isOverdue({ follow_up_date: '2026-12-04', done: false }, today)).toBe(true)
    expect(isOverdue({ follow_up_date: '2026-12-04', done: true }, today)).toBe(false)
    expect(isOverdue({ follow_up_date: '2026-12-05', done: false }, today)).toBe(false)
    expect(isOverdue({ follow_up_date: null, done: false }, today)).toBe(false)
  })
})
