/** Types for every answer in spec 7.4. Dates are 'YYYY-MM-DD'; timestamps are ISO 8601 in UTC. */

export type StageKey = 'new' | 'qualified' | 'proposal' | 'negotiation' | 'won' | 'lost'
export type Status = 'lead' | 'qualified' | 'customer'
export type ActivityType = 'note' | 'call' | 'email' | 'stage_change'

export type StageInfo = { key: StageKey; label: string; open: boolean; probability: number }
/** default_close_date: a new deal's close date when none is chosen (30 days from today). */
export type Meta = { today: string; default_close_date: string; stages: StageInfo[] }

export type Page<T> = { items: T[]; total: number; page: number; page_size: number }

export type OrganizationRow = {
  id: number
  name: string
  website: string | null
  industry: string | null
  contact_count: number
  open_deal_count: number
  open_pipeline: number
}

export type Organization = OrganizationRow & {
  notes: string | null
  expected_revenue: number
  won_to_date: number
  created_at: string
  updated_at: string
}

export type Contact = {
  id: number
  name: string
  email: string | null
  phone: string | null
  job_title: string | null
  organization_id: number | null
  organization_name: string | null
  status: Status
  created_at: string
  updated_at: string
}

export type ContactDetail = Contact & { deal_count: number }
export type ContactSaved = ContactDetail & { cleared_deals: { id: number; name: string }[] }
export type StatusCounts = { all: number; lead: number; qualified: number; customer: number }
export type ContactPage = Page<Contact> & { counts: StatusCounts }

export type Deal = {
  id: number
  name: string
  organization_id: number
  organization_name: string
  contact_id: number | null
  contact_name: string | null
  stage: StageKey
  value: number
  probability: number
  expected_revenue: number | null
  close_date: string
  late: boolean
  days_late: number
  position: number
  furthest_stage: StageKey
  created_at: string
  updated_at: string
}

export type Activity = {
  id: number
  type: ActivityType
  contact_id: number | null
  contact_name: string | null
  deal_id: number | null
  deal_name: string | null
  description: string
  occurred_at: string
  follow_up_date: string | null
  done: boolean
  from_stage: StageKey | null
  to_stage: StageKey | null
  created_at: string
  updated_at: string
}

export type Timeline = { items: Activity[]; total: number; offset: number; limit: number }

export type Card = {
  id: number
  name: string
  organization_id: number
  organization_name: string
  stage: StageKey
  value: number
  probability: number
  expected_revenue: number | null
  close_date: string
  late: boolean
  days_late: number
  position: number
}

export type Column = {
  stage: StageKey
  label: string
  open: boolean
  count: number
  value: number
  expected_revenue: number | null
  cards: Card[]
}

export type Totals = { count: number; value: number; expected_revenue: number }
export type Board = { columns: Column[]; totals: Totals; closed_days: number }

export type OrganizationPreview = { name: string; contacts: number; deals: number; activities: number }
export type ContactPreview = { name: string; activities: number; deals: number }
export type DealPreview = { name: string; activities: number }

export type FollowUp = Activity & { due_in: number }

export type Dashboard = {
  today: string
  revenue_won: { this_month: number; last_month: number }
  deals_won: { this_month: number; last_month: number }
  open_pipeline: { value: number; count: number; late: number }
  expected_revenue: number
  months: { month: string; revenue_won: number; won: number; lost: number }[]
  pipeline_by_stage: { stage: StageKey; value: number; count: number; expected_revenue: number }[]
  funnel: {
    rows: { stage: StageKey; count: number; value: number; share_of_previous: number | null }[]
    value_added: number
    value_won: number
    won_share: number | null
  }
  follow_ups: { overdue: FollowUp[]; due_soon: FollowUp[] }
  recent: Activity[]
}

// What the API accepts

export type OrganizationInput = {
  name: string
  website: string | null
  industry: string | null
  notes: string | null
}

export type ContactInput = {
  name: string
  email: string | null
  phone: string | null
  job_title: string | null
  organization_id: number | null
  status: Status
}

export type DealInput = {
  name: string
  organization_id: number
  contact_id: number | null
  stage: StageKey
  value: number
  probability: number
  close_date: string
}

export type ActivityInput = {
  type: Exclude<ActivityType, 'stage_change'>
  contact_id?: number | null
  deal_id?: number | null
  description: string
  occurred_at: string
  follow_up_date: string | null
  done?: boolean
}
