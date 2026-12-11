import { describe, expect, it } from 'vitest'
import { barScale } from './health-format'

describe('barScale', () => {
  it('scales to the bars when the limit is far above them', () => {
    expect(barScale(12, 1000)).toEqual({ top: 12, drawLimit: false })
  })

  it('draws the limit once the bars come within a quarter of it', () => {
    expect(barScale(250, 1000)).toEqual({ top: 1000, drawLimit: true })
    expect(barScale(1400, 1000)).toEqual({ top: 1400, drawLimit: true })
  })

  it('never divides by nothing', () => {
    expect(barScale(0)).toEqual({ top: 1, drawLimit: false })
  })
})
