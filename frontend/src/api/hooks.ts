import {
  type QueryClient,
  type QueryKey,
  type UseQueryResult,
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { type Move, applyMove } from '../lib/pipeline.ts'
import { api, query } from './client.ts'
import type {
  Activity,
  ActivityInput,
  Board,
  ContactDetail,
  ContactInput,
  ContactPage,
  ContactPreview,
  ContactSaved,
  Dashboard,
  Deal,
  DealInput,
  DealPreview,
  Meta,
  Organization,
  OrganizationInput,
  OrganizationPreview,
  OrganizationRow,
  Page,
  StageKey,
  Timeline,
} from './types.ts'

export type RecordKind = 'organization' | 'contact' | 'deal'
export type ListParams = {
  q?: string
  sort?: string
  order?: 'asc' | 'desc'
  page?: number
  page_size?: number
  status?: string
  stage?: string
  organization_id?: number
  contact_id?: number
}

const PLURAL: Record<RecordKind, string> = { organization: 'organizations', contact: 'contacts', deal: 'deals' }
const TIMELINE_PAGE = 30

export const keys = {
  meta: ['meta'] as const,
  list: (kind: RecordKind, params: ListParams) => [PLURAL[kind], params] as const,
  record: (kind: RecordKind, id: number) => [kind, id] as const,
  industries: ['industries'] as const,
  timeline: (kind: 'contact' | 'deal', id: number) => ['timeline', kind, id] as const,
  pipeline: ['pipeline'] as const,
  dashboard: ['dashboard'] as const,
  preview: (kind: RecordKind, id: number) => ['delete-preview', kind, id] as const,
}

// Reading

export function useMeta() {
  return useQuery({ queryKey: keys.meta, queryFn: () => api<Meta>('/meta'), staleTime: 60_000 })
}

export function useOrganizations(params: ListParams, enabled = true) {
  return useQuery({
    queryKey: keys.list('organization', params),
    queryFn: () => api<Page<OrganizationRow>>(`/organizations${query(params)}`),
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useContacts(params: ListParams, enabled = true) {
  return useQuery({
    queryKey: keys.list('contact', params),
    queryFn: () => api<ContactPage>(`/contacts${query(params)}`),
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useDeals(params: ListParams, enabled = true) {
  return useQuery({
    queryKey: keys.list('deal', params),
    queryFn: () => api<Page<Deal>>(`/deals${query(params)}`),
    placeholderData: keepPreviousData,
    enabled,
  })
}

/**
 * For an edit form: the record, once it has been fetched since the form opened. The cache may hold
 * an older copy, and a form sends every field, so starting from it would undo changes made since,
 * such as a deal moved on the board.
 */
export function freshRecord<T>(record: UseQueryResult<T>): T | undefined {
  return record.isFetchedAfterMount && !record.isError ? record.data : undefined
}

export function useOrganization(id: number, enabled = true) {
  return useQuery({
    queryKey: keys.record('organization', id),
    queryFn: () => api<Organization>(`/organizations/${id}`),
    enabled,
  })
}

export function useContact(id: number, enabled = true) {
  return useQuery({
    queryKey: keys.record('contact', id),
    queryFn: () => api<ContactDetail>(`/contacts/${id}`),
    enabled,
  })
}

export function useDeal(id: number, enabled = true) {
  return useQuery({ queryKey: keys.record('deal', id), queryFn: () => api<Deal>(`/deals/${id}`), enabled })
}

export function useIndustries() {
  return useQuery({ queryKey: keys.industries, queryFn: () => api<string[]>('/industries') })
}

export function useTimeline(kind: 'contact' | 'deal', id: number) {
  return useInfiniteQuery({
    queryKey: keys.timeline(kind, id),
    queryFn: ({ pageParam }) =>
      api<Timeline>(`/${PLURAL[kind]}/${id}/timeline${query({ offset: pageParam, limit: TIMELINE_PAGE })}`),
    initialPageParam: 0,
    getNextPageParam: (last) => (last.offset + last.items.length < last.total ? last.offset + last.limit : undefined),
  })
}

export function usePipeline() {
  return useQuery({ queryKey: keys.pipeline, queryFn: () => api<Board>('/pipeline') })
}

export function useDashboard() {
  return useQuery({ queryKey: keys.dashboard, queryFn: () => api<Dashboard>('/dashboard') })
}

export function useDeletePreview(kind: RecordKind, id: number | null) {
  return useQuery({
    queryKey: keys.preview(kind, id ?? 0),
    queryFn: () =>
      api<OrganizationPreview | ContactPreview | DealPreview>(`/${PLURAL[kind]}/${id}/delete-preview`),
    enabled: id !== null,
    staleTime: 0,
    gcTime: 0,
  })
}

// Changing

/** After any change, everything is stale, so every screen shows it when you come back to it. */
export function refreshAll(client: QueryClient, except?: (key: QueryKey) => boolean) {
  return client.invalidateQueries(except ? { predicate: (q) => !except(q.queryKey) } : undefined)
}

function useChange<TInput, TResult>(fn: (input: TInput) => Promise<TResult>) {
  const client = useQueryClient()
  return useMutation({ mutationFn: fn, onSuccess: () => refreshAll(client) })
}

export function useSaveOrganization() {
  return useChange(({ id, input }: { id?: number; input: OrganizationInput }) =>
    id
      ? api<Organization>(`/organizations/${id}`, { method: 'PATCH', body: input })
      : api<Organization>('/organizations', { method: 'POST', body: input }),
  )
}

export function useSaveContact() {
  return useChange(({ id, input }: { id?: number; input: ContactInput }) =>
    id
      ? api<ContactSaved>(`/contacts/${id}`, { method: 'PATCH', body: input })
      : api<ContactSaved>('/contacts', { method: 'POST', body: input }),
  )
}

export function useSaveDeal() {
  return useChange(({ id, input }: { id?: number; input: Partial<DealInput> }) =>
    id
      ? api<Deal>(`/deals/${id}`, { method: 'PATCH', body: input })
      : api<Deal>('/deals', { method: 'POST', body: input }),
  )
}

/** The "Change stage" menu: only the stage is sent, so the backend fills in the rest. */
export function useChangeStage() {
  return useChange(({ id, stage }: { id: number; stage: StageKey }) =>
    api<Deal>(`/deals/${id}`, { method: 'PATCH', body: { stage } }),
  )
}

const MOVE = ['move-deal'] as const

/**
 * A move on the pipeline board. The board changes at once, before the save comes back.
 * Saves share a scope, so two quick moves reach the backend in the order they were made.
 * If a save fails, the board goes back to how it was. After the last save, everything
 * is refetched, so the board takes the backend's answer.
 */
export function useMoveDeal(meta: Meta | undefined) {
  const client = useQueryClient()
  return useMutation({
    mutationKey: MOVE,
    scope: { id: 'move-deal' },
    mutationFn: (move: Move) =>
      api<Deal>(`/deals/${move.dealId}/move`, {
        method: 'POST',
        body: { stage: move.stage, before_deal_id: move.beforeDealId },
      }),
    onMutate: async (move) => {
      // A refetch landing now would overwrite the move on screen.
      await client.cancelQueries({ queryKey: keys.pipeline })
      const previous = client.getQueryData<Board>(keys.pipeline)
      if (previous && meta) client.setQueryData(keys.pipeline, applyMove(previous, move, meta))
      return { previous }
    },
    onError: (_error, _move, context) => {
      if (context?.previous) client.setQueryData(keys.pipeline, context.previous)
    },
    onSettled: () => {
      if (client.isMutating({ mutationKey: MOVE }) === 1) return refreshAll(client)
    },
  })
}

export function useSaveActivity() {
  return useChange(({ id, input }: { id?: number; input: Partial<ActivityInput> }) =>
    id
      ? api<Activity>(`/activities/${id}`, { method: 'PATCH', body: input })
      : api<Activity>('/activities', { method: 'POST', body: input }),
  )
}

export function useDeleteActivity() {
  return useChange((id: number) => api<void>(`/activities/${id}`, { method: 'DELETE' }))
}

function concerns(key: QueryKey, kind: RecordKind, id: number): boolean {
  const [first, second, third] = key
  if (first === kind && second === id) return true
  if ((first === 'timeline' || first === 'delete-preview') && second === kind && third === id) return true
  return false
}

/**
 * Deleting a record. Its own queries are left alone rather than refetched, since
 * the page showing it may still be on screen for a moment and would ask for a
 * record that no longer exists. Unused ones are dropped.
 */
export function useDeleteRecord(kind: RecordKind) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api<void>(`/${PLURAL[kind]}/${id}`, { method: 'DELETE' }),
    onSuccess: (_result, id) => {
      for (const found of client.getQueryCache().findAll({ predicate: (q) => concerns(q.queryKey, kind, id) })) {
        if (found.getObserversCount() === 0) client.removeQueries({ queryKey: found.queryKey, exact: true })
      }
      return refreshAll(client, (key) => concerns(key, kind, id))
    },
  })
}
