import type { BackendState, Device, Transfer } from '../../shared/types'
import os from 'os'

function getLocalDevice(port: number, overrides: Partial<Device> = {}): Device {
  const interfaces = os.networkInterfaces()
  let ip = '127.0.0.1'
  let fromInterface = 'lo'
  let mask: string | undefined

  for (const [name, addresses] of Object.entries(interfaces)) {
    const address = addresses?.find((entry) => entry.family === 'IPv4' && !entry.internal)
    if (address) {
      ip = address.address
      fromInterface = name
      mask = address.netmask // Capture the subnet mask if available
      break
    }
  }

  const host = os.hostname()

  const baseDevice: Device = {
    id: crypto.randomUUID(),
    name: host,
    ip,
    mask,
    port,
    fromInterface,
    lastSeen: Date.now()
  }

  // Return base device merged with any custom overrides
  return {
    ...baseDevice,
    ...overrides
  }
}

type Subscriber = (state: BackendState) => void

let state: BackendState = {
  connectedDevices: [],
  activeTransfers: [],
  myDevice: getLocalDevice(8787)
}

const subscribers = new Set<Subscriber>()
export function getMyDevice(): Device {
  return state.myDevice
}
export function getState(): BackendState {
  return state
}

export function setState(patch: Partial<BackendState>): void {
  state = { ...state, ...patch }
  for (const subscriber of subscribers) subscriber(state)
}

export function subscribe(subscriber: Subscriber): () => void {
  subscribers.add(subscriber)
  return () => {
    subscribers.delete(subscriber)
  }
}

export function getDevice(id: string): Device | undefined {
  return state.connectedDevices.find((device) => device.id === id)
}

export function upsertDevice(device: Device): void {
  const stamped: Device = { ...device, lastSeen: Date.now() }
  const index = state.connectedDevices.findIndex((entry) => entry.id === stamped.id)
  const connectedDevices = [...state.connectedDevices]
  if (index === -1) connectedDevices.push(stamped)
  else connectedDevices[index] = stamped
  setState({ connectedDevices })
}

export function removeDevice(id: string): void {
  setState({ connectedDevices: state.connectedDevices.filter((device) => device.id !== id) })
}

export function removeStaleDevices(maxAgeMs: number): void {
  const cutoff = Date.now() - maxAgeMs
  const connectedDevices = state.connectedDevices.filter((device) => device.lastSeen >= cutoff)
  if (connectedDevices.length !== state.connectedDevices.length) {
    setState({ connectedDevices })
  }
}

export function getTransfer(id: string): Transfer | undefined {
  return state.activeTransfers.find((transfer) => transfer.id === id)
}

export function upsertTransfer(transfer: Transfer): void {
  const index = state.activeTransfers.findIndex((entry) => entry.id === transfer.id)
  const activeTransfers = [...state.activeTransfers]
  if (index === -1) activeTransfers.push(transfer)
  else activeTransfers[index] = transfer
  setState({ activeTransfers })
}

export function updateTransfer(id: string, patch: Partial<Transfer>): void {
  const index = state.activeTransfers.findIndex((entry) => entry.id === id)
  if (index === -1) return
  const activeTransfers = [...state.activeTransfers]
  activeTransfers[index] = { ...activeTransfers[index], ...patch }
  setState({ activeTransfers })
}

export function reportTransferProgress(id: string, fileId: string, bytes: number): void {
  const transfer = getTransfer(id)
  if (!transfer) return

  const files = transfer.files.map((file) =>
    file.id === fileId ? { ...file, transferedBytes: bytes } : file
  )
  updateTransfer(id, { files })
}
