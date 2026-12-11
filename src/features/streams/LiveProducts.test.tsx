import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { LiveShownProduct } from '../../lib/types'
import { LiveProducts } from './LiveProducts'

const shown = (fields: Partial<LiveShownProduct>): LiveShownProduct => ({
  id: 'p1',
  title: 'Red shoes',
  priceMinor: 150000,
  currency: 'ETB',
  status: 'ACTIVE',
  hiddenAt: null,
  coverUrl: null,
  firstShownAt: '2026-12-13T10:00:00.000Z',
  lastShownAt: '2026-12-13T10:00:00.000Z',
  wantCount: 0,
  showing: false,
  ...fields,
})

function showing(products: LiveShownProduct[]) {
  const rootRoute = createRootRoute()
  const routes = [
    createRoute({ getParentRoute: () => rootRoute, path: '/', component: () => <LiveProducts products={products} /> }),
    createRoute({ getParentRoute: () => rootRoute, path: '/shop/products', component: () => null }),
  ]
  const router = createRouter({
    routeTree: rootRoute.addChildren(routes),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  })
  render(<RouterProvider router={router} />)
}

describe('a live’s products', () => {
  it('lists each product shown with its price, how many wanted it, and its state now', async () => {
    showing([
      shown({ wantCount: 12, showing: true }),
      shown({ id: 'p2', title: 'Blue bag', priceMinor: 99950, status: 'SOLD_OUT', lastShownAt: '2026-12-13T10:30:00.000Z' }),
    ])

    const shoes = (await screen.findByText('Red shoes')).closest('li')!
    expect(within(shoes).getByText('12 wanted')).toBeInTheDocument()
    expect(within(shoes).getByText('Showing now')).toBeInTheDocument()
    expect(within(shoes).getByText('In the shop')).toBeInTheDocument()
    expect(within(shoes).getByText(/1,500 birr/)).toBeInTheDocument()

    const bag = screen.getByText('Blue bag').closest('li')!
    expect(within(bag).getByText(/999\.50 birr/)).toBeInTheDocument()
    expect(within(bag).getByText(/, last/)).toBeInTheDocument()
    expect(within(bag).getByText('Sold out')).toBeInTheDocument()
    expect(within(bag).queryByText('Showing now')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Blue bag' })).toHaveAttribute(
      'href',
      expect.stringContaining('product=p2'),
    )
  })
})
