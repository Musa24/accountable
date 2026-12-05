/**
 * A move on the board, applied to the board data the way the backend will apply it
 * (spec 3.1 to 3.4), so the card and every total change before the save comes back.
 * Pure: the board passed in is never changed, so rolling back is putting it back.
 */

import type { Board, Card, Column, Meta, StageKey } from '../api/types.ts'

export type Move = {
  dealId: number
  stage: StageKey
  /** The card it goes above, or null for the bottom of the column. */
  beforeDealId: number | null
}

/** A deal's expected revenue, rounded to the dollar as the backend does. */
export function expectedRevenue(value: number, probability: number): number {
  return Math.floor((value * probability + 50) / 100)
}

/** Whole days from one 'YYYY-MM-DD' to another. */
export function daysBetween(from: string, to: string): number {
  const day = (text: string) => {
    const [y, m, d] = text.split('-').map(Number)
    return Date.UTC(y, m - 1, d)
  }
  return Math.round((day(to) - day(from)) / 86_400_000)
}

function withStage(card: Card, stage: StageKey, meta: Meta): Card {
  if (card.stage === stage) return card
  const info = meta.stages.find((s) => s.key === stage)!
  // Won and Lost close today; moving back to an open stage keeps the close date.
  const closeDate = info.open ? card.close_date : meta.today
  const late = info.open && closeDate < meta.today
  return {
    ...card,
    stage,
    probability: info.probability,
    close_date: closeDate,
    expected_revenue: info.open ? expectedRevenue(card.value, info.probability) : null,
    late,
    days_late: late ? daysBetween(closeDate, meta.today) : 0,
  }
}

function summarise(column: Column, cards: Card[]): Column {
  const weighted = cards.reduce((sum, card) => sum + card.value * card.probability, 0)
  return {
    ...column,
    cards,
    count: cards.length,
    value: cards.reduce((sum, card) => sum + card.value, 0),
    expected_revenue: column.open ? Math.floor((weighted + 50) / 100) : null,
  }
}

export function boardTotals(columns: Column[]): Board['totals'] {
  const open = columns.filter((column) => column.open)
  const cards = open.flatMap((column) => column.cards)
  const weighted = cards.reduce((sum, card) => sum + card.value * card.probability, 0)
  return {
    count: cards.length,
    value: cards.reduce((sum, card) => sum + card.value, 0),
    expected_revenue: Math.floor((weighted + 50) / 100),
  }
}

export function applyMove(board: Board, move: Move, meta: Meta): Board {
  const card = board.columns.flatMap((column) => column.cards).find((c) => c.id === move.dealId)
  if (!card) return board
  const moved = withStage(card, move.stage, meta)

  const columns = board.columns.map((column) => {
    const had = column.cards.some((c) => c.id === move.dealId)
    if (!had && column.stage !== move.stage) return column
    const cards = column.cards.filter((c) => c.id !== move.dealId)
    if (column.stage === move.stage) {
      const at = move.beforeDealId === null ? -1 : cards.findIndex((c) => c.id === move.beforeDealId)
      cards.splice(at < 0 ? cards.length : at, 0, moved)
    }
    return summarise(column, cards)
  })
  return { ...board, columns, totals: boardTotals(columns) }
}

/** The deal ids in each column, in order: what a drag rearranges. */
export type Items = Record<StageKey, number[]>

export function itemsOf(board: Board): Items {
  return Object.fromEntries(board.columns.map((column) => [column.stage, column.cards.map((card) => card.id)])) as Items
}

/** Where a deal is: its column and its place in it. */
export function placeOf(items: Items, id: number): { stage: StageKey; index: number; count: number } | null {
  for (const [stage, ids] of Object.entries(items) as [StageKey, number[]][]) {
    const index = ids.indexOf(id)
    if (index >= 0) return { stage, index, count: ids.length }
  }
  return null
}

/** The move that takes a deal from where it was to where it is now, or null if it hasn't moved. */
export function moveBetween(before: Items, after: Items, id: number): Move | null {
  const from = placeOf(before, id)
  const to = placeOf(after, id)
  if (!from || !to) return null
  if (from.stage === to.stage && from.index === to.index) return null
  return { dealId: id, stage: to.stage, beforeDealId: after[to.stage][to.index + 1] ?? null }
}
