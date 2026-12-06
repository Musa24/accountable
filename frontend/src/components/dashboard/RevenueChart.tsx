import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { type Month, monthLong, monthName, monthShort, revenueSummary, revenueTotal } from '../../lib/dashboard.ts'
import { money, shortMoney } from '../../lib/format.ts'
import { EmptyState } from '../ui/EmptyState.tsx'
import { Panel } from '../ui/Panel.tsx'
import { CHART, ChartTip, TICK } from './chartParts.tsx'

type Point = { month: string; label: string; value: number; full: number | null; partial: number | null }
type Spot = { cx?: number; cy?: number; index?: number }
type LabelSpot = { x?: number | string; y?: number | string; index?: number }

/**
 * Value won in each of the last 12 months, by close date (spec 4.3). This month isn't over,
 * so its stretch of the line is dashed and its point hollow, with "so far" beside it.
 */
export function RevenueChart({ months, className = '' }: { months: Month[]; className?: string }) {
  const last = months.length - 1
  const data: Point[] = months.map((m, i) => ({
    month: m.month,
    label: monthShort(m.month),
    value: m.revenue_won,
    full: i < last ? m.revenue_won : null,
    partial: i >= last - 1 ? m.revenue_won : null,
  }))
  const top = data.slice(0, last).reduce((best, p, i) => (p.value > data[best].value ? i : best), 0)

  // This month has no point on the solid line; without a check its dot would land at the top.
  const dot = ({ cx, cy, index }: Spot) =>
    index === last || cy == null ? (
      <g key={`dot-${index}`} />
    ) : (
      <circle key={`dot-${index}`} cx={cx} cy={cy} r={4} fill={CHART.greenDark} stroke={CHART.panel} strokeWidth={2} />
    )
  const hollowDot = ({ cx, cy, index }: Spot) =>
    index === last ? (
      <circle key={`dot-${index}`} cx={cx} cy={cy} r={4} fill={CHART.panel} stroke={CHART.greenDark} strokeWidth={2} />
    ) : (
      <g key={`dot-${index}`} />
    )
  const note = (text: string, anchor: 'middle' | 'end', dy: number) =>
    function Note({ x, y, index }: LabelSpot) {
      if (index !== (anchor === 'end' ? last : top) || data[index].value === 0) return <g />
      return (
        <text
          x={Number(x) + (anchor === 'end' ? 6 : 0)}
          y={Number(y) + dy}
          textAnchor={anchor}
          fill={CHART.ink}
          style={{ ...TICK, fill: CHART.ink, fontSize: 12, fontWeight: 600 }}
        >
          {text}
        </text>
      )
    }

  return (
    <Panel
      title="Revenue won by month"
      titleId="revenue-title"
      subtitle={`Last 12 months, by close date. ${monthName(months[last].month)} so far.`}
      action={
        <p className="shrink-0 text-[13px] text-muted">
          <span className="num">{money(revenueTotal(months))}</span> in 12 months
        </p>
      }
      className={`px-[26px] ${className}`}
    >
      {/* The chart's description for screen readers; hidden, so it isn't read twice. */}
      <p id="revenue-summary" hidden>
        {revenueSummary(months)}
      </p>
      <div className="h-[255px]">
        {revenueTotal(months) === 0 ? (
          <EmptyState message="No deals won in the last 12 months" className="h-full justify-center" />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={data}
              margin={{ top: 26, right: 24, bottom: 0, left: 0 }}
              title="Revenue won by month"
              aria-describedby="revenue-summary"
            >
              <CartesianGrid vertical={false} stroke={CHART.grid} />
              <XAxis dataKey="label" axisLine={false} tickLine={false} tick={TICK} tickMargin={10} interval={0} />
              <YAxis
                tickFormatter={(v: number) => (v ? shortMoney(v) : '$0')}
                axisLine={false}
                tickLine={false}
                tick={TICK}
                width={56}
              />
              <Tooltip
                cursor={{ stroke: CHART.edge }}
                isAnimationActive={false}
                content={({ active, payload }) => {
                  const point = payload?.[0]?.payload as Point | undefined
                  if (!active || !point) return null
                  const soFar = point.month === months[last].month
                  return (
                    <ChartTip
                      title={monthLong(point.month)}
                      lines={[`${money(point.value)} won${soFar ? ' so far' : ''}`]}
                    />
                  )
                }}
              />
              <Area
                dataKey="value"
                stroke="none"
                fill={CHART.greenWash}
                fillOpacity={1}
                activeDot={false}
                isAnimationActive={false}
              />
              <Line
                dataKey="full"
                stroke={CHART.greenDark}
                strokeWidth={2}
                dot={dot}
                activeDot={{ r: 5, fill: CHART.greenDark, stroke: CHART.panel, strokeWidth: 2 }}
                label={note(money(data[top].value), 'middle', -14)}
                isAnimationActive={false}
              />
              <Line
                dataKey="partial"
                stroke={CHART.greenDark}
                strokeWidth={2}
                strokeDasharray="4 4"
                dot={hollowDot}
                activeDot={{ r: 5, fill: CHART.panel, stroke: CHART.greenDark, strokeWidth: 2 }}
                label={note(`${money(data[last].value)} so far`, 'end', 24)}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </div>
    </Panel>
  )
}
