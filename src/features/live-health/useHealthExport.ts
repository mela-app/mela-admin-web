import { useState } from 'react'
import { api } from '../../lib/api'
import { useToast } from '../../lib/toast-context'
import { downloadText } from '../crashes/crash-export'
import { healthExportMarkdown } from './health-export'
import type { HealthExport } from './types'

/**
 * Downloads the latest measured lives - or one live - as a Markdown file to
 * hand to whoever tunes the video (docs/features/live-health.md, "Exporting").
 */
export function useHealthExport() {
  const toast = useToast()
  const [exporting, setExporting] = useState<string | null>(null)
  async function exportHealth(days: number, streamId?: string) {
    setExporting(streamId ?? 'all')
    try {
      const data = await api<HealthExport>('/admin/live-health/export', { query: { days, streamId } })
      if (data.lives.length === 0) {
        toast.success('No measured lives in this time.')
        return
      }
      const stamp = new Date().toISOString().slice(0, 10)
      downloadText(
        healthExportMarkdown(data),
        streamId ? `mela-live-health-${streamId.slice(0, 8)}-${stamp}.md` : `mela-live-health-${stamp}.md`,
      )
      toast.success(streamId ? 'Live exported.' : `Exported the latest ${data.lives.length} lives.`)
    } catch (error) {
      toast.error(error)
    } finally {
      setExporting(null)
    }
  }
  return { exporting, exportHealth }
}
