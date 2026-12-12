import { getRouteApi, Link } from '@tanstack/react-router'
import type { ColumnDef } from '@tanstack/react-table'
import { AlertTriangle, CheckCircle2, Download, Info, Radio, XCircle } from 'lucide-react'
import { PersonLink } from '../../components/PersonLink'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { buttonClasses } from '../../components/ui/button-styles'
import { Card, Stat } from '../../components/ui/Card'
import { DataTable } from '../../components/ui/DataTable'
import { Callout, ErrorState, Skeleton } from '../../components/ui/feedback'
import { PageHeader } from '../../components/ui/misc'
import { formatDateTime } from '../../lib/format'
import { liveName } from '../../lib/live-name'
import {
  FINDING_LABELS,
  FINDING_TONES,
  GRADE_LABELS,
  GRADE_TONES,
  ROLE_LABELS,
  barScale,
  connectionLabel,
  kbps,
  measure,
  networkLabel,
  phoneLabel,
  picture,
} from './health-format'
import { useLiveHealth } from './queries'
import type { FindingLevel, HealthFinding, HealthMinute, HealthPerson, HealthReport } from './types'
import { useHealthExport } from './useHealthExport'

const routeApi = getRouteApi('/_app/live-health/$streamId')

const FINDING_ICONS: Record<FindingLevel, typeof Info> = {
  bad: XCircle,
  warn: AlertTriangle,
  info: Info,
  good: CheckCircle2,
}
const FINDING_ICON_CLASSES: Record<FindingLevel, string> = {
  bad: 'text-red-600',
  warn: 'text-amber-600',
  info: 'text-sky-600',
  good: 'text-emerald-600',
}
// Full pictures a minute where the report starts warning (KEY_FRAMES in live-health-report.ts).
const KEY_FRAMES_WARN = 12
// A picture darker than this (0-100) - the backend's dark-picture finding.
const DARK_BELOW = 25

/**
 * One live's connection health (docs/features/live-health.md): what the
 * numbers point at in plain words, the headline numbers, the live minute by
 * minute, and every person's own connection.
 */
export function LiveHealthDetailPage() {
  const { streamId } = routeApi.useParams()
  const report = useLiveHealth(streamId)
  const { exporting, exportHealth } = useHealthExport()

  if (report.isPending) return <Skeleton className="h-96" />
  if (report.error) return <ErrorState error={report.error} onRetry={() => void report.refetch()} />
  const data = report.data
  const { live, summary } = data

  return (
    <>
      <PageHeader
        breadcrumbs={
          <>
            <Link to="/live-health" className="hover:text-zinc-900">
              Live health
            </Link>
            <span className="mx-1.5 text-zinc-300">/</span>
            <span className="text-zinc-700">{liveName(live)}</span>
          </>
        }
        title={liveName(live)}
        meta={
          <>
            <Badge tone={GRADE_TONES[summary.grade]}>{GRADE_LABELS[summary.grade]}</Badge>
            {live.status === 'LIVE' && <Badge tone="danger">Live now</Badge>}
            <span className="text-[13px] text-zinc-500">
              started {formatDateTime(live.startedAt)} · {summary.people} people measured over {summary.minutes} min ·{' '}
              {live.videoProvider === 'LIVEKIT' ? 'LiveKit' : live.videoProvider}
            </span>
          </>
        }
        actions={
          <>
            <Link to="/streams/$streamId" params={{ streamId: live.id }} className={buttonClasses('secondary')}>
              <Radio /> Open the live
            </Link>
            <Button
              icon={<Download />}
              loading={exporting === live.id}
              disabled={exporting !== null}
              onClick={() => void exportHealth(30, live.id)}
            >
              Export this live
            </Button>
          </>
        }
      />
      <div className="space-y-6">
        {data.truncated && (
          <Callout tone="warning" title="A very long live">
            Only its first 40,000 readings are counted here.
          </Callout>
        )}
        <Findings findings={data.findings} />
        <Headline report={data} />
        <Timeline minutes={data.timeline} serverMbps={summary.serverMbps} />
        <People people={data.people} />
      </div>
    </>
  )
}

