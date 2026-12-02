import https from 'node:https'
import type { AddressInfo } from 'node:net'
import type { Application, Request, Response } from 'express'
import express from 'express'
import type {
  Device,
  Manifest,
  Transfer,
  TransferCompleteNotice,
  TransferStatus
} from '../../shared/types'
import type {
  AccepteTransferRequest,
  RejectTransferRequest,
  ServerOptions,
  TransferRequest
} from '../types/types'
import { api } from './Main'
import {
  getDevice,
  getTransfer,
  upsertTransfer,
  updateTransfer,
  getMyDevice
} from '../store/BackendStore'
type Decision = 'accepted' | 'rejected'

const pendingRequests = new Map<string, (status: Decision) => void>()
// called by the UI (through IPC) once the user accepts or rejects an incoming request
export function resolveTransfer(decision: {
  transferId: string
  accept: boolean
}): TransferStatus | null {
  const transfer = getTransfer(decision.transferId)
  if (!transfer || transfer.direction !== 'incoming') return null

  const respond = pendingRequests.get(decision.transferId)
  if (!respond) return null

  pendingRequests.delete(decision.transferId)

  respond(decision.accept ? 'accepted' : 'rejected')

  return getTransfer(decision.transferId)?.status ?? null
}

export function clearPendingRequests(): void {
  pendingRequests.clear()
}

export class Server {
  readonly port: number
  readonly app: Application
  private server: https.Server | null = null
  private readonly key: string
  private readonly cert: string
  private readonly device: Device

  constructor(options: ServerOptions) {
    this.device = getMyDevice()
    this.port = this.device.port
    this.key = options.key
    this.cert = options.cert

    // Initialize Express app
    this.app = express()
    this.app.use(express.json())

    // Setup synchronous route handlers
    this.app.post('/api/request', (req, res) => this.peerWantsToSend(req, res))
    this.app.post('/api/accept', (req, res) => this.peerAcceptedOurRequest(req, res))
    this.app.post('/api/reject', (req, res) => this.peerRejectedOurRequest(req, res))
    this.app.post('/api/ready', (req, res) => this.peerReadyToUpload(req, res))
    this.app.post('/api/complete', (req, res) => this.peerFinishedDownload(req, res))
  }

  async getServerInstance(): Promise<https.Server | null> {
    if (!this.server) {
      await this.start()
    }
    return this.server
  }

  start(): Promise<number> {
    if (this.server) return Promise.resolve(this.port)

    return new Promise((resolve, reject) => {
      this.server = https.createServer({ key: this.key, cert: this.cert }, (req, res) => {
        this.app(req, res)
      })

      this.server.once('error', (error) => {
        reject(error)
      })

      this.server.listen(this.port, () => {
        const address = this.server?.address() as AddressInfo
        console.log(`Https Server running at https://${this.device.ip}:${address.port}`)
        resolve(address.port)
      })
    })
  }

  stop(): Promise<void> {
    if (!this.server) return Promise.resolve()

    return new Promise((resolve) => {
      this.server?.close(() => {
        this.server = null
        resolve()
      })
    })
  }

  private peerWantsToSend(req: Request, res: Response): void {
    const body: TransferRequest = req.body
    const peerDevice = getDevice(body.deviceId)
    if (!peerDevice) {
      res.status(400).json({ error: 'unknown device' })
      return
    }

    console.log('Received file downloading request from peer at ' + JSON.stringify(peerDevice))

    const transfer: Transfer = {
      id: body.id,
      files: body.files,
      status: 'pending',
      peerDevice,
      direction: 'incoming'
    }

    upsertTransfer(transfer)

    // Reject an older pending request with the same ID
    pendingRequests.get(body.id)?.('rejected')

    // Store callback until the user makes a decision
    pendingRequests.set(body.id, (status) => {
      updateTransfer(body.id, { status })

      if (status === 'accepted') {
        api.client.sendAccept(peerDevice.id, {
          id: body.id,
          files: body.files,
          deviceId: this.device.id
        })
      } else {
        api.client.sendReject(peerDevice.id, body.id)
      }
    })
    res.status(202).json({ status: 'pending' })

  }

  private peerAcceptedOurRequest(req: Request, res: Response): void {
    // peer accepted our request: host the files and tell them they can download
    const body: AccepteTransferRequest = req.body
    const peerDevice = getDevice(body.deviceId)
    console.log('peer accepted our TransferRequest and now starting uploading to : \n' + peerDevice)

    if (!peerDevice) {
      res.status(400).json({ error: 'unknown device' })
      return
    }

    if (getTransfer(body.id)) {
      updateTransfer(body.id, { status: 'uploading' })
    } else {
      console.log("no transfer found from peer to whome we sent a Transfer Request and now they have accepted it." + JSON.stringify(body))
      // upsertTransfer({ id: body.id, files: body.files, status: 'uploading', peerDevice })
    }

    const manifest: Manifest = api.hoster.host(body.id, body.files)
    api.client.sendReady(peerDevice.id, manifest)

    res.json({ status: 'uploading' })
  }

  private peerRejectedOurRequest(req: Request, res: Response): void {
    const body = req.body as RejectTransferRequest
    if (getTransfer(body.id)) {
      updateTransfer(body.id, { status: 'rejected' })
      api.hoster.unhost(body.id)
    }
    res.json({ status: 'rejected' })
  }

  private peerFinishedDownload(req: Request, res: Response): void {
    const body = req.body as TransferCompleteNotice
    if (getTransfer(body.transferId)) {
      updateTransfer(body.transferId, { status: 'completed' })
      api.hoster.unhost(body.transferId)
    }
    res.json({ status: 'completed' })
  }

  private peerReadyToUpload(req: Request, res: Response): void {
    // peer is ready to upload: start downloading the files from their manifest
    const manifest: Manifest = req.body
    const transferId = manifest.transferId

    if (!transferId) {
      res.status(400).json({ error: 'invalid manifest' })
      return
    }
    console.log(
      'Peer has hosted file and we are ready to download from : \n' +
      JSON.stringify(getTransfer(transferId)?.peerDevice)
    )

    updateTransfer(transferId, { status: 'downloading' })
    api.downloader.download(manifest).catch((error) => {
      console.error(`[server] download failed: ${error.message}`)

      updateTransfer(transferId, { status: 'cancelled' })
    })

    res.json({ status: 'downloading' })
  }


}
