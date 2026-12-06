import { Link, useNavigate } from 'react-router'
import { isNotFound } from '../api/client.ts'
import { useDeal } from '../api/hooks.ts'
import type { Deal } from '../api/types.ts'
import { DealForm } from '../components/forms/DealForm.tsx'
import { PageHeader } from '../components/layout/PageHeader.tsx'
import { ChangeStage, StageRow } from '../components/records/ChangeStage.tsx'
import { DeleteRecord } from '../components/records/DeleteRecord.tsx'
import { DetailList, Empty, FigureTile, RecordSkeleton } from '../components/records/Details.tsx'
import { Timeline } from '../components/timeline/Timeline.tsx'
import { LateBadge } from '../components/ui/Badge.tsx'
import { Panel } from '../components/ui/Panel.tsx'
import { date, isoDay, money, percent } from '../lib/format.ts'
import { NotFoundPage } from './NotFoundPage.tsx'
import { EditDelete, usePageDialog, useRecordId } from './recordPage.tsx'

/** The deal's fields, in the Details panel. */
function DealDetails({ deal }: { deal: Deal }) {
  return (
    <DetailList
      items={[
        {
          label: 'Organization',
          value: (
            <Link to={`/organizations/${deal.organization_id}`} className="link">
              {deal.organization_name}
            </Link>
          ),
        },
        {
          label: 'Main contact',
          value:
            deal.contact_id !== null ? (
              <Link to={`/contacts/${deal.contact_id}`} className="link">
                {deal.contact_name}
              </Link>
            ) : (
              <Empty>No main contact</Empty>
            ),
        },
        { label: 'Added', value: <span className="num">{date(isoDay(new Date(deal.created_at)))}</span> },
      ]}
    />
  )
}

export function DealPage() {
  const id = useRecordId()
  const navigate = useNavigate()
  const result = useDeal(id ?? 0, id !== null)
  const { dialog, open, close } = usePageDialog<'edit' | 'delete'>()

  if (id === null || isNotFound(result.error)) return <NotFoundPage what="Deal" />
  if (!result.data) return <RecordSkeleton />
  const deal = result.data

  return (
    <>
      <PageHeader
        title={deal.name}
        subtitle={
          <Link to={`/organizations/${deal.organization_id}`} className="link">
            {deal.organization_name}
          </Link>
        }
        action={
          <>
            <ChangeStage deal={deal} />
            <EditDelete onEdit={() => open('edit')} onDelete={() => open('delete')} />
          </>
        }
      />
      <div className="mb-6">
        <StageRow stage={deal.stage} />
      </div>
      <div className="mb-6 grid grid-cols-4 gap-4 max-[1180px]:grid-cols-2">
        <FigureTile label="Value (USD)" value={money(deal.value)} />
        <FigureTile label="Probability" value={percent(deal.probability)} />
        <FigureTile
          label="Expected revenue (USD)"
          value={deal.expected_revenue === null ? <Empty /> : money(deal.expected_revenue)}
          detail={deal.expected_revenue === null ? 'Closed deals have none' : 'Value times probability'}
        />
        <FigureTile
          label="Close date"
          value={date(deal.close_date)}
          detail={deal.late ? <LateBadge days={deal.days_late} /> : undefined}
        />
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] items-start gap-6 max-[1180px]:grid-cols-1">
        <Panel title="Details" titleId="deal-details">
          <DealDetails deal={deal} />
        </Panel>
        <Panel title="Timeline" titleId="deal-timeline">
          <Timeline kind="deal" id={deal.id} />
        </Panel>
      </div>

      {dialog === 'edit' && <DealForm id={deal.id} onClose={close} />}
      {dialog === 'delete' && (
        <DeleteRecord kind="deal" id={deal.id} onClose={close} onDeleted={() => navigate('/deals')} />
      )}
    </>
  )
}
