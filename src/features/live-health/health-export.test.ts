import { describe, expect, it } from 'vitest'
import { healthReport } from './health-fixtures'
import { healthExportMarkdown } from './health-export'

describe('healthExportMarkdown', () => {
  const people = healthReport.people.map(({ userId: _userId, user: _user, ...person }, index) => ({
    ...person,
    label: ['Host', 'Viewer 1', 'Viewer 2'][index],
  }))
  const markdown = healthExportMarkdown({
    generatedAt: '2026-12-07T19:00:00.000Z',
    days: 7,
    serverMbps: 50,
    lives: [{ ...healthReport, people }],
  })

  it('opens with the scope and what the words mean', () => {
    expect(markdown).toContain('# Mela live health')
    expect(markdown).toContain('one live. Server bandwidth: 50 Mbps.')
    expect(markdown).toContain('"Held back"')
  })

  it("gives each live's numbers and findings", () => {
    expect(markdown).toContain("## Abebe's live — Poor")
    expect(markdown).toContain('- Host sent: 950 kbps at 360p · 24 fps on Mobile data; held back by upload 70%')
    expect(markdown).toContain("- **Problem: The host's upload held the video back 70% of the time.**")
  })

  it('lists people by role and number, never by account, and every minute', () => {
    expect(markdown).toContain('| Host | Poor | TECNO KI5 · v1.0.22 |')
    expect(markdown).toContain('| Viewer 2 | Poor |')
    // The host's full pictures a minute, after what it lost sending; a viewer sends none.
    expect(markdown).toContain('| Full pictures/min | Steady copy | Brightness |')
    expect(markdown).toContain('| 0.4% | 18 | 40% | 21% |')
    expect(markdown).toContain('| TCP |')
    expect(markdown).not.toContain('Kebede')
    expect(markdown).not.toContain('kebede')
    expect(markdown).toContain('| 18:00 | 2 | 2 | 900 kbps | 6% |')
    expect(markdown).toContain('| 18:01 | 2 | 1 |')
  })
})
