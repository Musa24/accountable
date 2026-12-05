import { useEffect, useRef, useState } from 'react'
import { useDeleteActivity, useMeta, useTimeline } from '../../api/hooks.ts'
import type { Activity } from '../../api/types.ts'
import { activityQuestion } from '../../lib/deletes.ts'
import { isoDay, number } from '../../lib/format.ts'
import { ACTIVITY_LABELS, type LoggedType, canEdit } from '../../lib/timeline.ts'
import { Button } from '../ui/Button.tsx'
import { ConfirmDialog } from '../ui/ConfirmDialog.tsx'
import { EmptyState } from '../ui/EmptyState.tsx'
import { SkeletonRows } from '../ui/Skeleton.tsx'
import { useToast } from '../ui/Toast.tsx'
import { ActivityForm, EditActivity } from './ActivityForm.tsx'
import { TimelineEntry } from './TimelineEntry.tsx'

type Logged = Activity & { type: LoggedType }

function DeleteActivity({ entry, onClose, onDeleted }: { entry: Logged; onClose: () => void; onDeleted: () => void }) {
  const remove = useDeleteActivity()
  const toast = useToast()
  const label = ACTIVITY_LABELS[entry.type]
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Delete ${label.toLowerCase()}`}
      description={activityQuestion(entry.type)}
      confirmLabel="Delete"
      busy={remove.isPending}
      onConfirm={async () => {
        try {
          await remove.mutateAsync(entry.id)
          toast(`${label} deleted`)
          onClose()
          onDeleted()
        } catch (error) {
          toast(`Couldn't delete it. ${(error as Error).message}`, 'error')
        }
      }}
    />
  )
}

/**
 * A contact's or deal's timeline (spec 3.5): the activity form, then entries newest first,
 * 30 at a time with "Show older" for the next 30.
 */
export function Timeline({ kind, id }: { kind: 'contact' | 'deal'; id: number }) {
  const timeline = useTimeline(kind, id)
  const meta = useMeta()
  const [editing, setEditing] = useState<Logged | null>(null)
  const [deleting, setDeleting] = useState<Logged | null>(null)
  const listRef = useRef<HTMLOListElement>(null)
  const today = meta.data?.today ?? isoDay(new Date())

  const pages = timeline.data?.pages ?? []
  const entries = pages.flatMap((page) => page.items)
  const total = pages.at(-1)?.total ?? 0

  // After "Show older", the focus goes to the first of the older entries, since the button may be
  // gone. It's done once they're on screen: the query's answer reaches React after its promise.
  const focusFrom = useRef<number | null>(null)
  useEffect(() => {
    const from = focusFrom.current
    if (from === null || entries.length <= from) return
    focusFrom.current = null
    listRef.current?.querySelector<HTMLElement>(`[data-index="${from}"]`)?.focus()
  }, [entries.length])

  function showOlder() {
    focusFrom.current = entries.length
    void timeline.fetchNextPage()
  }

  return (
    <div className="grid gap-5">
      <ActivityForm on={kind === 'contact' ? { contact_id: id } : { deal_id: id }} />
      {!timeline.data ? (
        <SkeletonRows rows={4} />
      ) : entries.length === 0 ? (
        <EmptyState message="Nothing logged yet." />
      ) : (
        <ol ref={listRef} tabIndex={-1} aria-label="Timeline entries" className="grid gap-5 outline-none">
          {entries.map((entry, index) => (
            <li key={entry.id} data-index={index} tabIndex={-1} className="rounded-card outline-offset-4">
              <TimelineEntry
                entry={entry}
                showDeal={kind === 'contact'}
                today={today}
                onEdit={() => canEdit(entry) && setEditing(entry)}
                onDelete={() => canEdit(entry) && setDeleting(entry)}
              />
            </li>
          ))}
        </ol>
      )}
      {timeline.hasNextPage && (
        <div className="flex items-center gap-3">
          <Button variant="secondary" size="sm" onClick={showOlder} disabled={timeline.isFetchingNextPage}>
            {timeline.isFetchingNextPage ? 'Loading' : 'Show older'}
          </Button>
          <span className="text-[13px] text-muted">
            Showing {number(entries.length)} of {number(total)}
          </span>
        </div>
      )}
      {editing && <EditActivity entry={editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <DeleteActivity
          entry={deleting}
          onClose={() => setDeleting(null)}
          // The entry and its Delete button are gone, so the focus goes to the list.
          onDeleted={() => requestAnimationFrame(() => listRef.current?.focus())}
        />
      )}
    </div>
  )
}
