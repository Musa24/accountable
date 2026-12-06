import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import type { Month } from '../../lib/dashboard.ts'
import { PipelineByStage } from './PipelineByStage.tsx'
import { RevenueChart } from './RevenueChart.tsx'
import { WonLostChart } from './WonLostChart.tsx'

/** Twelve months with nothing won or lost. */
const EMPTY: Month[] = Array.from({ length: 12 }, (_, i) => ({
  month: `2026-${String(i + 1).padStart(2, '0')}`,
  revenue_won: 0,
  won: 0,
  lost: 0,
}))

it('the revenue chart says when no deals were won', () => {
  render(<RevenueChart months={EMPTY} />)
  expect(screen.getByText('No deals won in the last 12 months')).toBeVisible()
})

it('the won and lost chart says when no deals were won or lost', () => {
  render(<WonLostChart months={EMPTY} />)
  expect(screen.getByText('No deals won or lost in the last 12 months')).toBeVisible()
})

it('pipeline by stage says when there are no open deals', () => {
  const stages = (['new', 'qualified', 'proposal', 'negotiation'] as const).map((stage) => ({
    stage,
    value: 0,
    count: 0,
    expected_revenue: 0,
  }))
  render(<PipelineByStage stages={stages} open={{ value: 0, count: 0, late: 0 }} />)
  expect(screen.getByText('No open deals')).toBeVisible()
})
