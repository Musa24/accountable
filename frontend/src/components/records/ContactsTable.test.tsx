import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import type { Contact, ContactDetail, ContactPage } from '../../api/types.ts'
import { type Answers, page, renderWithApi } from '../../test/render.tsx'
import { ContactsTable } from './ContactsTable.tsx'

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
const SAM: Contact = {
  id: 9,
  name: 'Sam Lee',
  email: null,
  phone: null,
  job_title: null,
  organization_id: null,
  organization_name: null,
  status: 'lead',
  created_at: '2026-10-02T09:00:00Z',
  updated_at: '2026-12-02T09:00:00Z',
}

const COUNTS = { all: 1_204, lead: 700, qualified: 300, customer: 204 }
const contacts = (items: Contact[]): ContactPage => ({ ...page(items), counts: COUNTS })

type Props = Partial<Parameters<typeof ContactsTable>[0]>

function renderTable(answers: Answers, props: Props = {}, address = '/contacts') {
  return renderWithApi(
    <MemoryRouter initialEntries={[address]}>
      <ContactsTable onAdd={vi.fn()} {...props} />
    </MemoryRouter>,
    answers,
  )
}

/** The query of the latest request for the list of contacts. */
function lastListQuery(fetchMock: ReturnType<typeof renderWithApi>['fetchMock']): URLSearchParams {
  const urls = fetchMock.mock.calls.map(([input]) => new URL(String(input), 'http://localhost'))
  return urls.filter((url) => url.pathname === '/api/contacts').at(-1)!.searchParams
}

const headings = () => screen.getAllByRole('columnheader').map((heading) => heading.textContent)
const cells = (row: HTMLElement) =>
  within(row)
    .getAllByRole('cell')
    .map((cell) => cell.textContent)
const rowFor = (name: string) => screen.getByRole('row', { name: new RegExp(name) })

describe('the Contacts table', () => {
  it('lists each contact with their organization, details and status', async () => {
    renderTable({ '/contacts': contacts([ANA, SAM]) })
    await screen.findByRole('table', { name: 'Contacts' })
    expect(headings()).toEqual(['Name', 'Organization', 'Job title', 'Email', 'Phone', 'Status', 'Actions'])
    expect(cells(rowFor('Ana Ruiz'))).toEqual([
      'Ana Ruiz',
      'Northwind Logistics',
      'Head of Operations',
      'ana@northwind.example',
      '+1 555 0100',
      'Customer',
      '',
    ])
    expect(cells(rowFor('Sam Lee'))).toEqual(['Sam Lee', 'No organization', '–', '–', '–', 'Lead', ''])
  })

  it("links to the contact's and organization's pages, and to email and call them", async () => {
    renderTable({ '/contacts': contacts([ANA]) })
    const row = await screen.findByRole('row', { name: /Ana Ruiz/ })
    expect(within(row).getByRole('link', { name: 'Ana Ruiz' })).toHaveAttribute('href', '/contacts/7')
    expect(within(row).getByRole('link', { name: 'Northwind Logistics' })).toHaveAttribute('href', '/organizations/1')
    expect(within(row).getByRole('link', { name: 'ana@northwind.example' })).toHaveAttribute(
      'href',
      'mailto:ana@northwind.example',
    )
    expect(within(row).getByRole('link', { name: '+1 555 0100' })).toHaveAttribute('href', 'tel:+1 555 0100')
  })

  it('filters by status, with the number in each', async () => {
    const user = userEvent.setup()
    const { fetchMock } = renderTable({ '/contacts': contacts([ANA, SAM]) })
    const filter = screen.getByRole('group', { name: 'Status' })
    const all = await within(filter).findByRole('button', { name: 'All 1,204' })
    expect(
      within(filter)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['All 1,204', 'Lead 700', 'Qualified 300', 'Customer 204'])
    expect(all).toHaveAttribute('aria-pressed', 'true')

    const customer = within(filter).getByRole('button', { name: 'Customer 204' })
    await user.click(customer)
    await waitFor(() => expect(lastListQuery(fetchMock).get('status')).toBe('customer'))
    expect(customer).toHaveAttribute('aria-pressed', 'true')
    expect(all).toHaveAttribute('aria-pressed', 'false')

    await user.click(all)
    await waitFor(() => expect(lastListQuery(fetchMock).get('status')).toBeNull())
    expect(all).toHaveAttribute('aria-pressed', 'true')
  })

  it('says when there are no contacts yet, and offers to add one', async () => {
    const user = userEvent.setup()
    const onAdd = vi.fn()
    renderTable({ '/contacts': contacts([]) }, { onAdd })
    expect(await screen.findByText('No contacts yet')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Add contact' }))
    expect(onAdd).toHaveBeenCalledOnce()
  })

  it('says when none have the chosen status, without offering to add one', async () => {
    renderTable({ '/contacts': contacts([]) }, {}, '/contacts?status=qualified')
    expect(await screen.findByText('No contacts with the status Qualified')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add contact' })).not.toBeInTheDocument()
  })
})

describe("on an organization's page", () => {
  it("lists only the organization's contacts, without the Organization column or the status filter", async () => {
    const { fetchMock } = renderTable({ '/contacts': contacts([ANA]) }, { prefix: 'contacts', organizationId: 1 })
    await screen.findByRole('table', { name: 'Contacts' })
    expect(lastListQuery(fetchMock).get('organization_id')).toBe('1')
    expect(headings()).toEqual(['Name', 'Job title', 'Email', 'Phone', 'Status', 'Actions'])
    expect(screen.queryByRole('group', { name: 'Status' })).not.toBeInTheDocument()
  })

  it('says when it has no contacts yet, and offers to add one', async () => {
    const user = userEvent.setup()
    const onAdd = vi.fn()
    renderTable({ '/contacts': contacts([]) }, { prefix: 'contacts', organizationId: 1, onAdd })
    expect(await screen.findByText('No contacts at this organization yet')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Add contact' }))
    expect(onAdd).toHaveBeenCalledOnce()
  })
})

describe('row actions', () => {
  it("Edit opens the form with the contact's details", async () => {
    const user = userEvent.setup()
    const detail: ContactDetail = { ...ANA, deal_count: 2 }
    renderTable({ '/contacts': contacts([ANA]), '/contacts/7': detail, '/organizations': page([]) })
    await user.click(await screen.findByRole('button', { name: 'Edit Ana Ruiz' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit contact' })
    expect(await within(dialog).findByLabelText('Name')).toHaveValue('Ana Ruiz')
    expect(within(dialog).getByLabelText('Email (optional)')).toHaveValue('ana@northwind.example')
  })

  it('Delete says their deals stay, then deletes the contact', async () => {
    const user = userEvent.setup()
    let remaining = [ANA, SAM]
    renderTable({
      '/contacts': () => contacts(remaining),
      '/contacts/7/delete-preview': { name: 'Ana Ruiz', activities: 6, deals: 2 },
      '/contacts/7': () => {
        remaining = [SAM]
        return null
      },
    })
    await user.click(await screen.findByRole('button', { name: 'Delete Ana Ruiz' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete contact' })
    expect(
      await within(dialog).findByText(
        "Delete Ana Ruiz? This also deletes 6 activities. 2 deals stay, with no main contact. You can't undo this.",
      ),
    ).toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(
      within(screen.getByRole('region', { name: /Notifications/ })).getByText('Contact deleted'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('row', { name: /Ana Ruiz/ })).not.toBeInTheDocument()
    expect(rowFor('Sam Lee')).toBeInTheDocument()
  })
})
