/** Finding things on the pipeline board, and reading it through the API. */

import type { APIRequestContext, Locator, Page } from '@playwright/test'
import { expect } from '@playwright/test'

export type BoardCard = {
  id: number
  name: string
  stage: string
  probability: number
  close_date: string
  late: boolean
}
export type BoardColumn = {
  stage: string
  count: number
  value: number
  expected_revenue: number | null
  cards: BoardCard[]
}
export type BoardData = {
  columns: BoardColumn[]
  totals: { count: number; value: number; expected_revenue: number }
}

export async function boardData(request: APIRequestContext): Promise<BoardData> {
  const response = await request.get('/api/pipeline')
  expect(response.ok()).toBe(true)
  return (await response.json()) as BoardData
}

export function columnOf(board: BoardData, stage: string): BoardColumn {
  return board.columns.find((column) => column.stage === stage)!
}

export async function dealData(request: APIRequestContext, id: number) {
  const response = await request.get(`/api/deals/${id}`)
  expect(response.ok()).toBe(true)
  return (await response.json()) as BoardCard & { value: number }
}

/** A column's list of cards: "Proposal deals". */
export function cardList(page: Page, label: string): Locator {
  return page.getByRole('list', { name: `${label} deals` })
}

/** A card, found by the deal's name at the start of its text. */
export function card(page: Page, name: string): Locator {
  return page.locator(`[aria-roledescription="movable deal"]`).filter({ hasText: name })
}

/** The deal names in a column, top to bottom. */
export async function namesIn(page: Page, label: string): Promise<string[]> {
  return cardList(page, label).locator('[aria-roledescription="movable deal"] p:first-child').allTextContents()
}

/** A column's heading block: its count, value and expected revenue. */
export function columnHeading(page: Page, label: string): Locator {
  return page.getByRole('region', { name: label }).locator('header')
}

export function announcement(page: Page): Locator {
  return page.locator('#pipeline-announcement')
}

/**
 * Drags one card with the mouse, in small steps as a person would, onto a card
 * (its top or bottom part) or onto the empty part of a column's list.
 */
export async function drag(page: Page, from: Locator, to: Locator, where: 'above' | 'below' | 'empty') {
  await from.scrollIntoViewIfNeeded()
  const start = (await from.boundingBox())!
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2)
  await page.mouse.down()
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2 + 12, { steps: 4 })
  const box = (await to.boundingBox())!
  const y =
    where === 'above'
      ? box.y + box.height * 0.2
      : where === 'below'
        ? box.y + box.height * 0.85
        : box.y + box.height - 10
  await page.mouse.move(box.x + box.width / 2, y, { steps: 16 })
  // Once more, after the board has made room for the card.
  await page.mouse.move(box.x + box.width / 2 + 1, y, { steps: 4 })
  await page.mouse.up()
}
