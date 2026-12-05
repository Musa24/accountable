import { Plus } from 'lucide-react'
import { useState } from 'react'
import { DealForm } from '../components/forms/DealForm.tsx'
import { PageHeader } from '../components/layout/PageHeader.tsx'
import { DealsTable } from '../components/records/DealsTable.tsx'
import { Button } from '../components/ui/Button.tsx'
import { Panel } from '../components/ui/Panel.tsx'

export function DealsPage() {
  const [adding, setAdding] = useState(false)
  return (
    <>
      <PageHeader
        title="Deals"
        action={
          <Button icon={<Plus size={18} aria-hidden="true" />} onClick={() => setAdding(true)}>
            Add deal
          </Button>
        }
      />
      <Panel>
        <DealsTable onAdd={() => setAdding(true)} />
      </Panel>
      {adding && <DealForm onClose={() => setAdding(false)} />}
    </>
  )
}
