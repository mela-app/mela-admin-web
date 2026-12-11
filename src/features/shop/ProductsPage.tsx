import { getRouteApi, Link } from '@tanstack/react-router'
import { Package, X } from 'lucide-react'
import type { ProductsSearch, ProductsTab } from '../../app/search'
import { Badge } from '../../components/ui/Badge'
import { Card } from '../../components/ui/Card'
import { Pagination } from '../../components/ui/DataTable'
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/feedback'
import { Select } from '../../components/ui/forms'
import { PageHeader, RelativeTime, Tabs } from '../../components/ui/misc'
import { SearchInput } from '../../components/ui/SearchInput'
import { cn } from '../../lib/cn'
import { formatNumber } from '../../lib/format'
import { DEFAULT_PAGE_SIZE } from '../../lib/search'
import { isWebUrl } from '../../lib/web-url'
import { ProductView } from './ProductView'
import { useProducts } from './queries'
import { CATEGORY_LABELS, formatPrice, productState } from './shop-labels'
import type { ProductCategory, ProductRow } from './types'

const routeApi = getRouteApi('/_app/shop/products')

const EMPTY: Record<ProductsTab, { title: string; description: string }> = {
  VISIBLE: { title: 'No products in shops', description: 'Products sellers add in the app show here.' },
  SOLD_OUT: { title: 'Nothing sold out', description: 'Products their sellers marked sold out show here.' },
  HIDDEN: { title: 'Nothing hidden', description: 'Hide a product from its page when something’s wrong.' },
  REMOVED: { title: 'Nothing removed', description: 'Products staff removed for good show here.' },
  DELETED: { title: 'Nothing deleted', description: 'Products their sellers deleted show here.' },
  ALL: { title: 'No products yet', description: 'Approved sellers add products from their shop in the app.' },
}

/**
 * Sellers' products (docs/features/shop.md): newest first by state, searchable,
 * each opened beside the list to hide, show again or remove.
 */
