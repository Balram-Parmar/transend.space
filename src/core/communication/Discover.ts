import dgram from 'node:dgram'
import type { Device } from '../../shared/types'
import type { DiscoverOptions } from '../types/types'
import { upsertDevice, removeStaleDevices, getMyDevice } from '../store/BackendStore'

const DEFAULT_DISCOVERY_PORT = 41234
const DEFAULT_INTERVAL_MS = 2000
const MIN_STALE_AFTER_MS = 8000

export class Discover {
  readonly device: Device
  private readonly discoveryPort: number
  private readonly intervalMs: number
  private readonly staleAfterMs: number
  private socket: dgram.Socket | null = null
  private timer: NodeJS.Timeout | null = null

  constructor(options: DiscoverOptions) {
    this.device = getMyDevice()
    this.discoveryPort = DEFAULT_DISCOVERY_PORT
    this.intervalMs = options.intervalMs ?? DEFAULT_INTERVAL_MS
    this.staleAfterMs = Math.max(this.intervalMs * 4, MIN_STALE_AFTER_MS)
  }

  start(): void {
    if (this.socket) return
    const socket = dgram.createSocket({ type: 'udp4', reuseAddr: true })
    this.socket = socket

    socket.on('error', (error) => {
      console.error(`[discover] socket error: ${error.message}`)
    })
    socket.on('message', (message, remote) => this.onMessage(message, remote.address))

    socket.bind(this.discoveryPort, () => {
      socket.setBroadcast(true)
      this.announce()
      this.timer = setInterval(() => {
        this.announce()
      }, this.intervalMs)
      console.log(
        'Udp socket binded and started senddd Discovery Signals ⚡ at ' + this.discoveryPort
      )
    })
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer)
      this.timer = null
    }
    if (this.socket) {
      this.socket.close()
      this.socket = null
    }
  }

  private announce(): void {
    if (!this.socket) return

    const payload = Buffer.from(JSON.stringify(this.device))
    this.socket.send(payload, this.discoveryPort, '255.255.255.255', (error) => {
      if (error) console.error(`[discover] announce failed: ${error.message}`)
    })

    removeStaleDevices(this.staleAfterMs)
  }

  private onMessage(message: Buffer, remoteAddress: string): void {
    let peer: Device
    try {
      peer = JSON.parse(message.toString())
    } catch {
      return
    }

    if (!peer || peer.id === this.device.id) return
    peer.ip = remoteAddress
    console.log('received Device :\n ' + JSON.stringify(peer))

    upsertDevice(peer)
  }
}
