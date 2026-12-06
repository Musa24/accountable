import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RouterProvider, createMemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import type { ContactDetail, Deal } from '../api/types.ts'
import { type Answers, META, page, renderWithApi } from '../test/render.tsx'
import { ContactPage } from './ContactPage.tsx'

const ANA: ContactDetail = {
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
  deal_count: 1,
}

const SAM: ContactDetail = {
  ...ANA,
  id: 9,
  name: 'Sam Lee',
  email: null,
  phone: null,
  job_title: null,
  organization_id: null,
  organization_name: null,
  status: 'lead',
  deal_count: 0,
}

/** At Northwind, but not the main contact on any deal. */
const BEN: ContactDetail = { ...ANA, id: 8, name: 'Ben Okafor', email: 'ben@northwind.example', deal_count: 0 }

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

const NOTHING_LOGGED = { items: [], total: 0, offset: 0, limit: 30 }

const ANSWERS: Answers = {
  '/meta': META,
  '/contacts/7': ANA,
  '/contacts/8': BEN,
  '/contacts/9': SAM,
  // Only Ana is the main contact on a deal.
  '/deals': (url: URL) => page(url.searchParams.get('contact_id') === '7' ? [SUBSCRIPTION] : []),
  '/contacts/7/timeline': NOTHING_LOGGED,
  '/contacts/8/timeline': NOTHING_LOGGED,
  '/contacts/9/timeline': NOTHING_LOGGED,
  '/contacts/7/delete-preview': { name: 'Ana Ruiz', activities: 6, deals: 1 },
}

/** The contact page at an address, with stand-ins for the pages it leads to. */
function renderAt(address: string) {
  const router = createMemoryRouter(
    [
      { path: '/contacts/:id', element: <ContactPage /> },
      { path: '/contacts', element: <h1>All contacts</h1> },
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

describe('the contact page', () => {
  it("shows the contact's shape while loading, then their name, status and job title", async () => {
    renderAt('/contacts/7')
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument()

    expect(await screen.findByRole('heading', { level: 1, name: 'Ana Ruiz' })).toBeInTheDocument()
    expect(screen.getByRole('banner')).toHaveTextContent('Customer')
    expect(screen.getByRole('banner')).toHaveTextContent('Head of Operations')
    expect(document.title).toBe('Ana Ruiz · Accountable')
  })

  it('lists their details, with links to their organization, to email them and to call them', async () => {
    renderAt('/contacts/7')
    await screen.findByRole('heading', { level: 1, name: 'Ana Ruiz' })

    expect(shownDetails()).toEqual({
      Status: 'Customer',
      'Job title': 'Head of Operations',
      Organization: 'Northwind Logistics',
      Email: 'ana@northwind.example',
      Phone: '+1 555 0100',
    })
    const link = (name: string) => within(details()).getByRole('link', { name })
    expect(link('Northwind Logistics')).toHaveAttribute('href', '/organizations/1')
    expect(link('ana@northwind.example')).toHaveAttribute('href', 'mailto:ana@northwind.example')
    expect(link('+1 555 0100')).toHaveAttribute('href', 'tel:+1 555 0100')
  })

  it('shows the deals where they are the main contact, and their timeline', async () => {
    renderAt('/contacts/7')

    const deals = await screen.findByRole('region', { name: 'Deals as main contact' })
    expect(await within(deals).findByRole('link', { name: 'Annual subscription, 40 seats' })).toHaveAttribute(
      'href',
      '/deals/4',
    )
    const timeline = screen.getByRole('region', { name: 'Timeline' })
    expect(await within(timeline).findByText('Nothing logged yet.')).toBeInTheDocument()
  })

  it('says what a contact is missing, and offers no "Add deal" without an organization', async () => {
    renderAt('/contacts/9')
    await screen.findByRole('heading', { level: 1, name: 'Sam Lee' })

    expect(shownDetails()).toEqual({
      Status: 'Lead',
      'Job title': '–',
      Organization: 'No organization',
      Email: '–',
      Phone: '–',
    })
    expect(within(details()).queryByRole('link')).not.toBeInTheDocument()
    expect(await screen.findByText('Not the main contact on any deals')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add deal' })).not.toBeInTheDocument()
  })

  it('"Add deal" opens the deal form with their organization, and them as the main contact', async () => {
    const user = userEvent.setup()
    renderAt('/contacts/7')

    await user.click(await screen.findByRole('button', { name: 'Add deal' }))
    const dialog = await screen.findByRole('dialog', { name: 'Add deal' })
    expect(await within(dialog).findByLabelText('Organization')).toHaveTextContent('Northwind Logistics')
    expect(within(dialog).getByLabelText('Main contact (optional)')).toHaveTextContent('Ana Ruiz')
  })

  it('with no deals yet, the empty table offers "Add deal" too, and both open the deal form', async () => {
    const user = userEvent.setup()
    renderAt('/contacts/8')

    const deals = await screen.findByRole('region', { name: 'Deals as main contact' })
    expect(await within(deals).findByText('Not the main contact on any deals')).toBeInTheDocument()
    const buttons = within(deals).getAllByRole('button', { name: 'Add deal' })
    expect(buttons).toHaveLength(2)
    for (const button of buttons) {
      await user.click(button)
      const dialog = await screen.findByRole('dialog', { name: 'Add deal' })
      expect(await within(dialog).findByLabelText('Main contact (optional)')).toHaveTextContent('Ben Okafor')
      await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    }
  })

  it('"Edit" opens the contact form with their details', async () => {
    const user = userEvent.setup()
    renderAt('/contacts/7')

    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit contact' })
    expect(await within(dialog).findByLabelText('Name')).toHaveValue('Ana Ruiz')
  })

  it('"Delete" asks first, then deletes the contact and goes back to the Contacts table', async () => {
    const user = userEvent.setup()
    const rendered = renderAt('/contacts/7')

    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete contact' })
    expect(
      await within(dialog).findByText(
        "Delete Ana Ruiz? This also deletes 6 activities. 1 deal stays, with no main contact. You can't undo this.",
      ),
    ).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))

    expect(await screen.findByRole('heading', { name: 'All contacts' })).toBeInTheDocument()
    expect(deletesSent(rendered)).toEqual(['/api/contacts/7'])
  })
})

describe('a contact that is not there', () => {
  it('says the contact may have been deleted, with a way back to the dashboard', async () => {
    renderAt('/contacts/99')

    expect(await screen.findByRole('heading', { level: 1, name: 'Contact not found' })).toBeInTheDocument()
    expect(screen.getByText('This contact may have been deleted.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to the dashboard' })).toHaveAttribute('href', '/')
    await waitFor(() => expect(document.title).toBe('Contact not found · Accountable'))
  })

  it.each(['abc', '0', '-3', '1.5'])('is not found at /contacts/%s, which is no record id', (id) => {
    renderAt(`/contacts/${id}`)
    expect(screen.getByRole('heading', { level: 1, name: 'Contact not found' })).toBeInTheDocument()
  })
})
