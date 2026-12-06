import type { ReactNode } from 'react'
import { Link } from 'react-router'
import type { Dashboard } from '../../api/types.ts'
import { money, number } from '../../lib/format.ts'
import { lastMonthName } from '../../lib/dashboard.ts'
import { Count } from './Count.tsx'

type TileProps = { label: string; value: string; detail: ReactNode; className: string; detailClass: string }

/** Label on the left, figure on the right (spec 4.3). */
function Tile({ label, value, detail, className, detailClass }: TileProps) {
  return (
    <div
      className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded-tile px-[22px] py-4 ${className}`}
    >
      <dt className="font-semibold">{label}</dt>
      <dd className="num col-start-2 row-span-2 row-start-1 text-[28px] leading-tight font-medium tracking-[-0.03em]">
        {value}
      </dd>
      <dd className={`mt-1 text-[13px] ${detailClass}`}>{detail}</dd>
    </div>
  )
}

/** Revenue won and deals won this month, the open pipeline with its late count, and expected revenue. */
export function FigureTiles({ data, className = '' }: { data: Dashboard; className?: string }) {
  const lastMonth = lastMonthName(data.today)
  const open = data.open_pipeline
  return (
    <dl
      className={`grid content-stretch gap-3 max-[1180px]:grid-cols-2 ${className}`}
      aria-label="This month and the open pipeline"
    >
      <Tile
        label="Revenue won this month"
        value={money(data.revenue_won.this_month)}
        detail={
          <>
            {lastMonth} <span className="num">{money(data.revenue_won.last_month)}</span>
          </>
        }
        className="bg-green text-on-bright"
        detailClass=""
      />
      <Tile
        label="Deals won this month"
        value={number(data.deals_won.this_month)}
        detail={
          <>
            {lastMonth} <span className="num">{number(data.deals_won.last_month)}</span>
          </>
        }
        className="bg-green-tint text-ink"
        detailClass=""
      />
      <Tile
        label="Open pipeline"
        value={money(open.value)}
        detail={
          <span className="flex flex-wrap items-center gap-x-1.5">
            <span>
              <Count n={open.count} one="deal" />
            </span>
            {open.late > 0 && (
              <Link
                to="/deals?stage=late"
                className="rounded-[6px] bg-raspberry-dark px-[7px] py-px text-[12px] font-semibold text-white no-underline hover:underline"
              >
                {number(open.late)} late<span className="sr-only"> deals</span>
              </Link>
            )}
          </span>
        }
        className="bg-midnight text-white"
        detailClass="text-mist"
      />
      <Tile
        label="Expected revenue"
        value={money(data.expected_revenue)}
        detail="Value times probability of close"
        className="bg-panel text-ink"
        detailClass="text-muted"
      />
    </dl>
  )
}
