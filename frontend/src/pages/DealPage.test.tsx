import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RouterProvider, createMemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import type { Deal } from '../api/types.ts'
import { type Answers, META, renderWithApi } from '../test/render.tsx'
import { DealPage } from './DealPage.tsx'

const SUBSCRIPTION: Deal = {
  id: 4,
  name: 'Annual subscription, 40 seats',
  organization_id: 1,
  organization_name: 'Northwind Logistics',
  contact_id: 7,
  contact_name: 'Ana Ruiz',
  stage: 'proposal',
  value: 48_000,
  probability: 50,
  expected_revenue: 24_000,
  close_date: '2027-01-10',
  late: false,
  days_late: 0,
  position: 1,
  furthest_stage: 'proposal',
  created_at: '2026-11-02T12:00:00Z',
  updated_at: '2026-12-01T10:00:00Z',
}

/** Won, so it has no expected revenue, and it has no main contact. */
const DOCK_DOORS: Deal = {
  ...SUBSCRIPTION,
  id: 5,
  name: 'Dock doors',
  contact_id: null,
  contact_name: null,
  stage: 'won',
  value: 32_000,
  probability: 100,
  expected_revenue: null,
  close_date: '2026-11-20',
  furthest_stage: 'won',
}

const COLD_STORAGE: Deal = {
  ...SUBSCRIPTION,
  id: 6,
  name: 'Cold storage sensors',
  close_date: '2026-12-01',
  late: true,
  days_late: 4,
}

const NOTHING_LOGGED = { items: [], total: 0, offset: 0, limit: 30 }

const ANSWERS: Answers = {
  '/meta': META,
  '/deals/4': SUBSCRIPTION,
  '/deals/5': DOCK_DOORS,
  '/deals/6': COLD_STORAGE,
  '/deals/4/timeline': NOTHING_LOGGED,
  '/deals/5/timeline': NOTHING_LOGGED,
  '/deals/6/timeline': NOTHING_LOGGED,
  '/deals/4/delete-preview': { name: 'Annual subscription, 40 seats', activities: 5 },
}

/** The deal page at an address, with a stand-in for the table it goes back to. */
function renderAt(address: string) {
  const router = createMemoryRouter(
    [
      { path: '/deals/:id', element: <DealPage /> },
      { path: '/deals', element: <h1>All deals</h1> },
    ],
    { initialEntries: [address] },
  )
  return renderWithApi(<RouterProvider router={router} />, ANSWERS)
}

/** The addresses the page sent a DELETE to. */
function deletesSent({ fetchMock }: ReturnType<typeof renderWithApi>) {
  const calls = fetchMock.mock.calls as unknown as [string, RequestInit | undefined][]
  return calls.filter(([, init]) => init?.method === 'DELETE').map(([address]) => address)
}

const details = () => screen.getByRole('region', { name: 'Details' })

/** The Details panel, as each label and what it shows. */
function shownDetails() {
  const labels = within(details()).getAllByRole('term')
  const values = within(details()).getAllByRole('definition')
  return Object.fromEntries(labels.map((label, i) => [label.textContent, values[i].textContent]))
}

/** A figure tile: its label, figure and the line below. */
const tile = (label: string) => screen.getByText(label).parentElement!

const heading = (name: string) => screen.findByRole('heading', { level: 1, name })

