import { liveName } from '../../lib/live-name'
import {
  FINDING_LABELS,
  GRADE_LABELS,
  ROLE_LABELS,
  connectionLabel,
  kbps,
  measure,
  networkLabel,
  phoneLabel,
  picture,
} from './health-format'
import type { HealthExport, HealthReport } from './types'

const cell = (value: string) => value.replace(/\|/g, '/').replace(/\n/g, ' ')
const row = (values: string[]) => `| ${values.map(cell).join(' | ')} |`
const time = (iso: string) => iso.slice(11, 16)

function liveSection(report: HealthReport): string {
  const { live, summary } = report
  const lines: string[] = []
  lines.push(`## ${liveName(live)} — ${GRADE_LABELS[summary.grade]}`)
  lines.push('')
  lines.push(
    `- Live: \`${live.id}\`, ${live.status.toLowerCase()}, started ${live.startedAt.replace('T', ' ').slice(0, 16)} UTC` +
      `${live.endedAt ? `, ended ${live.endedAt.replace('T', ' ').slice(0, 16)} UTC` : ''}, video ${live.videoProvider}, peak ${live.peakViewerCount} viewers`,
  )
  lines.push(
    `- Measured: ${summary.people} people (${summary.viewers} viewers, ${summary.guests} guests) over ${summary.minutes} minutes, ${summary.samples} readings${
      report.truncated ? ' (only the first part - a very long live)' : ''
    }`,
  )
  lines.push(
    `- Host sent: ${kbps(summary.hostSendKbps)} at ${picture(summary.hostHeight, summary.hostFps)} on ${networkLabel(summary.hostNetwork)}; held back by upload ${measure(summary.hostLimitBandwidthPct, '%')}, by processor ${measure(summary.hostLimitCpuPct, '%')}; lost ${measure(summary.hostLossPct, '%')}`,
  )
  lines.push(
    `- Viewers got: ${kbps(summary.viewerKbps)} at ${picture(summary.viewerHeight)}; lost ${measure(summary.viewerLossPct, '%')}; ${measure(summary.freezesPerMinute)} freezes a minute; sound only ${measure(summary.pausedPct, '%')}; sound gaps ${measure(summary.audioConcealedPct, '%')}`,
  )
  lines.push(
    `- Connection: round trip ${measure(summary.rttMs, ' ms')}; ${summary.tcpPeople} on TCP, ${summary.relayPeople} through a relay, ${summary.cellularPeople} on mobile data; server sent out up to ${summary.peakServerOutMbps} of ${summary.serverMbps} Mbps`,
  )
  lines.push('')
  lines.push('### What it says')
  lines.push('')
  for (const finding of report.findings) {
    lines.push(`- **${FINDING_LABELS[finding.level]}: ${finding.title}.** ${finding.detail}`)
  }
  lines.push('')
  lines.push('### People')
  lines.push('')
  lines.push(
    row([
      'Who',
      'Grade',
      'Phone',
      'Network',
      'Conn.',
      'RTT',
      'Min',
      'Sent',
      'Picture sent',
      'Held back (up/cpu)',
      'Lost sent',
      'Full pictures/min',
      'Steady copy',
      'Brightness',
      'Got',
      'Picture got',
      'Lost',
      'Freezes/min',
      'Sound only',
      'Sound gaps',
      'Buffer',
      'Reconnects',
      'Codec',
    ]),
  )
  lines.push(row(Array(23).fill('---')))
  for (const person of report.people) {
    lines.push(
      row([
        person.label ?? ROLE_LABELS[person.role],
        GRADE_LABELS[person.grade],
        phoneLabel(person),
        networkLabel(person.network),
        connectionLabel(person),
        measure(person.rttMs, ' ms'),
        String(person.minutes),
        kbps(person.sendKbps),
        picture(person.sendHeight, person.sendFps),
        person.sendKbps === null ? '—' : `${measure(person.limitBandwidthPct, '%')} / ${measure(person.limitCpuPct, '%')}`,
        measure(person.sendLossPct, '%'),
        measure(person.keyFramesPerMinute),
        measure(person.steadyPct, '%'),
        measure(person.brightness, '%'),
        kbps(person.recvKbps),
        picture(person.recvHeight, person.recvFps),
        measure(person.recvLossPct, '%'),
        measure(person.freezesPerMinute),
        measure(person.pausedPct, '%'),
        measure(person.audioConcealedPct, '%'),
        measure(person.delayMs, ' ms'),
        String(person.reconnects),
        [person.encoder, person.decoder].filter(Boolean).join(' / ') || '—',
      ]),
    )
  }
  lines.push('')
  lines.push('### Minute by minute (UTC)')
  lines.push('')
  lines.push(
    row([
      'Minute',
      'Receivers',
      'Broke up',
      'Got',
      'Lost',
      'Freezes',
      'Sound only',
      'Sound gaps',
      'Host sent',
      'Host picture',
      'Host held back',
      'Host lost',
      'Server out',
    ]),
  )
  lines.push(row(Array(13).fill('---')))
  for (const minute of report.timeline) {
    lines.push(
      row([
        time(minute.minute),
        String(minute.receivers),
        String(minute.struggling),
        kbps(minute.recvKbps),
        measure(minute.recvLossPct, '%'),
        String(minute.freezes),
        measure(minute.pausedPct, '%'),
        measure(minute.audioConcealedPct, '%'),
        kbps(minute.hostSendKbps),
        picture(minute.hostHeight, minute.hostFps),
        measure(minute.hostLimitBandwidthPct, '%'),
        measure(minute.hostLossPct, '%'),
        `${minute.serverOutMbps} Mbps`,
      ]),
    )
  }
  lines.push('')
  return lines.join('\n')
}

/**
 * The export as one Markdown file, ready to hand to whoever tunes the video:
 * per live, the headline numbers, what they point at, each person's
 * connection (by role and number - no accounts) and the live minute by minute.
 */
export function healthExportMarkdown(data: HealthExport): string {
  const scope = data.lives.length === 1 ? 'one live' : `the latest ${data.lives.length} lives in the last ${data.days === 1 ? '24 hours' : `${data.days} days`}`
  return [
    '# Mela live health',
    '',
    `Exported ${data.generatedAt.replace('T', ' ').slice(0, 16)} UTC - ${scope}. Server bandwidth: ${data.serverMbps} Mbps.`,
    '',
    'Measured by the apps every 10 seconds (WebRTC stats). "Held back" = share of time the host\'s phone lowered the video for its upload or processor; "Sound only" = time the server stopped a viewer\'s video because their download couldn\'t carry it; "Sound gaps" = sound the phone had to make up; "Full pictures/min" = key frames the host\'s phone sent on its biggest copy - every viewer arriving, or losing the picture, asks for one, and many make the picture softer. Web viewers and older apps don\'t report.',
    '',
    ...data.lives.map(liveSection),
  ].join('\n')
}
