import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect, useState } from 'react'
import { expect, it } from 'vitest'
import { Dialog } from './Dialog.tsx'

/** Like an edit form: a loading dialog first, then, once the record is in, the form's own dialog. */
function Loading({ onClose, onLoaded }: { onClose: () => void; onLoaded: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onLoaded, 30)
    return () => clearTimeout(timer)
  }, [onLoaded])
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title="Edit organization"
      description="Loading this organization."
    >
      <p>Loading</p>
    </Dialog>
  )
}

function Fields({ onClose }: { onClose: () => void }) {
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title="Edit organization"
      description="Change its details."
    >
      <label>
        Name <input defaultValue="Northwind Logistics" />
      </label>
    </Dialog>
  )
}

function Harness() {
  const [open, setOpen] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const close = () => {
    setOpen(false)
    setLoaded(false)
  }
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Edit Northwind Logistics
      </button>
      {open && (loaded ? <Fields onClose={close} /> : <Loading onClose={close} onLoaded={() => setLoaded(true)} />)}
    </>
  )
}

it('gives the focus back to the opener when a loading dialog is swapped for the form', async () => {
  const user = userEvent.setup()
  render(<Harness />)
  const opener = screen.getByRole('button', { name: 'Edit Northwind Logistics' })
  await user.click(opener)
  expect(await screen.findByRole('textbox', { name: 'Name' })).toBeInTheDocument()
  await waitFor(() => expect(screen.getByRole('dialog')).toContainElement(document.activeElement as HTMLElement))
  await user.keyboard('{Escape}')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  await waitFor(() => expect(opener).toHaveFocus())
})

it('starts on the first field, not the Close button', async () => {
  const user = userEvent.setup()
  render(<Harness />)
  await user.click(screen.getByRole('button', { name: 'Edit Northwind Logistics' }))
  // While it loads there's no field, so the Close button has the focus; then the form's first field.
  await waitFor(() => expect(screen.getByRole('textbox', { name: 'Name' })).toHaveFocus())
})
