import { contextBridge, ipcRenderer } from 'electron'
import { IPC } from '../shared/constants'
import type {
  ActionType,
  ActionResult,
  AgeInfo,
  ExportResult,
  HamsterApi,
  ImportResult,
  PetBounds,
  PetConfig,
  PetStats,
  SaveData,
  TreatInfo,
  UpdateState
} from '../shared/types'

function onChannel<T>(channel: string, callback: (payload: T) => void): () => void {
  const listener = (_event: Electron.IpcRendererEvent, payload: T): void => callback(payload)
  ipcRenderer.on(channel, listener)
  return () => {
    ipcRenderer.removeListener(channel, listener)
  }
}

const api: HamsterApi = {
  getSave: () => ipcRenderer.invoke(IPC.saveGet) as Promise<SaveData | null>,
  getConfig: () => ipcRenderer.invoke(IPC.saveGet).then((save: SaveData | null) => save?.config ?? null),
  getStats: () => ipcRenderer.invoke(IPC.statsGet) as Promise<PetStats | null>,
  getAgeInfo: () => ipcRenderer.invoke(IPC.ageInfo) as Promise<AgeInfo | null>,
  saveConfig: (config: PetConfig) => ipcRenderer.invoke(IPC.configSave, config) as Promise<PetConfig>,
  action: (type: ActionType) => ipcRenderer.invoke(IPC.action, type) as Promise<ActionResult | null>,
  exportConfig: () => ipcRenderer.invoke(IPC.exportConfig) as Promise<ExportResult>,
  importConfig: () => ipcRenderer.invoke(IPC.importConfig) as Promise<ImportResult>,
  resetPet: () => ipcRenderer.invoke(IPC.resetPet) as Promise<void>,
  openSettings: () => ipcRenderer.invoke(IPC.openSettings) as Promise<void>,
  closeWindow: () => ipcRenderer.invoke(IPC.closeWindow) as Promise<void>,
  hidePet: () => ipcRenderer.invoke(IPC.hidePet) as Promise<void>,
  quit: () => ipcRenderer.invoke(IPC.quit) as Promise<void>,
  setAlwaysOnTop: (value: boolean) => ipcRenderer.invoke(IPC.setAlwaysOnTop, value) as Promise<void>,
  setClickThrough: (value: boolean) => ipcRenderer.invoke(IPC.setClickThrough, value) as Promise<void>,
  setAutoLaunch: (value: boolean) => ipcRenderer.invoke(IPC.setAutoLaunch, value) as Promise<void>,
  setWander: (value: boolean) => ipcRenderer.invoke(IPC.setWander, value) as Promise<void>,
  setScale: (value: number) => ipcRenderer.invoke(IPC.setScale, value) as Promise<void>,
  moveBy: (dx: number, dy: number) => ipcRenderer.send(IPC.moveBy, dx, dy),
  nudge: (dx: number, dy: number) => ipcRenderer.send(IPC.nudge, dx, dy),
  setInteractive: (value: boolean) => ipcRenderer.send(IPC.setInteractive, value),
  showMenu: () => ipcRenderer.send(IPC.menu),
  placeTreat: () => ipcRenderer.invoke(IPC.treatPlace) as Promise<TreatInfo | null>,
  consumeTreat: (id: string) => ipcRenderer.invoke(IPC.treatConsume, id) as Promise<void>,
  getPetBounds: () => ipcRenderer.invoke(IPC.petBounds) as Promise<PetBounds | null>,
  getUpdateState: () => ipcRenderer.invoke(IPC.updateState) as Promise<UpdateState>,
  checkForUpdates: () => ipcRenderer.invoke(IPC.updateCheck) as Promise<UpdateState>,
  installUpdate: () => ipcRenderer.invoke(IPC.updateInstall) as Promise<void>,
  onAction: (callback) => onChannel(IPC.eventAction, callback),
  onConfigChanged: (callback) => onChannel(IPC.eventConfig, callback),
  onStatsChanged: (callback) => onChannel(IPC.eventStats, callback),
  onTreatChanged: (callback) => onChannel(IPC.eventTreat, callback),
  onUpdateChanged: (callback) => onChannel(IPC.eventUpdate, callback)
}

contextBridge.exposeInMainWorld('hamster', api)
