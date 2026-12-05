import { describe, expect, it } from 'vitest'
import { DAY_MS } from '../src/shared/constants'
import { createDefaultConfig } from '../src/shared/defaults'
import {
  formatAge,
  getAgeDays,
  getAgeInfo,
  getStage,
  withBaseAgeDays,
  withFrozenAge
} from '../src/shared/age'
import type { PetConfig } from '../src/shared/types'

const now = Date.parse('2026-01-01T00:00:00Z')

function makeConfig(patch: (config: PetConfig) => void): PetConfig {
  const config = createDefaultConfig(now)
  config.age = {
    baseDays: 10,
    since: new Date(now).toISOString(),
    frozen: false,
    growthPerRealDay: 1
  }
  patch(config)
  return config
}

describe('age', () => {
  it('grows with real time when not frozen', () => {
    const config = makeConfig(() => undefined)
    expect(getAgeDays(config, now + 2 * DAY_MS)).toBeCloseTo(12, 5)
  })

  it('stays fixed when frozen', () => {
    const config = makeConfig((item) => {
      item.age.frozen = true
    })
    expect(getAgeDays(config, now + 30 * DAY_MS)).toBe(10)
  })

  it('freezes at the current computed age', () => {
    const config = makeConfig(() => undefined)
    const frozen = withFrozenAge(config, true, now + 5 * DAY_MS)
    expect(frozen.age.frozen).toBe(true)
    expect(frozen.age.baseDays).toBeCloseTo(15, 5)
    expect(getAgeDays(frozen, now + 90 * DAY_MS)).toBeCloseTo(15, 5)
  })

  it('resets elapsed time when base days are edited', () => {
    const config = makeConfig(() => undefined)
    const edited = withBaseAgeDays(config, 42, now + DAY_MS)
    expect(edited.age.baseDays).toBe(42)
    expect(edited.age.since).toBe(new Date(now + DAY_MS).toISOString())
    expect(getAgeDays(edited, now + DAY_MS)).toBeCloseTo(42, 5)
  })

  it('maps days to growth stages', () => {
    expect(getStage(0)).toBe('baby')
    expect(getStage(20.9)).toBe('baby')
    expect(getStage(21)).toBe('juvenile')
    expect(getStage(90)).toBe('adult')
    expect(getStage(540)).toBe('senior')
  })

  it('formats age in Chinese units', () => {
    expect(formatAge(0)).toBe('0 天')
    expect(formatAge(45.6)).toBe('45 天')
    expect(formatAge(75)).toBe('2 个月')
    expect(formatAge(400)).toBe('1 岁 1 个月')
    expect(formatAge(730)).toBe('2 岁')
  })

  it('returns an age summary', () => {
    const config = makeConfig(() => undefined)
    const info = getAgeInfo(config, now + 2 * DAY_MS)
    expect(info.days).toBeCloseTo(12, 5)
    expect(info.stage).toBe('baby')
    expect(info.stageLabel).toBe('幼年')
    expect(info.ageLabel).toBe('12 天')
    expect(info.frozen).toBe(false)
  })
})
