import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AdminPermission } from '../../lib/types'
import { ProductView } from './ProductView'
import { productActions, useProduct } from './queries'
import { formatPrice, moderationsFor, productState } from './shop-labels'
import { renderShopView } from './shop-test-utils'
import type { ProductDetail } from './types'

vi.mock('./queries', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./queries')>()),
  useProduct: vi.fn(),
}))

const person = { id: 'u-ana', username: 'ana', displayName: 'Ana', avatarUrl: null }

const product = (overrides: Partial<ProductDetail> = {}): ProductDetail => ({
  id: 'p1',
  sellerId: 'u-ana',
  title: 'Red leather shoes',
  caption: 'Size 40',
  description: 'Real leather.\n\nBarely worn.',
  priceMinor: 150_000,
  currency: 'ETB',
  category: 'SHOES',
  condition: 'USED',
  stock: 2,
  tags: ['shoes', 'leather'],
  status: 'ACTIVE',
  photos: [
    { key: 'products/u-ana/a.jpg', url: 'https://cdn.example/products/u-ana/a.jpg' },
    { key: 'products/u-ana/b.jpg', url: 'https://cdn.example/products/u-ana/b.jpg' },
  ],
  hiddenAt: null,
  hiddenReason: null,
  removedAt: null,
  removedReason: null,
  deletedAt: null,
  createdAt: '2026-12-11T08:00:00.000Z',
  updatedAt: '2026-12-11T09:00:00.000Z',
  moderatedBy: null,
  visibleToBuyers: true,
  seller: {
    userId: 'u-ana',
    status: 'APPROVED',
    shopName: 'Ana Shoes',
    city: 'Addis Ababa',
    phone: '+251911223344',
    productLimit: 10,
    user: { ...person, status: 'ACTIVE' },
  },
  stats: { reportCases: 1, openReportCases: 1, calls: 7, messages: 12, wants: 41, shownInLives: 3 },
  history: [
    {
      id: 'a1',
      action: 'product.updated',
      actorLabel: '@ana',
      actorRole: 'USER',
      reason: null,
      before: { priceMinor: 180_000 },
      after: { priceMinor: 150_000 },
      createdAt: '2026-12-11T09:00:00.000Z',
    },
  ],
  ...overrides,
})

function showing(found: ProductDetail, permissions: AdminPermission[]) {
  vi.mocked(useProduct).mockReturnValue({
    data: found,
    isPending: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  } as unknown as ReturnType<typeof useProduct>)
  return renderShopView(<ProductView productId={found.id} />, permissions)
}

afterEach(() => vi.restoreAllMocks())

describe('a product', () => {
  it('shows what buyers see, its photos, reports and history', async () => {
    await showing(product(), ['VIEW_SHOP'])

    expect(screen.getByRole('heading', { name: 'Red leather shoes' })).toBeInTheDocument()
    expect(screen.getByText('In the shop')).toBeInTheDocument()
    expect(screen.getByText('1,500 birr')).toBeInTheDocument()
    expect(screen.getAllByRole('img')).toHaveLength(2)
    expect(screen.getByText('#shoes #leather')).toBeInTheDocument()
    expect(screen.getByText(/1 case \(1 open\)/)).toBeInTheDocument()
    // What buyers did about it in lives.
    expect(screen.getByText('Calls').nextSibling).toHaveTextContent('7')
    expect(screen.getByText('Messages').nextSibling).toHaveTextContent('12')
    expect(screen.getByText('41')).toBeInTheDocument()
    expect(screen.getByText('Shown in lives').nextSibling).toHaveTextContent('3')
    // The history writes prices in birr.
    expect(screen.getByText(/1,800 birr → 1,500 birr/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Seller' })).toHaveAttribute('href', '/shop?seller=u-ana&tab=all')
  })

  it('offers nothing to staff who only view the shop', async () => {
    await showing(product(), ['VIEW_SHOP'])
    expect(screen.queryByRole('button', { name: 'Hide' })).not.toBeInTheDocument()
    expect(screen.getByText(/Staff who manage the shop/)).toBeInTheDocument()
  })

  it('hides only with a reason the seller reads', async () => {
    const moderate = vi.spyOn(productActions, 'moderate').mockResolvedValue(product({ hiddenAt: '2026-12-11T10:00:00.000Z' }))
    await showing(product(), ['VIEW_SHOP', 'MANAGE_SHOP'])

    await userEvent.click(screen.getByRole('button', { name: 'Hide' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Hide product' }))
    expect(moderate).not.toHaveBeenCalled()

    await userEvent.type(within(dialog).getByRole('textbox'), 'The photos show another product.')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Hide product' }))
    expect(moderate).toHaveBeenCalledWith('p1', 'hide', 'The photos show another product.')
  })

  it('shows a hidden product what the seller was told, and offers showing it again', async () => {
    const moderate = vi.spyOn(productActions, 'moderate').mockResolvedValue(product())
    await showing(
      product({ hiddenAt: '2026-12-11T10:00:00.000Z', hiddenReason: 'Blurry photos.', moderatedBy: { ...person, id: 's1', username: 'staffer' } }),
      ['VIEW_SHOP', 'MANAGE_SHOP'],
    )

    expect(screen.getByText('Hidden', { selector: 'span' })).toBeInTheDocument()
    expect(screen.getByText('Blurry photos.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Show again' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Show again' }))
    expect(moderate).toHaveBeenCalledWith('p1', 'unhide', undefined)
  })

  it("says why buyers can't see it when the seller is paused", async () => {
    await showing(
      product({ visibleToBuyers: false, seller: { ...product().seller, status: 'PAUSED' } }),
      ['VIEW_SHOP'],
    )
    expect(screen.getByText(/Buyers can’t see it now: the seller is paused/)).toBeInTheDocument()
  })

  it('offers nothing once it is removed', async () => {
    await showing(product({ status: 'REMOVED', removedAt: '2026-12-11T10:00:00.000Z', removedReason: 'Fake brand.' }), [
      'VIEW_SHOP',
      'MANAGE_SHOP',
    ])
    expect(screen.getByText('Fake brand.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Hide' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Remove' })).not.toBeInTheDocument()
  })
})

describe('product labels', () => {
  it('names where a product stands, staff first', () => {
    expect(productState({ status: 'ACTIVE', hiddenAt: null }).label).toBe('In the shop')
    expect(productState({ status: 'SOLD_OUT', hiddenAt: null }).label).toBe('Sold out')
    expect(productState({ status: 'SOLD_OUT', hiddenAt: 'x' }).label).toBe('Hidden')
    expect(productState({ status: 'REMOVED', hiddenAt: 'x' }).label).toBe('Removed')
    expect(productState({ status: 'DELETED', hiddenAt: null }).label).toBe('Deleted')
  })

  it('offers only what each state allows', () => {
    expect(moderationsFor({ status: 'ACTIVE', hiddenAt: null })).toEqual(['hide', 'remove'])
    expect(moderationsFor({ status: 'SOLD_OUT', hiddenAt: 'x' })).toEqual(['unhide', 'remove'])
    expect(moderationsFor({ status: 'DELETED', hiddenAt: null })).toEqual([])
  })

  it('writes prices like the app', () => {
    expect(formatPrice(125_000)).toBe('1,250 birr')
    expect(formatPrice(125_050)).toBe('1,250.50 birr')
  })
})
