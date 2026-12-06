import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import type { Organization, OrganizationRow } from '../../api/types.ts'
import { type Answers, page, renderWithApi } from '../../test/render.tsx'
import { OrganizationsTable } from './OrganizationsTable.tsx'

const NORTHWIND: OrganizationRow = {
  id: 1,
  name: 'Northwind Logistics',
  website: 'https://northwind.example',
  industry: 'Logistics',
  contact_count: 4,
  open_deal_count: 3,
  open_pipeline: 84_000,
}
const CALDER: OrganizationRow = {
  id: 2,
  name: 'Calder Manufacturing',
  website: null,
  industry: null,
  contact_count: 1_250,
  open_deal_count: 0,
  open_pipeline: 0,
}

function renderTable(answers: Answers, onAdd = vi.fn()) {
  return renderWithApi(
    <MemoryRouter>
      <OrganizationsTable onAdd={onAdd} />
    </MemoryRouter>,
    answers,
  )
}

/** A fake API where deleting Northwind takes it out of the list. */
function deletingNorthwind(rows: OrganizationRow[]): Answers {
  let remaining = rows
  return {
    '/organizations': () => page(remaining),
    '/organizations/1/delete-preview': { name: 'Northwind Logistics', contacts: 4, deals: 3, activities: 27 },
    '/organizations/1': () => {
      remaining = remaining.filter((row) => row.id !== 1)
      return null
    },
  }
}

/** Each request the table sent, such as "DELETE /api/organizations/1". */
function requests(fetchMock: ReturnType<typeof renderWithApi>['fetchMock']): string[] {
  const calls = fetchMock.mock.calls as unknown as [string, RequestInit | undefined][]
  return calls.map(([url, init]) => `${init?.method ?? 'GET'} ${url}`)
}

const cells = (row: HTMLElement) =>
  within(row)
    .getAllByRole('cell')
    .map((cell) => cell.textContent)
const rowFor = (name: string) => screen.getByRole('row', { name: new RegExp(name) })
const toasts = () => within(screen.getByRole('region', { name: /Notifications/ }))

it('lists each organization with its counts and open pipeline', async () => {
  renderTable({ '/organizations': page([NORTHWIND, CALDER]) })
  const table = await screen.findByRole('table', { name: 'Organizations' })
  expect(
    within(table)
      .getAllByRole('columnheader')
      .map((heading) => heading.textContent),
  ).toEqual(['Name', 'Industry', 'Website', 'Contacts', 'Open deals', 'Open pipeline (USD)', 'Actions'])
  expect(cells(rowFor('Northwind Logistics'))).toEqual([
    'Northwind Logistics',
    'Logistics',
    'northwind.example',
    '4',
    '3',
    '$84,000',
    '',
  ])
  expect(cells(rowFor('Calder Manufacturing'))).toEqual(['Calder Manufacturing', '–', '–', '1,250', '0', '$0', ''])
})

it("links the name to the organization's page and the website to the site", async () => {
  renderTable({ '/organizations': page([NORTHWIND]) })
  const row = await screen.findByRole('row', { name: /Northwind Logistics/ })
  expect(within(row).getByRole('link', { name: 'Northwind Logistics' })).toHaveAttribute('href', '/organizations/1')
  expect(within(row).getByRole('link', { name: 'northwind.example' })).toHaveAttribute(
    'href',
    'https://northwind.example',
  )
})

it('says when there are none yet, and offers to add one', async () => {
  const user = userEvent.setup()
  const onAdd = vi.fn()
  renderTable({ '/organizations': page([]) }, onAdd)
  expect(await screen.findByText('No organizations yet')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Add organization' }))
  expect(onAdd).toHaveBeenCalledOnce()
})

it("Edit opens the form with the organization's details", async () => {
  const user = userEvent.setup()
  const record: Organization = {
    ...NORTHWIND,
    notes: 'Renewal due in March',
    expected_revenue: 36_000,
    won_to_date: 120_000,
    created_at: '2026-01-10T09:00:00Z',
    updated_at: '2026-12-01T09:00:00Z',
  }
  renderTable({ '/organizations': page([NORTHWIND]), '/organizations/1': record, '/industries': ['Logistics'] })
  await user.click(await screen.findByRole('button', { name: 'Edit Northwind Logistics' }))

  const dialog = await screen.findByRole('dialog', { name: 'Edit organization' })
  expect(await within(dialog).findByLabelText('Name')).toHaveValue('Northwind Logistics')
  expect(within(dialog).getByLabelText('Notes (optional)')).toHaveValue('Renewal due in March')

  await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

describe('Delete', () => {
  it('asks first, saying what else goes, and Cancel keeps the organization', async () => {
    const user = userEvent.setup()
    const { fetchMock } = renderTable(deletingNorthwind([NORTHWIND, CALDER]))
    await user.click(await screen.findByRole('button', { name: 'Delete Northwind Logistics' }))

    const dialog = await screen.findByRole('alertdialog', { name: 'Delete organization' })
    expect(
      await within(dialog).findByText(
        "Delete Northwind Logistics? This also deletes 4 contacts, 3 deals and 27 activities. You can't undo this.",
      ),
    ).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus()

    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(rowFor('Northwind Logistics')).toBeInTheDocument()
    expect(requests(fetchMock)).not.toContain('DELETE /api/organizations/1')
  })

  it('takes the row away, says so, and puts the focus on the table', async () => {
    const user = userEvent.setup()
    const { fetchMock } = renderTable(deletingNorthwind([NORTHWIND, CALDER]))
    await user.click(await screen.findByRole('button', { name: 'Delete Northwind Logistics' }))
    const dialog = await screen.findByRole('alertdialog')
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Delete' })).toBeEnabled())
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))

    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(toasts().getByText('Organization deleted')).toBeInTheDocument()
    expect(requests(fetchMock)).toContain('DELETE /api/organizations/1')
    expect(screen.queryByRole('row', { name: /Northwind Logistics/ })).not.toBeInTheDocument()
    expect(rowFor('Calder Manufacturing')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('table', { name: 'Organizations' })).toHaveFocus())
  })

  it('puts the focus on the search box when that was the last row', async () => {
    const user = userEvent.setup()
    renderTable(deletingNorthwind([NORTHWIND]))
    await user.click(await screen.findByRole('button', { name: 'Delete Northwind Logistics' }))
    const dialog = await screen.findByRole('alertdialog')
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Delete' })).toBeEnabled())
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))

    expect(await screen.findByText('No organizations yet')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('searchbox', { name: 'Search organizations' })).toHaveFocus())
  })
})
