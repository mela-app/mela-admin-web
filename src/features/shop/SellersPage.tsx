import { getRouteApi } from '@tanstack/react-router'
import { Store } from 'lucide-react'
import type { ShopSearch, ShopTab } from '../../app/search'
import { Badge } from '../../components/ui/Badge'
import { Card } from '../../components/ui/Card'
import { Pagination } from '../../components/ui/DataTable'
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/feedback'
import { Avatar, PageHeader, RelativeTime, Tabs } from '../../components/ui/misc'
import { SearchInput } from '../../components/ui/SearchInput'
import { cn } from '../../lib/cn'
import { formatNumber } from '../../lib/format'
import { DEFAULT_PAGE_SIZE } from '../../lib/search'
import { useSellers, type SellerFilter } from './queries'
import { SellerView } from './SellerView'
import { CATEGORY_LABELS, SELLER_STATUS_LABELS, SELLER_STATUS_TONES } from './shop-labels'
import type { SellerRow } from './types'

const routeApi = getRouteApi('/_app/shop')

const FILTER_OF: Record<ShopTab, SellerFilter> = {
  applications: 'PENDING',
  closing: 'CLOSE_REQUESTED',
  selling: 'APPROVED',
  paused: 'PAUSED',
  rejected: 'REJECTED',
  revoked: 'REVOKED',
  closed: 'CLOSED',
  all: 'ALL',
}

const EMPTY: Record<ShopTab, { title: string; description: string }> = {
  applications: { title: 'No applications waiting', description: "You're all caught up. New applications show here as people apply in the app." },
  selling: { title: 'No sellers yet', description: 'Approved applications show here.' },
  paused: { title: 'Nobody is paused', description: "Pause a seller from their page when something's wrong." },
  rejected: { title: 'None rejected', description: 'Rejected applications show here.' },
  revoked: { title: 'None revoked', description: 'Sellers who lost their seller status show here.' },
  closing: { title: 'Nobody asked to close', description: 'Sellers who ask to stop selling in the app show here, longest waiting first.' },
  closed: { title: 'No closed shops', description: 'Shops closed at their seller’s request show here.' },
  all: { title: 'No applications yet', description: 'People apply to sell from their profile in the app.' },
}

/**
 * Live shopping's sellers (docs/features/shop.md): applications waiting for a
 * decision first - oldest first - then sellers by status, each opened beside
 * the list with what can be done.
 */
