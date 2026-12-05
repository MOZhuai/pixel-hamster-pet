import { app, BrowserWindow, dialog, ipcMain, Menu, nativeImage, screen, Tray } from 'electron'
import { join } from 'node:path'
import { promises as fs } from 'node:fs'
import {
  APP_DISPLAY_NAME,
  APP_NAME,
  CONFIG_VERSION,
  IPC,
  SAVE_VERSION,
  WINDOW
} from '../shared/constants'
import {
  createExportPayload,
  ensureConfigIdentity,
  normalizeConfig,
  parseImportedConfig
} from '../shared/config'
import { applyAction, applyDecay } from '../shared/stats'
import { createDefaultStats } from '../shared/defaults'
import { getAgeDays, getAgeInfo } from '../shared/age'
import { clamp } from '../shared/color'
import type { ActionType, PetConfig, PetStats, SaveData } from '../shared/types'
import { PetStore } from './store'

let petWindow: BrowserWindow | null = null
let settingsWindow: BrowserWindow | null = null
let gameWindow: BrowserWindow | null = null
let tray: Tray | null = null
let store: PetStore
let config: PetConfig | null = null
let stats: PetStats | null = null
let bestScore = 0

const preloadPath = join(__dirname, '../preload/index.js')
const rendererDir = join(__dirname, '../renderer')

app.setName(APP_NAME)
app.setAppUserModelId('com.mozhuai.pixelhamsterpet')

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
}

function resourcePath(name: string): string {
  return app.isPackaged ? join(process.resourcesPath, name) : join(app.getAppPath(), 'resources', name)
}

function loadView(window: BrowserWindow, hash: string): void {
  const devUrl = process.env['ELECTRON_RENDERER_URL']
  if (devUrl) {
    void window.loadURL(`${devUrl}#${hash}`)
  } else {
    void window.loadFile(join(rendererDir, 'index.html'), { hash })
  }
}

function baseWebPreferences(): Electron.WebPreferences {
  return {
    preload: preloadPath,
    contextIsolation: true,
    nodeIntegration: false,
    sandbox: false
  }
}

function currentStats(): PetStats {
  const personality = config?.personality ?? 'lively'
  if (!stats) {
    stats = createDefaultStats()
  } else {
    stats = applyDecay(stats, Date.now(), config?.personality ?? personality)
  }
  return stats
}

function snapshot(): SaveData {
  return {
    version: SAVE_VERSION,
    config,
    stats: stats ? { ...stats } : null,
    bestScore
  }
}

async function persist(): Promise<void> {
  if (!store) return
  await store.save(snapshot())
}

function broadcast(channel: string, payload: unknown): void {
  for (const window of BrowserWindow.getAllWindows()) {
    if (!window.isDestroyed()) {
      window.webContents.send(channel, payload)
    }
  }
}

function computePetSize(scale: number): { width: number; height: number } {
  const canvas = Math.round(WINDOW.petBase * scale)
  return {
    width: canvas + WINDOW.petPadX * 2,
    height: canvas + WINDOW.petPadTop + WINDOW.petPadBottom
  }
}

function resizePetWindow(): void {
  if (!petWindow || petWindow.isDestroyed()) return
  const size = computePetSize(config?.preferences.scale ?? 1)
  const bounds = petWindow.getBounds()
  if (bounds.width === size.width && bounds.height === size.height) return
  const display = screen.getDisplayMatching(bounds)
  const area = display.workArea
  const x = Math.round(clamp(bounds.x + bounds.width - size.width, area.x, area.x + area.width - size.width))
  const y = Math.round(clamp(bounds.y + bounds.height - size.height, area.y, area.y + area.height - size.height))
  petWindow.setBounds({ x, y, width: size.width, height: size.height })
}

function applyPetPreferences(): void {
  if (!petWindow || !config) return
  petWindow.setAlwaysOnTop(config.preferences.alwaysOnTop)
  petWindow.setIgnoreMouseEvents(true, { forward: true })
  resizePetWindow()
  if (app.isPackaged) {
    app.setLoginItemSettings({ openAtLogin: config.preferences.autoLaunch })
  }
}

function createPetWindow(): void {
  if (petWindow && !petWindow.isDestroyed()) {
    petWindow.show()
    petWindow.focus()
    return
  }
  const display = screen.getPrimaryDisplay()
  const workArea = display.workArea
  const size = computePetSize(config?.preferences.scale ?? 1)
  const width = size.width
  const height = size.height
  petWindow = new BrowserWindow({
    width,
    height,
    x: workArea.x + workArea.width - width - 24,
    y: workArea.y + workArea.height - height - 8,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    hasShadow: false,
    show: false,
    title: APP_DISPLAY_NAME,
    icon: resourcePath('icon.png'),
    webPreferences: baseWebPreferences()
  })
  petWindow.setAlwaysOnTop(config?.preferences.alwaysOnTop ?? true, 'screen-saver')
  petWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
  petWindow.setIgnoreMouseEvents(true, { forward: true })
  petWindow.once('ready-to-show', () => {
    if (!config) return
    petWindow?.showInactive()
    applyPetPreferences()
  })
  petWindow.on('closed', () => {
    petWindow = null
  })
  loadView(petWindow, 'pet')
}

