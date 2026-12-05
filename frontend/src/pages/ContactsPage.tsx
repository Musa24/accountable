import { Plus } from 'lucide-react'
import { useState } from 'react'
import { ContactForm } from '../components/forms/ContactForm.tsx'
import { PageHeader } from '../components/layout/PageHeader.tsx'
import { ContactsTable } from '../components/records/ContactsTable.tsx'
import { Button } from '../components/ui/Button.tsx'
import { Panel } from '../components/ui/Panel.tsx'

export function ContactsPage() {
  const [adding, setAdding] = useState(false)
  return (
    <>
      <PageHeader
        title="Contacts"
        action={
          <Button icon={<Plus size={18} aria-hidden="true" />} onClick={() => setAdding(true)}>
            Add contact
          </Button>
        }
      />
      <Panel>
        <ContactsTable onAdd={() => setAdding(true)} />
      </Panel>
      {adding && <ContactForm onClose={() => setAdding(false)} />}
    </>
  )
}
