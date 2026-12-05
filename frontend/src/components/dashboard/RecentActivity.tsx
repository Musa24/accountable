import { ArrowLeftRight } from 'lucide-react'
import type { Activity } from '../../api/types.ts'
import { ago } from '../../lib/format.ts'
import { STAGE_LOOK } from '../../lib/stages.ts'
import { canEdit, entryLabel } from '../../lib/timeline.ts'
import { EmptyState } from '../ui/EmptyState.tsx'
import { Panel } from '../ui/Panel.tsx'
import { ACTIVITY_ICONS } from '../timeline/ActivityForm.tsx'
import { RecordLink } from './RecordLink.tsx'

/** The 10 newest timeline entries across every record, with the record and how long ago (spec 4.3). */
export function RecentActivity({ items, className = '' }: { items: Activity[]; className?: string }) {
  return (
    <Panel title="Recent activity" titleId="recent-title" className={`px-[26px] ${className}`}>
      {items.length === 0 ? (
        <EmptyState message="Nothing logged yet." />
      ) : (
        <ul>
          {items.map((item) => {
            const logged = canEdit(item)
            const Icon = logged ? ACTIVITY_ICONS[item.type] : ArrowLeftRight
            const look = !logged && item.to_stage ? STAGE_LOOK[item.to_stage].solid : 'bg-well text-ink'
            return (
              <li key={item.id} className="grid grid-cols-[30px_minmax(0,1fr)] gap-3 py-1.5">
                <span aria-hidden="true" className={`grid size-[30px] place-items-center rounded-[10px] ${look}`}>
                  <Icon size={15} />
                </span>
                <div className="min-w-0">
                  <p className="line-clamp-2 font-medium">{logged ? item.description : entryLabel(item)}</p>
                  <p className="flex flex-wrap items-start gap-x-2.5 text-[13px]">
                    <RecordLink item={item} icon={false} />
                    <time dateTime={item.occurred_at} className="whitespace-nowrap text-muted">
                      {ago(item.occurred_at)}
                    </time>
                  </p>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </Panel>
  )
}
