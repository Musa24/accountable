import { MoveRight, Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { useSaveActivity } from '../../api/hooks.ts'
import type { Activity } from '../../api/types.ts'
import { date, dateTime, due } from '../../lib/format.ts'
import { canEdit, entryLabel, isOverdue } from '../../lib/timeline.ts'
import { IconButton } from '../ui/IconButton.tsx'
import { useToast } from '../ui/Toast.tsx'
import { ACTIVITY_ICONS } from './ActivityForm.tsx'

/** The follow-up date, worded by how soon it is, and the Done checkbox, which saves straight away. */
function FollowUp({ entry, followUp, today }: { entry: Activity; followUp: string; today: string }) {
  const save = useSaveActivity()
  const toast = useToast()
  // What was ticked, until the save and the refetch after it are done. It's set in the click
  // itself: the mutation's own state reaches React a tick later, so the box would flick back.
  const [ticked, setTicked] = useState<boolean | null>(null)
  const done = ticked ?? entry.done
  const overdue = isOverdue({ follow_up_date: followUp, done }, today)

  return (
    <div className="mt-2 flex w-fit flex-wrap items-center gap-x-4 gap-y-1 rounded-input bg-well px-3 py-1.5 text-[13px]">
      <span className={overdue ? 'font-semibold text-raspberry-text' : 'text-muted'}>
        Follow-up: <span className="num">{done ? date(followUp) : due(followUp, today)}</span>
      </span>
      <label className="flex cursor-pointer items-center gap-1.5 font-semibold">
        <input
          type="checkbox"
          className="size-4 accent-cerulean-dark"
          checked={done}
          disabled={save.isPending}
          onChange={(event) => {
            setTicked(event.target.checked)
            save.mutate(
              { id: entry.id, input: { done: event.target.checked } },
              {
                onError: (error) => toast(`Couldn't save that. ${error.message}`, 'error'),
                onSettled: () => setTicked(null),
              },
            )
          }}
        />
        Done
      </label>
    </div>
  )
}

type Props = {
  entry: Activity
  /** On a contact's timeline, entries from a deal name it. */
  showDeal: boolean
  today: string
  onEdit: () => void
  onDelete: () => void
}

/** Type, when, description and follow-up. Notes, calls and emails can be edited and deleted; stage changes can't. */
export function TimelineEntry({ entry, showDeal, today, onEdit, onDelete }: Props) {
  const editable = canEdit(entry)
  const Icon = editable ? ACTIVITY_ICONS[entry.type] : MoveRight
  const label = entryLabel(entry)
  const when = dateTime(entry.occurred_at)

  return (
    <article className="grid grid-cols-[36px_minmax(0,1fr)_auto] gap-x-3">
      <span
        aria-hidden="true"
        className={`grid size-9 place-items-center rounded-full ${editable ? 'bg-well text-ink' : 'bg-midnight text-white'}`}
      >
        <Icon size={16} />
      </span>
      <div className="min-w-0 pt-1">
        <h3 className="flex flex-wrap items-baseline gap-x-2 text-[14px] leading-snug">
          <span className="font-semibold">{label}</span>
          <time dateTime={entry.occurred_at} className="num text-[12.5px] font-normal text-muted">
            {when}
          </time>
          {showDeal && entry.deal_id !== null && (
            <span className="text-[13px] font-normal text-muted">
              on{' '}
              <Link to={`/deals/${entry.deal_id}`} className="link">
                {entry.deal_name}
              </Link>
            </span>
          )}
        </h3>
        {entry.description && <p className="mt-1 text-[14px] break-words whitespace-pre-line">{entry.description}</p>}
        {entry.follow_up_date && <FollowUp entry={entry} followUp={entry.follow_up_date} today={today} />}
      </div>
      {editable && (
        <div className="flex gap-1">
          <IconButton label={`Edit ${label.toLowerCase()} from ${when}`} icon={<Pencil size={16} />} onClick={onEdit} />
          <IconButton
            label={`Delete ${label.toLowerCase()} from ${when}`}
            icon={<Trash2 size={16} />}
            tone="danger"
            onClick={onDelete}
          />
        </div>
      )}
    </article>
  )
}
