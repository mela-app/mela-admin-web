import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { ToastProvider } from '../../components/ToastProvider'
import { AuthContext, type Auth } from '../../lib/auth-context'
import type { AdminPermission } from '../../lib/types'

/**
 * Renders a shop view for staff with [permissions], inside a router that
 * knows the pages it links to; resolves once it's on screen.
 */
export async function renderShopView(ui: ReactNode, permissions: AdminPermission[]) {
  const auth = { can: (permission: AdminPermission) => permissions.includes(permission) } as Auth
  const rootRoute = createRootRoute({ component: () => <article data-testid="shop-view">{ui}</article> })
  const routes = ['/shop', '/shop/products', '/users/$userId'].map((path) =>
    createRoute({ getParentRoute: () => rootRoute, path, component: () => null }),
  )
  const router = createRouter({
    routeTree: rootRoute.addChildren(routes),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  })
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ToastProvider>
        <AuthContext.Provider value={auth}>
          <RouterProvider router={router} />
        </AuthContext.Provider>
      </ToastProvider>
    </QueryClientProvider>,
  )
  await screen.findByTestId('shop-view')
}
