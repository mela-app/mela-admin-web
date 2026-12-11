import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AdminPermission } from '../../lib/types'
import { shopActions, useSeller } from './queries'
import { SellerView } from './SellerView'
import { decisionsFor, formatPhone } from './shop-labels'
import { renderShopView } from './shop-test-utils'
import type { SellerDetail } from './types'

vi.mock('./queries', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./queries')>()),
  useSeller: vi.fn(),
}))

const person = { id: 'u-ana', username: 'ana', displayName: 'Ana', avatarUrl: null }

const seller = (overrides: Partial<SellerDetail> = {}): SellerDetail => ({
  userId: 'u-ana',
  status: 'PENDING',
  shopName: 'Ana Shoes',
  phone: '+251911223344',
  city: 'Addis Ababa',
  category: 'SHOES',
  about: 'Handmade leather shoes',
  plan: 'FREE',
  productLimit: null,
  effectiveProductLimit: 10,
  policyVersion: '2026-12-10',
  policyAcceptedAt: '2026-12-10T08:00:00.000Z',
  appliedAt: '2026-12-10T08:00:00.000Z',
  approvedAt: null,
  decidedAt: null,
  decisionReason: null,
  createdAt: '2026-12-10T08:00:00.000Z',
  updatedAt: '2026-12-10T08:00:00.000Z',
  user: { ...person, bio: null, createdAt: '2026-01-05T08:00:00.000Z', status: 'ACTIVE', suspendedAt: null },
  decidedBy: null,
  stats: { followers: 1200, livesHosted: 34, reportCases: 2, openReportCases: 1, products: 3, contacts: 58, wants: 140 },
  history: [
    {
      id: 'a1',
      action: 'seller.applied',
      actorLabel: '@ana',
      actorRole: 'USER',
      reason: null,
      before: null,
      after: null,
      createdAt: '2026-12-10T08:00:00.000Z',
    },
  ],
  ...overrides,
})

function showing(found: SellerDetail, permissions: AdminPermission[]) {
  vi.mocked(useSeller).mockReturnValue({
    data: found,
    isPending: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  } as unknown as ReturnType<typeof useSeller>)
  return renderShopView(<SellerView userId={found.userId} />, permissions)
}

afterEach(() => vi.restoreAllMocks())

