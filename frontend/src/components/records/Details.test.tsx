import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { DetailList, Empty, FigureTile, RecordSkeleton } from './Details.tsx'

it("pairs each of a record's labels with its value, for screen readers too", () => {
  render(
    <DetailList
      items={[
        { label: 'Industry', value: 'Logistics' },
        { label: 'Website', value: <Empty /> },
        { label: 'Main contact', value: <Empty>No main contact</Empty> },
      ]}
    />,
  )
  expect(screen.getAllByRole('term').map((term) => term.textContent)).toEqual(['Industry', 'Website', 'Main contact'])
  expect(screen.getAllByRole('definition').map((value) => value.textContent)).toEqual([
    'Logistics',
    '–',
    'No main contact',
  ])
})

it('shows a figure with its label, the full amount on hover, and any detail', () => {
  render(<FigureTile label="Open pipeline (USD)" value="$1.2M" title="$1,234,567" detail="3 open deals" />)
  expect(screen.getByText('Open pipeline (USD)')).toBeInTheDocument()
  expect(screen.getByText('$1.2M')).toHaveAttribute('title', '$1,234,567')
  expect(screen.getByText('3 open deals')).toBeInTheDocument()
})

it('tells screen readers the record is loading', () => {
  render(<RecordSkeleton />)
  expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument()
})
