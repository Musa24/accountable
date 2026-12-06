import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { Plus } from 'lucide-react'
import { Link } from 'react-router'
import type { Card, Column as ColumnData } from '../../api/types.ts'
import { money, number } from '../../lib/format.ts'
import { STAGE_LABELS, STAGE_LOOK } from '../../lib/stages.ts'
import { DealCard } from './DealCard.tsx'

export const columnId = (stage: string) => `column:${stage}`

type Props = {
  column: ColumnData
  closedDays: number
  /** The cards in the order on screen, which a drag may have changed. */
  cards: Card[]
  /**
   * The same cards' ids: the same array until a move changes this column, so dnd-kit's
   * SortableContext doesn't re-render every card in it on each render of the board.
   */
  ids: number[]
  activeId: number | null
  moving: 'pointer' | 'keyboard' | null
  onAdd: () => void
  onOpen: (id: number) => void
}

/**
 * A solid stage-colour heading, then the cards straight on the page. The cards scroll on their own.
 * Each column is four rows of the board's grid (heading, Add deal, cards, footer), so the
 * headings line up when one wraps onto a second line.
 */
export function Column({ column, closedDays, cards, ids, activeId, moving, onAdd, onOpen }: Props) {
  const { setNodeRef } = useDroppable({ id: columnId(column.stage) })
  const label = STAGE_LABELS[column.stage]
  const headingId = `pipeline-${column.stage}`

  return (
    <section ref={setNodeRef} aria-labelledby={headingId} className="row-span-4 grid min-h-0 min-w-0 grid-rows-subgrid">
      <header className={`rounded-column px-3.5 pt-3.5 pb-[13px] ${STAGE_LOOK[column.stage].solid}`}>
        <div className="flex items-center gap-2">
          <h2 id={headingId} className="text-[15px] font-bold">
            {label}
          </h2>
          <span className={`num ml-auto rounded-full px-2 text-[12px] font-semibold ${STAGE_LOOK[column.stage].count}`}>
            <span className="text-current">{number(column.count)}</span>
            <span className="sr-only"> deals</span>
          </span>
        </div>
        <p className="num mt-2.5 text-[18px] font-semibold tracking-[-0.02em]">{money(column.value)}</p>
        {column.open ? (
          <p className="num text-[11.5px] font-medium">Expected {money(column.expected_revenue ?? 0)}</p>
        ) : (
          <p className="text-[12px] font-medium">Closed in the last {closedDays} days</p>
        )}
      </header>
      <button
        type="button"
        onClick={onAdd}
        className="flex items-center gap-1.5 justify-self-start rounded-input px-1.5 pt-2 pb-1.5 text-[13px] font-semibold text-muted hover:text-ink"
      >
        <Plus size={14} aria-hidden="true" />
        Add deal<span className="sr-only"> at {label}</span>
      </button>
      <SortableContext id={column.stage} items={ids} strategy={verticalListSortingStrategy}>
        {/* -mx-0.5: the list reaches 2px past the column, so with each card's 4px padding for the focus
            ring the cards sit 2px inside the column, as in mockup C. */}
        <ol
          aria-label={`${label} deals`}
          className={`-mx-0.5 grid min-h-20 grid-cols-[minmax(0,1fr)] content-start overflow-y-auto ${column.open ? 'row-span-2' : ''}`}
        >
          {cards.map((card) => (
            <DealCard key={card.id} card={card} moving={card.id === activeId ? moving : null} onOpen={onOpen} />
          ))}
        </ol>
      </SortableContext>
      {!column.open && (
        <Link
          to={`/deals?stage=${column.stage}`}
          className="block px-1.5 pt-2.5 pb-0.5 text-[13px] font-semibold text-link no-underline hover:underline"
        >
          See all {label.toLowerCase()} deals
        </Link>
      )}
    </section>
  )
}
