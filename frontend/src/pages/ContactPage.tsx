import { Plus } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { isNotFound } from '../api/client.ts'
import { useContact } from '../api/hooks.ts'
import type { ContactDetail } from '../api/types.ts'
import { ContactForm } from '../components/forms/ContactForm.tsx'
import { DealForm } from '../components/forms/DealForm.tsx'
import { PageHeader } from '../components/layout/PageHeader.tsx'
import { DealsTable } from '../components/records/DealsTable.tsx'
import { DeleteRecord } from '../components/records/DeleteRecord.tsx'
import { DetailList, Empty, RecordSkeleton } from '../components/records/Details.tsx'
import { StatusBadge } from '../components/ui/Badge.tsx'
import { Button } from '../components/ui/Button.tsx'
import { Panel } from '../components/ui/Panel.tsx'
import type { Option } from '../components/ui/Picker.tsx'
import { Timeline } from '../components/timeline/Timeline.tsx'
import { NotFoundPage } from './NotFoundPage.tsx'
import { EditDelete, usePageDialog, useRecordId } from './recordPage.tsx'

/** Their organization, which a new deal of theirs starts with, or null when they have none. */
function organizationOf(contact: ContactDetail): Option | null {
  return contact.organization_id !== null
    ? { id: contact.organization_id, label: contact.organization_name ?? '' }
    : null
}

/** The contact's fields, in the Details panel. */
function ContactDetails({ contact, organization }: { contact: ContactDetail; organization: Option | null }) {
  return (
    <DetailList
      items={[
        { label: 'Status', value: <StatusBadge status={contact.status} /> },
        { label: 'Job title', value: contact.job_title ?? <Empty /> },
        {
          label: 'Organization',
          value: organization ? (
            <Link to={`/organizations/${organization.id}`} className="link">
              {organization.label}
            </Link>
          ) : (
            <Empty>No organization</Empty>
          ),
        },
        {
          label: 'Email',
          value: contact.email ? (
            <a href={`mailto:${contact.email}`} className="link">
              {contact.email}
            </a>
          ) : (
            <Empty />
          ),
        },
        {
          label: 'Phone',
          value: contact.phone ? (
            <a href={`tel:${contact.phone}`} className="link num">
              {contact.phone}
            </a>
          ) : (
            <Empty />
          ),
        },
      ]}
    />
  )
}

export function ContactPage() {
  const id = useRecordId()
  const navigate = useNavigate()
  const result = useContact(id ?? 0, id !== null)
  const { dialog, open, close } = usePageDialog<'edit' | 'delete' | 'add-deal'>()

  if (id === null || isNotFound(result.error)) return <NotFoundPage what="Contact" />
  if (!result.data) return <RecordSkeleton />
  const contact = result.data
  const organization = organizationOf(contact)

  return (
    <>
      <PageHeader
        title={contact.name}
        subtitle={
          <span className="mt-1 flex items-center gap-2">
            <StatusBadge status={contact.status} />
            {contact.job_title && <span>{contact.job_title}</span>}
          </span>
        }
        action={<EditDelete onEdit={() => open('edit')} onDelete={() => open('delete')} />}
      />
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] items-start gap-6 max-[1320px]:grid-cols-1">
        <Panel title="Details" titleId="contact-details">
          <ContactDetails contact={contact} organization={organization} />
        </Panel>
        <div className="grid min-w-0 gap-6">
          <Panel
            title="Deals as main contact"
            titleId="contact-deals"
            action={
              organization && (
                <Button size="sm" icon={<Plus size={16} aria-hidden="true" />} onClick={() => open('add-deal')}>
                  Add deal
                </Button>
              )
            }
          >
            <DealsTable
              prefix="deals"
              contactId={contact.id}
              onAdd={organization ? () => open('add-deal') : undefined}
            />
          </Panel>
          <Panel title="Timeline" titleId="contact-timeline">
            <Timeline kind="contact" id={contact.id} />
          </Panel>
        </div>
      </div>

      {dialog === 'edit' && <ContactForm id={contact.id} onClose={close} />}
      {dialog === 'delete' && (
        <DeleteRecord kind="contact" id={contact.id} onClose={close} onDeleted={() => navigate('/contacts')} />
      )}
      {dialog === 'add-deal' && organization && (
        <DealForm defaults={{ organization, contact: { id: contact.id, label: contact.name } }} onClose={close} />
      )}
    </>
  )
}