function Findings({ findings }: { findings: HealthFinding[] }) {
  return (
    <Card title="What it says" description="Read from the numbers below - the most serious first.">
      <ul className="space-y-3">
        {findings.map((finding, index) => {
          const Icon = FINDING_ICONS[finding.level]
          return (
            <li key={index} className="flex gap-3">
              <Icon aria-hidden className={`mt-0.5 size-4 shrink-0 ${FINDING_ICON_CLASSES[finding.level]}`} />
              <div className="min-w-0">
                <p className="text-sm font-medium text-zinc-900">
                  <span className="sr-only">{FINDING_LABELS[finding.level]}: </span>
                  {finding.title}
                </p>
                <p className="mt-0.5 text-[13px] text-zinc-600">{finding.detail}</p>
              </div>
              <Badge tone={FINDING_TONES[finding.level]} className="ml-auto self-start">
                {FINDING_LABELS[finding.level]}
              </Badge>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}

function Headline({ report }: { report: HealthReport }) {
  const s = report.summary
  return (
    <Card title="The numbers" description="Averages over the live. A dash: nothing measured.">
      <div className="grid gap-6 sm:grid-cols-3 lg:grid-cols-5">
        <Stat label="Host sent" value={kbps(s.hostSendKbps)} hint={`${picture(s.hostHeight, s.hostFps)} · ${networkLabel(s.hostNetwork)}`} />
        <Stat
          label="Host held back"
          value={measure(s.hostLimitBandwidthPct, '%')}
          hint={`by its upload · processor ${measure(s.hostLimitCpuPct, '%')}`}
        />
        <Stat label="Viewers got" value={kbps(s.viewerKbps)} hint={picture(s.viewerHeight)} />
        <Stat label="Lost on the way" value={measure(s.viewerLossPct, '%')} hint={`host's own: ${measure(s.hostLossPct, '%')}`} />
        <Stat label="Freezes a minute" value={measure(s.freezesPerMinute)} hint="per viewer" />
        <Stat label="Sound only" value={measure(s.pausedPct, '%')} hint="video stopped by the server" />
        <Stat label="Sound gaps" value={measure(s.audioConcealedPct, '%')} hint="sound made up by the phone" />
        <Stat label="Round trip" value={measure(s.rttMs, ' ms')} hint="to the server and back" />
        <Stat label="Over TCP / relay" value={`${s.tcpPeople} / ${s.relayPeople}`} hint={`${s.cellularPeople} on mobile data`} />
        <Stat label="Server sent out" value={`${s.peakServerOutMbps} Mbps`} hint={`at most, of ${s.serverMbps} Mbps`} />
      </div>
    </Card>
  )
}

const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

// One measure per chart, a bar a minute: hover a bar for its minute and value.
function MinuteBars({
  title,
  minutes,
  value,
  format,
  max,
  limit,
  barClass,
}: {
  title: string
  minutes: HealthMinute[]
  value: (minute: HealthMinute) => number | null
  format: (value: number) => string
  max: number
  limit?: { value: number; label: string }
  barClass: string
}) {
  const { top, drawLimit } = barScale(Math.max(max, ...minutes.map((minute) => value(minute) ?? 0)), limit?.value)
  const height = 72
  return (
    <figure>
      <figcaption className="mb-1.5 text-xs font-medium text-zinc-600">
        {title}
        {limit && !drawLimit && <span className="font-normal text-zinc-400"> · far below the {limit.label}</span>}
      </figcaption>
      <div className="relative flex items-end gap-0.5 border-b border-zinc-200" style={{ height }} role="img" aria-label={title}>
        {limit && drawLimit && (
          <div
            className="pointer-events-none absolute inset-x-0 border-t border-dashed border-red-400"
            style={{ bottom: (limit.value / top) * height }}
          >
            <span className="absolute -top-4 right-0 bg-white px-1 text-[10px] text-red-600">{limit.label}</span>
          </div>
        )}
        {minutes.map((minute) => {
          const v = value(minute)
          return (
            <div key={minute.minute} className="group flex h-full flex-1 items-end" title={`${time(minute.minute)}: ${v === null ? 'not measured' : format(v)}`}>
              <div
                className={`w-full rounded-t-[4px] ${v === null ? 'bg-transparent' : barClass} group-hover:opacity-80`}
                style={{ height: v === null ? 0 : Math.max(2, (v / top) * height) }}
              />
            </div>
          )
        })}
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-zinc-400 tabular-nums">
        <span>{minutes[0] ? time(minutes[0].minute) : ''}</span>
        <span>{minutes.length > 1 ? time(minutes[minutes.length - 1].minute) : ''}</span>
      </div>
    </figure>
  )
}

function Timeline({ minutes, serverMbps }: { minutes: HealthMinute[]; serverMbps: number }) {
  if (minutes.length === 0) return null
  return (
    <Card title="Minute by minute" description="Bars that drop or spike together show when trouble hit - hover a bar for its value.">
      <div className="grid gap-6 lg:grid-cols-3">
        <MinuteBars
          title="Host sent (kbps)"
          minutes={minutes}
          value={(minute) => minute.hostSendKbps}
          format={(value) => kbps(value)}
          max={1}
          barClass="bg-brand-500"
        />
        <MinuteBars
          title="Viewers whose video broke up (%)"
          minutes={minutes}
          value={(minute) => (minute.receivers > 0 ? Math.round((minute.struggling / minute.receivers) * 100) : null)}
          format={(value) => `${value}%`}
          max={100}
          barClass="bg-amber-500"
        />
        <MinuteBars
          title="Server sent out (Mbps)"
          minutes={minutes}
          value={(minute) => minute.serverOutMbps}
          format={(value) => `${value} Mbps`}
          max={1}
          limit={{ value: serverMbps, label: `${serverMbps} Mbps limit` }}
          barClass="bg-zinc-500"
        />
      </div>
      <details className="mt-5">
        <summary className="cursor-pointer text-xs font-medium text-zinc-600">Show as a table</summary>
        <div className="mt-2 max-h-96 overflow-auto">
          <table className="w-full min-w-[820px] text-left text-xs tabular-nums">
            <thead className="sticky top-0 bg-white text-zinc-500">
              <tr>
                {['Minute', 'Receivers', 'Broke up', 'Got', 'Lost', 'Freezes', 'Sound only', 'Sound gaps', 'Host sent', 'Host picture', 'Host held back', 'Server out'].map(
                  (header) => (
                    <th key={header} className="px-2 py-1.5 font-medium">
                      {header}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 text-zinc-700">
              {minutes.map((minute) => (
                <tr key={minute.minute}>
                  <td className="px-2 py-1">{time(minute.minute)}</td>
                  <td className="px-2 py-1">{minute.receivers}</td>
                  <td className="px-2 py-1">{minute.struggling}</td>
                  <td className="px-2 py-1">{kbps(minute.recvKbps)}</td>
                  <td className="px-2 py-1">{measure(minute.recvLossPct, '%')}</td>
                  <td className="px-2 py-1">{minute.freezes}</td>
                  <td className="px-2 py-1">{measure(minute.pausedPct, '%')}</td>
                  <td className="px-2 py-1">{measure(minute.audioConcealedPct, '%')}</td>
                  <td className="px-2 py-1">{kbps(minute.hostSendKbps)}</td>
                  <td className="px-2 py-1">{picture(minute.hostHeight, minute.hostFps)}</td>
                  <td className="px-2 py-1">{measure(minute.hostLimitBandwidthPct, '%')}</td>
                  <td className="px-2 py-1">{minute.serverOutMbps} Mbps</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </Card>
  )
}

const peopleColumns: Array<ColumnDef<HealthPerson>> = [
  {
    id: 'who',
    header: 'Who',
    cell: ({ row }) => (
      <div className="min-w-0">
        {row.original.user ? <PersonLink person={row.original.user} compact /> : <span className="text-zinc-400">Deleted account</span>}
        <span className="block truncate text-xs text-zinc-500">{phoneLabel(row.original)}</span>
      </div>
    ),
  },
  {
    id: 'role',
    header: 'Role',
    meta: { className: 'w-20' },
    cell: ({ row }) => <span className="text-xs">{ROLE_LABELS[row.original.role]}</span>,
  },
  {
    id: 'grade',
    header: 'Health',
    meta: { className: 'w-20' },
    cell: ({ row }) => <Badge tone={GRADE_TONES[row.original.grade]}>{GRADE_LABELS[row.original.grade]}</Badge>,
  },
  {
    id: 'network',
    header: 'Network',
    meta: { className: 'w-32' },
    cell: ({ row }) => (
      <span className="text-xs text-zinc-700">
        {networkLabel(row.original.network)}
        <span className={`block ${row.original.protocol === 'tcp' ? 'text-amber-700' : 'text-zinc-500'}`}>
          {connectionLabel(row.original)} · {measure(row.original.rttMs, ' ms')}
        </span>
      </span>
    ),
  },
  {
    id: 'sent',
    header: 'Sent',
    meta: { className: 'w-40' },
    cell: ({ row }) =>
      row.original.sendKbps === null ? (
        <span className="text-zinc-400">—</span>
      ) : (
        <span className="text-xs text-zinc-700">
          {kbps(row.original.sendKbps)} · {picture(row.original.sendHeight, row.original.sendFps)}
          <span className={`block ${(row.original.limitBandwidthPct ?? 0) >= 15 ? 'text-amber-700' : 'text-zinc-500'}`}>
            held back {measure(row.original.limitBandwidthPct, '%')} · lost {measure(row.original.sendLossPct, '%')}
          </span>
          {row.original.keyFramesPerMinute !== null && (
            <span
              className={`block ${row.original.keyFramesPerMinute >= KEY_FRAMES_WARN ? 'text-amber-700' : 'text-zinc-500'}`}
              title="Full pictures (key frames) a minute on the biggest copy: each viewer arriving, or losing the picture, asks for one"
            >
              {row.original.keyFramesPerMinute} full pictures/min
            </span>
          )}
          {(row.original.steadyPct ?? 0) > 0 && (
            <span
              className="block text-zinc-500"
              title="The upload proved too weak for the usual copies: one steady picture of up to 360p instead"
            >
              one steady copy {row.original.steadyPct}%
            </span>
          )}
          {row.original.brightness !== null && (
            <span
              className={`block ${row.original.brightness < DARK_BELOW ? 'text-amber-700' : 'text-zinc-500'}`}
              title="How bright the picture was, 0 black to 100 white - a normally lit room is about 45"
            >
              brightness {row.original.brightness}%
            </span>
          )}
        </span>
      ),
  },
  {
    id: 'got',
    header: 'Got',
    meta: { className: 'w-40' },
    cell: ({ row }) =>
      row.original.recvKbps === null ? (
        <span className="text-zinc-400">—</span>
      ) : (
        <span className="text-xs text-zinc-700">
          {kbps(row.original.recvKbps)} · {picture(row.original.recvHeight, row.original.recvFps)}
          <span className={`block ${(row.original.recvLossPct ?? 0) >= 2 ? 'text-amber-700' : 'text-zinc-500'}`}>
            lost {measure(row.original.recvLossPct, '%')} · buffer {measure(row.original.delayMs, ' ms')}
          </span>
        </span>
      ),
  },
  {
    id: 'freezes',
    header: 'Freezes/min',
    meta: { className: 'w-24 text-right' },
    cell: ({ row }) => <span className="tabular-nums">{measure(row.original.freezesPerMinute)}</span>,
  },
  {
    id: 'sound',
    header: 'Sound only / gaps',
    meta: { className: 'w-32 text-right' },
    cell: ({ row }) => (
      <span className="tabular-nums">
        {measure(row.original.pausedPct, '%')} / {measure(row.original.audioConcealedPct, '%')}
      </span>
    ),
  },
  {
    id: 'reconnects',
    header: 'Drops',
    meta: { className: 'w-16 text-right' },
    cell: ({ row }) => <span className="tabular-nums">{row.original.reconnects}</span>,
  },
]

function People({ people }: { people: HealthPerson[] }) {
  return (
    <Card title="Everyone measured" description="The host first, then the worst connections. Someone who came on stage shows once as a viewer and once as a guest." flush>
      <DataTable
        label="People measured"
        columns={peopleColumns}
        data={people}
        getRowId={(person) => `${person.userId ?? 'gone'}:${person.role}:${person.firstAt}`}
        fixedMinWidth="min-w-[1000px]"
      />
    </Card>
  )
}
