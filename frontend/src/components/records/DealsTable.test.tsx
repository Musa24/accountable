import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import type { Deal } from '../../api/types.ts'
import { type Answers, META, page, renderWithApi } from '../../test/render.tsx'
import { DealsTable } from './DealsTable.tsx'

function deal(fields: Partial<Deal> & Pick<Deal, 'id' | 'name'>): Deal {
  return {
    organization_id: 1,
    organization_name: 'Northwind Logistics',
    contact_id: null,
    contact_name: null,
    stage: 'new',
    value: 10_000,
    probability: 10,
    expected_revenue: 1_000,
    close_date: '2027-01-04',
    late: false,
    days_late: 0,
    position: 1024,
    furthest_stage: 'new',
    created_at: '2026-11-01T09:00:00Z',
    updated_at: '2026-12-05T11:00:00Z',
    ...fields,
  }
}

const ANNUAL = deal({
  id: 5,
  name: 'Annual subscription, 40 seats',
  contact_id: 7,
  contact_name: 'Ana Ruiz',
  stage: 'negotiation',
  value: 48_000,
  probability: 75,
  expected_revenue: 36_000,
  close_date: '2027-01-20',
})
const PILOT = deal({
  id: 6,
  name: 'Pilot',
  organization_id: 2,
  organization_name: 'Calder Manufacturing',
  stage: 'won',
  value: 4_000,
  probability: 100,
  expected_revenue: null,
  close_date: '2026-11-02',
})
const FLEET = deal({
  id: 8,
  name: 'Fleet tracking',
  stage: 'proposal',
  close_date: '2026-12-01',
  late: true,
  days_late: 4,
})

type Props = Parameters<typeof DealsTable>[0]

function renderTable(answers: Answers, props: Props = {}, address = '/deals') {
  return renderWithApi(
    <MemoryRouter initialEntries={[address]}>
      <DealsTable {...props} />
    </MemoryRouter>,
    answers,
  )
}

/** The query of the latest request for the list of deals. */
function lastListQuery(fetchMock: ReturnType<typeof renderWithApi>['fetchMock']): URLSearchParams {
  const urls = fetchMock.mock.calls.map(([input]) => new URL(String(input), 'http://localhost'))
  return urls.filter((url) => url.pathname === '/api/deals').at(-1)!.searchParams
}

const headings = () => screen.getAllByRole('columnheader').map((heading) => heading.textContent)
const cells = (row: HTMLElement) =>
  within(row)
    .getAllByRole('cell')
    .map((cell) => cell.textContent)
const rowFor = (name: string) => screen.getByRole('row', { name: new RegExp(name) })

