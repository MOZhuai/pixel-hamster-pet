export type Gender = 'male' | 'female'

export type PersonalityId = 'lively' | 'lazy' | 'tsundere' | 'gentle' | 'timid'

export type AccessoryId = 'none' | 'bow' | 'leaf' | 'scarf'

export type Stage = 'baby' | 'juvenile' | 'adult' | 'senior'

export type PoseState =
  | 'idle'
  | 'walk'
  | 'eat'
  | 'pet'
  | 'sleep'
  | 'drag'
  | 'happy'
  | 'play'
  | 'sad'

export type ActionType = 'feed' | 'pet' | 'clean' | 'play' | 'sleep' | 'reset'

export interface Appearance {
  furColor: string
  accentColor: string
  bodyRoundness: number
  bodyHeight: number
  accessory: AccessoryId
}

export interface AgeSettings {
  baseDays: number
  since: string
  frozen: boolean
  growthPerRealDay: number
}

export interface Preferences {
  scale: number
  alwaysOnTop: boolean
  clickThrough: boolean
  autoLaunch: boolean
  wander: boolean
  showName: boolean
}

export interface PetConfig {
  version: number
  id: string
  name: string
  gender: Gender
  personality: PersonalityId
  appearance: Appearance
  age: AgeSettings
  preferences: Preferences
  createdAt: string
}

export interface PetStats {
  hunger: number
  mood: number
  hygiene: number
  energy: number
  updatedAt: string
}

export interface SaveData {
  version: number
  config: PetConfig | null
  stats: PetStats | null
  bestScore: number
}

export interface Personality {
  id: PersonalityId
  label: string
  description: string
  moodLine: string
  decay: {
    hunger: number
    mood: number
    hygiene: number
    energy: number
  }
  idleTalkChance: number
}

export interface Palette {
  id: string
  label: string
  furColor: string
  accentColor: string
}

export interface BodyPreset {
  id: string
  label: string
  bodyRoundness: number
  bodyHeight: number
}

export interface AgeInfo {
  days: number
  stage: Stage
  stageLabel: string
  ageLabel: string
  frozen: boolean
}

export interface ActionResult {
  stats: PetStats
  config: PetConfig
}

export interface ExportResult {
  ok: boolean
  canceled?: boolean
  path?: string
  error?: string
}

export interface ImportResult {
  ok: boolean
  canceled?: boolean
  config?: PetConfig
  error?: string
}

export interface HamsterApi {
  getSave: () => Promise<SaveData | null>
  getConfig: () => Promise<PetConfig | null>
  getStats: () => Promise<PetStats | null>
  getAgeInfo: () => Promise<AgeInfo | null>
  getBestScore: () => Promise<number>
  saveConfig: (config: PetConfig) => Promise<PetConfig>
  action: (type: ActionType) => Promise<ActionResult | null>
  gameResult: (score: number) => Promise<{ stats: PetStats; bestScore: number } | null>
  exportConfig: () => Promise<ExportResult>
  importConfig: () => Promise<ImportResult>
  resetPet: () => Promise<void>
  openSettings: () => Promise<void>
  openGame: () => Promise<void>
  closeWindow: () => Promise<void>
  hidePet: () => Promise<void>
  quit: () => Promise<void>
  setAlwaysOnTop: (value: boolean) => Promise<void>
  setClickThrough: (value: boolean) => Promise<void>
  setAutoLaunch: (value: boolean) => Promise<void>
  setWander: (value: boolean) => Promise<void>
  setScale: (value: number) => Promise<void>
  moveBy: (dx: number, dy: number) => void
  nudge: (dx: number, dy: number) => void
  setInteractive: (value: boolean) => void
  showMenu: (x?: number, y?: number) => void
  onAction: (callback: (payload: { type: ActionType; stats: PetStats }) => void) => () => void
  onConfigChanged: (callback: (config: PetConfig) => void) => () => void
  onStatsChanged: (callback: (stats: PetStats) => void) => () => void
  onGameResult: (callback: (payload: { score: number; bestScore: number }) => void) => () => void
}
