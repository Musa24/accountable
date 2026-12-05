import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useDashboard, useMeta } from '../api/hooks.ts'
import { FigureTiles } from '../components/dashboard/FigureTiles.tsx'
import { FollowUps } from '../components/dashboard/FollowUps.tsx'
import { Funnel } from '../components/dashboard/Funnel.tsx'
import { PipelineByStage } from '../components/dashboard/PipelineByStage.tsx'
import { RecentActivity } from '../components/dashboard/RecentActivity.tsx'
import { RevenueChart } from '../components/dashboard/RevenueChart.tsx'
import { WonLostChart } from '../components/dashboard/WonLostChart.tsx'
import { DealForm } from '../components/forms/DealForm.tsx'
import { PageHeader } from '../components/layout/PageHeader.tsx'
import { Button } from '../components/ui/Button.tsx'
import { Skeleton } from '../components/ui/Skeleton.tsx'
import { longDate } from '../lib/format.ts'

// A 12-column grid, as in mockup C (spec 4.3). Below 1180 wide the panels stack, and the two
// lists, follow-ups and recent activity, sit side by side.
const SPAN = {
  funnel: 'col-span-8 max-[1180px]:col-span-12',
  tiles: 'col-span-4 max-[1180px]:col-span-12',
  revenue: 'col-span-7 max-[1180px]:col-span-12',
  wonLost: 'col-span-5 max-[1180px]:col-span-12',
  byStage: 'col-span-4 max-[1180px]:col-span-12',
  followUps: 'col-span-4 max-[1180px]:col-span-6',
  recent: 'col-span-4 max-[1180px]:col-span-6',
}

function Placeholder() {
  return (
    <div className="grid grid-cols-12 gap-5" role="status" aria-label="Loading">
      <Skeleton className={`h-[372px] rounded-panel ${SPAN.funnel}`} />
      <div className={`grid gap-3 ${SPAN.tiles}`}>
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[84px] rounded-tile" />
        ))}
      </div>
      <Skeleton className={`h-[364px] rounded-panel ${SPAN.revenue}`} />
      <Skeleton className={`h-[364px] rounded-panel ${SPAN.wonLost}`} />
      <Skeleton className={`h-[520px] rounded-panel ${SPAN.byStage}`} />
      <Skeleton className={`h-[520px] rounded-panel ${SPAN.followUps}`} />
      <Skeleton className={`h-[520px] rounded-panel ${SPAN.recent}`} />
    </div>
  )
}

export function DashboardPage() {
  const dashboard = useDashboard()
  const meta = useMeta()
  const [adding, setAdding] = useState(false)
  const data = dashboard.data
  const today = data?.today ?? meta.data?.today

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle={today ? longDate(today) : ' '}
        action={
          <Button icon={<Plus size={18} aria-hidden="true" />} onClick={() => setAdding(true)}>
            Add deal
          </Button>
        }
      />
      {!data ? (
        <Placeholder />
      ) : (
        <div className="grid grid-cols-12 gap-5">
          <Funnel funnel={data.funnel} className={SPAN.funnel} />
          <FigureTiles data={data} className={SPAN.tiles} />
          <RevenueChart months={data.months} className={SPAN.revenue} />
          <WonLostChart months={data.months} className={SPAN.wonLost} />
          <PipelineByStage stages={data.pipeline_by_stage} open={data.open_pipeline} className={SPAN.byStage} />
          <FollowUps followUps={data.follow_ups} today={data.today} className={SPAN.followUps} />
          <RecentActivity items={data.recent} className={SPAN.recent} />
        </div>
      )}
      {adding && <DealForm onClose={() => setAdding(false)} />}
    </>
  )
}
