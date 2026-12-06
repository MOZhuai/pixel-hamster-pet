import { HOUR_MS } from './constants'
import { createDefaultStats, personalityById } from './defaults'
import { clamp } from './color'
import type { ActionType, PersonalityId, PetStats } from './types'

const BASE_DECAY = {
  hunger: 3.0,
  mood: 1.2,
  hygiene: 1.5,
  energy: 2.0
}

const MAX_OFFLINE_HOURS = 48

export function normalizeStats(raw: unknown, now = Date.now()): PetStats {
  const source = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {}
  const read = (key: keyof PetStats, fallback: number): number => {
    const value = source[key]
    return typeof value === 'number' && Number.isFinite(value) ? clamp(value, 0, 100) : fallback
  }
  const updatedAtRaw = typeof source.updatedAt === 'string' ? Date.parse(source.updatedAt) : NaN
  return {
    hunger: read('hunger', 85),
    mood: read('mood', 80),
    hygiene: read('hygiene', 90),
    energy: read('energy', 85),
    updatedAt: new Date(Number.isFinite(updatedAtRaw) ? updatedAtRaw : now).toISOString()
  }
}

export function applyDecay(stats: PetStats, now: number, personality: PersonalityId): PetStats {
  const last = Date.parse(stats.updatedAt)
  if (!Number.isFinite(last)) {
    return normalizeStats(stats, now)
  }
  const elapsedHours = clamp((now - last) / HOUR_MS, 0, MAX_OFFLINE_HOURS)
  if (elapsedHours <= 0) {
    return { ...stats }
  }
  const modifiers = personalityById(personality).decay
  return {
    hunger: clamp(stats.hunger - BASE_DECAY.hunger * modifiers.hunger * elapsedHours, 0, 100),
    mood: clamp(stats.mood - BASE_DECAY.mood * modifiers.mood * elapsedHours, 0, 100),
    hygiene: clamp(stats.hygiene - BASE_DECAY.hygiene * modifiers.hygiene * elapsedHours, 0, 100),
    energy: clamp(stats.energy - BASE_DECAY.energy * modifiers.energy * elapsedHours, 0, 100),
    updatedAt: new Date(now).toISOString()
  }
}

export function applyAction(stats: PetStats, type: ActionType, now = Date.now()): PetStats {
  const next: PetStats = { ...stats, updatedAt: new Date(now).toISOString() }
  switch (type) {
    case 'feed':
      next.hunger += 30
      next.mood += 6
      next.energy += 4
      next.hygiene -= 2
      break
    case 'pet':
      next.mood += 13
      next.energy += 2
      break
    case 'clean':
      next.hygiene += 38
      next.mood += 5
      break
    case 'play':
      next.mood += 18
      next.energy -= 12
      next.hunger -= 7
      next.hygiene -= 5
      break
    case 'wheel':
      next.mood += 16
      next.energy -= 14
      next.hunger -= 6
      next.hygiene -= 2
      break
    case 'treat':
      next.hunger += 22
      next.mood += 10
      next.energy += 2
      next.hygiene -= 1
      break
    case 'groom':
      next.hygiene += 12
      next.mood += 4
      break
    case 'sniff':
      next.mood += 5
      next.energy -= 2
      break
    case 'sleep':
      next.energy += 45
      next.mood += 4
      break
    case 'reset':
      return createDefaultStats(now)
    default:
      break
  }
  next.hunger = clamp(next.hunger, 0, 100)
  next.mood = clamp(next.mood, 0, 100)
  next.hygiene = clamp(next.hygiene, 0, 100)
  next.energy = clamp(next.energy, 0, 100)
  return next
}

export function moodLabel(mood: number): string {
  if (mood >= 80) return '超开心'
  if (mood >= 55) return '心情不错'
  if (mood >= 30) return '一般般'
  return '有点低落'
}

export function needWarnings(stats: PetStats): string[] {
  const warnings: string[] = []
  if (stats.hunger < 25) warnings.push('hungry')
  if (stats.hygiene < 25) warnings.push('dirty')
  if (stats.energy < 20) warnings.push('sleepy')
  if (stats.mood < 25) warnings.push('lonely')
  return warnings
}
