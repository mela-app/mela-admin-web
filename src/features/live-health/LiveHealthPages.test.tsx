import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { liveHealthSearch } from '../../app/search'
import { ToastProvider } from '../../components/ToastProvider'
import * as apiModule from '../../lib/api'
import { AuthContext, type Auth } from '../../lib/auth-context'
import type { AdminPermission } from '../../lib/types'
import { healthReport } from './health-fixtures'
import { LiveHealthDetailPage } from './LiveHealthDetailPage'
import { LiveHealthPage } from './LiveHealthPage'
import { useLiveHealth, useLiveHealthList } from './queries'

vi.mock('./queries', () => ({ useLiveHealthList: vi.fn(), useLiveHealth: vi.fn() }))

const loaded = <T,>(data: T) =>
  ({ data, isPending: false, isFetching: false, isError: false, error: null, refetch: vi.fn() }) as never

function showing(path: string) {
  vi.mocked(useLiveHealthList).mockReturnValue(
    loaded({
      items: [
        {
          live: healthReport.live,
          samples: 90,
          people: 3,
          viewers: 2,
          firstAt: '2026-12-07T18:00:00.000Z',
          lastAt: '2026-12-07T18:05:00.000Z',
          hostSendKbps: 950,
          hostHeight: 360,
          hostLimitBandwidthPct: 70,
          hostLossPct: 0.4,
          viewerKbps: 900,
          viewerLossPct: 6.2,
          freezesPerMinute: 1.8,
          pausedPct: 0,
          audioConcealedPct: 4.4,
          rttMs: 95,
          tcpPeople: 1,
          grade: 'poor',
        },
      ],
      total: 1,
      page: 1,
      pageSize: 25,
      serverMbps: 50,
    }),
  )
  vi.mocked(useLiveHealth).mockReturnValue(loaded(healthReport))
  const rootRoute = createRootRoute()
  const app = createRoute({ getParentRoute: () => rootRoute, id: '_app' })
  const routes = [
    createRoute({ getParentRoute: () => app, path: '/live-health', validateSearch: liveHealthSearch, component: LiveHealthPage }),
    createRoute({ getParentRoute: () => app, path: '/live-health/$streamId', component: LiveHealthDetailPage }),
    createRoute({ getParentRoute: () => app, path: '/streams/$streamId', component: () => null }),
    createRoute({ getParentRoute: () => app, path: '/users/$userId', component: () => null }),
  ]
  const router = createRouter({
    routeTree: rootRoute.addChildren([app.addChildren(routes)]),
    history: createMemoryHistory({ initialEntries: [path] }),
  })
  const permissions: AdminPermission[] = ['VIEW_LIVES', 'VIEW_USERS']
  const auth = { can: (permission: AdminPermission) => permissions.includes(permission) } as unknown as Auth
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthContext.Provider value={auth}>
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </AuthContext.Provider>
    </QueryClientProvider>,
  )
  return router
}

afterEach(() => vi.restoreAllMocks())

describe('LiveHealthPage', () => {
  it('lists measured lives with their grade, and opens one', async () => {
    const user = userEvent.setup()
    const router = showing('/live-health')

    const row = (await screen.findByText("Abebe's live")).closest('tr')!
    expect(within(row).getByText('Poor')).toBeInTheDocument()
    expect(within(row).getByText('held back 70%')).toBeInTheDocument()
    expect(within(row).getByText('6.2%')).toBeInTheDocument()

    await user.click(row)
    expect(router.state.location.pathname).toBe(`/live-health/${healthReport.live.id}`)
  })
})

describe('LiveHealthDetailPage', () => {
  it('says what went wrong, then the numbers, the minutes and everyone measured', async () => {
    showing(`/live-health/${healthReport.live.id}`)

    expect(await screen.findByRole('heading', { name: "Abebe's live" })).toBeInTheDocument()
    expect(screen.getByText("The host's upload held the video back 70% of the time")).toBeInTheDocument()
    expect(screen.getByText('The server is close: 95 ms round trip')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Server sent out (Mbps)' })).toBeInTheDocument()
    // 1.9 Mbps against 50: named, not drawn as a line that would flatten the bars.
    expect(screen.getByText(/far below the 50 Mbps limit/)).toBeInTheDocument()
    expect(screen.queryByText('50 Mbps limit')).not.toBeInTheDocument()

    const people = screen.getByRole('table', { name: 'People measured' })
    expect(within(people).getByText('Kebede')).toBeInTheDocument()
    expect(within(people).getByText('Deleted account')).toBeInTheDocument()
    expect(within(people).getByText(/TCP/)).toBeInTheDocument()
    // The host's phone: full pictures a minute, amber past the report's warning line.
    expect(within(people).getByText('18 full pictures/min')).toHaveClass('text-amber-700')
    expect(within(people).getByText('one steady copy 40%')).toBeInTheDocument()
    expect(within(people).getByText('brightness 21%')).toHaveClass('text-amber-700')
  })

  it('exports the live as Markdown', async () => {
    const user = userEvent.setup()
    const request = vi
      .spyOn(apiModule, 'api')
      .mockResolvedValue({ generatedAt: '2026-12-07T19:00:00.000Z', days: 30, serverMbps: 50, lives: [healthReport] })
    const createUrl = vi.fn(() => 'blob:x')
    Object.assign(URL, { createObjectURL: createUrl, revokeObjectURL: vi.fn() })
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    showing(`/live-health/${healthReport.live.id}`)

    await user.click(await screen.findByRole('button', { name: 'Export this live' }))

    expect(request).toHaveBeenCalledWith('/admin/live-health/export', {
      query: { days: 30, streamId: healthReport.live.id },
    })
    expect(click).toHaveBeenCalled()
    expect(await screen.findByText('Live exported.')).toBeInTheDocument()
  })
})
