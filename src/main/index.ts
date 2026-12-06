import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  nativeImage,
  Notification,
  screen,
  Tray
} from 'electron'
import { autoUpdater } from 'electron-updater'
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
import type { ActionType, PetConfig, PetStats, SaveData, TreatInfo, UpdateState } from '../shared/types'
import { PetStore } from './store'

let petWindow: BrowserWindow | null = null
let settingsWindow: BrowserWindow | null = null
let treatWindow: BrowserWindow | null = null
let treatInfo: TreatInfo | null = null
let treatTimer: NodeJS.Timeout | null = null
let tray: Tray | null = null
let store: PetStore
let config: PetConfig | null = null
let stats: PetStats | null = null
let updateState: UpdateState = {
  status: 'idle',
  currentVersion: app.getVersion(),
  supported: false
}
let manualUpdateCheck = false
let updateTimer: NodeJS.Timeout | null = null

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
    stats: stats ? { ...stats } : null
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
    closeTreat()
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
    minWidth: 920,
    minHeight: 700,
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

function treatPoint(): { x: number; y: number } {
  const display = petWindow && !petWindow.isDestroyed()
    ? screen.getDisplayMatching(petWindow.getBounds())
    : screen.getPrimaryDisplay()
  const area = display.workArea
  const size = WINDOW.treatSize
  const petBounds = petWindow && !petWindow.isDestroyed() ? petWindow.getBounds() : null
  const petCenterX = petBounds ? petBounds.x + petBounds.width / 2 : area.x + area.width / 2
  const preferRight = petCenterX < area.x + area.width / 2
  const leftStart = area.x + size
  const leftEnd = area.x + area.width * 0.45
  const rightStart = area.x + area.width * 0.55
  const rightEnd = area.x + area.width - size
  const minX = preferRight ? rightStart : leftStart
  const maxX = preferRight ? rightEnd : leftEnd
  const span = Math.max(40, maxX - minX)
  const rawX = minX + Math.random() * span
  const x = Math.round(clamp(rawX - size / 2, area.x, area.x + area.width - size))
  const y = Math.round(clamp(area.y + area.height - size - 26, area.y, area.y + area.height - size))
  return { x, y }
}

function closeTreat(notify = true): void {
  if (treatTimer) {
    clearTimeout(treatTimer)
    treatTimer = null
  }
  if (treatWindow && !treatWindow.isDestroyed()) {
    treatWindow.destroy()
  }
  treatWindow = null
  treatInfo = null
  if (notify) {
    broadcast(IPC.eventTreat, null)
  }
}

function createTreatWindow(x: number, y: number): void {
  const size = WINDOW.treatSize
  treatWindow = new BrowserWindow({
    width: size,
    height: size,
    x,
    y,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    hasShadow: false,
    focusable: false,
    show: false,
    title: `${APP_DISPLAY_NAME} · 零食`,
    webPreferences: baseWebPreferences()
  })
  treatWindow.setAlwaysOnTop(true, 'floating')
  treatWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
  treatWindow.setIgnoreMouseEvents(true, { forward: true })
  treatWindow.once('ready-to-show', () => treatWindow?.showInactive())
  treatWindow.on('closed', () => {
    treatWindow = null
    treatInfo = null
  })
  loadView(treatWindow, 'treat')
}

