import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { expect, it } from 'vitest'
import type { Order } from '../../lib/tableState.ts'
import { DataTable, type TableColumn } from './DataTable.tsx'

type Row = { id: number; name: string; value: number }

const COLUMNS: TableColumn<Row>[] = [
  { id: 'name', header: 'Name', cell: (row) => row.name },
  { id: 'value', header: 'Value (USD)', cell: (row) => `$${row.value}`, numeric: true },
]
const ROWS: Row[] = [
  { id: 1, name: 'Annual subscription', value: 12500 },
  { id: 2, name: 'Pilot', value: 4000 },
]

function Harness() {
  const [sort, setSort] = useState<{ sort: string; order: Order }>({ sort: 'name', order: 'asc' })
  return (
    <DataTable
      caption="Deals"
      columns={COLUMNS}
      rows={ROWS}
      sort={sort.sort}
      order={sort.order}
      onSort={(column, order) => setSort({ sort: column, order })}
    />
  )
}

const heading = (name: RegExp) => screen.getByRole('columnheader', { name })

it('sorts by a heading when clicked, sets aria-sort, and reverses on a second click', async () => {
  const user = userEvent.setup()
  render(<Harness />)
  expect(heading(/Name/)).toHaveAttribute('aria-sort', 'ascending')
  expect(heading(/Value/)).toHaveAttribute('aria-sort', 'none')

  await user.click(screen.getByRole('button', { name: 'Value (USD)' }))
  expect(heading(/Value/)).toHaveAttribute('aria-sort', 'ascending')
  expect(heading(/Name/)).toHaveAttribute('aria-sort', 'none')

  await user.click(screen.getByRole('button', { name: 'Value (USD)' }))
  expect(heading(/Value/)).toHaveAttribute('aria-sort', 'descending')

  await user.click(screen.getByRole('button', { name: 'Value (USD)' }))
  expect(heading(/Value/)).toHaveAttribute('aria-sort', 'ascending')
})

it('shows a row for each record', () => {
  render(<Harness />)
  expect(screen.getAllByRole('row')).toHaveLength(3)
  expect(screen.getByRole('cell', { name: 'Pilot' })).toBeInTheDocument()
})

it('ends each row with its actions, under a heading only screen readers hear', () => {
  render(
    <DataTable
      caption="Deals"
      columns={COLUMNS}
      rows={ROWS}
      sort="name"
      order="asc"
      onSort={() => {}}
      actions={(row) => <button type="button">Edit {row.name}</button>}
    />,
  )
  expect(screen.getByRole('columnheader', { name: 'Actions' })).toBeInTheDocument()
  expect(screen.getByRole('row', { name: /Pilot/ })).toContainElement(
    screen.getByRole('button', { name: 'Edit Pilot' }),
  )
})

it('shows a column that cannot be sorted as a plain heading', () => {
  const columns: TableColumn<Row>[] = [COLUMNS[0], { ...COLUMNS[1], sortable: false }]
  render(<DataTable caption="Deals" columns={columns} rows={ROWS} sort="name" order="asc" onSort={() => {}} />)
  expect(heading(/Value/)).not.toHaveAttribute('aria-sort')
  expect(screen.queryByRole('button', { name: 'Value (USD)' })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Name' })).toBeInTheDocument()
})

it('marks the table busy while its next rows load', () => {
  const { rerender } = render(
    <DataTable caption="Deals" columns={COLUMNS} rows={ROWS} sort="name" order="asc" onSort={() => {}} />,
  )
  expect(screen.getByRole('table', { name: 'Deals' })).not.toHaveAttribute('aria-busy')

  rerender(<DataTable caption="Deals" columns={COLUMNS} rows={ROWS} sort="name" order="asc" onSort={() => {}} busy />)
  expect(screen.getByRole('table', { name: 'Deals' })).toHaveAttribute('aria-busy', 'true')
})
