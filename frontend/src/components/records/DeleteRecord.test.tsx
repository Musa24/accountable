import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { type Answers, renderWithApi } from '../../test/render.tsx'
import { DeleteRecord } from './DeleteRecord.tsx'

const PREVIEW = { '/deals/5/delete-preview': { name: 'Annual subscription, 40 seats', activities: 0 } }

function renderDialog(answers: Answers) {
  const onClose = vi.fn()
  const onDeleted = vi.fn()
  const result = renderWithApi(<DeleteRecord kind="deal" id={5} onClose={onClose} onDeleted={onDeleted} />, answers)
  return { ...result, onClose, onDeleted }
}

const dialog = () => screen.getByRole('alertdialog', { name: 'Delete deal' })
const deleteButton = () => within(dialog()).getByRole('button', { name: 'Delete' })
// Here the dialog stays open, since closing it is the page's job, and an open dialog hides the rest of
// the page from screen readers, toasts included. Radix announces a toast through a live region of its own.
const notifications = () => within(screen.getByRole('region', { name: /Notifications/, hidden: true }))

it("doesn't offer to delete until it knows what else goes", async () => {
  renderDialog(PREVIEW)
  expect(within(dialog()).getByText('Checking what else this deletes.')).toBeInTheDocument()
  expect(deleteButton()).toBeDisabled()

  expect(
    await within(dialog()).findByText("Delete Annual subscription, 40 seats? You can't undo this."),
  ).toBeInTheDocument()
  expect(deleteButton()).toBeEnabled()
})

it("says why when it can't find out what else goes, and offers no delete", async () => {
  // No answer for the preview: the fake API gives a 404, as for a deal deleted in another tab.
  renderDialog({})
  expect(await within(dialog()).findByText('Not found')).toBeInTheDocument()
  expect(deleteButton()).toBeDisabled()
})

it('after deleting, closes and lets the page move on, such as back to the table', async () => {
  const user = userEvent.setup()
  const { onClose, onDeleted } = renderDialog({ ...PREVIEW, '/deals/5': null })
  await within(dialog()).findByText(/^Delete Annual subscription/)
  await user.click(deleteButton())

  expect(await notifications().findByText('Deal deleted')).toBeInTheDocument()
  expect(onClose).toHaveBeenCalledOnce()
  expect(onDeleted).toHaveBeenCalledOnce()
})

it('stays open and says why when the delete fails', async () => {
  const user = userEvent.setup()
  // No answer for /deals/5, so the delete gets a 404.
  const { onClose, onDeleted } = renderDialog(PREVIEW)
  await within(dialog()).findByText(/^Delete Annual subscription/)
  await user.click(deleteButton())

  expect(await notifications().findByText('Not found')).toBeInTheDocument()
  expect(dialog()).toBeInTheDocument()
  expect(onClose).not.toHaveBeenCalled()
  expect(onDeleted).not.toHaveBeenCalled()
})
