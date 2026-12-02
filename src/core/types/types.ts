// Backend-only types. Types used by both sides live in src/shared/types.ts.

import type { Application } from 'express'
import type { Transfer } from '../../shared/types'

/* -------------------------------------------------------------------------- */
// Component options (main process only)
/* -------------------------------------------------------------------------- */

export interface ServerOptions {
  key: string
  cert: string
}

export interface ClientOptions {
  fingerprint?: string
  timeoutMs?: number
}

export interface DownloaderOptions {
  downloadDir: string
  timeoutMs?: number
  onComplete?: (transferId: string) => void
}

export interface HosterOptions {
  app: Application
  onProgress?: (transferId: string, fileId: string, bytes: number) => void
}

export interface DiscoverOptions {
  intervalMs?: number
}

/* -------------------------------------------------------------------------- */
// HTTP request bodies exchanged between peers (main process only)
/* -------------------------------------------------------------------------- */

interface BaseTransferContents extends Omit<Transfer, 'status' | 'peerDevice' | 'direction'> {
  deviceId: string
}

export interface TransferRequest extends BaseTransferContents {}

export interface AccepteTransferRequest extends BaseTransferContents {}

export interface RejectTransferRequest extends BaseTransferContents {}
