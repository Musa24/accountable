import { describe, expect, it } from 'vitest'
import { type Month, lastMonthName, monthLong, monthShort, revenueSummary, wonLostSummary } from './dashboard.ts'

function months(values: Partial<Month>[]): Month[] {
  return values.map((v, i) => ({
    month: `2026-${String(i + 1).padStart(2, '0')}`,
    revenue_won: 0,
    won: 0,
    lost: 0,
    ...v,
  }))
}

describe('month names', () => {
  it('reads a month key on this computer', () => {
    expect(monthShort('2026-11')).toBe('Nov')
    expect(monthLong('2026-01')).toBe('January 2026')
  })

  it('names last month, including December of the year before in January', () => {
    expect(lastMonthName('2026-12-05')).toBe('November')
    expect(lastMonthName('2027-01-15')).toBe('December')
  })
})

describe('chart summaries', () => {
  it('sums the revenue, names the best month and this month so far', () => {
    const data = months([
      { revenue_won: 98_000 },
      ...Array(9).fill({}),
      { revenue_won: 198_500 },
      { revenue_won: 86_000 },
    ])
    expect(revenueSummary(data)).toBe(
      '$382,500 won from January 2026 to December 2026. The most was $198,500, in November 2026. December so far: $86,000.',
    )
    expect(revenueSummary(months(Array(12).fill({})))).toBe('No revenue won from January 2026 to December 2026.')
  })

  it('counts won and lost deals and names the month with the most won', () => {
    const data = months([{ won: 2 }, { won: 3, lost: 1 }, ...Array(9).fill({}), { won: 1, lost: 2 }])
    expect(wonLostSummary(data)).toBe(
      '6 deals won and 3 lost from January 2026 to December 2026. The most won in one month was 3, in February 2026.',
    )
    expect(wonLostSummary(months([{ won: 1 }, ...Array(11).fill({})]))).toBe(
      '1 deal won and 0 lost from January 2026 to December 2026. The most won in one month was 1, in January 2026.',
    )
  })

  it('names no best month when deals were lost but none won', () => {
    expect(wonLostSummary(months([{ lost: 2 }, ...Array(11).fill({})]))).toBe(
      '0 deals won and 2 lost from January 2026 to December 2026.',
    )
    expect(wonLostSummary(months(Array(12).fill({})))).toBe('No deals won or lost from January 2026 to December 2026.')
  })
})