export function SellersPage() {
  const search = routeApi.useSearch()
  const navigate = routeApi.useNavigate()
  const tab: ShopTab = search.tab ?? 'applications'
  const update = (patch: Partial<ShopSearch>) => void navigate({ search: (previous) => ({ ...previous, ...patch }) })
  const sellers = useSellers({ status: FILTER_OF[tab], q: search.q }, search)
  const page = sellers.data
  const rows = page?.items ?? []
  const counts = page?.counts

  return (
    <>
      <PageHeader
        title="Sellers"
        description="People who applied to sell in their lives, and the sellers you approved. A seller gets the Seller badge; pausing or revoking takes it away, and so does closing a shop its seller asked to close. Every step is told to them and kept in the audit log."
      />
      <Card flush>
        <div className="px-4 pt-3">
          <Tabs<ShopTab>
            label="Sellers"
            value={tab}
            onChange={(next) => update({ tab: next === 'applications' ? undefined : next, page: undefined, seller: undefined })}
            tabs={[
              { value: 'applications', label: 'Applications', count: counts?.PENDING },
              { value: 'closing', label: 'Asked to close', count: counts?.CLOSE_REQUESTED },
              { value: 'selling', label: 'Selling', count: counts?.APPROVED },
              { value: 'paused', label: 'Paused', count: counts?.PAUSED },
              { value: 'rejected', label: 'Rejected' },
              { value: 'revoked', label: 'Revoked' },
              { value: 'closed', label: 'Closed' },
              { value: 'all', label: 'All' },
            ]}
          />
        </div>
        <div className="grid xl:grid-cols-[26rem_minmax(0,1fr)]">
          <section aria-label="Sellers" className="border-b border-zinc-200 xl:border-r xl:border-b-0">
            <div className="border-b border-zinc-100 p-3">
              <SearchInput
                value={search.q}
                onChange={(q) => update({ q, page: undefined, seller: undefined })}
                placeholder="Shop, name, phone or city…"
                label="Search sellers"
              />
            </div>
            {page && (
              <p className="border-b border-zinc-100 px-4 py-2 text-xs text-zinc-500">
                {formatNumber(page.total)} {page.total === 1 ? 'shop' : 'shops'}
                {search.q ? ' matching' : ''}
              </p>
            )}
            {sellers.isPending && <ListSkeleton />}
            {sellers.isError && !page && <ErrorState error={sellers.error} onRetry={() => void sellers.refetch()} />}
            {page && rows.length === 0 && (
              <EmptyState
                icon={<Store />}
                {...(search.q ? { title: 'No matching shops', description: 'Try another name, phone or city.' } : EMPTY[tab])}
              />
            )}
            {rows.length > 0 && (
              <ul className="divide-y divide-zinc-100">
                {rows.map((row) => (
                  <li key={row.userId}>
                    <SellerListRow
                      row={row}
                      showStatus={tab === 'all'}
                      selected={row.userId === search.seller}
                      onOpen={() => update({ seller: row.userId })}
                    />
                  </li>
                ))}
              </ul>
            )}
            {page && page.total > page.pageSize && (
              <Pagination
                page={search.page ?? 1}
                pageSize={search.pageSize ?? DEFAULT_PAGE_SIZE}
                total={page.total}
                onPageChange={(next) => update({ page: next > 1 ? next : undefined, seller: undefined })}
              />
            )}
          </section>
          <section aria-label="The seller" className="min-w-0">
            {search.seller ? (
              <SellerView key={search.seller} userId={search.seller} />
            ) : (
              <EmptyState
                icon={<Store />}
                title="Pick a shop"
                description="Who applied, their numbers, the shop's details and what you can do show here."
              />
            )}
          </section>
        </div>
      </Card>
    </>
  )
}

function SellerListRow({
  row,
  showStatus,
  selected,
  onOpen,
}: {
  row: SellerRow
  showStatus: boolean
  selected: boolean
  onOpen(): void
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-current={selected || undefined}
      className={cn(
        'flex w-full items-start gap-3 border-l-2 px-4 py-3 text-left hover:bg-zinc-50',
        row.status === 'PENDING' || row.closeRequestedAt ? 'border-l-amber-400' : 'border-l-transparent',
        selected && 'bg-brand-50 hover:bg-brand-50',
      )}
    >
      <Avatar name={row.user.displayName} url={row.user.avatarUrl} size="sm" />
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block truncate text-[13px] font-medium text-zinc-900">{row.shopName}</span>
        <span className="mt-0.5 flex items-baseline gap-1.5 text-xs text-zinc-500">
          <span className="truncate">{row.user.displayName}</span>
          <span className="truncate">@{row.user.username}</span>
        </span>
        <span className="mt-1 block truncate text-xs text-zinc-500">
          {CATEGORY_LABELS[row.category]} · {row.city}
        </span>
        {(showStatus || row.closeRequestedAt) && (
          <span className="mt-1.5 flex flex-wrap gap-1.5">
            {showStatus && <Badge tone={SELLER_STATUS_TONES[row.status]}>{SELLER_STATUS_LABELS[row.status]}</Badge>}
            {row.closeRequestedAt && <Badge tone="warning">Asked to close</Badge>}
          </span>
        )}
      </span>
      <RelativeTime
        value={row.status === 'PENDING' ? row.appliedAt : (row.closeRequestedAt ?? row.updatedAt)}
        className="shrink-0 text-xs text-zinc-500 tabular-nums"
      />
    </button>
  )
}

function ListSkeleton() {
  return (
    <div className="space-y-4 p-4">
      {[0, 1, 2, 3].map((row) => (
        <div key={row} className="flex gap-3">
          <Skeleton className="size-7 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-2/3" />
            <Skeleton className="h-3 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  )
}
