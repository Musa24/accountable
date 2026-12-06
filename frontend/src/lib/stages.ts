/**
 * How stages and statuses look (spec 5.1 and 5.5). Visual only: probabilities and
 * which stages are open come from /api/meta.
 */

import type { StageKey, Status } from '../api/types.ts'

export const STAGE_KEYS: StageKey[] = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost']

export const STAGE_LABELS: Record<StageKey, string> = {
  new: 'New',
  qualified: 'Qualified',
  proposal: 'Proposal',
  negotiation: 'Negotiation',
  won: 'Won',
  lost: 'Lost',
}

type StageLook = {
  /** Badge and pipeline heading: a solid block with readable text. */
  solid: string
  /** The count in a pipeline heading: a pill over the solid block. */
  count: string
  /** Bars, dots and chart fills. */
  fill: string
  /** Soft background for icons. */
  tint: string
}

export const STAGE_LOOK: Record<StageKey, StageLook> = {
  new: {
    solid: 'bg-cerulean-dark text-white',
    count: 'bg-count-on-dark',
    fill: 'var(--color-cerulean)',
    tint: 'bg-cerulean-tint text-ink',
  },
  qualified: {
    solid: 'bg-marigold text-on-bright',
    count: 'bg-count-on-bright',
    fill: 'var(--color-marigold)',
    tint: 'bg-marigold-tint text-ink',
  },
  proposal: {
    solid: 'bg-coral text-on-bright',
    count: 'bg-count-on-bright',
    fill: 'var(--color-coral)',
    tint: 'bg-coral-tint text-ink',
  },
  negotiation: {
    solid: 'bg-midnight text-white',
    count: 'bg-count-on-dark',
    fill: 'var(--color-midnight)',
    tint: 'bg-midnight-tint text-ink',
  },
  won: {
    solid: 'bg-green text-on-bright',
    count: 'bg-count-on-bright',
    fill: 'var(--color-green)',
    tint: 'bg-green-tint text-ink',
  },
  lost: {
    solid: 'bg-mist text-on-bright',
    count: 'bg-count-on-bright',
    fill: 'var(--color-lost)',
    tint: 'bg-well text-ink',
  },
}

export const STATUS_LABELS: Record<Status, string> = { lead: 'Lead', qualified: 'Qualified', customer: 'Customer' }

export const STATUS_LOOK: Record<Status, string> = {
  lead: 'bg-cerulean-dark text-white',
  qualified: 'bg-marigold text-on-bright',
  customer: 'bg-green text-on-bright',
}
