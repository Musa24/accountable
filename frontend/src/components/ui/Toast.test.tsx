import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { ToastProvider, useToast } from './Toast.tsx'

function Actions() {
  const toast = useToast()
  return (
    <>
      <button type="button" onClick={() => toast('Deal saved')}>
        Save
      </button>
      <button type="button" onClick={() => toast("Couldn't move Annual subscription, 40 seats.", 'error')}>
        Move
      </button>
    </>
  )
}

function renderActions() {
  render(
    <ToastProvider>
      <Actions />
    </ToastProvider>,
  )
}

it('shows a short message after an action, which can be dismissed', async () => {
  const user = userEvent.setup()
  renderActions()
  await user.click(screen.getByRole('button', { name: 'Save' }))
  const notifications = screen.getByRole('region', { name: /Notifications/ })
  expect(notifications).toHaveTextContent('Deal saved')

  screen.getByRole('button', { name: 'Dismiss' }).focus()
  await user.keyboard('{Enter}')
  await waitFor(() => expect(notifications).not.toHaveTextContent('Deal saved'))
})

it('shows each message, one under another', async () => {
  const user = userEvent.setup()
  renderActions()
  await user.click(screen.getByRole('button', { name: 'Save' }))
  await user.click(screen.getByRole('button', { name: 'Move' }))
  const notifications = screen.getByRole('region', { name: /Notifications/ })
  expect(notifications).toHaveTextContent('Deal saved')
  expect(notifications).toHaveTextContent("Couldn't move Annual subscription, 40 seats.")
  expect(screen.getAllByRole('button', { name: 'Dismiss' })).toHaveLength(2)
})

it('does nothing outside the provider rather than failing', async () => {
  const user = userEvent.setup()
  render(<Actions />)
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(screen.queryByText('Deal saved')).not.toBeInTheDocument()
})
