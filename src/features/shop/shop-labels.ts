import type { BadgeTone } from '../../components/ui/Badge'
import type {
  ProductCategory,
  ProductCondition,
  ProductDetail,
  ProductModeration,
  ProductRow,
  SellerDecision,
  SellerStatus,
} from './types'

// Matches mela-backend's src/sellers/seller-rules.ts.
export const CATEGORY_LABELS: Record<ProductCategory, string> = {
  CLOTHING: 'Clothing',
  SHOES: 'Shoes',
  BEAUTY: 'Beauty',
  ELECTRONICS: 'Phones & electronics',
  HOME: 'Home',
  KIDS: 'Kids',
  FOOD: 'Food',
  OTHER: 'Other',
}

export const SELLER_STATUS_LABELS: Record<SellerStatus, string> = {
  PENDING: 'Waiting',
  APPROVED: 'Selling',
  REJECTED: 'Rejected',
  PAUSED: 'Paused',
  REVOKED: 'Revoked',
  CLOSED: 'Closed',
}

export const SELLER_STATUS_TONES: Record<SellerStatus, BadgeTone> = {
  PENDING: 'warning',
  APPROVED: 'success',
  REJECTED: 'neutral',
  PAUSED: 'danger',
  REVOKED: 'neutral',
  CLOSED: 'neutral',
}

// What each step in a seller's history reads as (audit actions `seller.*`).
export const SELLER_HISTORY_LABELS: Record<string, string> = {
  'seller.applied': 'Applied to sell',
  'seller.updated': 'Changed the shop details',
  'seller.approved': 'Approved',
  'seller.rejected': 'Rejected',
  'seller.paused': 'Selling paused',
  'seller.resumed': 'Selling given back',
  'seller.revoked': 'Revoked',
  'seller.close_requested': 'Asked to stop selling',
  'seller.close_withdrawn': 'Took back the request to stop selling',
  'seller.closed': 'Shop closed, as they asked',
  'seller.close_declined': 'Kept open after they asked to close',
  'seller.limit_changed': 'Product limit changed',
}

/** Which decisions staff can take on a seller in [status], in the order the buttons show. */
export function decisionsFor(status: SellerStatus): SellerDecision[] {
  switch (status) {
    case 'PENDING':
      return ['approve', 'reject']
    case 'APPROVED':
      return ['pause', 'revoke']
    case 'PAUSED':
      return ['resume', 'revoke']
    case 'REJECTED':
    case 'REVOKED':
    case 'CLOSED':
      return []
  }
}

/** A phone in international form, grouped to read aloud: +251 91 122 3344. */
export function formatPhone(phone: string): string {
  const ethiopian = /^\+251(\d{2})(\d{3})(\d{4})$/.exec(phone)
  return ethiopian ? `+251 ${ethiopian[1]} ${ethiopian[2]} ${ethiopian[3]}` : phone
}

// --- Products ---------------------------------------------------------------------

export const CONDITION_LABELS: Record<ProductCondition, string> = { NEW: 'New', USED: 'Used' }

/** Where a product stands, in one word: what staff did first, then the seller. */
export function productState(product: Pick<ProductRow, 'status' | 'hiddenAt'>): {
  label: string
  tone: BadgeTone
} {
  if (product.status === 'REMOVED') return { label: 'Removed', tone: 'danger' }
  if (product.status === 'DELETED') return { label: 'Deleted', tone: 'neutral' }
  if (product.hiddenAt) return { label: 'Hidden', tone: 'warning' }
  if (product.status === 'SOLD_OUT') return { label: 'Sold out', tone: 'neutral' }
  return { label: 'In the shop', tone: 'success' }
}

/** What staff can do to [product] now, in the order the buttons show. */
export function moderationsFor(product: Pick<ProductDetail, 'status' | 'hiddenAt'>): ProductModeration[] {
  if (product.status !== 'ACTIVE' && product.status !== 'SOLD_OUT') return []
  return product.hiddenAt ? ['unhide', 'remove'] : ['hide', 'remove']
}

// What each step in a product's history reads as (audit actions `product.*`).
export const PRODUCT_HISTORY_LABELS: Record<string, string> = {
  'product.created': 'Added',
  'product.updated': 'Changed',
  'product.deleted': 'Deleted by the seller',
  'product.sold_out': 'Marked sold out',
  'product.back_in_stock': 'Back in stock',
  'product.hidden': 'Hidden',
  'product.unhidden': 'Shown again',
  'product.removed': 'Removed',
  'product.shown': 'Shown in a live',
  'product.unshown': 'Taken off a live',
  'product.wanted': 'Wanted in a live',
  'product.contacted': 'A buyer called or messaged',
}

/** A price as buyers read it: 1,250 birr, or 1,250.50 birr with santim. Matches the backend's formatPrice. */
export function formatPrice(priceMinor: number, currency = 'ETB'): string {
  const whole = Math.floor(priceMinor / 100)
  const cents = priceMinor % 100
  const amount = whole.toLocaleString('en-US') + (cents === 0 ? '' : `.${String(cents).padStart(2, '0')}`)
  return currency === 'ETB' ? `${amount} birr` : `${amount} ${currency}`
}

/** A value as the history shows it: a dash for nothing, lists joined. */
export function showValue(_field: string, value: unknown): string {
  if (value === null || value === undefined || value === '') return '—'
  if (Array.isArray(value)) return value.length === 0 ? '—' : value.map(String).join(', ')
  return String(value)
}
