import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { expect, it, vi } from 'vitest'
import { ConfirmDialog } from './ConfirmDialog.tsx'

function Harness({ onConfirm }: { onConfirm: () => void }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Delete Northwind Logistics
      </button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Delete organization"
        description="Delete Northwind Logistics? You can't undo this."
        confirmLabel="Delete"
        onConfirm={onConfirm}
      />
    </>
  )
}

it('gives Cancel the focus when it opens', async () => {
  const user = userEvent.setup()
  render(<Harness onConfirm={vi.fn()} />)
  await user.click(screen.getByRole('button', { name: 'Delete Northwind Logistics' }))
  expect(await screen.findByRole('alertdialog')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
})

it('closes with Escape and gives the focus back', async () => {
  const user = userEvent.setup()
  const onConfirm = vi.fn()
  render(<Harness onConfirm={onConfirm} />)
  const opener = screen.getByRole('button', { name: 'Delete Northwind Logistics' })
  await user.click(opener)
  await screen.findByRole('alertdialog')
  await user.keyboard('{Escape}')
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  expect(opener).toHaveFocus()
  expect(onConfirm).not.toHaveBeenCalled()
})

it('calls onConfirm from the delete button', async () => {
  const user = userEvent.setup()
  const onConfirm = vi.fn()
  render(<Harness onConfirm={onConfirm} />)
  await user.click(screen.getByRole('button', { name: 'Delete Northwind Logistics' }))
  await user.click(await screen.findByRole('button', { name: 'Delete' }))
  expect(onConfirm).toHaveBeenCalledOnce()
})
