import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { Deal } from '../../api/types.ts'
import { type Answers, renderWithApi } from '../../test/render.tsx'
import { ChangeStage, StageRow } from './ChangeStage.tsx'

const DEAL: Deal = {
  id: 5,
  name: 'Annual subscription, 40 seats',
  organization_id: 1,
  organization_name: 'Northwind Logistics',
  contact_id: null,
  contact_name: null,
  stage: 'negotiation',
  value: 48_000,
  probability: 75,
  expected_revenue: 36_000,
  close_date: '2027-01-20',
  late: false,
  days_late: 0,
  position: 1024,
  furthest_stage: 'negotiation',
  created_at: '2026-11-01T09:00:00Z',
  updated_at: '2026-12-05T11:00:00Z',
}

function renderMenu(answers: Answers = {}) {
  return renderWithApi(<ChangeStage deal={DEAL} />, answers)
}

const notifications = () => within(screen.getByRole('region', { name: /Notifications/ }))

describe('the Change stage menu', () => {
  it('offers every stage but the one the deal is at', async () => {
    const user = userEvent.setup()
    renderMenu()
    await user.click(screen.getByRole('button', { name: 'Change stage' }))
    const menu = await screen.findByRole('menu', { name: 'Change stage' })
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((item) => item.textContent),
    ).toEqual(['New', 'Qualified', 'Proposal', 'Won', 'Lost'])
  })

  it('sends only the new stage, so the backend applies the rules, and says where the deal went', async () => {
    const user = userEvent.setup()
    const { fetchMock } = renderMenu({ '/deals/5': { ...DEAL, stage: 'won', probability: 100 } })
    await user.click(screen.getByRole('button', { name: 'Change stage' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Won' }))

    expect(await notifications().findByText('Moved to Won')).toBeInTheDocument()
    const calls = fetchMock.mock.calls as unknown as [string, RequestInit | undefined][]
    const changes = calls.filter(([, init]) => init?.method === 'PATCH')
    expect(changes.map(([url, init]) => [url, JSON.parse(String(init?.body))])).toEqual([
      ['/api/deals/5', { stage: 'won' }],
    ])
  })

  it("says why when the deal can't be moved", async () => {
    const user = userEvent.setup()
    // No answer for /deals/5: the fake API gives a 404, as for a deal deleted in another tab.
    renderMenu()
    await user.click(screen.getByRole('button', { name: 'Change stage' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Lost' }))
    expect(await notifications().findByText('Not found')).toBeInTheDocument()
    expect(notifications().queryByText('Moved to Lost')).not.toBeInTheDocument()
  })
})

it('shows the six stages in order, marking the one the deal is at', () => {
  render(<StageRow stage="proposal" />)
  const stages = within(screen.getByRole('list', { name: 'Stages' })).getAllByRole('listitem')
  expect(stages.map((stage) => stage.textContent)).toEqual([
    'New',
    'Qualified',
    'Proposal',
    'Negotiation',
    'Won',
    'Lost',
  ])
  expect(stages.filter((stage) => stage.getAttribute('aria-current') === 'step')).toEqual([
    screen.getByText('Proposal'),
  ])
})
