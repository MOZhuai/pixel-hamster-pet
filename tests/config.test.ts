import { describe, expect, it } from 'vitest'
import {
  createExportPayload,
  normalizeConfig,
  normalizeSaveData,
  parseImportedConfig
} from '../src/shared/config'
import { createDefaultConfig } from '../src/shared/defaults'

const now = Date.parse('2026-01-01T00:00:00Z')

describe('config', () => {
  it('fills defaults for empty input', () => {
    const config = normalizeConfig({}, now)
    expect(config.name).toBe('小金')
    expect(config.personality).toBe('lively')
    expect(config.appearance.furColor).toBe('#e0a03c')
    expect(config.appearance.pattern).toBe('none')
    expect(config.appearance.patternColor).toBe('#8a5a33')
    expect(config.age.growthPerRealDay).toBe(1)
    expect(config.preferences.scale).toBe(1)
    expect(config.createdAt).toBe(new Date(now).toISOString())
  })

  it('clamps numeric ranges and rejects unknown enums', () => {
    const config = normalizeConfig(
      {
        name: '  ',
        gender: 'unknown',
        personality: 'explosive',
        appearance: {
          furColor: 'red',
          accentColor: '#ABCDEF',
          pattern: 'tiger',
          patternColor: '#123456',
          bodyRoundness: 500,
          bodyHeight: -10,
          accessory: 'crown'
        },
        age: { baseDays: -5, growthPerRealDay: 99, since: 'nope' },
        preferences: { scale: 9, alwaysOnTop: 'yes' }
      },
      now
    )
    expect(config.name).toBe('小金')
    expect(config.gender).toBe('female')
    expect(config.personality).toBe('lively')
    expect(config.appearance.furColor).toBe('#e0a03c')
    expect(config.appearance.accentColor).toBe('#abcdef')
    expect(config.appearance.pattern).toBe('none')
    expect(config.appearance.patternColor).toBe('#123456')
    expect(config.appearance.bodyRoundness).toBe(100)
    expect(config.appearance.bodyHeight).toBe(70)
    expect(config.appearance.accessory).toBe('none')
    expect(config.age.baseDays).toBe(0)
    expect(config.age.growthPerRealDay).toBe(10)
    expect(config.age.since).toBe(new Date(now).toISOString())
    expect(config.preferences.scale).toBe(1.6)
    expect(config.preferences.alwaysOnTop).toBe(true)
  })

  it('round-trips an exported config', () => {
    const original = createDefaultConfig(now)
    original.name = '瓜子'
    original.appearance.accessory = 'bow'
    original.appearance.pattern = 'saddle'
    original.preferences.wander = false
    const parsed = parseImportedConfig(createExportPayload(original, now), now)
    expect(parsed.name).toBe('瓜子')
    expect(parsed.appearance.accessory).toBe('bow')
    expect(parsed.appearance.pattern).toBe('saddle')
    expect(parsed.preferences.wander).toBe(false)
    expect(parsed.id).toBe(original.id)
  })

  it('rejects malformed import payloads', () => {
    expect(() => parseImportedConfig('{not json', now)).toThrow()
    expect(() => parseImportedConfig('{"hello":"world"}', now)).toThrow()
  })

  it('normalizes save data', () => {
    const data = normalizeSaveData({ config: null, stats: { hunger: 40 } }, now)
    expect(data.config).toBeNull()
    expect(data.stats?.hunger).toBe(40)
  })
})
