import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { expect, it } from 'vitest'
import { type Option, Picker } from './Picker.tsx'

const EVERY: Option[] = [
  { id: 1, label: 'Arden Labs' },
  { id: 2, label: 'Northwind Logistics' },
  { id: 3, label: 'Northgate Freight' },
]

/** Like the organization picker: the results change once the server has answered the search. */
function Harness() {
  const [search, setSearch] = useState('')
  const [results, setResults] = useState(EVERY)
  const [value, setValue] = useState<Option | null>(null)
  return (
    <>
      <Picker
        value={value}
        placeholder="Choose an organization"
        options={results}
        loading={false}
        search={search}
        onSearch={setSearch}
        onChange={setValue}
        clearLabel="No organization"
        emptyText="No organizations match"
      />
      {/* TanStack Query hands its answers to React from a timer, outside any event. */}
      <button type="button" onClick={() => setTimeout(() => setResults(EVERY.filter((o) => o.label.startsWith(search))), 0)}>
        Answer the search
      </button>
    </>
  )
}

it('keeps an option highlighted when new results leave out the highlighted one', async () => {
  const user = userEvent.setup()
  render(<Harness />)
  await user.click(screen.getByRole('combobox'))
  await user.type(screen.getByPlaceholderText('Type to search'), 'North')
  // Before the answer, the list still shows the last results: ArrowDown reaches Arden Labs.
  await user.keyboard('{ArrowDown}')
  expect(screen.getByRole('option', { name: 'Arden Labs' })).toHaveAttribute('aria-selected', 'true')

  // The answer leaves Arden Labs out. Something is still highlighted, so Enter still chooses.
  screen.getByRole('button', { name: 'Answer the search', hidden: true }).click()
  await waitFor(() => expect(screen.queryByRole('option', { name: 'Arden Labs' })).not.toBeInTheDocument())
  await waitFor(() => expect(screen.getByRole('option', { name: 'No organization' })).toHaveAttribute('aria-selected', 'true'))
  await user.keyboard('{ArrowDown}')
  expect(screen.getByRole('option', { name: 'Northwind Logistics' })).toHaveAttribute('aria-selected', 'true')
  await user.keyboard('{Enter}')
  expect(screen.getByRole('combobox')).toHaveTextContent('Northwind Logistics')
})

it('keeps the highlight where it is when it is still in the new results', async () => {
  const user = userEvent.setup()
  render(<Harness />)
  await user.click(screen.getByRole('combobox'))
  await user.type(screen.getByPlaceholderText('Type to search'), 'North')
  await user.keyboard('{ArrowDown}{ArrowDown}')
  expect(screen.getByRole('option', { name: 'Northwind Logistics' })).toHaveAttribute('aria-selected', 'true')
  screen.getByRole('button', { name: 'Answer the search', hidden: true }).click()
  await waitFor(() => expect(screen.queryByRole('option', { name: 'Arden Labs' })).not.toBeInTheDocument())
  expect(screen.getByRole('option', { name: 'Northwind Logistics' })).toHaveAttribute('aria-selected', 'true')
})
