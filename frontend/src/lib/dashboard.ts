/** Month names and the text summaries screen readers hear for each chart (spec 4.3). */

import { format } from 'date-fns'
import type { Dashboard } from '../api/types.ts'
import { count, money } from './format.ts'

export type Month = Dashboard['months'][number]

/** '2026-11' as the first day of that month on this computer. */
export function monthDate(key: string): Date {
  const [year, month] = key.split('-').map(Number)
  return new Date(year, month - 1, 1)
}

/** "Nov" */
export const monthShort = (key: string) => format(monthDate(key), 'MMM')
/** "November" */
export const monthName = (key: string) => format(monthDate(key), 'MMMM')
/** "November 2026" */
export const monthLong = (key: string) => format(monthDate(key), 'MMMM yyyy')

/** The month before the one 'today' is in: "November". */
export function lastMonthName(today: string): string {
  const [year, month] = today.split('-').map(Number)
  return format(new Date(year, month - 2, 1), 'MMMM')
}

/** The month with the most of something, the earlier one on a tie. */
function best(months: Month[], figure: (m: Month) => number): Month {
  return months.reduce((top, m) => (figure(m) > figure(top) ? m : top))
}

export function revenueTotal(months: Month[]): number {
  return months.reduce((sum, m) => sum + m.revenue_won, 0)
}

export function revenueSummary(months: Month[]): string {
  const first = months[0]
  const now = months[months.length - 1]
  const total = revenueTotal(months)
  if (total === 0) return `No revenue won from ${monthLong(first.month)} to ${monthLong(now.month)}.`
  const top = best(months, (m) => m.revenue_won)
  return (
    `${money(total)} won from ${monthLong(first.month)} to ${monthLong(now.month)}. ` +
    `The most was ${money(top.revenue_won)}, in ${monthLong(top.month)}. ` +
    `${monthName(now.month)} so far: ${money(now.revenue_won)}.`
  )
}

export function wonLostSummary(months: Month[]): string {
  const won = months.reduce((sum, m) => sum + m.won, 0)
  const lost = months.reduce((sum, m) => sum + m.lost, 0)
  const range = `from ${monthLong(months[0].month)} to ${monthLong(months[months.length - 1].month)}`
  if (won === 0 && lost === 0) return `No deals won or lost ${range}.`
  const top = best(months, (m) => m.won)
  const most = won ? ` The most won in one month was ${top.won}, in ${monthLong(top.month)}.` : ''
  return `${count(won, 'deal')} won and ${lost} lost ${range}.${most}`
}
