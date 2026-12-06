import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Month } from '../../lib/dashboard.ts'
import { RevenueChart } from './RevenueChart.tsx'
import { WonLostChart } from './WonLostChart.tsx'

// jsdom does no layout, so Recharts would measure its container as 0 by 0 and draw nothing.
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(600)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(255)
})

afterEach(() => {
  vi.restoreAllMocks()
})

/** January to December 2026, each month starting from `base`, with changes by month number (1 to 12). */
function year(base: Partial<Month>, changes: Record<number, Partial<Month>> = {}): Month[] {
  return Array.from({ length: 12 }, (_, i) => ({
    month: `2026-${String(i + 1).padStart(2, '0')}`,
    revenue_won: 0,
    won: 0,
    lost: 0,
    ...base,
    ...changes[i + 1],
  }))
}

/** Tabs to the chart, which shows its first month, then moves right `steps` months. */
async function showMonth(user: ReturnType<typeof userEvent.setup>, steps: number) {
  await user.tab()
  for (let i = 0; i < steps; i++) await user.keyboard('{ArrowRight}')
}

describe('revenue won by month', () => {
  // $1,000 a month, the most in April, and $12,000 so far in December.
  const MONTHS = year({ revenue_won: 1_000 }, { 4: { revenue_won: 50_000 }, 12: { revenue_won: 12_000 } })

  it('totals the 12 months and marks the best month and this month so far', () => {
    render(<RevenueChart months={MONTHS} />)
    expect(screen.getByText('in 12 months')).toHaveTextContent('$72,000 in 12 months')
    expect(screen.getByText('Last 12 months, by close date. December so far.')).toBeVisible()

    const chart = screen.getByRole('application', { name: 'Revenue won by month' })
    expect(within(chart).getByText('$50,000')).toBeInTheDocument()
    expect(within(chart).getByText('$12,000 so far')).toBeInTheDocument()
    expect(within(chart).getByText('$45K')).toBeInTheDocument()
  })

  it('is described for screen readers by its summary', () => {
    render(<RevenueChart months={MONTHS} />)
    expect(screen.getByRole('application', { name: 'Revenue won by month' })).toHaveAccessibleDescription(
      '$72,000 won from January 2026 to December 2026. The most was $50,000, in April 2026. December so far: $12,000.',
    )
  })

  it("shows each month's figure from the keyboard, and says this month's is so far", async () => {
    const user = userEvent.setup()
    render(<RevenueChart months={MONTHS} />)

    await showMonth(user, 3)
    expect(screen.getByText('April 2026')).toBeVisible()
    expect(screen.getByText('$50,000 won')).toBeVisible()

    for (let i = 0; i < 8; i++) await user.keyboard('{ArrowRight}')
    expect(screen.getByText('December 2026')).toBeVisible()
    expect(screen.getByText('$12,000 won so far')).toBeVisible()
  })

  it('leaves out the "so far" mark while nothing has been won this month', () => {
    render(
      <RevenueChart months={year({ revenue_won: 1_000 }, { 4: { revenue_won: 50_000 }, 12: { revenue_won: 0 } })} />,
    )
    const chart = screen.getByRole('application', { name: 'Revenue won by month' })
    expect(within(chart).getByText('$50,000')).toBeInTheDocument()
    expect(within(chart).queryByText(/so far/)).not.toBeInTheDocument()
  })

  it('marks only this month when nothing was won before it', () => {
    render(<RevenueChart months={year({}, { 12: { revenue_won: 8_000 } })} />)
    const chart = screen.getByRole('application', { name: 'Revenue won by month' })
    expect(within(chart).getByText('$8,000 so far')).toBeInTheDocument()
    // The axis's $0 and nothing else: no month before this one is marked as the best.
    expect(within(chart).getAllByText('$0')).toHaveLength(1)
  })
})

describe('deals won and lost by month', () => {
  // One won a month, four in April, and three lost in June.
  const MONTHS = year({ won: 1 }, { 4: { won: 4 }, 6: { won: 1, lost: 3 } })

  it('gives the totals in its key and is described for screen readers by its summary', () => {
    render(<WonLostChart months={MONTHS} />)
    expect(screen.getByText('Won')).toHaveTextContent('Won 15')
    expect(screen.getByText('Lost')).toHaveTextContent('Lost 3')
    expect(screen.getByRole('application', { name: 'Deals won and lost by month' })).toHaveAccessibleDescription(
      '15 deals won and 3 lost from January 2026 to December 2026. The most won in one month was 4, in April 2026.',
    )
  })

  it('counts lost deals below the line as positive numbers', () => {
    render(<WonLostChart months={MONTHS} />)
    const chart = screen.getByRole('application', { name: 'Deals won and lost by month' })
    expect(within(chart).queryByText(/^-/)).not.toBeInTheDocument()
    // 1 to 3 below the line, and again above it up to 4.
    expect(within(chart).getAllByText('3')).toHaveLength(2)
    expect(within(chart).getAllByText('4')).toHaveLength(1)
  })

  it("shows each month's won and lost from the keyboard", async () => {
    const user = userEvent.setup()
    render(<WonLostChart months={MONTHS} />)
    await showMonth(user, 5)
    expect(screen.getByText('June 2026')).toBeVisible()
    expect(screen.getByText('1 won')).toBeVisible()
    expect(screen.getByText('3 lost')).toBeVisible()
  })
})
