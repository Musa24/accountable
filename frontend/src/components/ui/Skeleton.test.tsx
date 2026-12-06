import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { SkeletonRows } from './Skeleton.tsx'

it('tells screen readers it is loading, and hides the placeholder shapes from them', () => {
  render(<SkeletonRows rows={3} />)
  const loading = screen.getByRole('status', { name: 'Loading' })
  expect(loading.children).toHaveLength(3)
  for (const shape of loading.children) expect(shape).toHaveAttribute('aria-hidden', 'true')
})

it('shows six rows unless told otherwise', () => {
  render(<SkeletonRows />)
  expect(screen.getByRole('status', { name: 'Loading' }).children).toHaveLength(6)
})
