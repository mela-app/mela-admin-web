import { day, oneOf, pageSearch, text, type PageSearch } from '../lib/search'
import type {
  AppCrashKind,
  AuditActorRole,
  AuditCategory,
  BannedPhraseSeverity,
  PlatformRole,
  ReportTargetType,
  StreamStatus,
  UserStatus,
} from '../lib/types'

// What each page keeps in its URL. Every value is optional; a default stays
// out of the URL so links stay short.

const STREAM_STATUSES: readonly StreamStatus[] = ['LIVE', 'ENDED', 'LOCKED', 'SCHEDULED']
const USER_STATUSES: readonly UserStatus[] = ['ACTIVE', 'SUSPENDED']
const ROLES: readonly PlatformRole[] = ['USER', 'PLATFORM_MODERATOR', 'SUPER_ADMIN']
const ORDERS = ['asc', 'desc'] as const

export interface StreamsSearch extends PageSearch {
  q?: string
  status?: StreamStatus
  hostId?: string
  from?: string
  to?: string
  sort?: 'startedAt' | 'peakViewerCount' | 'likeCount'
  order?: 'asc' | 'desc'
}

export function streamsSearch(search: Record<string, unknown>): StreamsSearch {
  return {
    q: text(search.q, 100),
    status: oneOf(search.status, STREAM_STATUSES),
    hostId: text(search.hostId, 64),
    from: day(search.from),
    to: day(search.to),
    sort: oneOf(search.sort, ['peakViewerCount', 'likeCount'] as const),
    order: oneOf(search.order, ORDERS),
    ...pageSearch(search),
  }
}

export type StreamTab = 'chat' | 'activity' | 'people' | 'products' | 'hosting'

export function streamSearch(search: Record<string, unknown>): { tab?: StreamTab } {
  return { tab: oneOf(search.tab, ['activity', 'people', 'products', 'hosting'] as const) }
}

export type HostingTab = 'waiting' | 'active' | 'ended' | 'all' | 'reasons'

// Live shopping's sellers (docs/features/shop.md).
// closing: sellers who asked to stop selling.
export type ShopTab = 'applications' | 'closing' | 'selling' | 'paused' | 'rejected' | 'revoked' | 'closed' | 'all'

export interface ShopSearch extends PageSearch {
  // None means the applications waiting for a decision.
  tab?: Exclude<ShopTab, 'applications'>
  // A shop name, person, phone or city.
  q?: string
  // The seller (their user id) open beside the list.
  seller?: string
}

export function shopSearch(search: Record<string, unknown>): ShopSearch {
  return {
    tab: oneOf(search.tab, ['closing', 'selling', 'paused', 'rejected', 'revoked', 'closed', 'all'] as const),
    q: text(search.q, 100),
    seller: text(search.seller, 64),
    ...pageSearch(search),
  }
}

// Sellers' products (docs/features/shop.md).
export type ProductsTab = 'VISIBLE' | 'SOLD_OUT' | 'HIDDEN' | 'REMOVED' | 'DELETED' | 'ALL'
const PRODUCT_CATEGORIES = ['CLOTHING', 'SHOES', 'BEAUTY', 'ELECTRONICS', 'HOME', 'KIDS', 'FOOD', 'OTHER'] as const

export interface ProductsSearch extends PageSearch {
  // None means the products in shops now.
  state?: Exclude<ProductsTab, 'VISIBLE'>
  // A product's name, caption, tag, shop or seller's username.
  q?: string
  category?: (typeof PRODUCT_CATEGORIES)[number]
  // One seller's products (their user id).
  seller?: string
  // The product open beside the list.
  product?: string
}

export function productsSearch(search: Record<string, unknown>): ProductsSearch {
  return {
    state: oneOf(search.state, ['SOLD_OUT', 'HIDDEN', 'REMOVED', 'DELETED', 'ALL'] as const),
    q: text(search.q, 100),
    category: oneOf(search.category, PRODUCT_CATEGORIES),
    seller: text(search.seller, 64),
    product: text(search.product, 64),
    ...pageSearch(search),
  }
}

