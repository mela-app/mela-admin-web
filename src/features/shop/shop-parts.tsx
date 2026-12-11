import type { ReactNode } from 'react'
import { formatDateTime, formatPrecise } from '../../lib/format'
import { showValue } from './shop-labels'
import type { SellerHistoryEntry } from './types'

/** A titled part of a seller's or a product's page. */
export function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="text-xs font-medium tracking-wide text-zinc-500 uppercase">{title}</h3>
      {hint && <p className="mt-1 text-[13px] text-zinc-500">{hint}</p>}
      <div className="mt-2.5">{children}</div>
    </section>
  )
}

/**
 * Every step so far, from the audit log: who, when, the reason, and what an
 * edit changed. [labels] names each action; [show] writes a field's value.
 */
export function History({
  entries,
  labels,
  show = showValue,
}: {
  entries: SellerHistoryEntry[]
  labels: Record<string, string>
  show?: (field: string, value: unknown) => string
}) {
  if (entries.length === 0) return <p className="text-[13px] text-zinc-500">Nothing recorded yet.</p>
  return (
    <ol className="space-y-2.5">
      {entries.map((entry) => (
        <li key={entry.id} className="rounded-lg border border-zinc-200 px-3 py-2 text-[13px]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-medium text-zinc-800">
              {labels[entry.action] ?? entry.action}
              {entry.actorLabel ? <span className="font-normal text-zinc-500"> · {entry.actorLabel}</span> : null}
            </span>
            <time dateTime={entry.createdAt} title={formatPrecise(entry.createdAt)} className="text-xs text-zinc-500">
              {formatDateTime(entry.createdAt)}
            </time>
          </div>
          {entry.reason && <p className="mt-1 break-words whitespace-pre-wrap text-zinc-700">{entry.reason}</p>}
          {entry.before && entry.after && <Changes before={entry.before} after={entry.after} show={show} />}
        </li>
      ))}
    </ol>
  )
}

function Changes({
  before,
  after,
  show,
}: {
  before: Record<string, unknown>
  after: Record<string, unknown>
  show: (field: string, value: unknown) => string
}) {
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])]
  return (
    <ul className="mt-1 space-y-0.5 text-xs text-zinc-600">
      {keys.map((key) => (
        <li key={key} className="break-words">
          <span className="text-zinc-500">{key}:</span> {show(key, before[key])} → {show(key, after[key])}
        </li>
      ))}
    </ul>
  )
}
