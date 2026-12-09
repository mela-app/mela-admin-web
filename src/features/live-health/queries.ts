import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from '../../lib/api'
import { DEFAULT_PAGE_SIZE } from '../../lib/search'
import type { HealthListPage, HealthReport } from './types'

/** Lives measured in the last [days], newest first. */
export function useLiveHealthList(days: number, page: number) {
  return useQuery({
    queryKey: ['live-health', days, page],
    queryFn: ({ signal }) =>
      api<HealthListPage>('/admin/live-health', { signal, query: { days, page, pageSize: DEFAULT_PAGE_SIZE } }),
    placeholderData: keepPreviousData,
    // Lives running now keep sending readings.
    refetchInterval: 60_000,
  })
}

/** One live in full - refreshed every half minute while it's on. */
export function useLiveHealth(streamId: string) {
  return useQuery({
    queryKey: ['live-health', 'live', streamId],
    queryFn: ({ signal }) => api<HealthReport>(`/admin/live-health/${encodeURIComponent(streamId)}`, { signal }),
    refetchInterval: (query) => (query.state.data?.live.status === 'LIVE' ? 30_000 : false),
  })
}
