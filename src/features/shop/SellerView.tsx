import { Link } from '@tanstack/react-router'
import { Ban, CircleCheck, CirclePause, CirclePlay, DoorClosed, DoorOpen, Package, Store, UserRound, XCircle } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { PersonLink } from '../../components/PersonLink'
import { Badge } from '../../components/ui/Badge'
import { buttonClasses } from '../../components/ui/button-styles'
import { Button } from '../../components/ui/Button'
import { DescriptionList } from '../../components/ui/Card'
import { ConfirmDialog } from '../../components/ui/Dialog'
import { Callout, ErrorState, Skeleton } from '../../components/ui/feedback'
import { Input } from '../../components/ui/forms'
import { useAuth } from '../../lib/auth-context'
import { formatDateTime, formatNumber } from '../../lib/format'
import { useAdminMutation } from '../../lib/queries'
import { shopActions, useSeller } from './queries'
import {
  CATEGORY_LABELS,
  decisionsFor,
  formatPhone,
  SELLER_HISTORY_LABELS,
  SELLER_STATUS_LABELS,
  SELLER_STATUS_TONES,
} from './shop-labels'
import { History, Section } from './shop-parts'
import type { SellerDecision, SellerDetail } from './types'

const DECISIONS: Record<
  SellerDecision,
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
  approve: {
    label: 'Approve',
    icon: <CircleCheck />,
    title: 'Approve this seller?',
    description: 'They get the Seller badge and can add products at once. They are told with a notification.',
    confirm: 'Approve seller',
    success: 'Approved. The seller was told.',
    tone: 'default',
  },
  reject: {
    label: 'Reject',
    icon: <XCircle />,
    title: 'Reject this application?',
    description: 'They are told why, and can apply again in a week.',
    confirm: 'Reject application',
    success: 'Rejected. The applicant was told why.',
    tone: 'danger',
    reason: { label: 'Why - the applicant reads this', placeholder: 'e.g. The shop name and phone number don’t match a real business.' },
  },
  pause: {
    label: 'Pause selling',
    icon: <CirclePause />,
    title: 'Pause their selling?',
    description: 'The Seller badge goes and they can’t sell until you resume it. They are told why.',
    confirm: 'Pause selling',
    success: 'Paused. The seller was told why.',
    tone: 'danger',
    reason: { label: 'Why - the seller reads this', placeholder: 'e.g. Buyers reported fake products. We are looking into it.' },
  },
  resume: {
    label: 'Resume selling',
    icon: <CirclePlay />,
    title: 'Give their selling back?',
    description: 'The Seller badge comes back and they can sell again. They are told with a notification.',
    confirm: 'Resume selling',
    success: 'Resumed. The seller was told.',
    tone: 'default',
  },
  revoke: {
    label: 'Revoke',
    icon: <Ban />,
    title: 'Revoke this seller?',
    description: 'They are no longer a seller and are told why. They may apply again after 30 days.',
    confirm: 'Revoke seller',
    success: 'Revoked. The person was told why.',
    tone: 'danger',
    reason: { label: 'Why - the person reads this', placeholder: 'e.g. Selling products that aren’t allowed on Mela.' },
  },
  close: {
    label: 'Close shop',
    icon: <DoorClosed />,
    title: 'Close their shop, as they asked?',
    description:
      'The Seller badge goes, their products are hidden from buyers and taken off any live, and strangers can no longer message them. They are told, and may apply to sell again any time.',
    confirm: 'Close shop',
    success: 'Closed. The seller was told.',
    tone: 'default',
  },
}

/**
 * One seller or applicant (docs/features/shop.md): who they are and their
 * numbers to judge by, the shop's details, what staff can do now, and every
 * step so far from the audit log.
 */
export function SellerView({ userId }: { userId: string }) {
  const seller = useSeller(userId)
  if (seller.isPending) {
    return (
      <div className="space-y-4 p-5">
        <Skeleton className="h-5 w-2/3" />
        <Skeleton className="h-24 w-full rounded-lg" />
        <Skeleton className="h-16 w-full rounded-lg" />
      </div>
    )
  }
  if (seller.isError) return <ErrorState error={seller.error} onRetry={() => void seller.refetch()} />
  return <Seller found={seller.data} />
}