export interface HostingSearch extends PageSearch {
  // None means the appeals waiting for the team.
  tab?: Exclude<HostingTab, 'waiting'>
  // A host's name or username.
  q?: string
  // The restriction open beside the list.
  restriction?: string
}

export function hostingSearch(search: Record<string, unknown>): HostingSearch {
  return {
    tab: oneOf(search.tab, ['active', 'ended', 'all', 'reasons'] as const),
    q: text(search.q, 100),
    restriction: text(search.restriction, 64),
    ...pageSearch(search),
  }
}

export interface UsersSearch extends PageSearch {
  q?: string
  status?: UserStatus
  role?: PlatformRole
  sort?: 'createdAt' | 'lastLoginAt' | 'username'
  order?: 'asc' | 'desc'
}

export function usersSearch(search: Record<string, unknown>): UsersSearch {
  return {
    q: text(search.q, 100),
    status: oneOf(search.status, USER_STATUSES),
    role: oneOf(search.role, ROLES),
    sort: oneOf(search.sort, ['lastLoginAt', 'username'] as const),
    order: oneOf(search.order, ORDERS),
    ...pageSearch(search),
  }
}

export type UserTab = 'activity' | 'reports' | 'restrictions' | 'blocks' | 'notes' | 'lives' | 'sessions'

export function userSearch(search: Record<string, unknown>): { tab?: UserTab } {
  return {
    tab: oneOf(search.tab, ['reports', 'restrictions', 'blocks', 'notes', 'lives', 'sessions'] as const),
  }
}

// The Analytics page's stretch: the last 7, 30 or 90 days (30 when left out).
export type AnalyticsRange = '7' | '30' | '90'

export function analyticsSearch(search: Record<string, unknown>): { range?: AnalyticsRange } {
  return { range: oneOf(search.range, ['7', '90'] as const) }
}

export type CampaignsTab = 'push' | 'banners' | 'featured'

export function campaignsSearch(search: Record<string, unknown>): { tab?: CampaignsTab } {
  return { tab: oneOf(search.tab, ['banners', 'featured'] as const) }
}

export interface AlertsSearch extends PageSearch {
  // Opens the composer aimed at this live.
  streamId?: string
}

export function alertsSearch(search: Record<string, unknown>): AlertsSearch {
  return { streamId: text(search.streamId, 64), ...pageSearch(search) }
}

export interface PhrasesSearch {
  q?: string
  severity?: BannedPhraseSeverity
}

export function phrasesSearch(search: Record<string, unknown>): PhrasesSearch {
  return { q: text(search.q, 100), severity: oneOf(search.severity, ['MASK', 'REJECT'] as const) }
}

export interface MessagesSearch extends PageSearch {
  // A local calendar day; none means today.
  day?: string
  q?: string
  userId?: string
  // The conversation open beside the list.
  conversation?: string
}

export function messagesSearch(search: Record<string, unknown>): MessagesSearch {
  return {
    day: day(search.day),
    q: text(search.q, 100),
    userId: text(search.userId, 64),
    conversation: text(search.conversation, 64),
    ...pageSearch(search),
  }
}

export interface LiveChatSearch extends PageSearch {
  // A local calendar day; none means today.
  day?: string
  q?: string
  // The host whose chat shows beside the list.
  host?: string
}

export function liveChatSearch(search: Record<string, unknown>): LiveChatSearch {
  return {
    day: day(search.day),
    q: text(search.q, 100),
    host: text(search.host, 64),
    ...pageSearch(search),
  }
}

export function appUpdatesSearch(search: Record<string, unknown>): PageSearch {
  return pageSearch(search)
}