describe('a seller application', () => {
  it('shows the shop, the numbers to judge by and the history', async () => {
    await showing(seller(), ['VIEW_SHOP'])

    expect(screen.getByRole('heading', { name: 'Ana Shoes' })).toBeInTheDocument()
    expect(screen.getByText('Waiting')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '+251 91 122 3344' })).toHaveAttribute('href', 'tel:+251911223344')
    expect(screen.getByText('1,200')).toBeInTheDocument()
    expect(screen.getByText('2 (1 open)')).toBeInTheDocument()
    expect(screen.getByText('58')).toBeInTheDocument()
    expect(screen.getByText('140')).toBeInTheDocument()
    expect(screen.getByText('Applied to sell')).toBeInTheDocument()
    expect(screen.getByText('3 of 10 in the shop')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'See products' })).toHaveAttribute(
      'href',
      '/shop/products?seller=u-ana&state=ALL',
    )
  })

  it('offers no decisions to staff who only view the shop', async () => {
    await showing(seller(), ['VIEW_SHOP'])

    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument()
    expect(screen.getByText(/Staff who manage the shop/)).toBeInTheDocument()
  })

  it('approves without a reason', async () => {
    const decide = vi.spyOn(shopActions, 'decide').mockResolvedValue(seller({ status: 'APPROVED' }))
    await showing(seller(), ['VIEW_SHOP', 'MANAGE_SHOP'])

    await userEvent.click(screen.getByRole('button', { name: 'Approve' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Approve seller' }))

    expect(decide).toHaveBeenCalledWith('u-ana', 'approve', undefined)
  })

  it('rejects only with a reason the applicant reads', async () => {
    const decide = vi.spyOn(shopActions, 'decide').mockResolvedValue(seller({ status: 'REJECTED' }))
    await showing(seller(), ['VIEW_SHOP', 'MANAGE_SHOP'])

    await userEvent.click(screen.getByRole('button', { name: 'Reject' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Reject application' }))
    expect(decide).not.toHaveBeenCalled()

    await userEvent.type(within(dialog).getByRole('textbox'), 'The phone number does not answer.')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Reject application' }))
    expect(decide).toHaveBeenCalledWith('u-ana', 'reject', 'The phone number does not answer.')
  })

  it('shows a request to stop selling with their words; Close shop needs no reason', async () => {
    const decide = vi.spyOn(shopActions, 'decide').mockResolvedValue(seller({ status: 'CLOSED' }))
    await showing(
      seller({ status: 'APPROVED', closeRequestedAt: '2026-12-11T08:00:00.000Z', closeReason: 'I only want to buy now.' }),
      ['VIEW_SHOP', 'MANAGE_SHOP'],
    )

    expect(screen.getByRole('heading', { name: 'Asked to stop selling' })).toBeInTheDocument()
    expect(screen.getByText('“I only want to buy now.”')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Close shop' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Close shop' }))

    expect(decide).toHaveBeenCalledWith('u-ana', 'close', undefined)
  })

  it('keeps a shop open only with a reason the seller reads', async () => {
    const decline = vi.spyOn(shopActions, 'declineClose').mockResolvedValue(seller({ status: 'APPROVED' }))
    await showing(seller({ status: 'APPROVED', closeRequestedAt: '2026-12-11T08:00:00.000Z' }), ['VIEW_SHOP', 'MANAGE_SHOP'])

    expect(screen.getByText('They didn’t say why.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Keep open' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Keep open' }))
    expect(decline).not.toHaveBeenCalled()

    await userEvent.type(within(dialog).getByRole('textbox'), 'Finish your open orders first.')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Keep open' }))
    expect(decline).toHaveBeenCalledWith('u-ana', 'Finish your open orders first.')
  })

  it('shows the request, without buttons, to staff who only view the shop', async () => {
    await showing(seller({ status: 'APPROVED', closeRequestedAt: '2026-12-11T08:00:00.000Z' }), ['VIEW_SHOP'])

    expect(screen.getByText('Staff who manage the shop answer it.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Close shop' })).not.toBeInTheDocument()
  })

  it('shows a paused seller what they were told, and offers resume or revoke', async () => {
    await showing(
      seller({ status: 'PAUSED', decisionReason: 'Buyers reported fake products.', approvedAt: '2026-12-01T00:00:00.000Z' }),
      ['VIEW_SHOP', 'MANAGE_SHOP'],
    )

    expect(screen.getByText('Buyers reported fake products.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Resume selling' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Revoke' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument()
  })

  it("sets a seller's own product limit, or back to the plan's", async () => {
    const setLimit = vi.spyOn(shopActions, 'setProductLimit').mockResolvedValue(seller({ productLimit: 25 }))
    await showing(seller({ status: 'APPROVED' }), ['VIEW_SHOP', 'MANAGE_SHOP'])

    await userEvent.type(screen.getByLabelText('Their own limit'), '25')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(setLimit).toHaveBeenCalledWith('u-ana', 25)
  })
})

describe('shop labels', () => {
  it('offers only the decisions each status allows', () => {
    expect(decisionsFor('PENDING')).toEqual(['approve', 'reject'])
    expect(decisionsFor('APPROVED')).toEqual(['pause', 'revoke'])
    expect(decisionsFor('PAUSED')).toEqual(['resume', 'revoke'])
    expect(decisionsFor('REJECTED')).toEqual([])
    expect(decisionsFor('REVOKED')).toEqual([])
    expect(decisionsFor('CLOSED')).toEqual([])
  })

  it('groups an Ethiopian phone to read aloud, and leaves others as they are', () => {
    expect(formatPhone('+251911223344')).toBe('+251 91 122 3344')
    expect(formatPhone('+14155552671')).toBe('+14155552671')
  })
})
