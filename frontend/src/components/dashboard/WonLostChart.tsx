import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { type Month, monthLong, monthShort, wonLostSummary } from '../../lib/dashboard.ts'
import { number } from '../../lib/format.ts'
import { EmptyState } from '../ui/EmptyState.tsx'
import { Panel } from '../ui/Panel.tsx'
import { CHART, ChartTip, Key, TICK } from './chartParts.tsx'

type Point = { month: string; label: string; won: number; lost: number }

/**
 * Deals won and lost in each of the same 12 months: won above the centre line, lost below it.
 * Lost counts are drawn as negative numbers and labelled as positive ones (plan 3.2).
 */
export function WonLostChart({ months, className = '' }: { months: Month[]; className?: string }) {
  const data: Point[] = months.map((m) => ({ month: m.month, label: monthShort(m.month), won: m.won, lost: -m.lost }))
  const won = months.reduce((sum, m) => sum + m.won, 0)
  const lost = months.reduce((sum, m) => sum + m.lost, 0)
  // Whole numbers through 0, up to the most won and down to the most lost.
  const top = Math.max(1, ...months.map((m) => m.won))
  const bottom = Math.max(1, ...months.map((m) => m.lost))
  const step = Math.max(1, Math.ceil(Math.max(top, bottom) / 4))
  const ticks: number[] = []
  for (let t = -Math.ceil(bottom / step) * step; t <= top; t += step) ticks.push(t)

  return (
    <Panel
      title="Deals won and lost by month"
      titleId="won-lost-title"
      subtitle="Won above the line, lost below"
      action={
        <Key
          items={[
            {
              label: (
                <>
                  Won <span className="num">{number(won)}</span>
                </>
              ),
              color: CHART.green,
            },
            {
              label: (
                <>
                  Lost <span className="num">{number(lost)}</span>
                </>
              ),
              color: CHART.lost,
            },
          ]}
        />
      }
      className={`px-[26px] ${className}`}
    >
      <p id="won-lost-summary" hidden>
        {wonLostSummary(months)}
      </p>
      <div className="h-[255px]">
        {won === 0 && lost === 0 ? (
          <EmptyState message="No deals won or lost in the last 12 months" className="h-full justify-center" />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              stackOffset="sign"
              margin={{ top: 12, right: 8, bottom: 0, left: 0 }}
              title="Deals won and lost by month"
              aria-describedby="won-lost-summary"
            >
              <CartesianGrid vertical={false} stroke={CHART.grid} />
              <XAxis dataKey="label" axisLine={false} tickLine={false} tick={TICK} tickMargin={10} interval={0} />
              <YAxis
                domain={[ticks[0], Math.max(top, ticks[ticks.length - 1])]}
                ticks={ticks}
                allowDecimals={false}
                tickFormatter={(v: number) => String(Math.abs(v))}
                axisLine={false}
                tickLine={false}
                tick={TICK}
                width={32}
              />
              <ReferenceLine y={0} stroke={CHART.edge} />
              <Tooltip
                cursor={{ fill: CHART.grid, fillOpacity: 0.6 }}
                isAnimationActive={false}
                content={({ active, payload }) => {
                  const point = payload?.[0]?.payload as Point | undefined
                  if (!active || !point) return null
                  return <ChartTip title={monthLong(point.month)} lines={[`${point.won} won`, `${-point.lost} lost`]} />
                }}
              />
              <Bar
                dataKey="won"
                stackId="month"
                fill={CHART.green}
                radius={[4, 4, 0, 0]}
                maxBarSize={14}
                isAnimationActive={false}
              />
              <Bar
                dataKey="lost"
                stackId="month"
                fill={CHART.lost}
                radius={[0, 0, 4, 4]}
                maxBarSize={14}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </Panel>
  )
}
