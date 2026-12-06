import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { renderWithApi } from '../../test/render.tsx'
import { FormDialog, showServerErrors } from './FormDialog.tsx'

function renderDialog(props: Partial<ComponentProps<typeof FormDialog>> = {}) {
  const onClose = vi.fn()
  renderWithApi(
    <FormDialog
      title="Add organization"
      description="A company you sell to."
      onClose={onClose}
      onSubmit={(event) => event.preventDefault()}
      submitLabel="Add organization"
      {...props}
    >
      <label>
        Name <input />
      </label>
    </FormDialog>,
  )
  return { onClose, user: userEvent.setup() }
}

const discardQuestion = () => screen.queryByRole('alertdialog', { name: 'Discard your changes?' })

describe('closing', () => {
  it('closes straight away when nothing has changed', async () => {
    const { onClose, user } = renderDialog()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onClose).toHaveBeenCalledOnce()
    expect(discardQuestion()).not.toBeInTheDocument()
  })

  it('asks before throwing away changes, from Cancel or Escape', async () => {
    const { onClose, user } = renderDialog({ dirty: true })

    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(discardQuestion()).toHaveAccessibleDescription("What you've changed in this form won't be saved.")
    await user.click(screen.getByRole('button', { name: 'Keep editing' }))
    expect(discardQuestion()).not.toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Add organization' })).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()

    await user.keyboard('{Escape}')
    expect(discardQuestion()).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Discard' }))
    expect(onClose).toHaveBeenCalledOnce()
  })

  it("doesn't ask while the changes are being saved", async () => {
    const { onClose, user } = renderDialog({ dirty: true, saving: true })
    expect(screen.getByRole('button', { name: 'Saving' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onClose).toHaveBeenCalledOnce()
    expect(discardQuestion()).not.toBeInTheDocument()
  })
})

it('shows grey placeholders, and nothing to save, while the record loads', () => {
  renderDialog({ loading: true })
  expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument()
  expect(screen.queryByLabelText('Name')).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Add organization' })).not.toBeInTheDocument()
})

it("shows a problem that isn't about one field above the buttons", () => {
  renderDialog({ error: "Accountable's server isn't responding." })
  expect(screen.getByRole('alert')).toHaveTextContent("Accountable's server isn't responding.")
  expect(screen.getByRole('button', { name: 'Add organization' })).toBeEnabled()
})

it('gives a plain message for an error that is not from the API', () => {
  expect(showServerErrors(new TypeError('x is undefined'), vi.fn(), ['name'])).toBe(
    'Something went wrong. Please try again.',
  )
})
