import { describe, expect, it } from 'vitest'
import { HOUR_MS } from '../src/shared/constants'
import { createDefaultStats } from '../src/shared/defaults'
import { applyAction, applyDecay, moodLabel, needWarnings, normalizeStats } from '../src/shared/stats'

const now = Date.parse('2026-01-01T00:00:00Z')

describe('stats', () => {
  it('applies per-personality decay over elapsed hours', () => {
    const stats = { ...createDefaultStats(now), updatedAt: new Date(now).toISOString() }
    const decayed = applyDecay(stats, now + 2 * HOUR_MS, 'lively')
    expect(decayed.hunger).toBeCloseTo(85 - 3 * 1.15 * 2, 5)
    expect(decayed.hygiene).toBeCloseTo(90 - 1.5 * 1.1 * 2, 5)
    expect(decayed.updatedAt).toBe(new Date(now + 2 * HOUR_MS).toISOString())
  })

  it('caps offline decay at 48 hours', () => {
    const stats = { ...createDefaultStats(now), updatedAt: new Date(now).toISOString() }
    const decayed = applyDecay(stats, now + 500 * HOUR_MS, 'lively')
    expect(decayed.hunger).toBe(0)
    expect(decayed.mood).toBeGreaterThanOrEqual(0)
  })

  it('does not decay when timestamps are in the future', () => {
    const stats = { ...createDefaultStats(now), updatedAt: new Date(now + HOUR_MS).toISOString() }
    const decayed = applyDecay(stats, now, 'lively')
    expect(decayed.hunger).toBeCloseTo(stats.hunger, 5)
  })

  it('clamps action results between 0 and 100', () => {
    const stats = { hunger: 95, mood: 95, hygiene: 99, energy: 98, updatedAt: new Date(now).toISOString() }
    const fed = applyAction(stats, 'feed', now)
    expect(fed.hunger).toBe(100)
    expect(fed.mood).toBe(100)
    expect(fed.hygiene).toBe(97)

    const played = applyAction(stats, 'play', now)
    expect(played.energy).toBe(86)
    expect(played.hunger).toBe(88)
    expect(played.hygiene).toBe(94)

    const wheel = applyAction(stats, 'wheel', now)
    expect(wheel.mood).toBe(100)
    expect(wheel.energy).toBe(84)
    expect(wheel.hunger).toBe(89)

    const treat = applyAction({ ...stats, hunger: 40 }, 'treat', now)
    expect(treat.hunger).toBe(62)
    expect(treat.mood).toBe(100)
  })

  it('reports needs and mood labels', () => {
    expect(needWarnings({ hunger: 10, mood: 10, hygiene: 10, energy: 10, updatedAt: '' })).toEqual([
      'hungry',
      'dirty',
      'sleepy',
      'lonely'
    ])
    expect(moodLabel(90)).toBe('超开心')
    expect(moodLabel(10)).toBe('有点低落')
  })

  it('normalizes malformed stats', () => {
    const normalized = normalizeStats({ hunger: 999, mood: -5, hygiene: 'x', energy: 50 }, now)
    expect(normalized.hunger).toBe(100)
    expect(normalized.mood).toBe(0)
    expect(normalized.hygiene).toBe(90)
    expect(normalized.energy).toBe(50)
  })
})
