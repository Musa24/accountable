import { type Ref, useEffect, useState } from 'react'
import { useContacts, useOrganizations } from '../../api/hooks.ts'
import type { Option } from '../../lib/schemas.ts'
import { Picker } from '../ui/Picker.tsx'

const RESULTS = 25

/** The value after it has stopped changing for a moment. */
export function useSettled<T>(value: T, ms = 200): T {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms)
    return () => clearTimeout(timer)
  }, [value, ms])
  return settled
}

type Common = {
  id?: string
  value: Option | null
  onChange: (option: Option | null) => void
  ref?: Ref<HTMLButtonElement>
  'aria-invalid'?: boolean
  'aria-describedby'?: string
}

/** Searches every organization on the server as you type. */
export function OrganizationPicker({ optional = false, ...props }: Common & { optional?: boolean }) {
  const [search, setSearch] = useState('')
  const q = useSettled(search.trim())
  const found = useOrganizations({ q: q || undefined, sort: 'name', page_size: RESULTS })
  const options = (found.data?.items ?? []).map((org) => ({ id: org.id, label: org.name, detail: org.industry }))
  return (
    <Picker
      {...props}
      placeholder="Choose an organization"
      options={options}
      loading={found.isFetching}
      search={search}
      onSearch={setSearch}
      clearLabel={optional ? 'No organization' : undefined}
      emptyText={q ? `No organizations match '${q}'` : 'No organizations yet'}
    />
  )
}

/** Only contacts at the chosen organization (spec 3.7). */
export function ContactPicker({ organizationId, ...props }: Common & { organizationId: number | null }) {
  const [search, setSearch] = useState('')
  const q = useSettled(search.trim())
  const found = useContacts(
    { q: q || undefined, sort: 'name', page_size: RESULTS, organization_id: organizationId ?? undefined },
    organizationId !== null,
  )
  const options = (found.data?.items ?? []).map((contact) => ({
    id: contact.id,
    label: contact.name,
    detail: contact.job_title,
  }))
  return (
    <Picker
      {...props}
      placeholder={organizationId === null ? 'Choose an organization first' : 'Choose a main contact'}
      disabled={organizationId === null}
      options={options}
      loading={found.isFetching}
      search={search}
      onSearch={setSearch}
      clearLabel="No main contact"
      emptyText={q ? `No contacts match '${q}'` : 'No contacts at this organization'}
    />
  )
}