describe('the Deals table', () => {
  it('lists each deal with its stage, figures and close date', async () => {
    renderTable({ '/deals': page([ANNUAL, PILOT]) })
    await screen.findByRole('table', { name: 'Deals' })
    expect(headings()).toEqual([
      'Name',
      'Organization',
      'Main contact',
      'Stage',
      'Value (USD)',
      'Probability',
      'Expected revenue (USD)',
      'Close date',
      'Actions',
    ])
    expect(cells(rowFor('Annual subscription'))).toEqual([
      'Annual subscription, 40 seats',
      'Northwind Logistics',
      'Ana Ruiz',
      'Negotiation',
      '$48,000',
      '75%',
      '$36,000',
      'Jan 20, 2027',
      '',
    ])
    // A closed deal has no expected revenue, and Pilot has no main contact.
    expect(cells(rowFor('Pilot'))).toEqual([
      'Pilot',
      'Calder Manufacturing',
      '–',
      'Won',
      '$4,000',
      '100%',
      '–',
      'Nov 2, 2026',
      '',
    ])
  })

  it('marks a late deal with the Late badge and how many days late', async () => {
    renderTable({ '/deals': page([ANNUAL, FLEET]) })
    const late = await screen.findByRole('row', { name: /Fleet tracking/ })
    expect(within(late).getByText('Late')).toBeInTheDocument()
    expect(within(late).getByText('4 days late')).toBeInTheDocument()
    expect(within(rowFor('Annual subscription')).queryByText('Late')).not.toBeInTheDocument()
  })

  it("links to the deal's, organization's and main contact's pages", async () => {
    renderTable({ '/deals': page([ANNUAL]) })
    const row = await screen.findByRole('row', { name: /Annual subscription/ })
    expect(within(row).getByRole('link', { name: 'Annual subscription, 40 seats' })).toHaveAttribute('href', '/deals/5')
    expect(within(row).getByRole('link', { name: 'Northwind Logistics' })).toHaveAttribute('href', '/organizations/1')
    expect(within(row).getByRole('link', { name: 'Ana Ruiz' })).toHaveAttribute('href', '/contacts/7')
  })

  it('filters by stage, with Open and Late first', async () => {
    const user = userEvent.setup()
    const { fetchMock } = renderTable({ '/deals': page([FLEET]) })
    const filter = screen.getByRole('combobox', { name: 'Stage' })
    expect(
      within(filter)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['All stages', 'Open', 'Late', 'New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost'])
    await screen.findByRole('table')
    expect(lastListQuery(fetchMock).get('stage')).toBeNull()

    await user.selectOptions(filter, 'Late')
    await waitFor(() => expect(lastListQuery(fetchMock).get('stage')).toBe('late'))
    expect(filter).toHaveValue('late')

    await user.selectOptions(filter, 'All stages')
    await waitFor(() => expect(lastListQuery(fetchMock).get('stage')).toBeNull())
  })

  it.each([
    ['open', 'No open deals'],
    ['late', 'No late deals'],
    ['won', 'No deals at Won'],
    ['lost', 'No deals at Lost'],
  ])('with the %s filter and nothing to show, says "%s"', async (stage, message) => {
    renderTable({ '/deals': page([]) }, { onAdd: vi.fn() }, `/deals?stage=${stage}`)
    expect(await screen.findByText(message)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add deal' })).not.toBeInTheDocument()
  })

  it('says when there are no deals yet, and offers to add one', async () => {
    const user = userEvent.setup()
    const onAdd = vi.fn()
    renderTable({ '/deals': page([]) }, { onAdd })
    expect(await screen.findByText('No deals yet')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Add deal' }))
    expect(onAdd).toHaveBeenCalledOnce()
  })
})

describe("on an organization's page", () => {
  it("lists only the organization's deals, without the Organization column or the stage filter", async () => {
    const { fetchMock } = renderTable({ '/deals': page([ANNUAL]) }, { prefix: 'deals', organizationId: 1 })
    await screen.findByRole('table', { name: 'Deals' })
    expect(lastListQuery(fetchMock).get('organization_id')).toBe('1')
    expect(headings()).not.toContain('Organization')
    expect(headings()).toContain('Main contact')
    expect(screen.queryByRole('combobox', { name: 'Stage' })).not.toBeInTheDocument()
  })

  it('keeps its search in the address apart from other tables, by its prefix', async () => {
    const { fetchMock } = renderTable(
      { '/deals': page([PILOT]) },
      { prefix: 'deals', organizationId: 2 },
      '/organizations/2?deals_q=pilot&q=other',
    )
    await screen.findByRole('table')
    expect(lastListQuery(fetchMock).get('q')).toBe('pilot')
    expect(screen.getByRole('searchbox', { name: 'Search deals' })).toHaveValue('pilot')
  })

  it('says when it has no deals yet, and offers to add one', async () => {
    const user = userEvent.setup()
    const onAdd = vi.fn()
    renderTable({ '/deals': page([]) }, { prefix: 'deals', organizationId: 1, onAdd })
    expect(await screen.findByText('No deals with this organization yet')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Add deal' }))
    expect(onAdd).toHaveBeenCalledOnce()
  })
})

describe("on a contact's page", () => {
  it('lists the deals where they are the main contact, without the Organization and Main contact columns', async () => {
    const { fetchMock } = renderTable({ '/deals': page([ANNUAL]) }, { prefix: 'deals', contactId: 7 })
    await screen.findByRole('table', { name: 'Deals' })
    expect(lastListQuery(fetchMock).get('contact_id')).toBe('7')
    expect(headings()).not.toContain('Organization')
    expect(headings()).not.toContain('Main contact')
    expect(headings()).toContain('Stage')
  })

  it('says when they are not the main contact on any deals', async () => {
    renderTable({ '/deals': page([]) }, { prefix: 'deals', contactId: 7 })
    expect(await screen.findByText('Not the main contact on any deals')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add deal' })).not.toBeInTheDocument()
  })
})

describe('row actions', () => {
  it('Edit opens the form with the deal as it is now', async () => {
    const user = userEvent.setup()
    renderTable({
      '/deals': page([ANNUAL]),
      '/deals/5': ANNUAL,
      '/meta': META,
      '/organizations': page([]),
      '/contacts': page([]),
    })
    await user.click(await screen.findByRole('button', { name: 'Edit Annual subscription, 40 seats' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit deal' })
    expect(await within(dialog).findByLabelText('Name')).toHaveValue('Annual subscription, 40 seats')
    expect(within(dialog).getByLabelText('Stage')).toHaveValue('negotiation')
  })

  it('Delete asks first, saying what else goes, then deletes the deal', async () => {
    const user = userEvent.setup()
    let remaining = [ANNUAL, PILOT]
    renderTable({
      '/deals': () => page(remaining),
      '/deals/5/delete-preview': { name: 'Annual subscription, 40 seats', activities: 5 },
      '/deals/5': () => {
        remaining = [PILOT]
        return null
      },
    })
    await user.click(await screen.findByRole('button', { name: 'Delete Annual subscription, 40 seats' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete deal' })
    expect(
      await within(dialog).findByText(
        "Delete Annual subscription, 40 seats? This also deletes 5 activities. You can't undo this.",
      ),
    ).toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(within(screen.getByRole('region', { name: /Notifications/ })).getByText('Deal deleted')).toBeInTheDocument()
    expect(screen.queryByRole('row', { name: /Annual subscription/ })).not.toBeInTheDocument()
    expect(rowFor('Pilot')).toBeInTheDocument()
  })
})
