import type { Dashboard } from '../../api/types.ts'
import { money } from '../../lib/format.ts'
import { STAGE_LABELS, STAGE_LOOK } from '../../lib/stages.ts'
import { EmptyState } from '../ui/EmptyState.tsx'
import { Panel } from '../ui/Panel.tsx'
import { Count } from './Count.tsx'

type Props = { stages: Dashboard['pipeline_by_stage']; open: Dashboard['open_pipeline']; className?: string }

/**
 * One bar split into the open stages, each part sized by value, then a key with each stage's
 * figures (spec 4.3). The key says everything the bar shows, so the bar is hidden from screen readers.
 */
export function PipelineByStage({ stages, open, className = '' }: Props) {
  const shown = stages.filter((stage) => stage.value > 0)
  if (open.count === 0) {
    return (
      <Panel title="Open pipeline by stage" titleId="by-stage-title" className={`px-[26px] ${className}`}>
        <EmptyState message="No open deals" />
      </Panel>
    )
  }
  return (
    <Panel title="Open pipeline by stage" titleId="by-stage-title" className={`px-[26px] ${className}`}>
      <p className="text-[13px] text-muted">
        <span className="num">{money(open.value)}</span> in <Count n={open.count} one="deal" />
      </p>
      {shown.length > 0 && (
        <div className="mt-1 flex h-7 gap-[3px]" aria-hidden="true">
          {shown.map((stage) => (
            <span
              key={stage.stage}
              className="min-w-1.5 rounded-[6px]"
              style={{ flexGrow: stage.value, flexBasis: 0, background: STAGE_LOOK[stage.stage].fill }}
            />
          ))}
        </div>
      )}
      <ul className="mt-[18px] grid grid-cols-2 gap-x-[18px] gap-y-4 max-[1180px]:grid-cols-4">
        {stages.map((stage) => (
          <li key={stage.stage} className="grid grid-cols-[12px_minmax(0,1fr)] gap-x-2.5">
            <span
              className="mt-1 size-3 rounded-[4px]"
              style={{ background: STAGE_LOOK[stage.stage].fill }}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="font-semibold">{STAGE_LABELS[stage.stage]}</p>
              <p className="num font-semibold">{money(stage.value)}</p>
              <p className="text-[12.5px] text-muted">
                <Count n={stage.count} one="deal" />, <span className="num">{money(stage.expected_revenue)}</span>{' '}
                expected
              </p>
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  )
}
