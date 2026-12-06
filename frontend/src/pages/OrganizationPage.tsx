import { Plus } from 'lucide-react'
import { useNavigate } from 'react-router'
import { isNotFound } from '../api/client.ts'
import { useOrganization } from '../api/hooks.ts'
import type { Organization } from '../api/types.ts'
import { ContactForm } from '../components/forms/ContactForm.tsx'
import { DealForm } from '../components/forms/DealForm.tsx'
import { OrganizationForm } from '../components/forms/OrganizationForm.tsx'
import { PageHeader } from '../components/layout/PageHeader.tsx'
import { ContactsTable } from '../components/records/ContactsTable.tsx'
import { DealsTable } from '../components/records/DealsTable.tsx'
import { DeleteRecord } from '../components/records/DeleteRecord.tsx'
import { DetailList, Empty, FigureTile, RecordSkeleton } from '../components/records/Details.tsx'
import { WebsiteLink } from '../components/records/WebsiteLink.tsx'
import { Button } from '../components/ui/Button.tsx'
import { Panel } from '../components/ui/Panel.tsx'
import { count, money } from '../lib/format.ts'
import { NotFoundPage } from './NotFoundPage.tsx'
import { EditDelete, usePageDialog, useRecordId } from './recordPage.tsx'

/** The organization's fields, in the Details panel. */
function OrganizationDetails({ org }: { org: Organization }) {
  return (
    <DetailList
      items={[
        {
          label: 'Website',
          value: org.website ? <WebsiteLink url={org.website} /> : <Empty />,
        },
        { label: 'Industry', value: org.industry ?? <Empty /> },
        {
          label: 'Notes',
          value: org.notes ? <span className="whitespace-pre-line">{org.notes}</span> : <Empty />,
        },
      ]}
    />
  )
}

export function OrganizationPage() {
  const id = useRecordId()
  const navigate = useNavigate()
  const result = useOrganization(id ?? 0, id !== null)
  const { dialog, open, close } = usePageDialog<'edit' | 'delete' | 'add-contact' | 'add-deal'>()

  if (id === null || isNotFound(result.error)) return <NotFoundPage what="Organization" />
  if (!result.data) return <RecordSkeleton />
  const org = result.data
  const self = { id: org.id, label: org.name }

  return (
    <>
      <PageHeader
        title={org.name}
        subtitle={org.industry ?? undefined}
        action={<EditDelete onEdit={() => open('edit')} onDelete={() => open('delete')} />}
      />
      <div className="mb-6 grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-6 max-[1180px]:grid-cols-1">
        <Panel title="Details" titleId="organization-details">
          <OrganizationDetails org={org} />
        </Panel>
        <div className="grid content-start gap-4 sm:grid-cols-3">
          <FigureTile
            label="Open pipeline (USD)"
            value={money(org.open_pipeline)}
            detail={count(org.open_deal_count, 'open deal')}
          />
          <FigureTile
            label="Expected revenue (USD)"
            value={money(org.expected_revenue)}
            detail="Value times probability"
          />
          <FigureTile label="Won to date (USD)" value={money(org.won_to_date)} detail="Every deal won" />
        </div>
      </div>

      <Panel
        className="mb-6"
        title="Contacts"
        titleId="organization-contacts"
        action={
          <Button size="sm" icon={<Plus size={16} aria-hidden="true" />} onClick={() => open('add-contact')}>
            Add contact
          </Button>
        }
      >
        <ContactsTable prefix="contacts" organizationId={org.id} onAdd={() => open('add-contact')} />
      </Panel>
      <Panel
        title="Deals"
        titleId="organization-deals"
        action={
          <Button size="sm" icon={<Plus size={16} aria-hidden="true" />} onClick={() => open('add-deal')}>
            Add deal
          </Button>
        }
      >
        <DealsTable prefix="deals" organizationId={org.id} onAdd={() => open('add-deal')} />
      </Panel>

      {dialog === 'edit' && <OrganizationForm id={org.id} onClose={close} />}
      {dialog === 'delete' && (
        <DeleteRecord kind="organization" id={org.id} onClose={close} onDeleted={() => navigate('/organizations')} />
      )}
      {dialog === 'add-contact' && <ContactForm organization={self} onClose={close} />}
      {dialog === 'add-deal' && <DealForm defaults={{ organization: self }} onClose={close} />}
    </>
  )
}
