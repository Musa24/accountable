import type { StageKey, Status } from '../../api/types.ts'
import { daysLate } from '../../lib/format.ts'
import { STAGE_LABELS, STAGE_LOOK, STATUS_LABELS, STATUS_LOOK } from '../../lib/stages.ts'

const PILL = 'inline-flex items-center rounded-full px-2.5 py-0.5 text-[12px] font-semibold leading-5 whitespace-nowrap'
// A separate string, not PILL plus overrides: when two Tailwind classes set the same property, the
// stylesheet's order decides which wins, not their order here, and PILL's sizes won.
const PILL_COMPACT = 'inline-flex items-center rounded-full px-2 py-px text-[11px] font-semibold whitespace-nowrap'

export function StageBadge({ stage }: { stage: StageKey }) {
  return <span className={`${PILL} ${STAGE_LOOK[stage].solid}`}>{STAGE_LABELS[stage]}</span>
}

export function StatusBadge({ status }: { status: Status }) {
  return <span className={`${PILL} ${STATUS_LOOK[status]}`}>{STATUS_LABELS[status]}</span>
}

/** "Late" in a Raspberry badge, with how many days late beside it. Colour is never the only signal. */
export function LateBadge({ days, compact = false }: { days: number; compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span className={`${compact ? PILL_COMPACT : PILL} bg-raspberry-dark text-white`}>Late</span>
      <span className="text-[12px] font-semibold text-raspberry-dark">{daysLate(days)}</span>
    </span>
  )
}
