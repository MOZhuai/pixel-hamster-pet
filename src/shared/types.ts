export type Gender = 'male' | 'female'

export type PersonalityId = 'lively' | 'lazy' | 'tsundere' | 'gentle' | 'timid'

export type AccessoryId = 'none' | 'bow' | 'leaf' | 'scarf'

export type PatternId = 'none' | 'banded' | 'saddle' | 'speckled' | 'masked' | 'patch'

export type Stage = 'baby' | 'juvenile' | 'adult' | 'senior'

export type ViewAngle = 'front' | 'side' | 'back'

export type Facing = 'left' | 'right'

export type MoveDirection = 'up' | 'down' | 'left' | 'right'

export type PoseState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'eat'
  | 'groom'
  | 'sniff'
  | 'stretch'
  | 'chew'
  | 'yawn'
  | 'dig'
  | 'pet'
  | 'sleep'
  | 'drag'
  | 'happy'
  | 'play'
  | 'sad'

export type ActionType = 'feed' | 'pet' | 'clean' | 'play' | 'sleep' | 'wheel' | 'treat' | 'groom' | 'sniff' | 'reset'

export interface Appearance {
  furColor: string
  accentColor: string
  pattern: PatternId
  patternColor: string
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

export interface PatternPreset {
  id: PatternId
  label: string
  description: string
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

export interface TreatInfo {
  id: string
  x: number
  y: number
}

export interface PetBounds {
  x: number
  y: number
  width: number
  height: number
}

export type UpdateStatus =
  | 'idle'
  | 'checking'
  | 'available'
  | 'downloading'
  | 'downloaded'
  | 'not-available'
  | 'error'

export interface UpdateState {
  status: UpdateStatus
  currentVersion: string
  version?: string
  percent?: number
  error?: string
  supported: boolean
}

export interface HamsterApi {
  getSave: () => Promise<SaveData | null>
  getConfig: () => Promise<PetConfig | null>
  getStats: () => Promise<PetStats | null>
  getAgeInfo: () => Promise<AgeInfo | null>
  saveConfig: (config: PetConfig) => Promise<PetConfig>
  action: (type: ActionType) => Promise<ActionResult | null>
  exportConfig: () => Promise<ExportResult>
  importConfig: () => Promise<ImportResult>
  resetPet: () => Promise<void>
  openSettings: () => Promise<void>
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
  placeTreat: () => Promise<TreatInfo | null>
  consumeTreat: (id: string) => Promise<void>
  getPetBounds: () => Promise<PetBounds | null>
  getUpdateState: () => Promise<UpdateState>
  checkForUpdates: () => Promise<UpdateState>
  installUpdate: () => Promise<void>
  onAction: (callback: (payload: { type: ActionType; stats: PetStats }) => void) => () => void
  onConfigChanged: (callback: (config: PetConfig) => void) => () => void
  onStatsChanged: (callback: (stats: PetStats) => void) => () => void
  onTreatChanged: (callback: (info: TreatInfo | null) => void) => () => void
  onUpdateChanged: (callback: (state: UpdateState) => void) => () => void
}
