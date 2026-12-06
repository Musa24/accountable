import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RouterProvider, createMemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import type { Contact, Deal, Organization } from '../api/types.ts'
import { type Answers, META, page, renderWithApi } from '../test/render.tsx'
import { OrganizationPage } from './OrganizationPage.tsx'

const NORTHWIND: Organization = {
  id: 1,
  name: 'Northwind Logistics',
  website: 'https://northwind.example',
  industry: 'Logistics',
  contact_count: 1,
  open_deal_count: 3,
  open_pipeline: 84_000,
  notes: 'Renewal is due in March.',
  expected_revenue: 40_500,
  won_to_date: 32_000,
  created_at: '2026-09-01T09:00:00Z',
  updated_at: '2026-12-01T09:00:00Z',
}

const CALDER: Organization = {
  ...NORTHWIND,
  id: 2,
  name: 'Calder Manufacturing',
  website: null,
  industry: null,
  notes: null,
  contact_count: 0,
  open_deal_count: 0,
  open_pipeline: 0,
  expected_revenue: 0,
  won_to_date: 0,
}

const ANA: Contact = {
  id: 7,
  name: 'Ana Ruiz',
  email: 'ana@northwind.example',
  phone: '+1 555 0100',
  job_title: 'Head of Operations',
  organization_id: 1,
  organization_name: 'Northwind Logistics',
  status: 'customer',
  created_at: '2026-10-01T09:00:00Z',
  updated_at: '2026-12-01T09:00:00Z',
}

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
  created_at: '2026-11-02T10:00:00Z',
  updated_at: '2026-12-01T10:00:00Z',
}

/** Northwind has Ana and one deal; Calder has neither. */
const atNorthwind = <T,>(url: URL, items: T[]) => (url.searchParams.get('organization_id') === '1' ? items : [])

const ANSWERS: Answers = {
  '/meta': META,
  '/industries': ['Logistics'],
  '/organizations/1': NORTHWIND,
  '/organizations/2': CALDER,
  '/contacts': (url: URL) => {
    const items = atNorthwind(url, [ANA])
    return { ...page(items), counts: { all: items.length, lead: 0, qualified: 0, customer: items.length } }
  },
  '/deals': (url: URL) => page(atNorthwind(url, [SUBSCRIPTION])),
  '/organizations/1/delete-preview': { name: 'Northwind Logistics', contacts: 1, deals: 1, activities: 27 },
}

