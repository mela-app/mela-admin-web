// Live shopping (docs/features/shop.md) - shapes of mela-backend's /admin/shop answers.

// CLOSED: stopped selling at their own request (no penalty).
export type SellerStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'PAUSED' | 'REVOKED' | 'CLOSED'
export type SellerPlan = 'FREE'
export type ProductCategory = 'CLOTHING' | 'SHOES' | 'BEAUTY' | 'ELECTRONICS' | 'HOME' | 'KIDS' | 'FOOD' | 'OTHER'

export interface ShopPerson {
  id: string
  username: string
  displayName: string
  avatarUrl: string | null
}

export interface SellerRow {
  userId: string
  status: SellerStatus
  shopName: string
  // International form, e.g. +251911223344.
  phone: string
  city: string
  category: ProductCategory
  about: string | null
  plan: SellerPlan
  // Staff's own limit for this seller; null: the plan's.
  productLimit: number | null
  // What applies: staff's own limit, else the plan's.
  effectiveProductLimit: number
  policyVersion: string
  policyAcceptedAt: string
  appliedAt: string
  approvedAt: string | null
  decidedAt: string | null
  // What the seller was told: why it was rejected, paused or revoked.
  decisionReason: string | null
  // The seller asked to stop selling and nobody answered yet; their own words, if any.
  closeRequestedAt?: string | null
  closeReason?: string | null
  createdAt: string
  updatedAt: string
  user: ShopPerson
}

export interface SellerPage {
  items: SellerRow[]
  total: number
  page: number
  pageSize: number
  // CLOSE_REQUESTED: sellers waiting to stop selling (older servers leave it out).
  counts: Record<SellerStatus, number> & { CLOSE_REQUESTED?: number }
}

export interface SellerHistoryEntry {
  id: string
  action: string
  actorLabel: string | null
  actorRole: string
  reason: string | null
  before: Record<string, unknown> | null
  after: Record<string, unknown> | null
  createdAt: string
}

export interface SellerDetail extends Omit<SellerRow, 'user'> {
  user: ShopPerson & { bio: string | null; createdAt: string; status: 'ACTIVE' | 'SUSPENDED'; suspendedAt: string | null }
  decidedBy: ShopPerson | null
  // products: in the shop now (hidden ones included) - what counts against the limit.
  stats: {
    followers: number
    livesHosted: number
    reportCases: number
    openReportCases: number
    products: number
    // Live shopping: calls and messages about their products, and "I want this" taps.
    contacts: number
    wants: number
  }
  history: SellerHistoryEntry[]
}

// close: only when the seller asked to stop selling.
export type SellerDecision = 'approve' | 'reject' | 'pause' | 'resume' | 'revoke' | 'close'

// --- Products ---------------------------------------------------------------------

export type ProductStatus = 'ACTIVE' | 'SOLD_OUT' | 'DELETED' | 'REMOVED'
export type ProductCondition = 'NEW' | 'USED'
// The console's tabs: VISIBLE and SOLD_OUT leave out hidden ones; HIDDEN is either.
export type ProductFilter = 'VISIBLE' | 'SOLD_OUT' | 'HIDDEN' | 'REMOVED' | 'DELETED' | 'ALL'

export interface ProductRow {
  id: string
  title: string
  caption: string | null
  // In santim: 100 = 1 birr.
  priceMinor: number
  currency: string
  category: ProductCategory
  condition: ProductCondition
  stock: number | null
  status: ProductStatus
  coverUrl: string | null
  photoCount: number
  createdAt: string
  sellerId: string
  hiddenAt: string | null
  removedAt: string | null
  deletedAt: string | null
  seller: { shopName: string; status: SellerStatus; user: ShopPerson }
}

export interface ProductPage {
  items: ProductRow[]
  total: number
  page: number
  pageSize: number
  counts: Record<ProductFilter, number>
}

export interface ProductDetail {
  id: string
  sellerId: string
  title: string
  caption: string | null
  description: string | null
  priceMinor: number
  currency: string
  category: ProductCategory
  condition: ProductCondition
  stock: number | null
  tags: string[]
  status: ProductStatus
  photos: Array<{ key: string; url: string }>
  hiddenAt: string | null
  hiddenReason: string | null
  removedAt: string | null
  removedReason: string | null
  deletedAt: string | null
  createdAt: string
  updatedAt: string
  moderatedBy: ShopPerson | null
  // What buyers see right now: in the shop, not hidden, the seller selling.
  visibleToBuyers: boolean
  seller: {
    userId: string
    status: SellerStatus
    shopName: string
    city: string
    phone: string
    productLimit: number
    user: ShopPerson & { status: 'ACTIVE' | 'SUSPENDED' }
  }
  stats: {
    reportCases: number
    openReportCases: number
    // Live shopping: taps on Call and Message, "I want this" taps, and lives it was shown in.
    calls: number
    messages: number
    wants: number
    shownInLives: number
  }
  history: SellerHistoryEntry[]
}

export type ProductModeration = 'hide' | 'unhide' | 'remove'