function Seller({ found }: { found: SellerDetail }) {
  const auth = useAuth()
  const canManage = auth.can('MANAGE_SHOP')
  const decisions = decisionsFor(found.status)

  return (
    <article className="flex min-h-full flex-col">
      <header className="border-b border-zinc-200 px-5 py-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <PersonLink person={found.user} />
          <Badge tone={SELLER_STATUS_TONES[found.status]}>{SELLER_STATUS_LABELS[found.status]}</Badge>
        </div>
        <h2 className="mt-3 flex items-center gap-2 text-base font-semibold break-words text-zinc-900">
          <Store className="size-4 shrink-0 text-zinc-400" aria-hidden />
          {found.shopName}
        </h2>
        <p className="mt-0.5 text-[13px] text-zinc-500">
          {CATEGORY_LABELS[found.category]} · {found.city} · applied {formatDateTime(found.appliedAt)}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {auth.can('VIEW_USERS') && (
            <Link to="/users/$userId" params={{ userId: found.user.id }} className={buttonClasses('secondary', 'sm')}>
              <UserRound /> Account
            </Link>
          )}
          {canManage && decisions.map((decision) => <DecisionButton key={decision} found={found} decision={decision} />)}
        </div>
      </header>

      <div className="flex-1 space-y-6 px-5 py-4">
        {found.closeRequestedAt && <CloseRequest found={found} canManage={canManage} />}
        {found.user.status === 'SUSPENDED' && (
          <Callout tone="danger">This account is suspended - it can’t use the app, so it can’t sell either.</Callout>
        )}
        {found.decisionReason && (found.status === 'REJECTED' || found.status === 'PAUSED' || found.status === 'REVOKED') && (
          <Section title="What they were told">
            <figure className="rounded-lg border border-zinc-200 bg-zinc-50 p-3.5">
              <p className="text-sm break-words whitespace-pre-wrap text-zinc-700">{found.decisionReason}</p>
              <figcaption className="mt-1.5 text-xs text-zinc-500">
                {found.decidedBy ? `@${found.decidedBy.username}` : 'Staff'}
                {found.decidedAt ? ` · ${formatDateTime(found.decidedAt)}` : ''}
              </figcaption>
            </figure>
          </Section>
        )}

        <Section title="To judge by">
          <DescriptionList
            columns={2}
            items={[
              { label: 'Account since', value: formatDateTime(found.user.createdAt) },
              { label: 'Followers', value: formatNumber(found.stats.followers) },
              { label: 'Lives hosted', value: formatNumber(found.stats.livesHosted) },
              { label: 'Buyers contacting', value: formatNumber(found.stats.contacts) },
              { label: '"I want this" taps', value: formatNumber(found.stats.wants) },
              {
                label: 'Reports against them',
                value:
                  found.stats.reportCases === 0
                    ? 'None'
                    : `${formatNumber(found.stats.reportCases)} (${formatNumber(found.stats.openReportCases)} open)`,
              },
            ]}
          />
        </Section>

        <Section title="Shop">
          <DescriptionList
            columns={2}
            items={[
              { label: 'Shop name', value: found.shopName },
              {
                label: 'Business phone',
                value: (
                  <a href={`tel:${found.phone}`} className="font-medium text-brand-700 tabular-nums hover:underline">
                    {formatPhone(found.phone)}
                  </a>
                ),
              },
              { label: 'City', value: found.city },
              { label: 'Main category', value: CATEGORY_LABELS[found.category] },
              { label: 'About', value: found.about ?? <span className="text-zinc-400">Nothing written</span> },
              {
                label: 'Seller rules',
                value: `Agreed ${formatDateTime(found.policyAcceptedAt)} (version ${found.policyVersion})`,
              },
              ...(found.approvedAt ? [{ label: 'Selling since', value: formatDateTime(found.approvedAt) }] : []),
            ]}
          />
        </Section>

        <Section
          title="Products"
          hint={
            found.productLimit === null
              ? `Up to ${found.effectiveProductLimit} on the free plan.`
              : `Up to ${found.effectiveProductLimit} - set by staff (the free plan allows 10).`
          }
        >
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-[13px] text-zinc-700">
              {formatNumber(found.stats.products)} of {formatNumber(found.effectiveProductLimit)} in the shop
            </p>
            <Link
              to="/shop/products"
              search={{ seller: found.userId, state: 'ALL' }}
              className={buttonClasses('secondary', 'sm')}
            >
              <Package /> See products
            </Link>
          </div>
          {canManage && found.status !== 'REJECTED' && found.status !== 'REVOKED' && (
            <div className="mt-3">
              <ProductLimit key={`${found.userId}:${found.productLimit}`} found={found} />
            </div>
          )}
        </Section>

        <Section title={`History (${found.history.length})`}>
          <History entries={found.history} labels={SELLER_HISTORY_LABELS} />
        </Section>
      </div>

      {!canManage && decisions.length > 0 && (
        <div className="border-t border-zinc-200 px-5 py-3">
          <Callout>Staff who manage the shop approve, pause and revoke sellers.</Callout>
        </div>
      )}
    </article>
  )
}

