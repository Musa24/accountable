import { describe, expect, it } from 'vitest'
import type { Board, Card, StageKey } from '../api/types.ts'
import { META } from '../test/render.tsx'
import { applyMove, itemsOf, moveBetween } from './pipeline.ts'

const USUAL: Record<StageKey, number> = { new: 10, qualified: 25, proposal: 50, negotiation: 75, won: 100, lost: 0 }
const OPEN: StageKey[] = ['new', 'qualified', 'proposal', 'negotiation']

function card(id: number, stage: StageKey, value: number, closeDate = '2027-01-10', probability = USUAL[stage]): Card {
  const late = OPEN.includes(stage) && closeDate < META.today
  return {
    id,
    name: `Deal ${id}`,
    organization_id: 1,
    organization_name: 'Northwind Logistics',
    stage,
    value,
    probability,
    expected_revenue: OPEN.includes(stage) ? Math.floor((value * probability + 50) / 100) : null,
    close_date: closeDate,
    late,
    days_late: late ? 3 : 0,
    position: id * 1024,
  }
}

/** A board the way the backend builds it, so the expected figures are worked out the same way. */
function boardOf(cards: Card[]): Board {
  const columns = (['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'] as StageKey[]).map((stage) => {
    const own = cards.filter((c) => c.stage === stage)
    const open = OPEN.includes(stage)
    const weighted = own.reduce((s, c) => s + c.value * c.probability, 0)
    return {
      stage,
      label: stage,
      open,
      count: own.length,
      value: own.reduce((s, c) => s + c.value, 0),
      expected_revenue: open ? Math.floor((weighted + 50) / 100) : null,
      cards: own,
    }
  })
  const openCards = cards.filter((c) => OPEN.includes(c.stage))
  const weighted = openCards.reduce((s, c) => s + c.value * c.probability, 0)
  return {
    columns,
    totals: {
      count: openCards.length,
      value: openCards.reduce((s, c) => s + c.value, 0),
      expected_revenue: Math.floor((weighted + 50) / 100),
    },
    closed_days: 90,
  }
}

const column = (board: Board, stage: StageKey) => board.columns.find((c) => c.stage === stage)!

const START = boardOf([
  card(1, 'proposal', 57_000, '2026-12-02'),
  card(2, 'proposal', 48_000),
  card(3, 'proposal', 126_000),
  card(4, 'negotiation', 33_000),
  card(5, 'negotiation', 64_000, '2027-01-10', 80),
  card(6, 'won', 32_000, '2026-11-20'),
])

describe('applyMove', () => {
  it('moving to another open column updates both columns, using the new stage probability, and the board totals', () => {
    const after = applyMove(START, { dealId: 2, stage: 'negotiation', beforeDealId: 5 }, META)
    const moved = column(after, 'negotiation').cards.find((c) => c.id === 2)!
    expect(moved).toMatchObject({ stage: 'negotiation', probability: 75, expected_revenue: 36_000 })
    expect(column(after, 'negotiation').cards.map((c) => c.id)).toEqual([4, 2, 5])
    expect(column(after, 'proposal').cards.map((c) => c.id)).toEqual([1, 3])

    // The same figures the backend would give for the board after the move.
    const expected = boardOf([
      START.columns[2].cards[0],
      START.columns[2].cards[2],
      START.columns[3].cards[0],
      moved,
      START.columns[3].cards[1],
      START.columns[4].cards[0],
    ])
    for (const stage of ['proposal', 'negotiation'] as StageKey[]) {
      expect(column(after, stage)).toMatchObject({
        count: column(expected, stage).count,
        value: column(expected, stage).value,
        expected_revenue: column(expected, stage).expected_revenue,
      })
    }
    expect(after.totals).toEqual(expected.totals)
    expect(after.totals.value).toBe(START.totals.value)
    expect(after.totals.expected_revenue).toBe(START.totals.expected_revenue - 24_000 + 36_000)
  })

  it('moving into Won takes the deal out of the open totals, closes it today and clears Late', () => {
    const after = applyMove(START, { dealId: 1, stage: 'won', beforeDealId: null }, META)
    const moved = column(after, 'won').cards.at(-1)!
    expect(moved).toMatchObject({
      id: 1,
      stage: 'won',
      probability: 100,
      expected_revenue: null,
      close_date: META.today,
      late: false,
      days_late: 0,
    })
    expect(column(after, 'won')).toMatchObject({ count: 2, value: 89_000, expected_revenue: null })
    expect(after.totals.count).toBe(START.totals.count - 1)
    expect(after.totals.value).toBe(START.totals.value - 57_000)
    expect(after.totals.expected_revenue).toBe(START.totals.expected_revenue - 28_500)
  })

  it('moving into Lost sets probability to 0', () => {
    const after = applyMove(START, { dealId: 3, stage: 'lost', beforeDealId: null }, META)
    expect(column(after, 'lost').cards[0]).toMatchObject({
      probability: 0,
      expected_revenue: null,
      close_date: META.today,
    })
  })

  it('moving back from Won to an open stage keeps the close date and works out Late again', () => {
    const after = applyMove(START, { dealId: 6, stage: 'qualified', beforeDealId: null }, META)
    expect(column(after, 'qualified').cards[0]).toMatchObject({
      probability: 25,
      close_date: '2026-11-20',
      late: true,
      days_late: 15,
      expected_revenue: 8_000,
    })
  })

  it('moving within a column changes the order only', () => {
    const after = applyMove(START, { dealId: 3, stage: 'proposal', beforeDealId: 1 }, META)
    expect(column(after, 'proposal').cards.map((c) => c.id)).toEqual([3, 1, 2])
    expect(column(after, 'proposal').cards[0]).toBe(column(START, 'proposal').cards[2])
    expect(after.totals).toEqual(START.totals)
    // Apart from its cards' order, the column is as it was.
    const proposal = column(after, 'proposal')
    expect(proposal).toEqual({ ...column(START, 'proposal'), cards: proposal.cards })
  })

  it('leaves the board it was given alone, so rolling back restores it exactly', () => {
    const copy = structuredClone(START)
    applyMove(START, { dealId: 2, stage: 'negotiation', beforeDealId: null }, META)
    applyMove(START, { dealId: 1, stage: 'won', beforeDealId: null }, META)
    expect(START).toEqual(copy)
  })
})

describe('moveBetween', () => {
  it('names the card below the new place, or null at the bottom', () => {
    const before = itemsOf(START)
    const after = { ...before, proposal: [1, 3], negotiation: [4, 2, 5] }
    expect(moveBetween(before, after, 2)).toEqual({ dealId: 2, stage: 'negotiation', beforeDealId: 5 })
    expect(moveBetween(before, { ...before, proposal: [1, 3], won: [6, 2] }, 2)).toEqual({
      dealId: 2,
      stage: 'won',
      beforeDealId: null,
    })
  })

  it('is null when the card ends where it started', () => {
    expect(moveBetween(itemsOf(START), itemsOf(START), 2)).toBeNull()
  })
})
