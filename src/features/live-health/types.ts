import type { Person, StreamStatus } from '../../lib/types'

// The Live health page (docs/features/live-health.md): `GET /admin/live-health` and `/admin/live-health/:streamId`.

export type HealthGrade = 'good' | 'fair' | 'poor'
export type FindingLevel = 'bad' | 'warn' | 'good' | 'info'
export type HealthRole = 'HOST' | 'GUEST' | 'VIEWER'

export interface HealthLive {
  id: string
  title: string
  status: StreamStatus
  startedAt: string
  endedAt: string | null
  videoProvider: string
  peakViewerCount: number
  host?: Person | null
}

export interface HealthListItem {
  live: HealthLive
  samples: number
  people: number
  viewers: number
  firstAt: string
  lastAt: string
  hostSendKbps: number | null
  hostHeight: number | null
  hostLimitBandwidthPct: number | null
  hostLossPct: number | null
  viewerKbps: number | null
  viewerLossPct: number | null
  freezesPerMinute: number | null
  pausedPct: number | null
  audioConcealedPct: number | null
  rttMs: number | null
  tcpPeople: number
  grade: HealthGrade
}

export interface HealthListPage {
  items: HealthListItem[]
  total: number
  page: number
  pageSize: number
  serverMbps: number
}

export interface HealthFinding {
  level: FindingLevel
  title: string
  detail: string
}

export interface HealthPerson {
  userId?: string | null
  user?: Person | null
  // In an export: "Host", "Guest 1", "Viewer 3" instead of an account.
  label?: string
  role: HealthRole
  platform: string | null
  appVersion: string | null
  deviceModel: string | null
  network: string | null
  protocol: string | null
  candidate: string | null
  samples: number
  minutes: number
  firstAt: string
  lastAt: string
  rttMs: number | null
  reconnects: number
  sendKbps: number | null
  sendHeight: number | null
  sendFps: number | null
  // Full pictures (key frames) a minute on the biggest layer, and the server's asks for one; null from older apps.
  keyFramesPerMinute: number | null
  pliPerMinute: number | null
  limitBandwidthPct: number | null
  limitCpuPct: number | null
  sendLossPct: number | null
  availableOutKbps: number | null
  encoder: string | null
  // Share of the sending time on one steady copy (a weak upload); null from older apps.
  steadyPct: number | null
  // The host's picture, 0 black to 100 white (a lit room is about 45); null before it was measured.
  brightness: number | null
  recvKbps: number | null
  recvHeight: number | null
  recvFps: number | null
  recvLossPct: number | null
  jitterMs: number | null
  freezes: number
  freezesPerMinute: number | null
  freezeSeconds: number
  pausedPct: number | null
  delayMs: number | null
  decoder: string | null
  audioLossPct: number | null
  audioConcealedPct: number | null
  grade: HealthGrade
}

export interface HealthMinute {
  minute: string
  receivers: number
  recvKbps: number | null
  recvLossPct: number | null
  freezes: number
  pausedPct: number | null
  audioConcealedPct: number | null
  struggling: number
  hostSendKbps: number | null
  hostHeight: number | null
  hostFps: number | null
  hostLimitBandwidthPct: number | null
  hostLossPct: number | null
  serverOutMbps: number
}

export interface HealthSummary {
  people: number
  viewers: number
  guests: number
  samples: number
  minutes: number
  hostReported: boolean
  hostSendKbps: number | null
  hostHeight: number | null
  hostFps: number | null
  hostLimitBandwidthPct: number | null
  hostLimitCpuPct: number | null
  hostLossPct: number | null
  hostNetwork: string | null
  viewerKbps: number | null
  viewerHeight: number | null
  viewerLossPct: number | null
  freezesPerMinute: number | null
  pausedPct: number | null
  audioConcealedPct: number | null
  rttMs: number | null
  tcpPeople: number
  relayPeople: number
  cellularPeople: number
  peakServerOutMbps: number
  serverMbps: number
  grade: HealthGrade
}

export interface HealthReport {
  live: HealthLive
  truncated: boolean
  summary: HealthSummary
  findings: HealthFinding[]
  people: HealthPerson[]
  timeline: HealthMinute[]
}

/** `GET /admin/live-health/export`: the latest lives in full - nobody's account. */
export interface HealthExport {
  generatedAt: string
  days: number
  serverMbps: number
  lives: HealthReport[]
}
