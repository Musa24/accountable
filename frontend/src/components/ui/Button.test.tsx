import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { Button } from './Button.tsx'

function renderInForm(button: React.ReactNode) {
  const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault())
  render(<form onSubmit={onSubmit}>{button}</form>)
  return onSubmit
}

it('does not submit the form it sits in, unless it is the submit button', async () => {
  const user = userEvent.setup()
  const onClick = vi.fn()
  const onSubmit = renderInForm(
    <>
      <Button variant="secondary" onClick={onClick}>
        Cancel
      </Button>
      <Button type="submit">Add deal</Button>
    </>,
  )
  await user.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(onClick).toHaveBeenCalledOnce()
  expect(onSubmit).not.toHaveBeenCalled()

  await user.click(screen.getByRole('button', { name: 'Add deal' }))
  expect(onSubmit).toHaveBeenCalledOnce()
})

it('keeps its name when it has an icon, and can be disabled', async () => {
  const user = userEvent.setup()
  const onClick = vi.fn()
  render(
    <Button size="sm" variant="danger" icon={<svg aria-hidden="true" />} disabled onClick={onClick}>
      Delete
    </Button>,
  )
  const button = screen.getByRole('button', { name: 'Delete' })
  expect(button).toBeDisabled()
  await user.click(button)
  expect(onClick).not.toHaveBeenCalled()
})