function placeTreat(): TreatInfo | null {
  if (!config) return null
  closeTreat(false)
  const point = treatPoint()
  const size = WINDOW.treatSize
  createTreatWindow(point.x, point.y)
  const info: TreatInfo = {
    id: `treat-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    x: point.x + size / 2,
    y: point.y + size / 2
  }
  treatInfo = info
  treatTimer = setTimeout(() => {
    closeTreat()
  }, 60000)
  broadcast(IPC.eventTreat, info)
  return info
}

function consumeTreat(id: string): void {
  if (!treatInfo || treatInfo.id !== id) return
  closeTreat()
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

function setUpdateState(patch: Partial<UpdateState>): void {
  const previousStatus = updateState.status
  updateState = {
    ...updateState,
    ...patch,
    currentVersion: app.getVersion(),
    supported: app.isPackaged
  }
  broadcast(IPC.eventUpdate, updateState)
  if (updateState.status !== previousStatus) {
    buildTray()
  }
}

function notifyUser(title: string, body: string): void {
  if (Notification.isSupported()) {
    new Notification({ title, body }).show()
    return
  }
  tray?.displayBalloon({ title, content: body, iconType: 'info' })
}

function promptInstallUpdate(): void {
  void dialog
    .showMessageBox({
      type: 'info',
      title: '更新已准备好',
      message: updateState.version ? `新版本 v${updateState.version} 已下载完成` : '新版本已下载完成',
      detail: '重启应用即可完成更新，宠物数据会保留。',
      buttons: ['立即重启', '稍后'],
      defaultId: 0,
      cancelId: 1
    })
    .then((result) => {
      if (result.response === 0) {
        autoUpdater.quitAndInstall()
      }
    })
}

async function checkForUpdates(manual = false): Promise<UpdateState> {
  if (!app.isPackaged) {
    if (manual) {
      await dialog.showMessageBox({
        type: 'info',
        title: '检查更新',
        message: '开发模式下不支持自动更新',
        detail: '请安装打包后的版本再检查更新。',
        buttons: ['知道了']
      })
    }
    return updateState
  }
  if (updateState.status === 'downloaded') {
    if (manual) promptInstallUpdate()
    return updateState
  }
  if (updateState.status === 'checking' || updateState.status === 'downloading') {
    if (manual) notifyUser('检查更新', '正在检查或下载更新，请稍候。')
    return updateState
  }
  manualUpdateCheck = manual
  setUpdateState({ status: 'checking', error: undefined })
  try {
    await autoUpdater.checkForUpdates()
  } catch (error) {
    const message = error instanceof Error ? error.message : '检查更新失败'
    setUpdateState({ status: 'error', error: message })
    if (manual) notifyUser('检查更新失败', message)
    manualUpdateCheck = false
  }
  return updateState
}

function setupAutoUpdate(): void {
  updateState = {
    status: 'idle',
    currentVersion: app.getVersion(),
    supported: app.isPackaged
  }
  if (!app.isPackaged) return

  autoUpdater.autoDownload = true
  autoUpdater.autoInstallOnAppQuit = true

  autoUpdater.on('checking-for-update', () => {
    setUpdateState({ status: 'checking', error: undefined })
  })
  autoUpdater.on('update-available', (info) => {
    setUpdateState({ status: 'available', version: info.version, percent: 0 })
    notifyUser('发现新版本', `v${info.version} 正在后台下载，下载完成后会提示你安装。`)
  })
  autoUpdater.on('update-not-available', (info) => {
    setUpdateState({ status: 'not-available', version: info.version })
    if (manualUpdateCheck) {
      notifyUser('已是最新版本', `当前版本 v${app.getVersion()} 已经是最新版本。`)
    }
    manualUpdateCheck = false
  })
  autoUpdater.on('download-progress', (progress) => {
    setUpdateState({ status: 'downloading', percent: Math.round(progress.percent) })
  })
  autoUpdater.on('update-downloaded', (info) => {
    setUpdateState({ status: 'downloaded', version: info.version, percent: 100 })
    notifyUser('更新已下载', `新版本 v${info.version} 已准备就绪，重启即可完成更新。`)
    promptInstallUpdate()
    manualUpdateCheck = false
  })
  autoUpdater.on('error', (error) => {
    setUpdateState({ status: 'error', error: error.message })
    if (manualUpdateCheck) {
      notifyUser('更新失败', error.message)
    }
    manualUpdateCheck = false
  })

  setTimeout(() => void checkForUpdates(false), 10000)
  updateTimer = setInterval(() => void checkForUpdates(false), 6 * 60 * 60 * 1000)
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
    { label: '拿出跑轮', enabled: !!config, click: () => void handleAction('wheel') },
    { label: '在桌面放点吃的', enabled: !!config, click: () => placeTreat() },
    { label: '逗它玩', enabled: !!config, click: () => void handleAction('play') },
    { label: '设置…', click: createSettingsWindow },
    {
      label: app.isPackaged ? '检查更新…' : '检查更新（安装版可用）',
      enabled: app.isPackaged,
      click: () => void checkForUpdates(true)
    },
    ...(updateState.status === 'downloaded'
      ? [{ label: '重启并安装更新', click: promptInstallUpdate }]
      : []),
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
    { label: '拿出跑轮', enabled: !!config, click: () => void handleAction('wheel') },
    { label: '在桌面放点吃的', enabled: !!config, click: () => placeTreat() },
    { label: '理毛', enabled: !!config, click: () => void handleAction('groom') },
    { label: '逗它玩', enabled: !!config, click: () => void handleAction('play') },
    { label: '嗅一嗅', enabled: !!config, click: () => void handleAction('sniff') },
    { label: '清洁', enabled: !!config, click: () => void handleAction('clean') },
    { label: '睡觉', enabled: !!config, click: () => void handleAction('sleep') },
    { type: 'separator' },
    { label: '设置…', click: createSettingsWindow },
    {
      label: app.isPackaged ? '检查更新…' : '检查更新（安装版可用）',
      enabled: app.isPackaged,
      click: () => void checkForUpdates(true)
    },
    ...(updateState.status === 'downloaded'
      ? [{ label: '重启并安装更新', click: promptInstallUpdate }]
      : []),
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
      stats: current
    }
  })

  ipcMain.handle(IPC.statsGet, () => currentStats())

  ipcMain.handle(IPC.ageInfo, () => (config ? getAgeInfo(config) : null))

  ipcMain.handle(IPC.petBounds, () => {
    if (!petWindow || petWindow.isDestroyed()) return null
    return petWindow.getBounds()
  })

  ipcMain.handle(IPC.treatPlace, () => placeTreat())

  ipcMain.handle(IPC.treatConsume, (_event, id: string) => {
    if (typeof id === 'string') consumeTreat(id)
  })

  ipcMain.handle(IPC.updateState, () => updateState)

  ipcMain.handle(IPC.updateCheck, () => checkForUpdates(true))

  ipcMain.handle(IPC.updateInstall, () => {
    if (app.isPackaged && updateState.status === 'downloaded') {
      autoUpdater.quitAndInstall()
    }
  })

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
    closeTreat()
    await persist()
    petWindow?.hide()
    buildTray()
    createSettingsWindow()
  })

  ipcMain.handle(IPC.openSettings, () => {
    createSettingsWindow()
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
  if (treatTimer) {
    clearTimeout(treatTimer)
    treatTimer = null
  }
  if (updateTimer) {
    clearInterval(updateTimer)
    updateTimer = null
  }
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
    if (data.stats) {
      stats = applyDecay(data.stats, Date.now(), config?.personality ?? 'lively')
    }
    registerIpc()
    ensureTray()
    setupAutoUpdate()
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
