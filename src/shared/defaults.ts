import { CONFIG_VERSION } from './constants'
import type {
  AccessoryId,
  BodyPreset,
  Gender,
  Palette,
  PatternPreset,
  Personality,
  PersonalityId,
  PetConfig,
  PetStats
} from './types'

export function createId(): string {
  const cryptoApi = globalThis.crypto
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') {
    return cryptoApi.randomUUID()
  }
  return `pet-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export const PERSONALITIES: Personality[] = [
  {
    id: 'lively',
    label: '活泼',
    description: '精力旺盛，喜欢到处溜达，饿得也快。',
    moodLine: '今天也要元气满满！',
    decay: { hunger: 1.15, mood: 0.8, hygiene: 1.1, energy: 1.25 },
    idleTalkChance: 0.62
  },
  {
    id: 'lazy',
    label: '慵懒',
    description: '能躺着绝不坐着，动作慢悠悠。',
    moodLine: '再睡五分钟……就五分钟。',
    decay: { hunger: 0.8, mood: 0.9, hygiene: 0.9, energy: 0.65 },
    idleTalkChance: 0.35
  },
  {
    id: 'tsundere',
    label: '傲娇',
    description: '嘴上嫌弃，身体很诚实。',
    moodLine: '才、才不是特意等你的呢。',
    decay: { hunger: 1.0, mood: 1.1, hygiene: 1.0, energy: 1.0 },
    idleTalkChance: 0.5
  },
  {
    id: 'gentle',
    label: '温柔',
    description: '安静黏人，最喜欢被摸头。',
    moodLine: '你在的话，我就很安心。',
    decay: { hunger: 0.9, mood: 0.7, hygiene: 0.8, energy: 0.9 },
    idleTalkChance: 0.45
  },
  {
    id: 'timid',
    label: '胆小',
    description: '容易受惊，需要多陪伴。',
    moodLine: '刚刚是不是有奇怪的声音……',
    decay: { hunger: 0.9, mood: 1.2, hygiene: 1.0, energy: 1.1 },
    idleTalkChance: 0.4
  }
]

export const PALETTES: Palette[] = [
  { id: 'golden', label: '经典金', furColor: '#e0a03c', accentColor: '#f2c6a0' },
  { id: 'cream', label: '奶油金', furColor: '#efcb8e', accentColor: '#fadcc0' },
  { id: 'honey', label: '蜜糖橘', furColor: '#d9812f', accentColor: '#f4be8e' },
  { id: 'silver', label: '银灰金', furColor: '#bba98a', accentColor: '#e6d7bc' },
  { id: 'chocolate', label: '巧克力', furColor: '#8a5a33', accentColor: '#c99b72' },
  { id: 'pearl', label: '珍珠白', furColor: '#f2e9da', accentColor: '#f7d7c4' },
  { id: 'black', label: '黑熊', furColor: '#6b5445', accentColor: '#a98b73' },
  { id: 'rose', label: '玫瑰金', furColor: '#d98c6a', accentColor: '#f4c3ae' }
]

export const PATTERNS: PatternPreset[] = [
  { id: 'none', label: '纯色', description: '干净利落的单色毛皮' },
  { id: 'banded', label: '虎纹', description: '背部和两侧的横向条纹' },
  { id: 'saddle', label: '披肩', description: '头背相连的深色披肩纹' },
  { id: 'speckled', label: '芝麻点', description: '散落在身上的细小斑点' },
  { id: 'masked', label: '眼罩', description: '眼圈与脸颊的深色面罩' },
  { id: 'patch', label: '拼色', description: '不对称的大块拼色斑' }
]

export const BODY_PRESETS: BodyPreset[] = [
  { id: 'slim', label: '瘦长', bodyRoundness: 20, bodyHeight: 114 },
  { id: 'standard', label: '标准', bodyRoundness: 50, bodyHeight: 100 },
  { id: 'chubby', label: '圆润', bodyRoundness: 78, bodyHeight: 94 },
  { id: 'round', label: '圆滚滚', bodyRoundness: 100, bodyHeight: 88 }
]

export const ACCESSORIES: Array<{ id: AccessoryId; label: string }> = [
  { id: 'none', label: '无' },
  { id: 'bow', label: '蝴蝶结' },
  { id: 'leaf', label: '小叶子' },
  { id: 'scarf', label: '围巾' }
]

export const GENDERS: Array<{ id: Gender; label: string; symbol: string }> = [
  { id: 'female', label: '女生', symbol: '♀' },
  { id: 'male', label: '男生', symbol: '♂' }
]

export function personalityById(id: PersonalityId): Personality {
  return PERSONALITIES.find((item) => item.id === id) ?? PERSONALITIES[0]
}

export function genderById(id: Gender): { id: Gender; label: string; symbol: string } {
  return GENDERS.find((item) => item.id === id) ?? GENDERS[0]
}

export function createDefaultConfig(now = Date.now()): PetConfig {
  const iso = new Date(now).toISOString()
  return {
    version: CONFIG_VERSION,
    id: createId(),
    name: '小金',
    gender: 'female',
    personality: 'lively',
    appearance: {
      furColor: PALETTES[0].furColor,
      accentColor: PALETTES[0].accentColor,
      pattern: 'none',
      patternColor: '#8a5a33',
      bodyRoundness: 60,
      bodyHeight: 100,
      accessory: 'none'
    },
    age: {
      baseDays: 0,
      since: iso,
      frozen: false,
      growthPerRealDay: 1
    },
    preferences: {
      scale: 1,
      alwaysOnTop: true,
      clickThrough: false,
      autoLaunch: false,
      wander: true,
      showName: true
    },
    createdAt: iso
  }
}

export function createDefaultStats(now = Date.now()): PetStats {
  return {
    hunger: 85,
    mood: 80,
    hygiene: 90,
    energy: 85,
    updatedAt: new Date(now).toISOString()
  }
}
