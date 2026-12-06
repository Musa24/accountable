import type { Dashboard } from '../../api/types.ts'
import { money, percent } from '../../lib/format.ts'
import { STAGE_LABELS, STAGE_LOOK } from '../../lib/stages.ts'
import { Count } from './Count.tsx'

/**
 * For New to Won: deals added in the last 12 months that reached at least that stage, and the
 * share of value that got from one stage to the next (spec 4.3). Bars are sized by value and
 * centred, so the rows form a funnel. The figures are all text, so the bars are hidden from
 * screen readers.
 */
export function Funnel({ funnel, className = '' }: { funnel: Dashboard['funnel']; className?: string }) {
  const widest = Math.max(...funnel.rows.map((row) => row.value), 1)
  return (
    <section aria-labelledby="funnel-title" className={`min-w-0 rounded-panel bg-panel px-[26px] py-6 ${className}`}>
      <div className="mb-[18px] flex items-baseline justify-between gap-4">
        <div className="min-w-0">
          <h2 id="funnel-title" className="text-[20px] font-semibold tracking-[-0.01em]">
            Sales funnel
          </h2>
          <p className="text-[13px] text-muted">
            Deals added in the last 12 months, by the furthest stage they reached
          </p>
        </div>
        <p className="shrink-0 text-right text-[13px] text-muted">
          <span className="num block text-[28px] leading-[1.1] font-semibold tracking-[-0.03em] text-ink">
            {funnel.won_share === null ? '–' : percent(funnel.won_share)}
          </span>
          {funnel.won_share === null ? 'No deals added yet' : 'of the value added was won'}
        </p>
      </div>
      <ol className="grid gap-1.5">
        {funnel.rows.map((row, i) => {
          const previous = i > 0 ? STAGE_LABELS[funnel.rows[i - 1].stage] : null
          return (
            <li
              key={row.stage}
              className="grid grid-cols-[120px_minmax(0,1fr)_170px] items-center gap-[18px] max-[1180px]:grid-cols-[100px_minmax(0,1fr)_150px]"
            >
              <p className="text-[15px] leading-[1.2] font-semibold">
                {STAGE_LABELS[row.stage]}
                <span className="block text-[12.5px] font-medium text-muted">
                  <Count n={row.count} one="deal" />
                </span>
              </p>
              <div className="flex justify-center" aria-hidden="true">
                <span
                  className="block h-[46px] rounded-[10px]"
                  style={{
                    width: `${(row.value / widest) * 100}%`,
                    minWidth: row.value > 0 ? 6 : 0,
                    background: STAGE_LOOK[row.stage].fill,
                  }}
                />
              </div>
              <p className="text-right leading-[1.25]">
                <span className="num block text-[17px] font-semibold">{money(row.value)}</span>
                <span className="text-[12.5px] text-muted">
                  {previous === null ? (
                    'All deals added'
                  ) : row.share_of_previous === null ? (
                    <>None reached {previous}</>
                  ) : (
                    <>
                      <span className="num">{percent(row.share_of_previous)}</span> of {previous}
                    </>
                  )}
                </span>
              </p>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
