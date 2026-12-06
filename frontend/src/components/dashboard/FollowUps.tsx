import { Clock } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useSaveActivity } from '../../api/hooks.ts'
import type { Dashboard, FollowUp } from '../../api/types.ts'
import { due } from '../../lib/format.ts'
import { EmptyState } from '../ui/EmptyState.tsx'
import { Panel } from '../ui/Panel.tsx'
import { useToast } from '../ui/Toast.tsx'
import { RecordLink } from './RecordLink.tsx'

function Item({ item, today, onDone }: { item: FollowUp; today: string; onDone: () => void }) {
  const save = useSaveActivity()
  const toast = useToast()
  // Ticked at once; the follow-up leaves the list when the dashboard refetches after the save.
  const [ticked, setTicked] = useState(false)
  const overdue = item.due_in < 0
  const tone = overdue
    ? 'font-semibold text-raspberry-text'
    : item.due_in === 0
      ? 'font-semibold text-ink'
      : 'text-muted'

  return (
    <li className="grid grid-cols-[18px_minmax(0,1fr)_auto] items-start gap-3 py-[7px]">
      <input
        type="checkbox"
        className="mt-0.5 size-[18px] accent-cerulean-dark"
        aria-label={`Done: ${item.description}`}
        checked={ticked}
        disabled={ticked}
        onChange={() => {
          setTicked(true)
          onDone()
          save.mutate(
            { id: item.id, input: { done: true } },
            {
              onSuccess: () => toast('Follow-up done'),
              onError: (error) => {
                setTicked(false)
                toast(`Couldn't save that. ${error.message}`, 'error')
              },
            },
          )
        }}
      />
      <div className="min-w-0">
        <p className="font-medium break-words">{item.description}</p>
        <RecordLink item={item} />
      </div>
      <p className={`num flex items-center gap-1.5 pt-0.5 text-[12px] whitespace-nowrap ${tone}`}>
        {overdue && <Clock size={13} aria-hidden="true" />}
        {due(item.follow_up_date!, today)}
      </p>
    </li>
  )
}

function Group({
  heading,
  id,
  items,
  today,
  onDone,
}: {
  heading: string
  id: string
  items: FollowUp[]
  today: string
  onDone: (id: number) => void
}) {
  if (items.length === 0) return null
  return (
    <div>
      <h3 id={id} className="mt-0.5 mb-0.5 text-[13px] font-semibold text-muted">
        {heading}
      </h3>
      <ul aria-labelledby={id} className="mb-2.5">
        {items.map((item) => (
          <Item key={item.id} item={item} today={today} onDone={() => onDone(item.id)} />
        ))}
      </ul>
    </div>
  )
}

/**
 * Overdue follow-ups, then those due in the next 7 days (spec 3.6), in a panel that scrolls
 * (plan 3.2). The list takes the height its row gets from the panels beside it and scrolls past
 * that, so a long list doesn't stretch the row. Ticking Done takes one off; the focus then goes
 * to the next one.
 */
export function FollowUps({
  followUps,
  today,
  className = '',
}: {
  followUps: Dashboard['follow_ups']
  today: string
  className?: string
}) {
  const all = [...followUps.overdue, ...followUps.due_soon]
  const listRef = useRef<HTMLDivElement>(null)
  const headingRef = useRef<HTMLParagraphElement>(null)
  // Where the ticked one was, so the focus can move on once it has left the list.
  const doneAt = useRef<{ id: number; index: number } | null>(null)

  useEffect(() => {
    const done = doneAt.current
    if (!done || all.some((item) => item.id === done.id)) return
    doneAt.current = null
    const boxes = listRef.current?.querySelectorAll<HTMLInputElement>('input[type="checkbox"]') ?? []
    const next = boxes[Math.min(done.index, boxes.length - 1)]
    if (next) next.focus()
    else headingRef.current?.focus()
  })

  return (
    <Panel
      title="Follow-ups"
      titleId="follow-ups-title"
      action={
        <p ref={headingRef} tabIndex={-1} className="shrink-0 text-[13px] text-muted outline-none">
          {all.length} to do
        </p>
      }
      className={`flex flex-col px-[26px] ${className}`}
    >
      {all.length === 0 ? (
        <EmptyState message="Nothing to follow up in the next 7 days." />
      ) : (
        <div ref={listRef} className="-mx-1 h-0 min-h-[320px] grow overflow-y-auto px-1">
          <Group
            heading="Overdue"
            id="follow-ups-overdue"
            items={followUps.overdue}
            today={today}
            onDone={(id) => (doneAt.current = { id, index: all.findIndex((item) => item.id === id) })}
          />
          <Group
            heading="Due in the next 7 days"
            id="follow-ups-due-soon"
            items={followUps.due_soon}
            today={today}
            onDone={(id) => (doneAt.current = { id, index: all.findIndex((item) => item.id === id) })}
          />
        </div>
      )}
    </Panel>
  )
}
