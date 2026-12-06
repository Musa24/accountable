import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { expect, it } from 'vitest'
import type { Dashboard } from '../../api/types.ts'
import { FigureTiles } from './FigureTiles.tsx'

const DASHBOARD: Dashboard = {
  today: '2026-12-05',
  revenue_won: { this_month: 86_000, last_month: 198_500 },
  deals_won: { this_month: 3, last_month: 7 },
  open_pipeline: { value: 412_000, count: 18, late: 3 },
  expected_revenue: 151_250,
  months: [],
  pipeline_by_stage: [],
  funnel: { rows: [], value_added: 0, value_won: 0, won_share: null },
  follow_ups: { overdue: [], due_soon: [] },
  recent: [],
}

function renderTiles(data: Dashboard) {
  render(
    <MemoryRouter>
      <FigureTiles data={data} />
    </MemoryRouter>,
  )
}

/** The tile with this label, which holds its figure and the line under it. */
const tile = (label: string) => screen.getByText(label).closest('div')

it('shows this month beside last month, the open pipeline and expected revenue', () => {
  renderTiles(DASHBOARD)
  expect(tile('Revenue won this month')).toHaveTextContent('$86,000')
  expect(tile('Revenue won this month')).toHaveTextContent('November $198,500')
  expect(tile('Deals won this month')).toHaveTextContent('3')
  expect(tile('Deals won this month')).toHaveTextContent('November 7')
  expect(tile('Open pipeline')).toHaveTextContent('$412,000')
  expect(tile('Open pipeline')).toHaveTextContent('18 deals')
  expect(tile('Expected revenue')).toHaveTextContent('$151,250')
  expect(tile('Expected revenue')).toHaveTextContent('Value times probability of close')
})

it('links the late count to the Deals table showing late deals', () => {
  renderTiles(DASHBOARD)
  // jsdom's accessible name drops the space before the screen-reader-only " deals", which browsers keep.
  const late = screen.getByRole('link', { name: /^3 late/ })
  expect(late).toHaveTextContent('3 late deals')
  expect(late).toHaveAttribute('href', '/deals?stage=late')
})

it('has no late link when nothing is late', () => {
  renderTiles({ ...DASHBOARD, open_pipeline: { value: 5_000, count: 1, late: 0 } })
  expect(tile('Open pipeline')).toHaveTextContent('1 deal')
  expect(screen.queryByRole('link')).not.toBeInTheDocument()
})

it('in January, compares with December of the year before', () => {
  renderTiles({ ...DASHBOARD, today: '2027-01-15' })
  expect(tile('Revenue won this month')).toHaveTextContent('December $198,500')
})
