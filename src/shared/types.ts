// Types shared by the main, preload and renderer processes.
// Backend-only types live in src/core/types/types.ts.

/* -------------------------------------------------------------------------- */
/* Domain models                                                              */
/* -------------------------------------------------------------------------- */

export type TransferStatus =
  | 'pending'
  | 'accepted'
  | 'uploading'
  | 'downloading'
  | 'rejected'
  | 'cancelled'
  | 'completed'

export type TransferDirection = 'incoming' | 'outgoing'

export interface File {
  /** Unique id of the file inside a transfer. */
  id: string
  /** File name as shown in the UI and saved on disk. */
  name: string
  /** Absolute path on the sender's disk. */
  path: string
  /** Size in bytes. */
  size: number
  type: CommonMimeType
  /** Bytes streamed so far, used for progress on both sides. */
  transferedBytes: number
}

export interface Device {
  id: string
  name: string
  ip: string
  mask?: string
  /** HTTPS control port of the peer device. */
  port: number
  /** Network interface the device was discovered on (en0, Wi-Fi, ...). */
  fromInterface: string
  /** Epoch ms of the last discovery packet from this device. */
  lastSeen: number
}

export interface Transfer {
  id: string
  files: File[]
  status: TransferStatus
  peerDevice: Device
  direction: TransferDirection
}

export interface BackendState {
  connectedDevices: Device[]
  activeTransfers: Transfer[]
  myDevice: Device
}

export interface TransferCompleteNotice {
  transferId: string
  deviceId: string
}

/** fileId -> download URL path, returned by the sender after acceptance. */
export interface Manifest {
  transferId: string
  files: Record<string, string>
}

/* -------------------------------------------------------------------------- */
/* MIME types                                                                 */
/* -------------------------------------------------------------------------- */

export const MIME_TYPES = {
  aac: 'audio/aac',
  abw: 'application/x-abiword',
  apng: 'image/apng',
  arc: 'application/x-freearc',
  avif: 'image/avif',
  avi: 'video/x-msvideo',
  azw: 'application/vnd.amazon.ebook',
  bin: 'application/octet-stream',
  bmp: 'image/bmp',
  bz: 'application/x-bzip',
  bz2: 'application/x-bzip2',
  cda: 'application/x-cdf',
  csh: 'application/x-csh',
  css: 'text/css',
  csv: 'text/csv',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  eot: 'application/vnd.ms-fontobject',
  epub: 'application/epub+zip',
  gz: 'application/gzip',
  gif: 'image/gif',
  htm: 'text/html',
  html: 'text/html',
  ico: 'image/vnd.microsoft.icon',
  ics: 'text/calendar',
  jar: 'application/java-archive',
  jpeg: 'image/jpeg',
  jpg: 'image/jpeg',
  js: 'text/javascript',
  json: 'application/json',
  jsonld: 'application/ld+json',
  md: 'text/markdown',
  mid: 'audio/midi',
  midi: 'audio/midi',
  mjs: 'text/javascript',
  m4a: 'audio/mp4',
  mp3: 'audio/mpeg',
  mp4: 'video/mp4',
  mpeg: 'video/mpeg',
  mpkg: 'application/vnd.apple.installer+xml',
  odp: 'application/vnd.oasis.opendocument.presentation',
  ods: 'application/vnd.oasis.opendocument.spreadsheet',
  odt: 'application/vnd.oasis.opendocument.text',
  oga: 'audio/ogg',
  ogv: 'video/ogg',
  ogx: 'application/ogg',
  opus: 'audio/ogg',
  otf: 'font/otf',
  png: 'image/png',
  pdf: 'application/pdf',
  php: 'application/x-httpd-php',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  rar: 'application/vnd.rar',
  rtf: 'application/rtf',
  sh: 'application/x-sh',
  svg: 'image/svg+xml',
  tar: 'application/x-tar',
  tif: 'image/tiff',
  tiff: 'image/tiff',
  ts: 'video/mp2t',
  ttf: 'font/ttf',
  txt: 'text/plain',
  vsd: 'application/vnd.visio',
  wasm: 'application/wasm',
  wav: 'audio/wav',
  weba: 'audio/webm',
  webm: 'video/webm',
  webmanifest: 'application/manifest+json',
  webp: 'image/webp',
  woff: 'font/woff',
  woff2: 'font/woff2',
  xhtml: 'application/xhtml+xml',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  xml: 'application/xml',
  xul: 'application/vnd.mozilla.xul+xml',
  zip: 'application/zip',
  '3gp': 'video/3gpp',
  '3g2': 'video/3gpp2',
  '7z': 'application/x-7z-compressed'
} as const

export type CommonMimeType = (typeof MIME_TYPES)[keyof typeof MIME_TYPES]

/* -------------------------------------------------------------------------- */
/* IPC contracts                                                              */
/* -------------------------------------------------------------------------- */

export interface TransferDecision {
  transferId: string
  accept: boolean
}

export interface WindowControls {
  minimize: () => void
  toggleMaximize: () => void
  close: () => void
  isMaximized: () => Promise<boolean>
  onMaximizeChange: (listener: (maximized: boolean) => void) => () => void
}

/** The API exposed by the preload script as `window.backend`. */
export interface Bridge {
  getBackendState: () => Promise<BackendState>
  onBackendState: (listener: (state: BackendState) => void) => () => void
  decideTransfer: (decision: TransferDecision) => Promise<TransferStatus | null>
  selectFilesToSend: (peerDevice: Device) => void
  windowControls: WindowControls
}

export const IPC = {
  stateGet: 'state:get',
  stateChanged: 'state:changed',
  transferDecide: 'transfer:decide',
  selectFiles: 'files:select',
  windowMinimize: 'window:minimize',
  windowToggleMaximize: 'window:toggle-maximize',
  windowClose: 'window:close',
  windowIsMaximized: 'window:is-maximized',
  windowMaximizedChanged: 'window:maximized-changed'
} as const
