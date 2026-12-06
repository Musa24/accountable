import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { Menu } from './Menu.tsx'

function renderMenu() {
  const chosen = vi.fn()
  render(
    <Menu
      label="Change stage"
      trigger={<button type="button">Change stage</button>}
      items={[
        { key: 'qualified', label: 'Qualified', onSelect: () => chosen('qualified') },
        { key: 'proposal', label: 'Proposal', onSelect: () => chosen('proposal'), disabled: true, current: true },
        { key: 'won', label: 'Won', onSelect: () => chosen('won') },
      ]}
    />,
  )
  return { chosen, trigger: screen.getByRole('button', { name: 'Change stage' }) }
}

it('opens from its button and runs the chosen item', async () => {
  const user = userEvent.setup()
  const { chosen, trigger } = renderMenu()
  await user.click(trigger)
  expect(screen.getByRole('menu', { name: 'Change stage' })).toBeInTheDocument()
  expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual(['Qualified', 'Proposal', 'Won'])

  await user.click(screen.getByRole('menuitem', { name: 'Won' }))
  expect(chosen).toHaveBeenCalledWith('won')
  expect(screen.queryByRole('menu')).not.toBeInTheDocument()
})

it('works with the arrow keys and Enter, skipping what is disabled', async () => {
  const user = userEvent.setup()
  const { chosen, trigger } = renderMenu()
  trigger.focus()
  await user.keyboard('{Enter}')
  await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Qualified' })).toHaveFocus())
  expect(screen.getByRole('menuitem', { name: 'Proposal' })).toHaveAttribute('aria-disabled', 'true')

  await user.keyboard('{ArrowDown}')
  expect(screen.getByRole('menuitem', { name: 'Won' })).toHaveFocus()
  await user.keyboard('{Enter}')
  expect(chosen).toHaveBeenCalledExactlyOnceWith('won')
})

it('closes with Escape without choosing anything', async () => {
  const user = userEvent.setup()
  const { chosen, trigger } = renderMenu()
  await user.click(trigger)
  await user.keyboard('{Escape}')
  expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  expect(chosen).not.toHaveBeenCalled()
  expect(trigger).toHaveFocus()
})
