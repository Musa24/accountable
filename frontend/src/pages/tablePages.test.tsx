import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentType } from 'react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import type { Contact, Deal, OrganizationRow } from '../api/types.ts'
import { META, page, renderWithApi } from '../test/render.tsx'
import { ContactsPage } from './ContactsPage.tsx'
import { DealsPage } from './DealsPage.tsx'
import { OrganizationsPage } from './OrganizationsPage.tsx'

const NORTHWIND: OrganizationRow = {
  id: 1,
  name: 'Northwind Logistics',
  website: 'https://northwind.example',
  industry: 'Logistics',
  contact_count: 1,
  open_deal_count: 1,
  open_pipeline: 48_000,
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

const contacts = (items: Contact[]) => ({
  ...page(items),
  counts: { all: items.length, lead: 0, qualified: 0, customer: items.length },
})

type TablePage = {
  Page: ComponentType
  title: string
  path: string
  add: string
  empty: string
  /** The table's answer: with one record, or with none. */
  list: (withRecord: boolean) => unknown
  record: { name: string; href: string }
}

const PAGES: TablePage[] = [
  {
    Page: OrganizationsPage,
    title: 'Organizations',
    path: '/organizations',
    add: 'Add organization',
    empty: 'No organizations yet',
    list: (withRecord) => page(withRecord ? [NORTHWIND] : []),
    record: { name: 'Northwind Logistics', href: '/organizations/1' },
  },
  {
    Page: ContactsPage,
    title: 'Contacts',
    path: '/contacts',
    add: 'Add contact',
    empty: 'No contacts yet',
    list: (withRecord) => contacts(withRecord ? [ANA] : []),
    record: { name: 'Ana Ruiz', href: '/contacts/7' },
  },
  {
    Page: DealsPage,
    title: 'Deals',
    path: '/deals',
    add: 'Add deal',
    empty: 'No deals yet',
    list: (withRecord) => page(withRecord ? [SUBSCRIPTION] : []),
    record: { name: 'Annual subscription, 40 seats', href: '/deals/4' },
  },
]

describe.each(PAGES)('the $title page', ({ Page, title, path, add, empty, list, record }) => {
  function renderPage(withRecord: boolean) {
    return renderWithApi(
      <MemoryRouter initialEntries={[path]}>
        <Page />
      </MemoryRouter>,
      { [path]: list(withRecord), '/meta': META, '/industries': [] },
    )
  }

  const header = () => screen.getByRole('banner')

  /** Opens the add form with a button, then closes it with Cancel. */
  async function addThenCancel(button: HTMLElement) {
    const user = userEvent.setup()
    await user.click(button)
    const dialog = await screen.findByRole('dialog', { name: add })
    await user.click(await within(dialog).findByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  }

  it(`is titled "${title}" and lists them, each linking to its page`, async () => {
    renderPage(true)
    expect(screen.getByRole('heading', { level: 1, name: title })).toBeInTheDocument()
    expect(document.title).toBe(`${title} · Accountable`)

    const table = await screen.findByRole('table', { name: title })
    expect(within(table).getByRole('link', { name: record.name })).toHaveAttribute('href', record.href)
  })

  it(`"${add}" in the header opens an empty form`, async () => {
    renderPage(true)
    await addThenCancel(within(header()).getByRole('button', { name: add }))
  })

  it(`with none yet, the table says so and offers "${add}" too`, async () => {
    renderPage(false)
    expect(await screen.findByText(empty)).toBeInTheDocument()

    const offered = screen.getAllByRole('button', { name: add }).filter((button) => !header().contains(button))
    expect(offered).toHaveLength(1)
    await addThenCancel(offered[0])
  })
})
