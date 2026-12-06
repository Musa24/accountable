import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { memo } from 'react'
import type { Card } from '../../api/types.ts'
import { date, money } from '../../lib/format.ts'
import { LateBadge } from '../ui/Badge.tsx'

const DATE_LABEL = { won: 'Won', lost: 'Lost' } as const

/**
 * Name (up to two lines), organization, value, close date and the Late badge. The panel colour,
 * rounded, no outline. A card being dragged is lifted: a shadow, and the raised surface, which is
 * white like the panel in light mode and stands out from the black cards under it in dark mode.
 * Memoised: dnd-kit re-renders every card on each step of a move, and a card's own data only
 * changes when that card moves (`applyMove` keeps the others as they are).
 */
export const CardBody = memo(function CardBody({ card, lifted = false }: { card: Card; lifted?: boolean }) {
  const label = card.stage === 'won' || card.stage === 'lost' ? DATE_LABEL[card.stage] : 'Closes'
  return (
    <div className={`rounded-card px-3.5 py-[13px] text-left ${lifted ? 'bg-raised shadow-lifted' : 'bg-panel'}`}>
      <p className="line-clamp-2 text-[13.5px] leading-[1.3] font-semibold">{card.name}</p>
      <p className="mt-0.5 mb-2.5 truncate text-[12.5px] text-muted">{card.organization_name}</p>
      <p className="num text-[15px] font-semibold">{money(card.value)}</p>
      <p className="text-[12px] text-muted">
        {label}{' '}
        <span className={`num whitespace-nowrap ${card.late ? 'text-raspberry-text' : ''}`}>
          {date(card.close_date)}
        </span>
      </p>
      {card.late && (
        <div className="mt-2 flex">
          <LateBadge days={card.days_late} compact />
        </div>
      )}
    </div>
  )
})

type Props = {
  card: Card
  /** How the card being moved was picked up, if it's this one. */
  moving: 'pointer' | 'keyboard' | null
  onOpen: (id: number) => void
}

/**
 * A card you can drag, or pick up with Space. Clicking it or pressing Enter opens the deal.
 * It's a button you can Tab to, as dnd-kit's attributes also say, but not a <button> element,
 * which can't hold the card's paragraphs.
 * The list item is what moves: it skips drawing while off screen (content-visibility), which
 * clips anything drawn outside it, so a transform on anything inside it would hide the card.
 * Its padding leaves room for the focus ring. Memoised, so a change to the board re-renders only
 * the cards it touches, apart from what dnd-kit re-renders itself.
 */
export const DealCard = memo(function DealCard({ card, moving, onOpen }: Props) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: card.id,
    attributes: { roleDescription: 'movable deal' },
  })
  // A keyboard move redraws the card in its new place, so it never needs shifting.
  const style = { transform: moving === 'keyboard' ? undefined : CSS.Translate.toString(transform), transition }

  return (
    <li
      ref={setNodeRef}
      style={style}
      className={`p-1 [contain-intrinsic-size:auto_126px] [content-visibility:auto] ${
        isDragging && moving === 'pointer' ? 'opacity-40' : ''
      }`}
    >
      <div
        ref={setActivatorNodeRef}
        data-deal-id={card.id}
        {...attributes}
        {...listeners}
        role="button"
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !isDragging) {
            event.preventDefault()
            onOpen(card.id)
            return
          }
          listeners?.onKeyDown?.(event)
        }}
        onClick={() => onOpen(card.id)}
        className={`cursor-grab rounded-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cerulean ${
          isDragging && moving === 'keyboard' ? 'outline-2 outline-offset-2 outline-cerulean' : ''
        }`}
      >
        <CardBody card={card} />
      </div>
    </li>
  )
})