const CRASH_KINDS: readonly AppCrashKind[] = ['DART_ERROR', 'JAVA_CRASH', 'NATIVE_CRASH', 'ANR', 'LOW_MEMORY', 'KILLED', 'OTHER']
const CRASH_DAYS = ['1', '7', '30', '90'] as const

export interface CrashesSearch extends PageSearch {
  // 7 when absent.
  days?: (typeof CRASH_DAYS)[number]
  kind?: AppCrashKind
  version?: string
  fatal?: boolean
  // The crash open beside the list.
  crash?: string
}

export function crashesSearch(search: Record<string, unknown>): CrashesSearch {
  const version = text(search.version, 20)
  const crash = text(search.crash, 40)
  return {
    ...pageSearch(search),
    days: oneOf(String(search.days ?? ''), CRASH_DAYS),
    kind: oneOf(search.kind, CRASH_KINDS),
    version: version && /^\d{1,4}(\.\d{1,4}){0,3}$/.test(version) ? version : undefined,
    fatal: search.fatal === true || search.fatal === 'true' ? true : undefined,
    crash: crash && /^[0-9a-f]{16}$/.test(crash) ? crash : undefined,
  }
}

const HEALTH_DAYS = ['1', '7', '30'] as const

export interface LiveHealthSearch extends PageSearch {
  // 7 when absent.
  days?: (typeof HEALTH_DAYS)[number]
}

export function liveHealthSearch(search: Record<string, unknown>): LiveHealthSearch {
  return { ...pageSearch(search), days: oneOf(String(search.days ?? ''), HEALTH_DAYS) }
}

const REPORT_TYPES: readonly ReportTargetType[] = ['LIVE', 'CHAT_MESSAGE', 'USER', 'DIRECT_MESSAGE', 'PRODUCT']

export interface ReportsSearch extends PageSearch {
  // None means the open ones.
  status?: 'ACTIONED' | 'DISMISSED'
  type?: ReportTargetType
  // The case open beside the list.
  report?: string
}

export function reportsSearch(search: Record<string, unknown>): ReportsSearch {
  return {
    status: oneOf(search.status, ['ACTIONED', 'DISMISSED'] as const),
    type: oneOf(search.type, REPORT_TYPES),
    report: text(search.report, 64),
    ...pageSearch(search),
  }
}

const CATEGORIES: readonly AuditCategory[] = [
  'AUTH',
  'ACCOUNT',
  'STREAM',
  'CHAT',
  'MODERATION',
  'GUEST',
  'SOCIAL',
  'ALERT',
  'SETTINGS',
  'ADMIN',
]
const ACTOR_ROLES: readonly AuditActorRole[] = ['SUPER_ADMIN', 'PLATFORM_MODERATOR', 'HOST', 'MODERATOR', 'USER', 'SYSTEM']

export interface AuditSearch extends PageSearch {
  q?: string
  category?: AuditCategory
  action?: string
  actorRole?: AuditActorRole
  actorId?: string
  userId?: string
  targetType?: string
  targetId?: string
  streamId?: string
  from?: string
  to?: string
}

export function auditSearch(search: Record<string, unknown>): AuditSearch {
  return {
    q: text(search.q, 200),
    category: oneOf(search.category, CATEGORIES),
    action: text(search.action, 80),
    actorRole: oneOf(search.actorRole, ACTOR_ROLES),
    actorId: text(search.actorId, 64),
    userId: text(search.userId, 64),
    targetType: text(search.targetType, 20),
    targetId: text(search.targetId, 64),
    streamId: text(search.streamId, 64),
    from: day(search.from),
    to: day(search.to),
    ...pageSearch(search),
  }
}

/** Only a path on this site - never a full URL someone put in a link. */
export function safeRedirect(value: unknown): string | undefined {
  const target = text(value, 500)
  if (!target || !target.startsWith('/') || target.startsWith('//') || target.startsWith('/\\')) return undefined
  if (target.startsWith('/login') || target.startsWith('/change-password')) return undefined
  return target
}
