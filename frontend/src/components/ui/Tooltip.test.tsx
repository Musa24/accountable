import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Pencil, Trash2 } from 'lucide-react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { IconButton } from './IconButton.tsx'
import { TooltipLayer, TooltipProvider } from './Tooltip.tsx'

/** Two icon buttons and the app's one tooltip, as on a table row, then a search box. */
function renderRow() {
  render(
    <TooltipProvider delayDuration={300}>
      <p>Northwind Logistics</p>
      <IconButton label="Edit Northwind Logistics" icon={<Pencil size={16} aria-hidden="true" />} />
      <IconButton label="Delete Northwind Logistics" tone="danger" icon={<Trash2 size={16} aria-hidden="true" />} />
      <input aria-label="Search organizations" />
      <TooltipLayer />
    </TooltipProvider>,
  )
  return {
    edit: screen.getByRole('button', { name: 'Edit Northwind Logistics' }),
    remove: screen.getByRole('button', { name: 'Delete Northwind Logistics' }),
    elsewhere: screen.getByText('Northwind Logistics'),
  }
}

const tooltip = () => screen.queryByRole('tooltip')

describe('with the mouse', () => {
  // Time moves only when the test moves it, so a busy machine can't make a pause look longer.
  // The pointer is moved by hand: user-event waits on timers, and they're stopped here.
  let under: Element | null = null
  function pointTo(element: Element, pointerType = 'mouse') {
    if (under) fireEvent.pointerOut(under, { relatedTarget: element, pointerType })
    fireEvent.pointerOver(element, { relatedTarget: under, pointerType })
    under = element
  }
  const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms))
  beforeEach(() => {
    under = null
    vi.useFakeTimers()
    // The fake clock starts at 0, as on a page that has only just loaded. This one has been open a while.
    vi.advanceTimersByTime(5000)
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('shows the label after a 300 ms pause, and hides it when the pointer leaves', () => {
    const { edit, elsewhere } = renderRow()
    pointTo(edit)
    wait(299)
    expect(tooltip()).not.toBeInTheDocument()
    wait(1)
    expect(tooltip()).toHaveTextContent('Edit Northwind Logistics')

    pointTo(elsewhere)
    expect(tooltip()).not.toBeInTheDocument()
  })

  it('shows nothing when the pointer passes over before the pause ends', () => {
    const { edit, elsewhere } = renderRow()
    pointTo(edit)
    wait(200)
    pointTo(elsewhere)
    wait(1000)
    expect(tooltip()).not.toBeInTheDocument()
  })

  it('stays open while the pointer moves onto the icon inside the button', () => {
    const { edit } = renderRow()
    pointTo(edit)
    wait(300)
    pointTo(edit.querySelector('svg')!)
    wait(1000)
    expect(tooltip()).toHaveTextContent('Edit Northwind Logistics')
  })

  it('moves straight to the next button without another pause', () => {
    const { edit, remove } = renderRow()
    pointTo(edit)
    wait(300)
    pointTo(remove)
    expect(tooltip()).toHaveTextContent('Delete Northwind Logistics')
  })

  it('skips the pause just after a tooltip closes, but not long after', () => {
    const { edit, remove, elsewhere } = renderRow()
    pointTo(edit)
    wait(300)
    pointTo(elsewhere)
    wait(100)
    pointTo(remove)
    expect(tooltip()).toHaveTextContent('Delete Northwind Logistics')

    pointTo(elsewhere)
    wait(1000)
    pointTo(edit)
    expect(tooltip()).not.toBeInTheDocument()
    wait(300)
    expect(tooltip()).toHaveTextContent('Edit Northwind Logistics')
  })

  it('shows nothing for a touch', () => {
    const { edit } = renderRow()
    pointTo(edit, 'touch')
    wait(1000)
    expect(tooltip()).not.toBeInTheDocument()
  })

  it('hides when a button is pressed, so it is not in the way', () => {
    const { edit } = renderRow()
    pointTo(edit)
    wait(300)
    fireEvent.pointerDown(edit)
    expect(tooltip()).not.toBeInTheDocument()
  })

  it('hides when the page scrolls', () => {
    const { edit } = renderRow()
    pointTo(edit)
    wait(300)
    fireEvent.scroll(document)
    expect(tooltip()).not.toBeInTheDocument()
  })

  it('hides when the focus moves elsewhere, such as / jumping to the search box', () => {
    const { edit } = renderRow()
    pointTo(edit)
    wait(300)
    act(() => screen.getByRole('textbox', { name: 'Search organizations' }).focus())
    expect(tooltip()).not.toBeInTheDocument()
  })
})

it('a click shows no tooltip, though the pointer stays on the button and it has the focus', async () => {
  const user = userEvent.setup()
  const { edit } = renderRow()
  await user.click(edit)
  await new Promise((resolve) => setTimeout(resolve, 500))
  expect(edit).toHaveFocus()
  expect(tooltip()).not.toBeInTheDocument()
})

describe('with the keyboard', () => {
  /**
   * jsdom guesses :focus-visible from the last key or click it saw, and guesses right only for the
   * first focus in a document. Here it follows how the focus arrived, as a browser does.
   */
  let fromKeyboard = false
  const onKey = () => (fromKeyboard = true)
  const onPointer = () => (fromKeyboard = false)
  beforeEach(() => {
    document.addEventListener('keydown', onKey, true)
    document.addEventListener('pointerdown', onPointer, true)
    const matches = Element.prototype.matches
    vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, selector: string) {
      if (selector === ':focus-visible') return fromKeyboard && this === document.activeElement
      return matches.call(this, selector)
    })
  })
  afterEach(() => {
    document.removeEventListener('keydown', onKey, true)
    document.removeEventListener('pointerdown', onPointer, true)
    vi.restoreAllMocks()
  })

  it('shows the label at once when Tab reaches the button, and moves with the focus', async () => {
    const user = userEvent.setup()
    renderRow()
    await user.tab()
    expect(tooltip()).toHaveTextContent('Edit Northwind Logistics')
    await user.tab()
    expect(tooltip()).toHaveTextContent('Delete Northwind Logistics')
  })

  it('hides with Escape', async () => {
    const user = userEvent.setup()
    renderRow()
    await user.tab()
    expect(tooltip()).toBeInTheDocument()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(tooltip()).not.toBeInTheDocument())
  })

  it('hides when the focus leaves the button', async () => {
    const user = userEvent.setup()
    renderRow()
    await user.tab()
    await user.tab()
    expect(tooltip()).toBeInTheDocument()
    await user.tab()
    expect(screen.getByRole('textbox', { name: 'Search organizations' })).toHaveFocus()
    await waitFor(() => expect(tooltip()).not.toBeInTheDocument())
  })
})
