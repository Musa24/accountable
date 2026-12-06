import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { LateBadge, StageBadge, StatusBadge } from './Badge.tsx'

it('a stage badge names the stage', () => {
  render(<StageBadge stage="negotiation" />)
  expect(screen.getByText('Negotiation')).toBeInTheDocument()
})

it('a status badge names the status', () => {
  render(<StatusBadge status="customer" />)
  expect(screen.getByText('Customer')).toBeInTheDocument()
})

it('a late badge says "Late" and how late, not only by colour', () => {
  const { rerender } = render(<LateBadge days={1} />)
  expect(screen.getByText('Late')).toBeInTheDocument()
  expect(screen.getByText('1 day late')).toBeInTheDocument()

  rerender(<LateBadge days={12} compact />)
  expect(screen.getByText('Late')).toBeInTheDocument()
  expect(screen.getByText('12 days late')).toBeInTheDocument()
})
