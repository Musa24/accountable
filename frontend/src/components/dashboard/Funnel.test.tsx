import { render, screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import type { Dashboard } from '../../api/types.ts'
import { Funnel } from './Funnel.tsx'

type Row = Dashboard['funnel']['rows'][number]

function renderFunnel(rows: Row[], wonShare: number | null) {
  render(<Funnel funnel={{ rows, value_added: rows[0].value, value_won: rows[4].value, won_share: wonShare }} />)
  return within(screen.getByRole('region', { name: 'Sales funnel' })).getAllByRole('listitem')
}

it('gives each stage its deals and value, and the share of the value at the stage before', () => {
  const rows = renderFunnel(
    [
      { stage: 'new', count: 20, value: 400_000, share_of_previous: null },
      { stage: 'qualified', count: 12, value: 300_000, share_of_previous: 75 },
      { stage: 'proposal', count: 6, value: 150_000, share_of_previous: 50 },
      { stage: 'negotiation', count: 3, value: 90_000, share_of_previous: 60 },
      { stage: 'won', count: 1, value: 41_000, share_of_previous: 46 },
    ],
    10.25,
  )
  expect(screen.getByText('of the value added was won')).toHaveTextContent('10%')

  const expected = [
    ['New', '20 deals', '$400,000', 'All deals added'],
    ['Qualified', '12 deals', '$300,000', '75% of New'],
    ['Proposal', '6 deals', '$150,000', '50% of Qualified'],
    ['Negotiation', '3 deals', '$90,000', '60% of Proposal'],
    ['Won', '1 deal', '$41,000', '46% of Negotiation'],
  ]
  expect(rows).toHaveLength(expected.length)
  for (const [i, texts] of expected.entries()) {
    for (const text of texts) expect(rows[i]).toHaveTextContent(text)
  }
})

it('says so when no deals have been added', () => {
  const stages = ['new', 'qualified', 'proposal', 'negotiation', 'won'] as const
  const rows = renderFunnel(
    stages.map((stage) => ({ stage, count: 0, value: 0, share_of_previous: null })),
    null,
  )
  expect(screen.getByText('No deals added yet')).toHaveTextContent('–')
  expect(rows[0]).toHaveTextContent('0 deals')
  expect(rows[1]).toHaveTextContent('None reached New')
  expect(rows[4]).toHaveTextContent('None reached Negotiation')
})
