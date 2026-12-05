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
