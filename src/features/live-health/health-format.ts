import type { BadgeTone } from '../../components/ui/Badge'
import type { FindingLevel, HealthGrade, HealthPerson, HealthRole } from './types'

export const GRADE_LABELS: Record<HealthGrade, string> = { good: 'Good', fair: 'Fair', poor: 'Poor' }
export const GRADE_TONES: Record<HealthGrade, BadgeTone> = { good: 'success', fair: 'warning', poor: 'danger' }
export const ROLE_LABELS: Record<HealthRole, string> = { HOST: 'Host', GUEST: 'Guest', VIEWER: 'Viewer' }
export const FINDING_TONES: Record<FindingLevel, BadgeTone> = {
  bad: 'danger',
  warn: 'warning',
  info: 'info',
  good: 'success',
}
export const FINDING_LABELS: Record<FindingLevel, string> = {
  bad: 'Problem',
  warn: 'Watch',
  info: 'Note',
  good: 'Fine',
}

/** "—" for nothing measured; otherwise the number and its unit. */
export function measure(value: number | null | undefined, unit = ''): string {
  if (value === null || value === undefined) return '—'
  return `${value.toLocaleString('en-US')}${unit}`
}

export function kbps(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—'
  return value >= 1000 ? `${(value / 1000).toFixed(1)} Mbps` : `${value} kbps`
}

export function picture(height: number | null | undefined, fps?: number | null): string {
  if (!height) return '—'
  return fps ? `${height}p · ${Math.round(fps)} fps` : `${height}p`
}

export function networkLabel(network: string | null | undefined): string {
  switch (network) {
    case 'wifi':
      return 'Wi-Fi'
    case 'cellular':
      return 'Mobile data'
    case 'ethernet':
      return 'Cable'
    case 'none':
      return 'Offline'
    case null:
    case undefined:
    case 'unknown':
      return 'Unknown'
    default:
      return 'Other'
  }
}

/** UDP straight to the server is how it should be; TCP and relays are worth seeing. */
export function connectionLabel(person: Pick<HealthPerson, 'protocol' | 'candidate'>): string {
  const protocol = person.protocol ? person.protocol.toUpperCase() : null
  const relay = person.candidate === 'relay' ? 'relay' : null
  return [protocol, relay].filter(Boolean).join(' · ') || '—'
}

export function phoneLabel(person: Pick<HealthPerson, 'deviceModel' | 'appVersion'>): string {
  return [person.deviceModel, person.appVersion ? `v${person.appVersion}` : null].filter(Boolean).join(' · ') || '—'
}

/**
 * How tall a minute chart is, and whether its limit line is drawn. A limit far
 * above everything measured (the server's 1 Gbps against a few Mbps) would
 * flatten every bar to nothing, so it's only drawn once the bars reach a
 * quarter of it - the page names it instead.
 */
export function barScale(peak: number, limit?: number): { top: number; drawLimit: boolean } {
  const top = Math.max(peak, 1)
  if (limit === undefined || top < limit / 4) return { top, drawLimit: false }
  return { top: Math.max(top, limit), drawLimit: true }
}