function DecisionButton({ found, decision }: { found: SellerDetail; decision: SellerDecision }) {
  const [open, setOpen] = useState(false)
  const copy = DECISIONS[decision]
  const decide = useAdminMutation((reason: string) => shopActions.decide(found.userId, decision, reason || undefined), {
    toastErrors: false,
    success: copy.success,
  })
  return (
    <>
      <Button
        size="sm"
        variant={decision === 'approve' || decision === 'resume' ? 'primary' : 'secondary'}
        icon={copy.icon}
        onClick={() => setOpen(true)}
      >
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
        onConfirm={(reason) => decide.mutateAsync(reason)}
      />
    </>
  )
}

// The seller asked to stop selling: close the shop, or keep it open saying why.
function CloseRequest({ found, canManage }: { found: SellerDetail; canManage: boolean }) {
  const [declining, setDeclining] = useState(false)
  const decline = useAdminMutation((reason: string) => shopActions.declineClose(found.userId, reason), {
    toastErrors: false,
    success: 'Kept open. The seller was told why.',
  })
  return (
    <Section title="Asked to stop selling">
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5">
        <p className="text-sm text-zinc-800">
          They asked to close their shop {found.closeRequestedAt ? formatDateTime(found.closeRequestedAt) : ''}.
        </p>
        {found.closeReason ? (
          <p className="mt-1.5 text-sm break-words whitespace-pre-wrap text-zinc-700">“{found.closeReason}”</p>
        ) : (
          <p className="mt-1.5 text-[13px] text-zinc-500">They didn’t say why.</p>
        )}
        {canManage ? (
          <div className="mt-3 flex flex-wrap gap-2">
            <DecisionButton found={found} decision="close" />
            <Button size="sm" variant="secondary" icon={<DoorOpen />} onClick={() => setDeclining(true)}>
              Keep open
            </Button>
          </div>
        ) : (
          <p className="mt-2 text-[13px] text-zinc-500">Staff who manage the shop answer it.</p>
        )}
      </div>
      <ConfirmDialog
        open={declining}
        onClose={() => setDeclining(false)}
        title="Keep their shop open?"
        description="Nothing changes; they are told why, and can ask again."
        confirmLabel="Keep open"
        reason={{
          label: 'Why - the seller reads this',
          placeholder: 'e.g. A buyer is still waiting for an order from you. Finish it first, then ask again.',
          required: true,
          minLength: 5,
          maxLength: 500,
        }}
        onConfirm={(reason) => decline.mutateAsync(reason)}
      />
    </Section>
  )
}

function ProductLimit({ found }: { found: SellerDetail }) {
  const [value, setValue] = useState(found.productLimit === null ? '' : String(found.productLimit))
  const [error, setError] = useState<string | null>(null)
  const save = useAdminMutation((limit: number | null) => shopActions.setProductLimit(found.userId, limit), {
    success: (_, limit) => (limit === null ? 'Back to the free plan’s limit.' : `They can keep up to ${limit} products.`),
  })
  const parsed = value.trim() === '' ? null : Number(value)
  const changed = parsed !== found.productLimit

  function submit() {
    if (parsed !== null && (!Number.isInteger(parsed) || parsed < 1 || parsed > 1000)) {
      return setError('A whole number from 1 to 1000 - or empty for the plan’s limit.')
    }
    setError(null)
    save.mutate(parsed)
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={`limit-${found.userId}`} className="text-[13px] text-zinc-700">
          Their own limit
        </label>
        <Input
          id={`limit-${found.userId}`}
          className="h-8 w-28 text-[13px]"
          inputMode="numeric"
          placeholder={`Plan: ${found.effectiveProductLimit}`}
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
        <Button size="sm" disabled={!changed} loading={save.isPending} onClick={submit}>
          Save
        </Button>
      </div>
      {error && (
        <Callout tone="danger" className="mt-2">
          {error}
        </Callout>
      )}
    </div>
  )
}
