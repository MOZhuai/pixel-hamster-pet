import type { HamsterApi } from '../shared/types'

declare global {
  interface Window {
    hamster: HamsterApi
  }
}

export {}
