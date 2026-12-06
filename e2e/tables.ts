/** Reading and working the tables, shared by the end-to-end tests. */

import type { Locator, Page } from '@playwright/test'
import { expect } from '@playwright/test'

export function table(page: Page, name: string): Locator {
  return page.getByRole('table', { name, exact: true })
}

export function rows(page: Page, name: string): Locator {
  return table(page, name).locator('tbody tr')
}

export async function search(page: Page, noun: string, text: string) {
  await page.getByRole('searchbox', { name: `Search ${noun}` }).fill(text)
  // The search runs after a short pause; it's done when the address has it.
  await expect.poll(() => new URL(page.url()).searchParams.get('q') ?? '').toBe(text.trim())
}

/** The toast after saving or deleting. */
export function toast(page: Page, text: string): Locator {
  return page.getByRole('region', { name: /Notifications/ }).getByText(text, { exact: true })
}

/** The text in one column of every row on screen. */
export async function columnTexts(page: Page, tableName: string, heading: string): Promise<string[]> {
  const headings = await table(page, tableName).locator('thead th').allTextContents()
  const index = headings.findIndex((text) => text.trim() === heading)
  if (index < 0) throw new Error(`No column "${heading}" in ${headings.join(', ')}`)
  return rows(page, tableName).evaluateAll(
    (trs, i) => trs.map((tr) => (tr.children[i] as HTMLElement).innerText.trim()),
    index,
  )
}

/** "$126,000" or "100%" or "3" as a number. */
export function figure(text: string): number {
  return Number(text.replace(/[^0-9.-]/g, '') || 'NaN')
}

export function isSorted(values: number[], order: 'asc' | 'desc'): boolean {
  return values.every((value, i) => i === 0 || (order === 'asc' ? values[i - 1] <= value : values[i - 1] >= value))
}

/** Clicks a heading and waits for the rows to come back in that order. */
export async function sortBy(page: Page, tableName: string, heading: string, order: 'asc' | 'desc') {
  const th = table(page, tableName).getByRole('columnheader', { name: heading, exact: true })
  await th.getByRole('button').click()
  await expect(th).toHaveAttribute('aria-sort', order === 'asc' ? 'ascending' : 'descending')
}

export async function expectSortedNumbers(page: Page, tableName: string, heading: string, order: 'asc' | 'desc') {
  await expect
    .poll(async () =>
      isSorted(
        (await columnTexts(page, tableName, heading)).map(figure).filter((n) => !Number.isNaN(n)),
        order,
      ),
    )
    .toBe(true)
}
