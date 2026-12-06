import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { EmptyState } from './EmptyState.tsx'

it("says what's missing and offers the next step", () => {
  render(<EmptyState message="No contacts yet" action={<button type="button">Add contact</button>} />)
  expect(screen.getByText('No contacts yet')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Add contact' })).toBeInTheDocument()
})

it('can say what is missing with no next step', () => {
  render(<EmptyState message="No open deals" />)
  expect(screen.getByText('No open deals')).toBeInTheDocument()
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
})
