import { Keyboard, Plus } from 'lucide-react'
import { useState } from 'react'
import { useMeta, usePipeline } from '../api/hooks.ts'
import type { StageKey } from '../api/types.ts'
import { DealForm } from '../components/forms/DealForm.tsx'
import { PageHeader } from '../components/layout/PageHeader.tsx'
import { Board } from '../components/pipeline/Board.tsx'
import { Button } from '../components/ui/Button.tsx'
import { Skeleton } from '../components/ui/Skeleton.tsx'
import { money, number } from '../lib/format.ts'

function Figure({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className="num text-[22px] font-semibold tracking-[-0.02em]">{value}</dd>
    </div>
  )
}

/**
 * The board fills the window below the header, so the header stays in view and each column scrolls.
 * It ends 28px above the window's bottom, as in mockup C: the main area's 32px top padding plus
 * 28px make 60px, and -mb-5 takes back 20 of the main area's 48px bottom padding.
 */
export function PipelinePage() {
  const board = usePipeline()
  const meta = useMeta()
  const [adding, setAdding] = useState<StageKey | null>(null)
  const totals = board.data?.totals

  return (
    <div className="-mb-5 flex h-[calc(100vh-60px)] min-h-[560px] flex-col">
      <PageHeader
        title="Pipeline"
        align="end"
        action={
          <Button icon={<Plus size={18} aria-hidden="true" />} onClick={() => setAdding('new')}>
            Add deal
          </Button>
        }
      >
        <dl className="mt-2.5 flex gap-9" aria-label="Open deals">
          {totals ? (
            <>
              <Figure value={number(totals.count)} label="open deals" />
              <Figure value={money(totals.value)} label="total value" />
              <Figure value={money(totals.expected_revenue)} label="expected revenue" />
            </>
          ) : (
            <Skeleton className="h-12 w-96" />
          )}
        </dl>
      </PageHeader>
      <p className="-mt-1.5 mb-2.5 flex items-center gap-2 text-[13px] text-muted">
        <Keyboard size={16} aria-hidden="true" />
        Drag a card to move it. With the keyboard, press Space on a card, move it with the arrow keys, then press Space
        again.
      </p>
      {board.data && meta.data ? (
        <Board board={board.data} meta={meta.data} onAdd={setAdding} />
      ) : (
        <div className="grid flex-1 grid-cols-6 gap-3" role="status" aria-label="Loading">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="grid content-start gap-2">
              <Skeleton className="h-24 rounded-column" />
              <Skeleton className="h-28 rounded-card" />
              <Skeleton className="h-28 rounded-card" />
            </div>
          ))}
        </div>
      )}
      {adding && <DealForm defaults={{ stage: adding }} onClose={() => setAdding(null)} />}
    </div>
  )
}
