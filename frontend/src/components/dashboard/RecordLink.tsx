import { CircleDollarSign, User } from 'lucide-react'
import { Link } from 'react-router'
import type { Activity } from '../../api/types.ts'

/** The contact or deal an activity is on, as a link. */
export function RecordLink({
  item,
  icon = true,
}: {
  item: Pick<Activity, 'contact_id' | 'contact_name' | 'deal_id' | 'deal_name'>
  icon?: boolean
}) {
  const onDeal = item.deal_id !== null
  const Icon = onDeal ? CircleDollarSign : User
  return (
    <Link
      to={onDeal ? `/deals/${item.deal_id}` : `/contacts/${item.contact_id}`}
      className="inline-flex min-w-0 items-start gap-1.5 text-[13px] text-cerulean-dark no-underline hover:underline"
    >
      {icon && <Icon size={13} className="mt-[3px] shrink-0" aria-hidden="true" />}
      <span>{onDeal ? item.deal_name : item.contact_name}</span>
    </Link>
  )
}
