import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SearchBox } from './SearchBox.tsx'

type PageProps = { onSearch: (text: string) => void; start?: string; shortcut?: boolean }

/** A table page around the box: like the address, it keeps the search trimmed. */
function SearchPage({ onSearch, start = '', shortcut }: PageProps) {
  const [q, setQ] = useState(start)
  const [onChange] = useState(() => (text: string) => {
    onSearch(text)
    setQ(text.trim())
  })
  return <SearchBox value={q} onChange={onChange} label="Search deals" shortcut={shortcut} />
}

const box = () => screen.getByRole('searchbox', { name: 'Search deals' })

describe('the pause before it searches', () => {
  // Time moves only when the test moves it, so a busy machine can't make a pause look longer.
  // Keys are pressed by hand: user-event waits on timers, and they're stopped here.
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  const typeTo = (text: string) => fireEvent.change(box(), { target: { value: text } })
  const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms))

  it('is 300 ms after the last key, so it does not search on every key', () => {
    const onSearch = vi.fn()
    render(<SearchPage onSearch={onSearch} />)
    for (const text of ['a', 'ac', 'acm', 'acme']) {
      typeTo(text)
      wait(200)
    }
    expect(onSearch).not.toHaveBeenCalled()

    wait(99)
    expect(onSearch).not.toHaveBeenCalled()
    wait(1)
    expect(onSearch).toHaveBeenCalledTimes(1)
    expect(onSearch).toHaveBeenCalledWith('acme')
  })

  it('keeps a space typed after a word, so a second word can follow', () => {
    const onSearch = vi.fn()
    render(<SearchPage onSearch={onSearch} />)

    typeTo('north ')
    wait(300)
    expect(onSearch).toHaveBeenCalledWith('north ')
    expect(box()).toHaveValue('north ')

    typeTo('north wind')
    wait(300)
    expect(onSearch).toHaveBeenLastCalledWith('north wind')
    expect(box()).toHaveValue('north wind')
  })

  it('does not search again when only spaces are added to the search', () => {
    const onSearch = vi.fn()
    render(<SearchPage onSearch={onSearch} start="acme" />)

    typeTo('acme  ')
    wait(300)
    expect(onSearch).not.toHaveBeenCalled()
  })

  it('is skipped by Escape, which clears the search at once', () => {
    const onSearch = vi.fn()
    render(<SearchPage onSearch={onSearch} />)

    typeTo('acme')
    fireEvent.keyDown(box(), { key: 'Escape' })
    expect(onSearch).toHaveBeenCalledWith('')
    expect(box()).toHaveValue('')

    wait(300)
    expect(onSearch).toHaveBeenCalledTimes(1)
  })

  it('leaves an empty box alone on Escape', () => {
    const onSearch = vi.fn()
    render(<SearchPage onSearch={onSearch} />)

    fireEvent.keyDown(box(), { key: 'Escape' })
    wait(300)
    expect(onSearch).not.toHaveBeenCalled()
  })
})

it('shows a search changed elsewhere, such as by Clear search or the back button', () => {
  const { rerender } = render(<SearchBox value="acme" onChange={vi.fn()} label="Search deals" />)
  expect(box()).toHaveValue('acme')

  rerender(<SearchBox value="" onChange={vi.fn()} label="Search deals" />)
  expect(box()).toHaveValue('')

  rerender(<SearchBox value="calder" onChange={vi.fn()} label="Search deals" />)
  expect(box()).toHaveValue('calder')
})

describe('the / shortcut', () => {
  it('puts the cursor in the box and selects the search, so typing replaces it', async () => {
    const user = userEvent.setup()
    render(<SearchPage onSearch={vi.fn()} start="acme" shortcut />)
    expect(box()).toHaveAttribute('placeholder', 'Search deals  ( / )')

    await user.keyboard('/')
    expect(box()).toHaveFocus()
    expect(box()).toHaveValue('acme')
    expect([(box() as HTMLInputElement).selectionStart, (box() as HTMLInputElement).selectionEnd]).toEqual([0, 4])
  })

  it('types a / as normal in another field', async () => {
    const user = userEvent.setup()
    render(
      <>
        <SearchPage onSearch={vi.fn()} shortcut />
        <textarea aria-label="Notes" />
      </>,
    )
    await user.click(screen.getByLabelText('Notes'))
    await user.keyboard('a/b')
    expect(screen.getByLabelText('Notes')).toHaveValue('a/b')
    expect(box()).not.toHaveFocus()
  })

  it('does nothing while a dialog is open', async () => {
    const user = userEvent.setup()
    render(
      <>
        <SearchPage onSearch={vi.fn()} shortcut />
        <div role="dialog" aria-label="Edit deal" />
      </>,
    )
    await user.keyboard('/')
    expect(box()).not.toHaveFocus()
  })

  it('does nothing when held with Ctrl or Cmd', async () => {
    const user = userEvent.setup()
    render(<SearchPage onSearch={vi.fn()} shortcut />)
    await user.keyboard('{Control>}/{/Control}{Meta>}/{/Meta}')
    expect(box()).not.toHaveFocus()
  })

  it('is off unless the box asks for it', async () => {
    const user = userEvent.setup()
    render(<SearchPage onSearch={vi.fn()} />)
    expect(box()).toHaveAttribute('placeholder', 'Search deals')

    await user.keyboard('/')
    expect(box()).not.toHaveFocus()
  })
})
