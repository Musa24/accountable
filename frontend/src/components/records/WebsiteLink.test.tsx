import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { WebsiteLink, siteName } from './WebsiteLink.tsx'

it('links a web address, showing it without its scheme', () => {
  render(<WebsiteLink url="https://northwind.example/" />)
  const link = screen.getByRole('link', { name: 'northwind.example' })
  expect(link).toHaveAttribute('href', 'https://northwind.example/')
  expect(link).toHaveAttribute('target', '_blank')
  expect(siteName('http://calder.example')).toBe('calder.example')
})

it('shows any other kind of address as text, not a link', () => {
  render(<WebsiteLink url="javascript://%0aalert(1)" />)
  expect(screen.queryByRole('link')).not.toBeInTheDocument()
  expect(screen.getByText('javascript://%0aalert(1)')).toBeInTheDocument()
})
