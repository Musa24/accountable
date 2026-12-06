/** What the two Recharts charts share. */

import type { ReactNode } from 'react'

/**
 * The theme's colours from styles/index.css, so each is defined once (spec 5.2). Chrome reads
 * var() in SVG attributes. Each is written out in full so Tailwind sees it's used and keeps it.
 */
export const CHART = {
  ink: 'var(--color-ink)',
  muted: 'var(--color-muted)',
  grid: 'var(--color-grid)',
  edge: 'var(--color-edge)',
  green: 'var(--color-green)',
  greenLine: 'var(--color-green-text)',
  /** The fill under the revenue line: a flat wash, not a gradient. */
  greenWash: 'var(--color-green-wash)',
  lost: 'var(--color-lost)',
  panel: 'var(--color-panel)',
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
    <div className="rounded-input bg-midnight px-3 py-2 text-[13px] text-white">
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
