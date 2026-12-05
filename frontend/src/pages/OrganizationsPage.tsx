import { Plus } from 'lucide-react'
import { useState } from 'react'
import { OrganizationForm } from '../components/forms/OrganizationForm.tsx'
import { PageHeader } from '../components/layout/PageHeader.tsx'
import { OrganizationsTable } from '../components/records/OrganizationsTable.tsx'
import { Button } from '../components/ui/Button.tsx'
import { Panel } from '../components/ui/Panel.tsx'

export function OrganizationsPage() {
  const [adding, setAdding] = useState(false)
  return (
    <>
      <PageHeader
        title="Organizations"
        action={
          <Button icon={<Plus size={18} aria-hidden="true" />} onClick={() => setAdding(true)}>
            Add organization
          </Button>
        }
      />
      <Panel>
        <OrganizationsTable onAdd={() => setAdding(true)} />
      </Panel>
      {adding && <OrganizationForm onClose={() => setAdding(false)} />}
    </>
  )
}
