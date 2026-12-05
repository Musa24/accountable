import { ChevronDown } from 'lucide-react'
import { useChangeStage } from '../../api/hooks.ts'
import type { Deal } from '../../api/types.ts'
import { STAGE_KEYS, STAGE_LABELS, STAGE_LOOK } from '../../lib/stages.ts'
import { Button } from '../ui/Button.tsx'
import { Menu } from '../ui/Menu.tsx'
import { useToast } from '../ui/Toast.tsx'

/** The "Change stage" menu on a deal's page. Only the stage is sent; the backend applies the rules. */
export function ChangeStage({ deal }: { deal: Deal }) {
  const change = useChangeStage()
  const toast = useToast()
  return (
    <Menu
      label="Change stage"
      trigger={
        <Button variant="secondary" disabled={change.isPending}>
          Change stage
          <ChevronDown size={16} aria-hidden="true" />
        </Button>
      }
      items={STAGE_KEYS.filter((key) => key !== deal.stage).map((key) => ({
        key,
        label: (
          <>
            <span className="size-2.5 rounded-full" style={{ background: STAGE_LOOK[key].fill }} aria-hidden="true" />
            {STAGE_LABELS[key]}
          </>
        ),
        onSelect: () =>
          change.mutate(
            { id: deal.id, stage: key },
            {
              onSuccess: () => toast(`Moved to ${STAGE_LABELS[key]}`),
              onError: (error) => toast(error.message, 'error'),
            },
          ),
      }))}
    />
  )
}

/** The six stages in a row, with the deal's current one in its colour. */
export function StageRow({ stage }: { stage: Deal['stage'] }) {
  return (
    <ol aria-label="Stages" className="flex flex-wrap gap-2">
      {STAGE_KEYS.map((key) => {
        const current = key === stage
        return (
          <li
            key={key}
            aria-current={current ? 'step' : undefined}
            className={`rounded-full px-4 py-2 text-[13px] font-semibold ${current ? STAGE_LOOK[key].solid : 'bg-midnight-soft text-muted'}`}
          >
            {STAGE_LABELS[key]}
          </li>
        )
      })}
    </ol>
  )
}
