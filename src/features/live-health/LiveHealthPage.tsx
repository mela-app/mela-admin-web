import { getRouteApi } from '@tanstack/react-router'
import type { ColumnDef } from '@tanstack/react-table'
import { Activity, Download } from 'lucide-react'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { DataTable, Pagination } from '../../components/ui/DataTable'
import { EmptyState } from '../../components/ui/feedback'
import { Segmented } from '../../components/ui/forms'
import { PageHeader, RelativeTime } from '../../components/ui/misc'
import { liveName } from '../../lib/live-name'
import { DEFAULT_PAGE_SIZE } from '../../lib/search'
import { GRADE_LABELS, GRADE_TONES, kbps, measure, picture } from './health-format'
import { useLiveHealthList } from './queries'
import type { HealthListItem } from './types'
import { useHealthExport } from './useHealthExport'

const routeApi = getRouteApi('/_app/live-health')

const DAY_OPTIONS = [
  { value: '1', label: '24 hours' },
  { value: '7', label: '7 days' },
  { value: '30', label: '30 days' },
] as const

const columns: Array<ColumnDef<HealthListItem>> = [
  {
    id: 'live',
    header: 'Live',
    cell: ({ row }) => (
      <div className="min-w-0">
        <span className="block truncate font-medium text-zinc-900">{liveName(row.original.live)}</span>
        <span className="block truncate text-xs text-zinc-500">
          {row.original.live.status === 'LIVE' ? 'Live now' : <RelativeTime value={row.original.lastAt} />}
        </span>
      </div>
    ),
  },
  {
    id: 'grade',
    header: 'Health',
    meta: { className: 'w-24' },
    cell: ({ row }) => <Badge tone={GRADE_TONES[row.original.grade]}>{GRADE_LABELS[row.original.grade]}</Badge>,
  },
  {
    id: 'viewers',
    header: 'Viewers',
    meta: { className: 'w-20 text-right' },
    cell: ({ row }) => <span className="tabular-nums">{row.original.viewers}</span>,
  },
  {
    id: 'host',
    header: 'Host sent',
    meta: { className: 'w-40' },
    cell: ({ row }) => (
      <span className="text-xs text-zinc-700">
        {kbps(row.original.hostSendKbps)}
        {row.original.hostHeight ? ` · ${picture(row.original.hostHeight)}` : ''}
        {(row.original.hostLimitBandwidthPct ?? 0) >= 15 && (
          <span className="block text-amber-700">held back {row.original.hostLimitBandwidthPct}%</span>
        )}
      </span>
    ),
  },
  {
    id: 'received',
    header: 'Viewers got',
    meta: { className: 'w-32' },
    cell: ({ row }) => <span className="text-xs text-zinc-700">{kbps(row.original.viewerKbps)}</span>,
  },
  {
    id: 'loss',
    header: 'Lost',
    meta: { className: 'w-20 text-right' },
    cell: ({ row }) => <span className="tabular-nums">{measure(row.original.viewerLossPct, '%')}</span>,
  },
  {
    id: 'freezes',
    header: 'Freezes/min',
    meta: { className: 'w-24 text-right' },
    cell: ({ row }) => <span className="tabular-nums">{measure(row.original.freezesPerMinute)}</span>,
  },
  {
    id: 'rtt',
    header: 'Round trip',
    meta: { className: 'w-24 text-right' },
    cell: ({ row }) => <span className="tabular-nums">{measure(row.original.rttMs, ' ms')}</span>,
  },
]

/**
 * How each live's video and sound got through (docs/features/live-health.md),
 * as the host's and the viewers' apps measured it: newest first, each with a
 * grade. Opening one says where the trouble came from.
 */
export function LiveHealthPage() {
  const search = routeApi.useSearch()
  const navigate = routeApi.useNavigate()
  const days = Number(search.days ?? '7')
  const list = useLiveHealthList(days, search.page ?? 1)
  const { exporting, exportHealth } = useHealthExport()

  return (
    <>
      <PageHeader
        title="Live health"
        description="How each live's video and sound reached people, measured by the host's and viewers' apps every 10 seconds: what the host's phone sent, what viewers received, what got lost, how often the picture froze. Open a live to see where trouble came from."
        actions={
          <Button
            icon={<Download />}
            loading={exporting === 'all'}
            disabled={exporting !== null}
            onClick={() => void exportHealth(days)}
          >
            Export latest lives
          </Button>
        }
      />
      <div className="space-y-6">
        <Segmented
          label="Time"
          value={String(days) as (typeof DAY_OPTIONS)[number]['value']}
          options={DAY_OPTIONS.map((option) => ({ value: option.value, label: option.label }))}
          onChange={(value) =>
            void navigate({ search: (previous) => ({ ...previous, days: value === '7' ? undefined : value, page: undefined }) })
          }
        />
        <Card title="Measured lives, newest first" flush>
          <DataTable
            label="Measured lives"
            columns={columns}
            data={list.data?.items}
            getRowId={(row) => row.live.id}
            loading={list.isFetching}
            error={list.error}
            onRetry={() => void list.refetch()}
            onRowClick={(row) => void navigate({ to: '/live-health/$streamId', params: { streamId: row.live.id } })}
            fixedMinWidth="min-w-[900px]"
            empty={
              <EmptyState
                icon={<Activity />}
                title="No measured lives"
                description="Lives are measured from the app version that reports connection health on. Start a live with it, and it shows up here within a minute."
              />
            }
          />
          {list.data && list.data.total > 0 && (
            <Pagination
              page={search.page ?? 1}
              pageSize={DEFAULT_PAGE_SIZE}
              total={list.data.total}
              onPageChange={(page) => void navigate({ search: (previous) => ({ ...previous, page }) })}
            />
          )}
        </Card>
      </div>
    </>
  )
}