/** The organization page at an address, with a stand-in for the table it goes back to. */
function renderAt(address: string) {
  const router = createMemoryRouter(
    [
      { path: '/organizations/:id', element: <OrganizationPage /> },
      { path: '/organizations', element: <h1>All organizations</h1> },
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

describe('the organization page', () => {
  it('shows its shape while loading, then the name and industry', async () => {
    renderAt('/organizations/1')
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument()

    expect(await screen.findByRole('heading', { level: 1, name: 'Northwind Logistics' })).toBeInTheDocument()
    expect(screen.getByRole('banner')).toHaveTextContent('Logistics')
    expect(document.title).toBe('Northwind Logistics · Accountable')
  })

  it('lists its details, with the website opening in a new tab', async () => {
    renderAt('/organizations/1')
    await screen.findByRole('heading', { level: 1, name: 'Northwind Logistics' })

    expect(shownDetails()).toEqual({
      Website: 'northwind.example',
      Industry: 'Logistics',
      Notes: 'Renewal is due in March.',
    })
    const website = within(details()).getByRole('link', { name: 'northwind.example' })
    expect(website).toHaveAttribute('href', 'https://northwind.example')
    expect(website).toHaveAttribute('target', '_blank')
  })

  it('shows its open pipeline, expected revenue and value won to date', async () => {
    renderAt('/organizations/1')
    await screen.findByRole('heading', { level: 1, name: 'Northwind Logistics' })

    expect(tile('Open pipeline (USD)')).toHaveTextContent('$84,000')
    expect(tile('Open pipeline (USD)')).toHaveTextContent('3 open deals')
    expect(tile('Expected revenue (USD)')).toHaveTextContent('$40,500')
    expect(tile('Won to date (USD)')).toHaveTextContent('$32,000')
  })

  it('lists its contacts and its deals', async () => {
    renderAt('/organizations/1')

    const contacts = await screen.findByRole('region', { name: 'Contacts' })
    expect(await within(contacts).findByRole('link', { name: 'Ana Ruiz' })).toHaveAttribute('href', '/contacts/7')
    const deals = screen.getByRole('region', { name: 'Deals' })
    expect(await within(deals).findByRole('link', { name: 'Annual subscription, 40 seats' })).toHaveAttribute(
      'href',
      '/deals/4',
    )
  })

  it('says what an organization is missing', async () => {
    renderAt('/organizations/2')
    await screen.findByRole('heading', { level: 1, name: 'Calder Manufacturing' })

    expect(shownDetails()).toEqual({ Website: '–', Industry: '–', Notes: '–' })
    expect(tile('Open pipeline (USD)')).toHaveTextContent('0 open deals')
    expect(await screen.findByText('No contacts at this organization yet')).toBeInTheDocument()
    expect(await screen.findByText('No deals with this organization yet')).toBeInTheDocument()
  })

  it('with no contacts or deals yet, the empty tables offer to add them too, at this organization', async () => {
    const user = userEvent.setup()
    renderAt('/organizations/2')
    await screen.findByText('No contacts at this organization yet')

    const offers = [
      { panel: 'Contacts', button: 'Add contact', field: 'Organization (optional)' },
      { panel: 'Deals', button: 'Add deal', field: 'Organization' },
    ]
    for (const { panel, button, field } of offers) {
      const buttons = await within(screen.getByRole('region', { name: panel })).findAllByRole('button', {
        name: button,
      })
      expect(buttons).toHaveLength(2)
      for (const each of buttons) {
        await user.click(each)
        const dialog = await screen.findByRole('dialog', { name: button })
        expect(await within(dialog).findByLabelText(field)).toHaveTextContent('Calder Manufacturing')
        await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      }
    }
  })

  it('"Add contact" opens the contact form at this organization', async () => {
    const user = userEvent.setup()
    renderAt('/organizations/1')

    await user.click(await screen.findByRole('button', { name: 'Add contact' }))
    const dialog = await screen.findByRole('dialog', { name: 'Add contact' })
    expect(within(dialog).getByLabelText('Organization (optional)')).toHaveTextContent('Northwind Logistics')
  })

  it('"Add deal" opens the deal form at this organization', async () => {
    const user = userEvent.setup()
    renderAt('/organizations/1')

    await user.click(await screen.findByRole('button', { name: 'Add deal' }))
    const dialog = await screen.findByRole('dialog', { name: 'Add deal' })
    expect(await within(dialog).findByLabelText('Organization')).toHaveTextContent('Northwind Logistics')
  })

  it('"Edit" opens the organization form with its details', async () => {
    const user = userEvent.setup()
    renderAt('/organizations/1')

    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit organization' })
    expect(await within(dialog).findByLabelText('Name')).toHaveValue('Northwind Logistics')
  })

  it('"Delete" asks first, then deletes it and goes back to the Organizations table', async () => {
    const user = userEvent.setup()
    const rendered = renderAt('/organizations/1')

    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete organization' })
    expect(
      await within(dialog).findByText(
        "Delete Northwind Logistics? This also deletes 1 contact, 1 deal and 27 activities. You can't undo this.",
      ),
    ).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))

    expect(await screen.findByRole('heading', { name: 'All organizations' })).toBeInTheDocument()
    expect(deletesSent(rendered)).toEqual(['/api/organizations/1'])
  })
})

describe('an organization that is not there', () => {
  it('says it may have been deleted, with a way back to the dashboard', async () => {
    renderAt('/organizations/99')

    expect(await screen.findByRole('heading', { level: 1, name: 'Organization not found' })).toBeInTheDocument()
    expect(screen.getByText('This organization may have been deleted.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to the dashboard' })).toHaveAttribute('href', '/')
    await waitFor(() => expect(document.title).toBe('Organization not found · Accountable'))
  })

  it('is not found at an address that is no record id', () => {
    renderAt('/organizations/northwind')
    expect(screen.getByRole('heading', { level: 1, name: 'Organization not found' })).toBeInTheDocument()
  })
})
