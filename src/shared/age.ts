import { AGE_STAGES, DAY_MS } from './constants'
import type { AgeInfo, PetConfig, Stage } from './types'

export function getAgeDays(config: PetConfig, now = Date.now()): number {
  const base = Math.max(0, config.age.baseDays)
  if (config.age.frozen) {
    return base
  }
  const since = Date.parse(config.age.since)
  const elapsed = Number.isFinite(since) ? Math.max(0, now - since) : 0
  const growth = Number.isFinite(config.age.growthPerRealDay) ? config.age.growthPerRealDay : 1
  return base + (elapsed / DAY_MS) * growth
}

export function getStage(days: number): Stage {
  if (days < AGE_STAGES.baby.maxDays) return 'baby'
  if (days < AGE_STAGES.juvenile.maxDays) return 'juvenile'
  if (days < AGE_STAGES.adult.maxDays) return 'adult'
  return 'senior'
}

export function getStageLabel(stage: Stage): string {
  return AGE_STAGES[stage].label
}

export function formatAge(days: number): string {
  const safe = Math.max(0, days)
  if (safe < 60) {
    return `${Math.floor(safe)} 天`
  }
  if (safe < 365) {
    return `${Math.floor(safe / 30)} 个月`
  }
  const years = Math.floor(safe / 365)
  const months = Math.floor((safe % 365) / 30)
  return months > 0 ? `${years} 岁 ${months} 个月` : `${years} 岁`
}

export function getAgeInfo(config: PetConfig, now = Date.now()): AgeInfo {
  const days = getAgeDays(config, now)
  const stage = getStage(days)
  return {
    days,
    stage,
    stageLabel: getStageLabel(stage),
    ageLabel: formatAge(days),
    frozen: config.age.frozen
  }
}

export function withFrozenAge(config: PetConfig, frozen: boolean, now = Date.now()): PetConfig {
  if (config.age.frozen === frozen) {
    return config
  }
  const days = getAgeDays(config, now)
  return {
    ...config,
    age: {
      ...config.age,
      baseDays: days,
      since: new Date(now).toISOString(),
      frozen
    }
  }
}

export function withBaseAgeDays(config: PetConfig, days: number, now = Date.now()): PetConfig {
  return {
    ...config,
    age: {
      ...config.age,
      baseDays: Math.max(0, days),
      since: new Date(now).toISOString()
    }
  }
}