function createSettingsWindow(): void {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.show()
    settingsWindow.focus()
    return
  }
  settingsWindow = new BrowserWindow({
    width: WINDOW.settingsWidth,
    height: WINDOW.settingsHeight,
    minWidth: 900,
    minHeight: 680,
    title: `${APP_DISPLAY_NAME} · 设置`,
    icon: resourcePath('icon.png'),
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#1d1a24',
    webPreferences: baseWebPreferences()
  })
  settingsWindow.once('ready-to-show', () => settingsWindow?.show())
  settingsWindow.on('closed', () => {
    settingsWindow = null
  })
  loadView(settingsWindow, 'settings')
}

function createGameWindow(): void {
  if (!config) return
  if (gameWindow && !gameWindow.isDestroyed()) {
    gameWindow.show()
    gameWindow.focus()
    return
  }
  gameWindow = new BrowserWindow({
    width: WINDOW.gameWidth,
    height: WINDOW.gameHeight,
    resizable: false,
    maximizable: false,
    title: '接瓜子 · 小游戏',
    icon: resourcePath('icon.png'),
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#201b2a',
    webPreferences: baseWebPreferences()
  })
  gameWindow.once('ready-to-show', () => gameWindow?.show())
  gameWindow.on('closed', () => {
    gameWindow = null
  })
  loadView(gameWindow, 'game')
}

function togglePet(): void {
  if (!petWindow) {
    createPetWindow()
    return
  }
  if (petWindow.isVisible()) {
    petWindow.hide()
  } else {
    petWindow.showInactive()
  }
  buildTray()
}

function clampToDisplay(window: BrowserWindow, nextX: number, nextY: number): { x: number; y: number } {
  const bounds = window.getBounds()
  const point = { x: Math.round(nextX + bounds.width / 2), y: Math.round(nextY + bounds.height / 2) }
  const display = screen.getDisplayNearestPoint(point)
  const area = display.workArea
  return {
    x: Math.round(clamp(nextX, area.x, area.x + area.width - bounds.width)),
    y: Math.round(clamp(nextY, area.y, area.y + area.height - bounds.height))
  }
}

function moveWindowBy(window: BrowserWindow | null, dx: number, dy: number): void {
  if (!window || window.isDestroyed()) return
  const [x, y] = window.getPosition()
  const next = clampToDisplay(window, x + dx, y + dy)
  window.setPosition(next.x, next.y)
}

async function handleAction(type: ActionType): Promise<{ stats: PetStats; config: PetConfig } | null> {
  if (!config) return null
  stats = applyAction(currentStats(), type)
  stats.updatedAt = new Date().toISOString()
  await persist()
  broadcast(IPC.eventAction, { type, stats })
  broadcast(IPC.eventStats, stats)
  return { stats, config }
}

async function updatePreferences(patch: Partial<PetConfig['preferences']>): Promise<void> {
  if (!config) return
  config = normalizeConfig({ ...config, preferences: { ...config.preferences, ...patch } })
  await persist()
  applyPetPreferences()
  buildTray()
  broadcast(IPC.eventConfig, config)
}

function buildTray(): void {
  if (!tray) return
  const prefs = config?.preferences
  const visible = petWindow?.isVisible() ?? false
  const menu = Menu.buildFromTemplate([
    { label: APP_DISPLAY_NAME, enabled: false },
    { type: 'separator' },
    { label: visible ? '隐藏桌宠' : '显示桌宠', enabled: !!config, click: togglePet },
    { label: '喂食', enabled: !!config, click: () => void handleAction('feed') },
    { label: '接瓜子小游戏', enabled: !!config, click: createGameWindow },
    { label: '设置…', click: createSettingsWindow },
    { type: 'separator' },
    {
      label: '始终置顶',
      type: 'checkbox',
      checked: prefs?.alwaysOnTop ?? true,
      enabled: !!config,
      click: (item) => void updatePreferences({ alwaysOnTop: item.checked })
    },
    {
      label: '鼠标穿透',
      type: 'checkbox',
      checked: prefs?.clickThrough ?? false,
      enabled: !!config,
      click: (item) => void updatePreferences({ clickThrough: item.checked })
    },
    {
      label: '到处溜达',
      type: 'checkbox',
      checked: prefs?.wander ?? true,
      enabled: !!config,
      click: (item) => void updatePreferences({ wander: item.checked })
    },
    {
      label: '开机自启',
      type: 'checkbox',
      checked: prefs?.autoLaunch ?? false,
      enabled: !!config && app.isPackaged,
      click: (item) => void updatePreferences({ autoLaunch: item.checked })
    },
    { type: 'separator' },
    { label: '退出', click: () => app.quit() }
  ])
  tray.setContextMenu(menu)
  tray.setToolTip(config ? `${APP_DISPLAY_NAME} · ${config.name}` : APP_DISPLAY_NAME)
}

