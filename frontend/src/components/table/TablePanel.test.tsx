import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps } from 'react'
import { expect, it, vi } from 'vitest'
import type { Page } from '../../api/types.ts'
import type { TableState } from '../../lib/tableState.ts'
import type { TableColumn } from './DataTable.tsx'
import { TablePanel } from './TablePanel.tsx'

type Row = { id: number; name: string; value: number }

const COLUMNS: TableColumn<Row>[] = [
  { id: 'name', header: 'Name', cell: (row) => row.name },
  { id: 'value', header: 'Value (USD)', cell: (row) => `$${row.value}`, numeric: true },
]
const ROWS: Row[] = [
  { id: 1, name: 'Annual subscription', value: 12500 },
  { id: 2, name: 'Pilot', value: 4000 },
]
const FIRST_PAGE: TableState = { q: '', sort: 'name', order: 'asc', page: 1, pageSize: 25, filters: {} }

const pageOf = (items: Row[], total = items.length): Page<Row> => ({ items, total, page: 1, page_size: 25 })

type Options = Partial<Omit<ComponentProps<typeof TablePanel<Row>>, 'state'>> & { state?: Partial<TableState> }

function renderPanel({ state, ...props }: Options = {}) {
  const change = vi.fn()
  render(
    <TablePanel<Row>
      noun="deals"
      state={{ ...FIRST_PAGE, ...state }}
      change={change}
      data={pageOf(ROWS)}
      loading={false}
      stale={false}
      columns={COLUMNS}
      empty={{ message: 'No deals yet', action: <button type="button">Add deal</button> }}
      {...props}
    />,
  )
  return { change, user: userEvent.setup() }
}

const pager = () => screen.queryByRole('navigation', { name: 'Deals pages' })

it('shows placeholder rows while the first page loads', () => {
  renderPanel({ data: undefined, loading: true })
  expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument()
  expect(screen.queryByRole('table')).not.toBeInTheDocument()
  expect(pager()).not.toBeInTheDocument()
})

it('lists the rows, with the search box and filters above and the pager below', () => {
  renderPanel({ toolbar: <button type="button">All stages</button> })
  const table = screen.getByRole('table', { name: 'Deals' })
  expect(within(table).getByRole('cell', { name: 'Pilot' })).toBeInTheDocument()
  expect(screen.getByRole('searchbox', { name: 'Search deals' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'All stages' })).toBeInTheDocument()
  expect(screen.getByText('1–2 of 2')).toBeInTheDocument()
  expect(pager()).toBeInTheDocument()
})

it('says what is missing when there are no rows and no search', () => {
  renderPanel({ data: pageOf([]) })
  expect(screen.getByText('No deals yet')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Add deal' })).toBeInTheDocument()
  expect(screen.queryByRole('table')).not.toBeInTheDocument()
  expect(pager()).not.toBeInTheDocument()
})

it('says nothing matches a search, with a button to clear it', async () => {
  const { change, user } = renderPanel({ data: pageOf([]), state: { q: 'acme' } })
  expect(screen.getByText("No deals match 'acme'")).toBeInTheDocument()
  expect(screen.queryByText('No deals yet')).not.toBeInTheDocument()
  expect(pager()).not.toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Clear search' }))
  expect(change).toHaveBeenCalledWith({ q: '' })
})

it('searches as you type, in place of the current address rather than adding to the history', async () => {
  const { change, user } = renderPanel()
  await user.type(screen.getByRole('searchbox', { name: 'Search deals' }), 'pilot')
  await waitFor(() => expect(change).toHaveBeenCalledWith({ q: 'pilot' }, { replace: true }))
})

it('sorts by a heading, and reverses the sort on the heading already sorted', async () => {
  const { change, user } = renderPanel()
  await user.click(screen.getByRole('button', { name: 'Value (USD)' }))
  expect(change).toHaveBeenLastCalledWith({ sort: 'value', order: 'asc' })

  await user.click(screen.getByRole('button', { name: 'Name' }))
  expect(change).toHaveBeenLastCalledWith({ sort: 'name', order: 'desc' })
})

it('moves between pages and changes the page size', async () => {
  const { change, user } = renderPanel({ data: pageOf(ROWS, 60) })
  expect(screen.getByText('1–25 of 60')).toBeInTheDocument()

  await user.click(within(pager()!).getByRole('button', { name: 'Next' }))
  expect(change).toHaveBeenLastCalledWith({ page: 2 })

  await user.selectOptions(screen.getByLabelText('Rows a page'), '100')
  expect(change).toHaveBeenLastCalledWith({ pageSize: 100 })
})

it('keeps the old rows on screen, marked busy, while the next ones load', () => {
  renderPanel({ stale: true })
  expect(screen.getByRole('table', { name: 'Deals' })).toHaveAttribute('aria-busy', 'true')
  expect(screen.getByRole('cell', { name: 'Pilot' })).toBeInTheDocument()
})

it('goes to the last page when the page shown no longer exists, such as after a delete', () => {
  const { change } = renderPanel({ data: pageOf(ROWS, 30), state: { page: 3 } })
  expect(change).toHaveBeenCalledWith({ page: 2 }, { replace: true })
})

it('waits for fresh rows before deciding the page no longer exists', () => {
  const { change } = renderPanel({ data: pageOf(ROWS, 30), state: { page: 3 }, stale: true })
  expect(change).not.toHaveBeenCalled()
})

it('stays on a page that exists', () => {
  const { change } = renderPanel({ data: pageOf(ROWS, 30), state: { page: 2 } })
  expect(change).not.toHaveBeenCalled()
})
