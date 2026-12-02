import type { Bridge } from './types'

declare global {
  interface Window {
    /** API exposed by the preload script. */
    backend: Bridge
  }
}

export {}