export function ProductsPage() {
  const search = routeApi.useSearch()
  const navigate = routeApi.useNavigate()
  const tab: ProductsTab = search.state ?? 'VISIBLE'
  const update = (patch: Partial<ProductsSearch>) => void navigate({ search: (previous) => ({ ...previous, ...patch }) })
  const products = useProducts(
    { state: tab, q: search.q, sellerId: search.seller, category: search.category },
    search,
  )
  const page = products.data
  const rows = page?.items ?? []
  const counts = page?.counts
  const sellerName = search.seller ? rows[0]?.seller.shopName : undefined

  return (
    <>
      <PageHeader
        title="Products"
        description="What sellers offer in their shops. Hiding takes a product away from buyers until you show it again; removing is for good. The seller is told why either way, and every step is in the audit log."
      />
      <Card flush>
        <div className="px-4 pt-3">
          <Tabs<ProductsTab>
            label="Products"
            value={tab}
            onChange={(next) => update({ state: next === 'VISIBLE' ? undefined : next, page: undefined, product: undefined })}
            tabs={[
              { value: 'VISIBLE', label: 'In shops', count: counts?.VISIBLE },
              { value: 'SOLD_OUT', label: 'Sold out', count: counts?.SOLD_OUT },
              { value: 'HIDDEN', label: 'Hidden', count: counts?.HIDDEN },
              { value: 'REMOVED', label: 'Removed' },
              { value: 'DELETED', label: 'Deleted' },
              { value: 'ALL', label: 'All' },
            ]}
          />
        </div>
        <div className="grid xl:grid-cols-[28rem_minmax(0,1fr)]">
          <section aria-label="Products" className="border-b border-zinc-200 xl:border-r xl:border-b-0">
            <div className="flex flex-wrap gap-2 border-b border-zinc-100 p-3">
              <div className="min-w-48 flex-1">
                <SearchInput
                  value={search.q}
                  onChange={(q) => update({ q, page: undefined, product: undefined })}
                  placeholder="Product, tag, shop, city, @seller or id…"
                  label="Search products"
                />
              </div>
              <Select
                aria-label="Category"
                className="h-9 w-40 text-[13px]"
                value={search.category ?? ''}
                onChange={(event) =>
                  update({
                    category: (event.target.value || undefined) as ProductCategory | undefined,
                    page: undefined,
                    product: undefined,
                  })
                }
              >
                <option value="">All categories</option>
                {(Object.keys(CATEGORY_LABELS) as ProductCategory[]).map((key) => (
                  <option key={key} value={key}>
                    {CATEGORY_LABELS[key]}
                  </option>
                ))}
              </Select>
            </div>
            {search.seller && (
              <div className="flex items-center justify-between gap-2 border-b border-zinc-100 bg-brand-50 px-4 py-2 text-xs text-zinc-700">
                <span className="truncate">Only {sellerName ? `“${sellerName}”` : 'one seller'}’s products</span>
                <Link
                  from="/shop/products"
                  search={(previous) => ({ ...previous, seller: undefined, page: undefined, product: undefined })}
                  className="inline-flex items-center gap-1 font-medium text-brand-700 hover:underline"
                >
                  <X className="size-3.5" aria-hidden /> All sellers
                </Link>
              </div>
            )}
            {page && (
              <p className="border-b border-zinc-100 px-4 py-2 text-xs text-zinc-500">
                {formatNumber(page.total)} {page.total === 1 ? 'product' : 'products'}
                {search.q ? ' matching' : ''}
              </p>
            )}
            {products.isPending && <ListSkeleton />}
            {products.isError && !page && <ErrorState error={products.error} onRetry={() => void products.refetch()} />}
            {page && rows.length === 0 && (
              <EmptyState
                icon={<Package />}
                {...(search.q || search.category ? { title: 'No matching products', description: 'Try other words or another category.' } : EMPTY[tab])}
              />
            )}
            {rows.length > 0 && (
              <ul className="divide-y divide-zinc-100">
                {rows.map((row) => (
                  <li key={row.id}>
                    <ProductListRow
                      row={row}
                      showState={tab === 'ALL'}
                      selected={row.id === search.product}
                      onOpen={() => update({ product: row.id })}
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
                onPageChange={(next) => update({ page: next > 1 ? next : undefined, product: undefined })}
              />
            )}
          </section>
          <section aria-label="The product" className="min-w-0">
            {search.product ? (
              <ProductView key={search.product} productId={search.product} />
            ) : (
              <EmptyState icon={<Package />} title="Pick a product" description="Its photos, details, seller, reports and what you can do show here." />
            )}
          </section>
        </div>
      </Card>
    </>
  )
}

function ProductListRow({
  row,
  showState,
  selected,
  onOpen,
}: {
  row: ProductRow
  showState: boolean
  selected: boolean
  onOpen(): void
}) {
  const state = productState(row)
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-current={selected || undefined}
      className={cn(
        'flex w-full items-start gap-3 border-l-2 px-4 py-3 text-left hover:bg-zinc-50',
        row.hiddenAt && row.status !== 'REMOVED' ? 'border-l-amber-400' : 'border-l-transparent',
        selected && 'bg-brand-50 hover:bg-brand-50',
      )}
    >
      {isWebUrl(row.coverUrl) ? (
        <img
          src={row.coverUrl}
          alt=""
          referrerPolicy="no-referrer"
          loading="lazy"
          className="size-12 shrink-0 rounded-md border border-zinc-200 object-cover"
        />
      ) : (
        <span className="grid size-12 shrink-0 place-items-center rounded-md border border-zinc-200 bg-zinc-50 text-zinc-400">
          <Package className="size-5" aria-hidden />
        </span>
      )}
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block truncate text-[13px] font-medium text-zinc-900">{row.title}</span>
        <span className="mt-0.5 block text-xs font-medium text-zinc-700 tabular-nums">{formatPrice(row.priceMinor, row.currency)}</span>
        <span className="mt-1 block truncate text-xs text-zinc-500">
          {row.seller.shopName} · @{row.seller.user.username} · {CATEGORY_LABELS[row.category]}
        </span>
        {showState && (
          <span className="mt-1.5 block">
            <Badge tone={state.tone}>{state.label}</Badge>
          </span>
        )}
      </span>
      <RelativeTime value={row.createdAt} className="shrink-0 text-xs text-zinc-500 tabular-nums" />
    </button>
  )
}

function ListSkeleton() {
  return (
    <div className="space-y-4 p-4">
      {[0, 1, 2, 3].map((row) => (
        <div key={row} className="flex gap-3">
          <Skeleton className="size-12 rounded-md" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-2/3" />
            <Skeleton className="h-3 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  )
}
