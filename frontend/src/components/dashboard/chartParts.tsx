/**
 * What the two Recharts charts share. SVG attributes don't take CSS variables reliably,
 * so the colours are the theme's values from styles/index.css, written out.
 */

import type { ReactNode } from 'react'

export const CHART = {
  ink: '#073b4c',
  muted: '#456c79',
  grid: '#e6ebed',
  edge: '#9cb1b7',
  green: '#06d6a0',
  greenDark: '#047e5e',
  /** The fill under the revenue line: a flat wash, not a gradient. */
  greenWash: 'rgb(6 214 160 / 0.14)',
  lost: '#77939d',
  panel: '#ffffff',
} as const

export const TICK = {
  fill: CHART.muted,
  fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
  fontSize: 11.5,
  fontWeight: 500,
}

/** The figures for one month, on hover or when the arrow keys reach it. */
export function ChartTip({ title, lines }: { title: string; lines: ReactNode[] }) {
  return (
    <div className="rounded-input bg-ink px-3 py-2 text-[13px] text-white">
      <p className="font-semibold">{title}</p>
      {lines.map((line, i) => (
        <p key={i} className="num">
          {line}
        </p>
      ))}
    </div>
  )
}

/** The swatch and label above a chart. */
export function Key({ items }: { items: { label: ReactNode; color: string }[] }) {
  return (
    <ul className="flex gap-4 text-[13px] text-muted" aria-hidden="true">
      {items.map((item, i) => (
        <li key={i} className="flex items-center gap-1.5">
          <span className="inline-block size-2.5 rounded-[3px]" style={{ background: item.color }} />
          {item.label}
        </li>
      ))}
    </ul>
  )
}
