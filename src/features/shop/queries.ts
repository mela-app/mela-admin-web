import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from '../../lib/api'
import { DEFAULT_PAGE_SIZE } from '../../lib/search'
import type {
  ProductCategory,
  ProductDetail,
  ProductFilter,
  ProductModeration,
  ProductPage,
  SellerDecision,
  SellerDetail,
  SellerPage,
  SellerStatus,
} from './types'

// CLOSE_REQUESTED: sellers who asked to stop selling.
export type SellerFilter = SellerStatus | 'ALL' | 'CLOSE_REQUESTED'

/** A page of sellers in [status]; the waiting list refreshes itself. */
export function useSellers(
  filter: { status: SellerFilter; q?: string },
  paging: { page?: number; pageSize?: number } = {},
) {
  const page = paging.page ?? 1
  const pageSize = paging.pageSize ?? DEFAULT_PAGE_SIZE
  return useQuery({
    queryKey: ['shop-sellers', filter.status, filter.q, page, pageSize],
    queryFn: ({ signal }) =>
      api<SellerPage>('/admin/shop/sellers', {
        signal,
        query: { status: filter.status, q: filter.q, page, pageSize },
      }),
    placeholderData: keepPreviousData,
    refetchInterval: filter.status === 'PENDING' ? 30_000 : false,
  })
}

/** One seller or applicant in full. */
export function useSeller(userId: string) {
  return useQuery({
    queryKey: ['shop-seller', userId],
    queryFn: ({ signal }) => api<SellerDetail>(`/admin/shop/sellers/${encodeURIComponent(userId)}`, { signal }),
  })
}

export const shopActions = {
  /** Approve, reject, pause, resume or revoke; [reason] is what the seller reads. */
  decide: (userId: string, decision: SellerDecision, reason?: string) =>
    api<SellerDetail>(`/admin/shop/sellers/${encodeURIComponent(userId)}/${decision}`, {
      method: 'POST',
      body: reason ? { reason } : {},
    }),
  /** Keep the shop open after the seller asked to close; [reason] is what they read. */
  declineClose: (userId: string, reason: string) =>
    api<SellerDetail>(`/admin/shop/sellers/${encodeURIComponent(userId)}/close/decline`, {
      method: 'POST',
      body: { reason },
    }),
  /** Staff's own product limit; null goes back to the plan's. */
  setProductLimit: (userId: string, productLimit: number | null) =>
    api<SellerDetail>(`/admin/shop/sellers/${encodeURIComponent(userId)}/limit`, {
      method: 'PATCH',
      body: { productLimit },
    }),
}

/** A page of products in [state], of one seller or category when given. */
export function useProducts(
  filter: { state: ProductFilter; q?: string; sellerId?: string; category?: ProductCategory },
  paging: { page?: number; pageSize?: number } = {},
) {
  const page = paging.page ?? 1
  const pageSize = paging.pageSize ?? DEFAULT_PAGE_SIZE
  return useQuery({
    queryKey: ['shop-products', filter.state, filter.q, filter.sellerId, filter.category, page, pageSize],
    queryFn: ({ signal }) =>
      api<ProductPage>('/admin/shop/products', {
        signal,
        query: { state: filter.state, q: filter.q, sellerId: filter.sellerId, category: filter.category, page, pageSize },
      }),
    placeholderData: keepPreviousData,
  })
}

/** One product in full. */
export function useProduct(productId: string) {
  return useQuery({
    queryKey: ['shop-product', productId],
    queryFn: ({ signal }) => api<ProductDetail>(`/admin/shop/products/${encodeURIComponent(productId)}`, { signal }),
  })
}

export const productActions = {
  /** Hide, show again or remove; [reason] is what the seller reads (hide and remove). */
  moderate: (productId: string, action: ProductModeration, reason?: string) =>
    api<ProductDetail>(`/admin/shop/products/${encodeURIComponent(productId)}/${action}`, {
      method: 'POST',
      body: reason ? { reason } : {},
    }),
}
