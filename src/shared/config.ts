import { CONFIG_VERSION, SAVE_VERSION } from './constants'
import {
  ACCESSORIES,
  BODY_PRESETS,
  createDefaultConfig,
  createId,
  GENDERS,
  PALETTES,
  PATTERNS,
  PERSONALITIES
} from './defaults'
import { clamp } from './color'
import { normalizeStats } from './stats'
import type { AccessoryId, Gender, PatternId, PersonalityId, PetConfig, SaveData } from './types'

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {}
}

function readString(value: unknown, fallback: string, maxLength = 64): string {
  if (typeof value !== 'string') return fallback
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed.slice(0, maxLength) : fallback
}

function readNumber(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return clamp(value, min, max)
}

function readBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback
}

function readColor(value: unknown, fallback: string): string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value) ? value.toLowerCase() : fallback
}

function readIso(value: unknown, fallback: string): string {
  if (typeof value === 'string') {
    const parsed = Date.parse(value)
    if (Number.isFinite(parsed)) return new Date(parsed).toISOString()
  }
  return fallback
}

function readPersonality(value: unknown, fallback: PersonalityId): PersonalityId {
  return PERSONALITIES.some((item) => item.id === value) ? (value as PersonalityId) : fallback
}

function readGender(value: unknown, fallback: Gender): Gender {
  return GENDERS.some((item) => item.id === value) ? (value as Gender) : fallback
}

function readAccessory(value: unknown, fallback: AccessoryId): AccessoryId {
  return ACCESSORIES.some((item) => item.id === value) ? (value as AccessoryId) : fallback
}

function readPattern(value: unknown, fallback: PatternId): PatternId {
  return PATTERNS.some((item) => item.id === value) ? (value as PatternId) : fallback
}

export function normalizeConfig(raw: unknown, now = Date.now()): PetConfig {
  const defaults = createDefaultConfig(now)
  const source = asRecord(raw)
  const appearance = asRecord(source.appearance)
  const age = asRecord(source.age)
  const preferences = asRecord(source.preferences)
  const furColor = readColor(appearance.furColor, defaults.appearance.furColor)

  return {
    version: CONFIG_VERSION,
    id: readString(source.id, defaults.id),
    name: readString(source.name, defaults.name, 20),
    gender: readGender(source.gender, defaults.gender),
    personality: readPersonality(source.personality, defaults.personality),
    appearance: {
      furColor,
      accentColor: readColor(appearance.accentColor, defaults.appearance.accentColor),
      pattern: readPattern(appearance.pattern, defaults.appearance.pattern),
      patternColor: readColor(appearance.patternColor, defaults.appearance.patternColor),
      bodyRoundness: readNumber(appearance.bodyRoundness, defaults.appearance.bodyRoundness, 0, 100),
      bodyHeight: readNumber(appearance.bodyHeight, defaults.appearance.bodyHeight, 70, 130),
      accessory: readAccessory(appearance.accessory, defaults.appearance.accessory)
    },
    age: {
      baseDays: readNumber(age.baseDays, defaults.age.baseDays, 0, 100000),
      since: readIso(age.since, defaults.age.since),
      frozen: readBoolean(age.frozen, defaults.age.frozen),
      growthPerRealDay: readNumber(age.growthPerRealDay, defaults.age.growthPerRealDay, 0.1, 10)
    },
    preferences: {
      scale: readNumber(preferences.scale, defaults.preferences.scale, 0.6, 1.6),
      alwaysOnTop: readBoolean(preferences.alwaysOnTop, defaults.preferences.alwaysOnTop),
      clickThrough: readBoolean(preferences.clickThrough, defaults.preferences.clickThrough),
      autoLaunch: readBoolean(preferences.autoLaunch, defaults.preferences.autoLaunch),
      wander: readBoolean(preferences.wander, defaults.preferences.wander),
      showName: readBoolean(preferences.showName, defaults.preferences.showName)
    },
    createdAt: readIso(source.createdAt, defaults.createdAt)
  }
}

export function normalizeSaveData(raw: unknown, now = Date.now()): SaveData {
  const source = asRecord(raw)
  const hasConfig = typeof source.config === 'object' && source.config !== null
  return {
    version: SAVE_VERSION,
    config: hasConfig ? normalizeConfig(source.config, now) : null,
    stats: typeof source.stats === 'object' && source.stats !== null ? normalizeStats(source.stats, now) : null
  }
}

export function createExportPayload(config: PetConfig, now = Date.now()): string {
  return JSON.stringify(
    {
      app: 'pixel-hamster-pet',
      exportedAt: new Date(now).toISOString(),
      config
    },
    null,
    2
  )
}

export function parseImportedConfig(text: string, now = Date.now()): PetConfig {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error('文件不是有效的 JSON')
  }
  const source = asRecord(parsed)
  const rawConfig = source.app === 'pixel-hamster-pet' ? source.config : 'config' in source ? source.config : parsed
  const candidate = asRecord(rawConfig)
  const looksLikeConfig =
    typeof candidate.name === 'string' ||
    typeof candidate.personality === 'string' ||
    typeof candidate.appearance === 'object'
  if (!looksLikeConfig) {
    throw new Error('文件中没有找到宠物配置')
  }
  return normalizeConfig(candidate, now)
}

export function ensureConfigIdentity(config: PetConfig): PetConfig {
  return {
    ...config,
    id: config.id || createId(),
    version: CONFIG_VERSION
  }
}

export function applyBodyPreset(config: PetConfig, presetId: string): PetConfig {
  const preset = BODY_PRESETS.find((item) => item.id === presetId)
  if (!preset) return config
  return {
    ...config,
    appearance: {
      ...config.appearance,
      bodyRoundness: preset.bodyRoundness,
      bodyHeight: preset.bodyHeight
    }
  }
}

export function applyPalette(config: PetConfig, paletteId: string): PetConfig {
  const palette = PALETTES.find((item) => item.id === paletteId)
  if (!palette) return config
  return {
    ...config,
    appearance: {
      ...config.appearance,
      furColor: palette.furColor,
      accentColor: palette.accentColor
    }
  }
}
