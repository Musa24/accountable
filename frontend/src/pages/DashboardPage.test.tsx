import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { keys } from '../api/hooks.ts'
import type { Dashboard } from '../api/types.ts'
import { META, renderWithApi } from '../test/render.tsx'
import { DashboardPage } from './DashboardPage.tsx'

/** A dashboard with nothing in it yet: no deals and nothing logged. */
const EMPTY: Dashboard = {
  today: '2026-12-05',
  revenue_won: { this_month: 0, last_month: 0 },
  deals_won: { this_month: 0, last_month: 0 },
  open_pipeline: { value: 0, count: 0, late: 0 },
  expected_revenue: 0,
  months: Array.from({ length: 12 }, (_, i) => ({
    month: `2026-${String(i + 1).padStart(2, '0')}`,
    revenue_won: 0,
    won: 0,
    lost: 0,
  })),
  pipeline_by_stage: (['new', 'qualified', 'proposal', 'negotiation'] as const).map((stage) => ({
    stage,
    value: 0,
    count: 0,
    expected_revenue: 0,
  })),
  funnel: {
    rows: (['new', 'qualified', 'proposal', 'negotiation', 'won'] as const).map((stage) => ({
      stage,
      count: 0,
      value: 0,
      share_of_previous: null,
    })),
    value_added: 0,
    value_won: 0,
    won_share: null,
  },
  follow_ups: { overdue: [], due_soon: [] },
  recent: [],
}

const PANELS = [
  'Sales funnel',
  'Revenue won by month',
  'Deals won and lost by month',
  'Open pipeline by stage',
  'Follow-ups',
  'Recent activity',
]

function renderDashboard(cached: Parameters<typeof renderWithApi>[2] = []) {
  return renderWithApi(
    <MemoryRouter>
      <DashboardPage />
    </MemoryRouter>,
    { '/dashboard': EMPTY, '/meta': META },
    cached,
  )
}

const loading = () => screen.queryByRole('status', { name: 'Loading' })

describe('the dashboard', () => {
  it('shows placeholder shapes while it loads, then every panel, under the title and date', async () => {
    renderDashboard()
    expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
    expect(loading()).toBeInTheDocument()

    expect(await screen.findByText('Saturday, December 5, 2026')).toBeInTheDocument()
    await waitFor(() => expect(loading()).not.toBeInTheDocument())
    for (const name of PANELS) expect(screen.getByRole('heading', { level: 2, name })).toBeInTheDocument()
    expect(document.title).toBe('Dashboard · Accountable')
  })

  it("shows today's date before the figures arrive, when the app already knows it", () => {
    renderDashboard([[keys.meta, META]])
    expect(loading()).toBeInTheDocument()
    expect(screen.getByText('Saturday, December 5, 2026')).toBeInTheDocument()
  })

  it('with nothing in it yet, says what is missing', async () => {
    renderDashboard()

    expect(await screen.findByText('No deals won in the last 12 months')).toBeInTheDocument()
    expect(screen.getByText('No deals won or lost in the last 12 months')).toBeInTheDocument()
    expect(screen.getByText('No open deals')).toBeInTheDocument()
    expect(screen.getByText('Nothing to follow up in the next 7 days.')).toBeInTheDocument()
    expect(screen.getByText('Nothing logged yet.')).toBeInTheDocument()
  })

  it('"Add deal" opens the deal form, and Cancel closes it', async () => {
    const user = userEvent.setup()
    renderDashboard()

    await user.click(screen.getByRole('button', { name: 'Add deal' }))
    const dialog = await screen.findByRole('dialog', { name: 'Add deal' })
    await user.click(await within(dialog).findByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })
})