function ensureTray(): void {
  if (tray) return
  const image = nativeImage.createFromPath(resourcePath('tray.png'))
  tray = new Tray(image.isEmpty() ? nativeImage.createEmpty() : image)
  tray.on('click', togglePet)
  tray.on('double-click', createSettingsWindow)
  buildTray()
}

function showPetContextMenu(window: BrowserWindow): void {
  const prefs = config?.preferences
  const menu = Menu.buildFromTemplate([
    { label: '抚摸', enabled: !!config, click: () => void handleAction('pet') },
    { label: '喂食', enabled: !!config, click: () => void handleAction('feed') },
    { label: '清洁', enabled: !!config, click: () => void handleAction('clean') },
    { label: '玩耍', enabled: !!config, click: () => void handleAction('play') },
    { label: '睡觉', enabled: !!config, click: () => void handleAction('sleep') },
    { type: 'separator' },
    { label: '接瓜子小游戏', enabled: !!config, click: createGameWindow },
    { label: '设置…', click: createSettingsWindow },
    { type: 'separator' },
    {
      label: '始终置顶',
      type: 'checkbox',
      checked: prefs?.alwaysOnTop ?? true,
      enabled: !!config,
      click: (item) => void updatePreferences({ alwaysOnTop: item.checked })
    },
    {
      label: '鼠标穿透',
      type: 'checkbox',
      checked: prefs?.clickThrough ?? false,
      enabled: !!config,
      click: (item) => void updatePreferences({ clickThrough: item.checked })
    },
    {
      label: '到处溜达',
      type: 'checkbox',
      checked: prefs?.wander ?? true,
      enabled: !!config,
      click: (item) => void updatePreferences({ wander: item.checked })
    },
    { type: 'separator' },
    { label: '隐藏桌宠', click: () => window.hide() },
    { label: '退出', click: () => app.quit() }
  ])
  menu.popup({ window })
}

