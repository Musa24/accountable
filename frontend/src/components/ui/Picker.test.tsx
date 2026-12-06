import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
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
      <button
        type="button"
        onClick={() => setTimeout(() => setResults(EVERY.filter((o) => o.label.startsWith(search))), 0)}
      >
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
  await waitFor(() =>
    expect(screen.getByRole('option', { name: 'No organization' })).toHaveAttribute('aria-selected', 'true'),
  )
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

it('is a combobox that says whether it is open, and points to its popup while it is', async () => {
  const user = userEvent.setup()
  render(<Harness />)
  // Taken before it opens: the search box in the popup is a combobox too.
  const combobox = screen.getByRole('combobox')
  expect(combobox).toHaveAttribute('aria-expanded', 'false')
  expect(combobox).not.toHaveAttribute('aria-controls')

  await user.click(combobox)
  expect(combobox).toHaveAttribute('aria-expanded', 'true')
  const popup = document.getElementById(combobox.getAttribute('aria-controls') ?? '')
  expect(popup).toContainElement(screen.getByRole('listbox'))

  await user.keyboard('{Escape}')
  expect(combobox).toHaveAttribute('aria-expanded', 'false')
  expect(combobox).not.toHaveAttribute('aria-controls')
})

describe('on its own', () => {
  function renderPicker(props: { options?: Option[]; loading?: boolean; value?: Option | null; clearLabel?: string }) {
    const onChange = vi.fn()
    const onSearch = vi.fn()
    render(
      <Picker
        value={props.value ?? null}
        placeholder="Choose an organization"
        options={props.options ?? []}
        loading={props.loading ?? false}
        search=""
        onSearch={onSearch}
        onChange={onChange}
        clearLabel={'clearLabel' in props ? props.clearLabel : 'No organization'}
        emptyText="No organizations match"
      />,
    )
    return { onChange, onSearch }
  }

  it('says it is searching until the first results arrive', async () => {
    const user = userEvent.setup()
    renderPicker({ loading: true })
    await user.click(screen.getByRole('combobox'))
    expect(screen.getByText('Searching')).toBeInTheDocument()
    expect(screen.queryByText('No organizations match')).not.toBeInTheDocument()
  })

  it('says when nothing matches', async () => {
    const user = userEvent.setup()
    renderPicker({})
    await user.click(screen.getByRole('combobox'))
    expect(screen.getByText('No organizations match')).toBeInTheDocument()
    expect(screen.queryByText('Searching')).not.toBeInTheDocument()
  })

  it('with no clear choice and nothing found, offers nothing to choose', async () => {
    const user = userEvent.setup()
    const { onChange } = renderPicker({ clearLabel: undefined })
    await user.click(screen.getByRole('combobox'))
    expect(screen.getByText('No organizations match')).toBeInTheDocument()
    expect(screen.queryByRole('option')).not.toBeInTheDocument()
    await user.keyboard('{Enter}')
    expect(onChange).not.toHaveBeenCalled()
  })

  it('shows the chosen value, and its clear choice empties it and the search', async () => {
    const user = userEvent.setup()
    const { onChange, onSearch } = renderPicker({ value: EVERY[0], options: EVERY })
    expect(screen.getByRole('combobox')).toHaveTextContent('Arden Labs')
    await user.click(screen.getByRole('combobox'))
    await user.click(screen.getByRole('option', { name: 'No organization' }))
    expect(onChange).toHaveBeenCalledWith(null)
    expect(onSearch).toHaveBeenCalledWith('')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('shows a detail under an option, such as a job title', async () => {
    const user = userEvent.setup()
    renderPicker({ options: [{ id: 7, label: 'Ana Ruiz', detail: 'Head of Operations' }] })
    await user.click(screen.getByRole('combobox'))
    expect(screen.getByRole('option', { name: /Ana Ruiz/ })).toHaveTextContent('Head of Operations')
  })
})
