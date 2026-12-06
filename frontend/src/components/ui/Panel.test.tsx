import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { Panel } from './Panel.tsx'

it('is a region named by its title, with a subtitle and an action beside it', () => {
  render(
    <Panel
      title="Timeline"
      titleId="deal-timeline"
      subtitle="Newest first"
      action={<button type="button">Show older</button>}
    >
      <p>Called Ana about renewal</p>
    </Panel>,
  )
  const panel = screen.getByRole('region', { name: 'Timeline' })
  expect(screen.getByRole('heading', { level: 2, name: 'Timeline' })).toBeInTheDocument()
  expect(panel).toHaveTextContent('Newest first')
  expect(panel).toContainElement(screen.getByRole('button', { name: 'Show older' }))
  expect(panel).toHaveTextContent('Called Ana about renewal')
})

it('shows an action with no title, and no heading', () => {
  render(
    <Panel action={<button type="button">Add contact</button>}>
      <p>No contacts yet</p>
    </Panel>,
  )
  expect(screen.getByRole('button', { name: 'Add contact' })).toBeInTheDocument()
  expect(screen.queryByRole('heading')).not.toBeInTheDocument()
  expect(screen.queryByRole('region')).not.toBeInTheDocument()
})

it('with neither, holds just its content', () => {
  render(
    <Panel>
      <p>Revenue won</p>
    </Panel>,
  )
  expect(screen.getByText('Revenue won')).toBeInTheDocument()
  expect(screen.queryByRole('heading')).not.toBeInTheDocument()
})
