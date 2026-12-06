import {
  type Announcements,
  type CollisionDetection,
  DndContext,
  type DragEndEvent,
  type DragOverEvent,
  DragOverlay,
  type DragStartEvent,
  KeyboardSensor,
  PointerSensor,
  type UniqueIdentifier,
  closestCenter,
  pointerWithin,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import { arrayMove } from '@dnd-kit/sortable'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { useMoveDeal } from '../../api/hooks.ts'
import type { Board as BoardData, Card, Meta, StageKey } from '../../api/types.ts'
import { type Items, itemsOf, moveBetween, placeOf } from '../../lib/pipeline.ts'
import { useToast } from '../ui/Toast.tsx'
import { INSTRUCTIONS, say } from './announcements.ts'
import { Column } from './Column.tsx'
import { CardBody } from './DealCard.tsx'
import { STAGE_ORDER, boardKeyboardGetter, keyboardMove } from './keyboard.ts'

type Moving = { id: number; mode: 'pointer' | 'keyboard' }

// The board says where a card is itself (announcements.ts), so dnd-kit's own messages are off.
const SILENT: Announcements = {
  onDragStart: () => undefined,
  onDragMove: () => undefined,
  onDragOver: () => undefined,
  onDragEnd: () => undefined,
  onDragCancel: () => undefined,
}

const stageOfColumn = (id: string) => id.replace('column:', '') as StageKey

type Props = { board: BoardData; meta: Meta; onAdd: (stage: StageKey) => void }

export function Board({ board, meta, onAdd }: Props) {
  const navigate = useNavigate()
  const openDeal = useCallback((id: number) => navigate(`/deals/${id}`), [navigate])
  const toast = useToast()
  const move = useMoveDeal(meta)

  // While a card is moving, and until the board data shows where it was dropped,
  // the order on screen comes from here rather than from the board.
  const [items, setItems] = useState<Items | null>(null)
  const itemsRef = useRef<Items | null>(null)
  const startRef = useRef<Items | null>(null)
  const [moving, setMoving] = useState<Moving | null>(null)
  const movingRef = useRef<Moving | null>(null)
  const [message, setMessage] = useState('')

  const cards = useMemo(
    () => new Map(board.columns.flatMap((column) => column.cards.map((card) => [card.id, card] as const))),
    [board],
  )
  const fromBoard = useMemo(() => itemsOf(board), [board])
  const shown = items ?? fromBoard

  const update = useCallback((next: Items | null) => {
    itemsRef.current = next
    setItems(next)
  }, [])
  const start = (next: Moving | null) => {
    movingRef.current = next
    setMoving(next)
  }

  // The board data has caught up with a drop (or gone back after a failed save).
  useEffect(() => {
    if (!movingRef.current) update(null)
  }, [board, update])

  // A keyboard move redraws the card in another place; keep the focus on it and keep it in view.
  useLayoutEffect(() => {
    if (movingRef.current?.mode !== 'keyboard') return
    const node = document.querySelector<HTMLElement>(`[data-deal-id="${movingRef.current.id}"]`)
    if (node && document.activeElement !== node) node.focus({ preventScroll: true })
    node?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [items])

  const coordinateGetter = useMemo(
    () =>
      boardKeyboardGetter((arrow) => {
        const id = movingRef.current?.id
        const now = itemsRef.current
        if (id === undefined || !now) return
        const next = keyboardMove(now, id, arrow)
        if (!next) return
        update(next)
        setMessage(say.moved(next, id))
      }),
    [update],
  )

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      // Enter is kept for opening the deal.
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space'] },
      coordinateGetter,
    }),
  )

  // Where a pointer drag last was, for when the pointer is in the gap between two columns.
  const lastOverRef = useRef<UniqueIdentifier | null>(null)

  /** The column under the pointer, then the card in it nearest the dragged card. */
  const collisionDetection = useCallback<CollisionDetection>((args) => {
    // A keyboard move has already put the card in its place.
    if (movingRef.current?.mode === 'keyboard') return [{ id: args.active.id }]
    const column = pointerWithin(args).find((hit) => typeof hit.id === 'string')
    if (!column) return lastOverRef.current === null ? [] : [{ id: lastOverRef.current }]
    const ids = itemsRef.current?.[stageOfColumn(String(column.id))] ?? []
    const inColumn = args.droppableContainers.filter((container) => ids.includes(Number(container.id)))
    const hits = inColumn.length ? closestCenter({ ...args, droppableContainers: inColumn }) : [column]
    lastOverRef.current = hits[0]?.id ?? null
    return hits
  }, [])

  const nameOf = (id: number) => cards.get(id)?.name ?? 'the deal'

  function onDragStart({ active, activatorEvent }: DragStartEvent) {
    const id = Number(active.id)
    startRef.current = fromBoard
    lastOverRef.current = null
    update(fromBoard)
    start({ id, mode: activatorEvent instanceof KeyboardEvent ? 'keyboard' : 'pointer' })
    setMessage(say.pickedUp(nameOf(id), fromBoard, id))
  }

  /** A pointer drag over another column puts the card there, above or below the card it's over. */
  function onDragOver({ active, over }: DragOverEvent) {
    const now = itemsRef.current
    if (movingRef.current?.mode !== 'pointer' || !over || !now) return
    const id = Number(active.id)
    const from = placeOf(now, id)
    const overStage = typeof over.id === 'string' ? stageOfColumn(over.id) : placeOf(now, Number(over.id))?.stage
    if (!from || !overStage || overStage === from.stage) return
    const target = now[overStage]
    let index = target.length
    if (typeof over.id === 'number') {
      const dragged = active.rect.current.translated
      const below = dragged !== null && dragged.top + dragged.height / 2 > over.rect.top + over.rect.height / 2
      index = target.indexOf(over.id) + (below ? 1 : 0)
    }
    const next = [...target]
    next.splice(index, 0, id)
    update({ ...now, [from.stage]: now[from.stage].filter((other) => other !== id), [overStage]: next })
    setMessage(say.moved({ ...now, [overStage]: next }, id))
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    const id = Number(active.id)
    const mode = movingRef.current?.mode
    let final = itemsRef.current
    start(null)
    if (!final || !startRef.current || (mode === 'pointer' && !over)) {
      cancel(id)
      return
    }
    // Within a column, the pointer drag ends over the card whose place it takes.
    if (mode === 'pointer' && over && typeof over.id === 'number' && over.id !== id) {
      const place = placeOf(final, id)!
      const overIndex = final[place.stage].indexOf(over.id)
      if (overIndex >= 0) final = { ...final, [place.stage]: arrayMove(final[place.stage], place.index, overIndex) }
    }
    setMessage(say.dropped(nameOf(id), final, id))
    const change = moveBetween(startRef.current, final, id)
    if (!change) {
      update(null)
      return
    }
    update(final)
    move.mutate(change, {
      onError: () => toast(`Couldn't move ${nameOf(id)}. It's back where it was.`, 'error'),
    })
  }

  function cancel(id: number) {
    start(null)
    update(null)
    if (startRef.current) setMessage(say.cancelled(nameOf(id), startRef.current, id))
  }

  const overlayCard: Card | undefined = moving?.mode === 'pointer' ? cards.get(moving.id) : undefined

  return (
    <>
      <DndContext
        sensors={sensors}
        collisionDetection={collisionDetection}
        accessibility={{ announcements: SILENT, screenReaderInstructions: { draggable: INSTRUCTIONS } }}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={({ active }) => cancel(Number(active.id))}
      >
        {/* Relative, so screen-reader-only text in the columns scrolls with them rather than widening the page.
            -mx-0.5 px-0.5 leaves room for the card lists, which reach 2px past their columns (Column.tsx). */}
        <div className="relative -mx-0.5 grid min-h-0 flex-1 grid-cols-[repeat(6,minmax(150px,1fr))] grid-rows-[auto_auto_minmax(0,1fr)_auto] gap-x-3 overflow-x-auto px-0.5 pb-1">
          {STAGE_ORDER.map((stage) => {
            const column = board.columns.find((c) => c.stage === stage)!
            return (
              <Column
                key={stage}
                column={column}
                closedDays={board.closed_days}
                cards={shown[stage].map((id) => cards.get(id)).filter((card): card is Card => card !== undefined)}
                ids={shown[stage]}
                activeId={moving?.id ?? null}
                moving={moving?.mode ?? null}
                onAdd={() => onAdd(stage)}
                onOpen={openDeal}
              />
            )
          })}
        </div>
        {/* The overlay stays over the board while it slides into place after a drop. It takes no
            presses, so you can pick the card up again straight away. */}
        <DragOverlay className="pointer-events-none">
          {overlayCard ? <CardBody card={overlayCard} lifted /> : null}
        </DragOverlay>
      </DndContext>
      <div id="pipeline-announcement" aria-live="assertive" aria-atomic="true" className="sr-only">
        {message}
      </div>
    </>
  )
}
