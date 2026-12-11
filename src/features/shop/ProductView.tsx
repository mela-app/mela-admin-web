import { Link } from '@tanstack/react-router'
import { EyeOff, Eye, Store, Trash2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { PersonLink } from '../../components/PersonLink'
import { Badge } from '../../components/ui/Badge'
import { buttonClasses } from '../../components/ui/button-styles'
import { Button } from '../../components/ui/Button'
import { DescriptionList } from '../../components/ui/Card'
import { ConfirmDialog } from '../../components/ui/Dialog'
import { Callout, ErrorState, Skeleton } from '../../components/ui/feedback'
import { useAuth } from '../../lib/auth-context'
import { formatDateTime, formatNumber } from '../../lib/format'
import { useAdminMutation } from '../../lib/queries'
import { isWebUrl } from '../../lib/web-url'
import { productActions, useProduct } from './queries'
import {
  CATEGORY_LABELS,
  CONDITION_LABELS,
  formatPrice,
  moderationsFor,
  PRODUCT_HISTORY_LABELS,
  productState,
  SELLER_STATUS_LABELS,
  showValue,
} from './shop-labels'
import { History, Section } from './shop-parts'
import type { ProductDetail, ProductModeration } from './types'

const MODERATIONS: Record<
  ProductModeration,
  {
    label: string
    icon: ReactNode
    title: string
    description: string
    confirm: string
    success: string
    tone: 'default' | 'danger'
    reason?: { label: string; placeholder: string }
  }
> = {
  hide: {
    label: 'Hide',
    icon: <EyeOff />,
    title: 'Hide this product from buyers?',
    description: 'It disappears from the shop at once. The seller still sees it, with your reason, and is told with a notification. You can show it again later.',
    confirm: 'Hide product',
    success: 'Hidden. The seller was told why.',
    tone: 'danger',
    reason: { label: 'Why - the seller reads this', placeholder: 'e.g. The photos show a different product than the name says.' },
  },
  unhide: {
    label: 'Show again',
    icon: <Eye />,
    title: 'Show this product to buyers again?',
    description: 'It is back in the shop at once, and the seller is told.',
    confirm: 'Show again',
    success: 'Back in the shop. The seller was told.',
    tone: 'default',
  },
  remove: {
    label: 'Remove',
    icon: <Trash2 />,
    title: 'Remove this product for good?',
    description: 'It leaves the shop for good and the seller can’t bring it back; it no longer counts against their limit. They are told why.',
    confirm: 'Remove product',
    success: 'Removed. The seller was told why.',
    tone: 'danger',
    reason: { label: 'Why - the seller reads this', placeholder: 'e.g. Selling medicines isn’t allowed on Mela.' },
  },
}

/**
 * One product (docs/features/shop.md): what buyers see, its seller, whether
 * it's reported, what staff can do now, and every step so far.
 */
export function ProductView({ productId }: { productId: string }) {
  const product = useProduct(productId)
  if (product.isPending) {
    return (
      <div className="space-y-4 p-5">
        <Skeleton className="h-40 w-full rounded-lg" />
        <Skeleton className="h-5 w-2/3" />
        <Skeleton className="h-16 w-full rounded-lg" />
      </div>
    )
  }
  if (product.isError) return <ErrorState error={product.error} onRetry={() => void product.refetch()} />
  return <Product found={product.data} />
}

function Product({ found }: { found: ProductDetail }) {
  const auth = useAuth()
  const canManage = auth.can('MANAGE_SHOP')
  const state = productState(found)
  const moderations = moderationsFor(found)
  const photos = found.photos.filter((photo) => isWebUrl(photo.url))

  return (
    <article className="flex min-h-full flex-col">
      <header className="border-b border-zinc-200 px-5 py-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <PersonLink person={found.seller.user} />
          <Badge tone={state.tone}>{state.label}</Badge>
        </div>
        <h2 className="mt-3 text-base font-semibold break-words text-zinc-900">{found.title}</h2>
        <p className="mt-0.5 text-[13px] text-zinc-500">
          <span className="font-medium text-zinc-800 tabular-nums">{formatPrice(found.priceMinor, found.currency)}</span>
          {' · '}
          {CATEGORY_LABELS[found.category]} · {CONDITION_LABELS[found.condition]} · {found.seller.shopName}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link to="/shop" search={{ seller: found.sellerId, tab: 'all' }} className={buttonClasses('secondary', 'sm')}>
            <Store /> Seller
          </Link>
          {canManage && moderations.map((action) => <ModerationButton key={action} found={found} action={action} />)}
        </div>
      </header>

      <div className="flex-1 space-y-6 px-5 py-4">
        {found.hiddenAt && found.status !== 'REMOVED' && (
          <StaffNote title="Hidden from buyers - the seller was told:" text={found.hiddenReason} found={found} at={found.hiddenAt} />
        )}
        {found.status === 'REMOVED' && (
          <StaffNote title="Removed - the seller was told:" text={found.removedReason} found={found} at={found.removedAt} />
        )}
        {found.status === 'DELETED' && (
          <Callout>The seller deleted this product {found.deletedAt ? formatDateTime(found.deletedAt) : ''}. Buyers can’t see it.</Callout>
        )}
        {!found.visibleToBuyers && !found.hiddenAt && (found.status === 'ACTIVE' || found.status === 'SOLD_OUT') && (
          <Callout tone="warning">
            Buyers can’t see it now: the seller is {SELLER_STATUS_LABELS[found.seller.status].toLowerCase()}
            {found.seller.user.status === 'SUSPENDED' ? ' and their account is suspended' : ''}.
          </Callout>
        )}

        <Section title={`Photos (${photos.length})`}>
          {photos.length === 0 ? (
            <p className="text-[13px] text-zinc-500">No photos left - deleted with the product.</p>
          ) : (
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {photos.map((photo, index) => (
                <li key={photo.key}>
                  <a href={photo.url} target="_blank" rel="noreferrer noopener" className="block">
                    <img
                      src={photo.url}
                      alt={index === 0 ? `Cover of ${found.title}` : `Photo ${index + 1} of ${found.title}`}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      className="aspect-square w-full rounded-md border border-zinc-200 object-cover"
                    />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title="What buyers see">
          <DescriptionList
            columns={2}
            items={[
              { label: 'Caption', value: found.caption ?? <span className="text-zinc-400">None</span> },
              {
                label: 'In stock',
                value: found.status === 'SOLD_OUT' ? 'Sold out' : found.stock === null ? 'Not counted' : formatNumber(found.stock),
              },
              {
                label: 'Description',
                value: found.description ? (
                  <span className="whitespace-pre-wrap">{found.description}</span>
                ) : (
                  <span className="text-zinc-400">None</span>
                ),
              },
              { label: 'Tags', value: found.tags.length > 0 ? found.tags.map((tag) => `#${tag}`).join(' ') : <span className="text-zinc-400">None</span> },
              { label: 'Added', value: formatDateTime(found.createdAt) },
              { label: 'Last changed', value: formatDateTime(found.updatedAt) },
            ]}
          />
        </Section>

        <Section title="Buyers">
          <DescriptionList
            columns={2}
            items={[
              { label: 'Calls', value: formatNumber(found.stats.calls) },
              { label: 'Messages', value: formatNumber(found.stats.messages) },
              { label: '"I want this" taps', value: formatNumber(found.stats.wants) },
              { label: 'Shown in lives', value: formatNumber(found.stats.shownInLives) },
            ]}
          />
        </Section>

        <Section title="Reports">
          <p className="text-[13px] text-zinc-700">
            {found.stats.reportCases === 0
              ? 'Nobody reported it.'
              : `${formatNumber(found.stats.reportCases)} ${found.stats.reportCases === 1 ? 'case' : 'cases'} (${formatNumber(found.stats.openReportCases)} open) - on the Reports page under Products.`}
          </p>
        </Section>

        <Section title={`History (${found.history.length})`}>
          <History entries={found.history} labels={PRODUCT_HISTORY_LABELS} show={showProductValue} />
        </Section>
      </div>

      {!canManage && moderations.length > 0 && (
        <div className="border-t border-zinc-200 px-5 py-3">
          <Callout>Staff who manage the shop hide and remove products.</Callout>
        </div>
      )}
    </article>
  )
}

function StaffNote({ title, text, found, at }: { title: string; text: string | null; found: ProductDetail; at: string | null }) {
  return (
    <figure className="rounded-lg border border-amber-200 bg-amber-50 p-3.5">
      <p className="text-xs font-medium text-amber-900">{title}</p>
      <p className="mt-1 text-sm break-words whitespace-pre-wrap text-zinc-800">{text ?? 'No reason recorded.'}</p>
      <figcaption className="mt-1.5 text-xs text-zinc-500">
        {found.moderatedBy ? `@${found.moderatedBy.username}` : 'Staff'}
        {at ? ` · ${formatDateTime(at)}` : ''}
      </figcaption>
    </figure>
  )
}

function ModerationButton({ found, action }: { found: ProductDetail; action: ProductModeration }) {
  const [open, setOpen] = useState(false)
  const copy = MODERATIONS[action]
  const moderate = useAdminMutation((reason: string) => productActions.moderate(found.id, action, reason || undefined), {
    toastErrors: false,
    success: copy.success,
  })
  return (
    <>
      <Button size="sm" variant={action === 'unhide' ? 'primary' : 'secondary'} icon={copy.icon} onClick={() => setOpen(true)}>
        {copy.label}
      </Button>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        title={copy.title}
        description={copy.description}
        confirmLabel={copy.confirm}
        tone={copy.tone}
        reason={
          copy.reason ? { label: copy.reason.label, placeholder: copy.reason.placeholder, required: true, minLength: 5, maxLength: 500 } : undefined
        }
        onConfirm={(reason) => moderate.mutateAsync(reason)}
      />
    </>
  )
}

// Prices in birr, not santim; the rest as usual.
function showProductValue(field: string, value: unknown): string {
  if (field === 'priceMinor' && typeof value === 'number') return formatPrice(value)
  if (field === 'photos' && Array.isArray(value)) return `${value.length} ${value.length === 1 ? 'photo' : 'photos'}`
  return showValue(field, value)
}
