export const APP_NAME = 'Pixel Hamster Pet'
export const APP_DISPLAY_NAME = '像素金丝熊'
export const SAVE_VERSION = 1
export const CONFIG_VERSION = 1
export const DAY_MS = 24 * 60 * 60 * 1000
export const HOUR_MS = 60 * 60 * 1000

export const AGE_STAGES = {
  baby: { maxDays: 21, label: '幼年' },
  juvenile: { maxDays: 90, label: '少年' },
  adult: { maxDays: 540, label: '成年' },
  senior: { maxDays: Number.POSITIVE_INFINITY, label: '老年' }
} as const

export const IPC = {
  saveGet: 'save:get',
  configSave: 'config:save',
  statsGet: 'stats:get',
  ageInfo: 'age:info',
  bestScore: 'game:best',
  action: 'pet:action',
  gameResult: 'game:result',
  exportConfig: 'config:export',
  importConfig: 'config:import',
  resetPet: 'config:reset',
  openSettings: 'window:open-settings',
  openGame: 'window:open-game',
  closeWindow: 'window:close',
  hidePet: 'pet:hide',
  quit: 'app:quit',
  moveBy: 'pet:move-by',
  nudge: 'pet:nudge',
  menu: 'pet:menu',
  setAlwaysOnTop: 'pref:always-on-top',
  setClickThrough: 'pref:click-through',
  setAutoLaunch: 'pref:auto-launch',
  setWander: 'pref:wander',
  setScale: 'pref:scale',
  setInteractive: 'pet:interactive',
  eventAction: 'event:action',
  eventConfig: 'event:config',
  eventStats: 'event:stats',
  eventGame: 'event:game'
} as const

export const WINDOW = {
  petBase: 180,
  petPadX: 20,
  petPadTop: 50,
  petPadBottom: 12,
  petWidth: 220,
  petHeight: 260,
  settingsWidth: 980,
  settingsHeight: 760,
  gameWidth: 480,
  gameHeight: 620
} as const
