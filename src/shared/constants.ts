export const APP_NAME = 'Pixel Hamster Pet'
export const APP_DISPLAY_NAME = '金丝熊桌宠'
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
  action: 'pet:action',
  exportConfig: 'config:export',
  importConfig: 'config:import',
  resetPet: 'config:reset',
  openSettings: 'window:open-settings',
  closeWindow: 'window:close',
  hidePet: 'pet:hide',
  quit: 'app:quit',
  moveBy: 'pet:move-by',
  nudge: 'pet:nudge',
  petBounds: 'pet:bounds',
  menu: 'pet:menu',
  treatPlace: 'treat:place',
  treatConsume: 'treat:consume',
  updateState: 'update:state',
  updateCheck: 'update:check',
  updateInstall: 'update:install',
  setAlwaysOnTop: 'pref:always-on-top',
  setClickThrough: 'pref:click-through',
  setAutoLaunch: 'pref:auto-launch',
  setWander: 'pref:wander',
  setScale: 'pref:scale',
  setInteractive: 'pet:interactive',
  eventAction: 'event:action',
  eventConfig: 'event:config',
  eventStats: 'event:stats',
  eventTreat: 'event:treat',
  eventUpdate: 'event:update'
} as const

export const WINDOW = {
  petBase: 190,
  petPadX: 20,
  petPadTop: 50,
  petPadBottom: 12,
  petWidth: 230,
  petHeight: 260,
  settingsWidth: 1000,
  settingsHeight: 780,
  treatSize: 104
} as const