function registerIpc(): void {
  ipcMain.handle(IPC.saveGet, () => {
    const current = currentStats()
    return {
      version: SAVE_VERSION,
      config,
      stats: current,
      bestScore
    }
  })

  ipcMain.handle(IPC.statsGet, () => currentStats())

  ipcMain.handle(IPC.ageInfo, () => (config ? getAgeInfo(config) : null))

  ipcMain.handle(IPC.bestScore, () => bestScore)

  ipcMain.handle(IPC.configSave, async (_event, input: unknown) => {
    const normalized = ensureConfigIdentity(normalizeConfig(input))
    config = { ...normalized, version: CONFIG_VERSION }
    if (!stats) {
      stats = createDefaultStats()
    }
    await persist()
    applyPetPreferences()
    buildTray()
    broadcast(IPC.eventConfig, config)
    if (!petWindow) {
      createPetWindow()
    } else {
      petWindow.webContents.send(IPC.eventConfig, config)
    }
    return config
  })

  ipcMain.handle(IPC.action, (_event, type: ActionType) => handleAction(type))

  ipcMain.handle(IPC.gameResult, async (_event, score: number) => {
    if (!config) return null
    const safeScore = Number.isFinite(score) ? Math.max(0, Math.floor(score)) : 0
    const next = currentStats()
    next.mood = clamp(next.mood + Math.min(25, safeScore * 1.2), 0, 100)
    next.hunger = clamp(next.hunger + Math.min(15, safeScore * 0.5), 0, 100)
    next.energy = clamp(next.energy - 8, 0, 100)
    next.hygiene = clamp(next.hygiene - 4, 0, 100)
    next.updatedAt = new Date().toISOString()
    stats = next
    bestScore = Math.max(bestScore, safeScore)
    await persist()
    broadcast(IPC.eventStats, stats)
    broadcast(IPC.eventGame, { score: safeScore, bestScore })
    return { stats, bestScore }
  })

  ipcMain.handle(IPC.exportConfig, async () => {
    if (!config) return { ok: false, error: '还没有创建宠物' }
    try {
      const stamp = new Date().toISOString().slice(0, 10)
      const result = await dialog.showSaveDialog({
        title: '导出宠物配置',
        defaultPath: `hamster-${config.name}-${stamp}.json`,
        filters: [{ name: 'JSON 配置', extensions: ['json'] }]
      })
      if (result.canceled || !result.filePath) {
        return { ok: false, canceled: true }
      }
      const now = Date.now()
      const exportConfig = config.age.frozen
        ? config
        : { ...config, age: { ...config.age, baseDays: getAgeDays(config, now), since: new Date(now).toISOString() } }
      await fs.writeFile(result.filePath, createExportPayload(exportConfig, now), 'utf8')
      return { ok: true, path: result.filePath }
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : '导出失败' }
    }
  })

  ipcMain.handle(IPC.importConfig, async () => {
    try {
      const result = await dialog.showOpenDialog({
        title: '导入宠物配置',
        properties: ['openFile'],
        filters: [{ name: 'JSON 配置', extensions: ['json'] }]
      })
      if (result.canceled || result.filePaths.length === 0) {
        return { ok: false, canceled: true }
      }
      const text = await fs.readFile(result.filePaths[0], 'utf8')
      config = ensureConfigIdentity(parseImportedConfig(text))
      if (!stats) {
        stats = { ...createDefaultStats(), updatedAt: new Date().toISOString() }
      }
      await persist()
      applyPetPreferences()
      buildTray()
      broadcast(IPC.eventConfig, config)
      if (!petWindow) {
        createPetWindow()
      }
      return { ok: true, config }
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : '导入失败' }
    }
  })

  ipcMain.handle(IPC.resetPet, async () => {
    config = null
    stats = null
    await persist()
    petWindow?.hide()
    buildTray()
    createSettingsWindow()
  })

  ipcMain.handle(IPC.openSettings, () => {
    createSettingsWindow()
  })

  ipcMain.handle(IPC.openGame, () => {
    createGameWindow()
  })

  ipcMain.handle(IPC.closeWindow, (event) => {
    BrowserWindow.fromWebContents(event.sender)?.close()
  })

  ipcMain.handle(IPC.hidePet, () => {
    petWindow?.hide()
    buildTray()
  })

  ipcMain.handle(IPC.quit, () => {
    app.quit()
  })

  ipcMain.on(IPC.moveBy, (event, dx: number, dy: number) => {
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return
    moveWindowBy(BrowserWindow.fromWebContents(event.sender), dx, dy)
  })

  ipcMain.on(IPC.nudge, (event, dx: number, dy: number) => {
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return
    if (!config?.preferences.wander) return
    moveWindowBy(BrowserWindow.fromWebContents(event.sender), dx, dy)
  })

  ipcMain.on(IPC.menu, (event) => {
    const window = BrowserWindow.fromWebContents(event.sender)
    if (window) showPetContextMenu(window)
  })

  ipcMain.on(IPC.setInteractive, (event, value: boolean) => {
    if (!petWindow || !config) return
    if (BrowserWindow.fromWebContents(event.sender)?.id !== petWindow.id) return
    if (config.preferences.clickThrough) return
    petWindow.setIgnoreMouseEvents(!value, { forward: true })
  })

  ipcMain.handle(IPC.setAlwaysOnTop, async (_event, value: boolean) => {
    await updatePreferences({ alwaysOnTop: !!value })
  })

  ipcMain.handle(IPC.setClickThrough, async (_event, value: boolean) => {
    await updatePreferences({ clickThrough: !!value })
  })

  ipcMain.handle(IPC.setAutoLaunch, async (_event, value: boolean) => {
    await updatePreferences({ autoLaunch: !!value })
  })

  ipcMain.handle(IPC.setWander, async (_event, value: boolean) => {
    await updatePreferences({ wander: !!value })
  })

  ipcMain.handle(IPC.setScale, async (_event, value: number) => {
    const scale = Number.isFinite(value) ? clamp(value, 0.6, 1.6) : 1
    await updatePreferences({ scale })
  })
}

app.on('second-instance', () => {
  if (petWindow) {
    petWindow.showInactive()
  } else {
    createPetWindow()
  }
})

app.on('window-all-closed', () => {
  return
})

app.on('before-quit', () => {
  tray?.destroy()
  tray = null
})

app
  .whenReady()
  .then(async () => {
    Menu.setApplicationMenu(null)
    store = new PetStore(app.getPath('userData'))
    const data = await store.load()
    config = data.config
    bestScore = data.bestScore
    if (data.stats) {
      stats = applyDecay(data.stats, Date.now(), config?.personality ?? 'lively')
    }
    registerIpc()
    ensureTray()
    if (config) {
      createPetWindow()
    } else {
      createSettingsWindow()
    }
  })
  .catch((error) => {
    dialog.showErrorBox('启动失败', error instanceof Error ? error.message : String(error))
    app.quit()
  })
