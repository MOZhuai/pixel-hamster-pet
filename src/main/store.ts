import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import { SAVE_VERSION } from '../shared/constants'
import { normalizeSaveData } from '../shared/config'
import type { SaveData } from '../shared/types'

const MAX_BACKUPS = 10

export class PetStore {
  private readonly filePath: string
  private readonly backupDir: string
  private data: SaveData

  constructor(userDataDir: string) {
    this.filePath = join(userDataDir, 'save.json')
    this.backupDir = join(userDataDir, 'backups')
    this.data = normalizeSaveData(null)
  }

  async load(): Promise<SaveData> {
    try {
      const text = await fs.readFile(this.filePath, 'utf8')
      this.data = normalizeSaveData(JSON.parse(text))
    } catch {
      this.data = normalizeSaveData(null)
    }
    return this.data
  }

  get(): SaveData {
    return this.data
  }

  async save(data: SaveData): Promise<void> {
    this.data = { ...data, version: SAVE_VERSION }
    await fs.mkdir(this.backupDir, { recursive: true })
    await this.backupCurrent()
    const tempPath = `${this.filePath}.tmp`
    await fs.writeFile(tempPath, JSON.stringify(this.data, null, 2), 'utf8')
    await fs.rename(tempPath, this.filePath)
  }

  private async backupCurrent(): Promise<void> {
    try {
      const text = await fs.readFile(this.filePath, 'utf8')
      const stamp = new Date().toISOString().replace(/[:.]/g, '-')
      await fs.writeFile(join(this.backupDir, `save-${stamp}.json`), text, 'utf8')
      const entries = (await fs.readdir(this.backupDir)).filter((name) => name.endsWith('.json')).sort()
      const overflow = entries.length - MAX_BACKUPS
      if (overflow > 0) {
        await Promise.all(entries.slice(0, overflow).map((name) => fs.unlink(join(this.backupDir, name))))
      }
    } catch {
      return
    }
  }
}
