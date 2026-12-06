import { render, screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { PipelineByStage } from './PipelineByStage.tsx'

it("totals the open pipeline and gives each open stage's value, deals and expected revenue", () => {
  render(
    <PipelineByStage
      stages={[
        { stage: 'new', value: 20_000, count: 2, expected_revenue: 2_000 },
        { stage: 'qualified', value: 0, count: 0, expected_revenue: 0 },
        { stage: 'proposal', value: 150_000, count: 1, expected_revenue: 75_000 },
        { stage: 'negotiation', value: 1_000, count: 1, expected_revenue: 750 },
      ]}
      open={{ value: 171_000, count: 4, late: 0 }}
    />,
  )
  const panel = screen.getByRole('region', { name: 'Open pipeline by stage' })
  expect(within(panel).getByText('$171,000').closest('p')).toHaveTextContent('$171,000 in 4 deals')

  const expected = [
    ['New', '$20,000', '2 deals, $2,000 expected'],
    ['Qualified', '$0', '0 deals, $0 expected'],
    ['Proposal', '$150,000', '1 deal, $75,000 expected'],
    ['Negotiation', '$1,000', '1 deal, $750 expected'],
  ]
  const keys = within(panel).getAllByRole('listitem')
  expect(keys).toHaveLength(expected.length)
  for (const [i, texts] of expected.entries()) {
    for (const text of texts) expect(keys[i]).toHaveTextContent(text)
  }
})