describe('the deal page', () => {
  it('shows its shape while loading, then the name, with a link to the organization', async () => {
    renderAt('/deals/4')
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument()

    expect(await heading('Annual subscription, 40 seats')).toBeInTheDocument()
    const header = screen.getByRole('banner')
    expect(within(header).getByRole('link', { name: 'Northwind Logistics' })).toHaveAttribute(
      'href',
      '/organizations/1',
    )
    expect(within(header).getByRole('button', { name: 'Change stage' })).toBeInTheDocument()
    expect(document.title).toBe('Annual subscription, 40 seats · Accountable')
  })

  it('marks its stage in the row of stages', async () => {
    renderAt('/deals/4')
    await heading('Annual subscription, 40 seats')

    const stages = screen.getByRole('list', { name: 'Stages' })
    expect(within(stages).getByText('Proposal')).toHaveAttribute('aria-current', 'step')
    expect(within(stages).getByText('Qualified')).not.toHaveAttribute('aria-current')
  })

  it('shows its value, probability, expected revenue and close date', async () => {
    renderAt('/deals/4')
    await heading('Annual subscription, 40 seats')

    expect(tile('Value (USD)')).toHaveTextContent('$48,000')
    expect(tile('Probability')).toHaveTextContent('50%')
    expect(tile('Expected revenue (USD)')).toHaveTextContent('$24,000')
    expect(tile('Expected revenue (USD)')).toHaveTextContent('Value times probability')
    expect(tile('Close date')).toHaveTextContent('Jan 10, 2027')
    expect(tile('Close date')).not.toHaveTextContent('Late')
  })

  it('lists its details, with links to the organization and main contact, and has its timeline', async () => {
    renderAt('/deals/4')
    await heading('Annual subscription, 40 seats')

    expect(shownDetails()).toEqual({
      Organization: 'Northwind Logistics',
      'Main contact': 'Ana Ruiz',
      Added: 'Nov 2, 2026',
    })
    expect(within(details()).getByRole('link', { name: 'Northwind Logistics' })).toHaveAttribute(
      'href',
      '/organizations/1',
    )
    expect(within(details()).getByRole('link', { name: 'Ana Ruiz' })).toHaveAttribute('href', '/contacts/7')
    const timeline = screen.getByRole('region', { name: 'Timeline' })
    expect(await within(timeline).findByText('Nothing logged yet.')).toBeInTheDocument()
  })

  it('a closed deal has no expected revenue, and a deal may have no main contact', async () => {
    renderAt('/deals/5')
    await heading('Dock doors')

    expect(tile('Expected revenue (USD)')).toHaveTextContent('–')
    expect(tile('Expected revenue (USD)')).toHaveTextContent('Closed deals have none')
    expect(shownDetails()['Main contact']).toBe('No main contact')
  })

  it('a late deal has the Late badge by its close date', async () => {
    renderAt('/deals/6')
    await heading('Cold storage sensors')

    expect(tile('Close date')).toHaveTextContent('Dec 1, 2026')
    expect(within(tile('Close date')).getByText('Late')).toBeInTheDocument()
    expect(tile('Close date')).toHaveTextContent('4 days late')
  })

  it('"Edit" opens the deal form with its details', async () => {
    const user = userEvent.setup()
    renderAt('/deals/4')

    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit deal' })
    expect(await within(dialog).findByLabelText('Name')).toHaveValue('Annual subscription, 40 seats')
  })

  it('"Delete" asks first, then deletes the deal and goes back to the Deals table', async () => {
    const user = userEvent.setup()
    const rendered = renderAt('/deals/4')

    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete deal' })
    expect(
      await within(dialog).findByText(
        "Delete Annual subscription, 40 seats? This also deletes 5 activities. You can't undo this.",
      ),
    ).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))

    expect(await screen.findByRole('heading', { name: 'All deals' })).toBeInTheDocument()
    expect(deletesSent(rendered)).toEqual(['/api/deals/4'])
  })
})

describe('a deal that is not there', () => {
  it('says it may have been deleted, with a way back to the dashboard', async () => {
    renderAt('/deals/99')

    expect(await heading('Deal not found')).toBeInTheDocument()
    expect(screen.getByText('This deal may have been deleted.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to the dashboard' })).toHaveAttribute('href', '/')
    await waitFor(() => expect(document.title).toBe('Deal not found · Accountable'))
  })

  it('is not found at an address that is no record id', () => {
    renderAt('/deals/new')
    expect(screen.getByRole('heading', { level: 1, name: 'Deal not found' })).toBeInTheDocument()
  })
})
