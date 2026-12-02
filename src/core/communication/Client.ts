// the main idea behind client is that all the sending job will be handaled by the client


import https from 'node:https'
import { randomUUID } from 'node:crypto'
import axios from 'axios'
import { getDevice, upsertTransfer, updateTransfer, getMyDevice } from '../store/BackendStore'
import type {
  Device,
  File,
  Manifest,
  TransferCompleteNotice
} from '../../shared/types'
import type {
  AccepteTransferRequest,
  ClientOptions,
  RejectTransferRequest,
  TransferRequest
} from '../types/types'

export class Client {
  private readonly agent: https.Agent
  private readonly timeoutMs: number
  private readonly device: Device

  constructor(options: ClientOptions) {
    this.agent = new https.Agent({ rejectUnauthorized: false, keepAlive: true })
    this.timeoutMs = options.timeoutMs ?? 10000
    this.device = getMyDevice()
  }

  sendRequest(peerId: string, files: File[]): string | null {
    // send POST /api/request to peerDevice asking them to accept these files
    const device = getDevice(peerId)
    if (!device) {
      console.log('no device found to send request')
      return null
    }

    const initiatedTransfer: TransferRequest = {
      id: randomUUID(),
      files,
      deviceId: this.device.id
    }

    upsertTransfer({
      id: initiatedTransfer.id,
      files,
      status: 'pending',
      peerDevice: device,
      direction: 'outgoing'
    })

    this.post(device, '/api/request', initiatedTransfer).catch((error) => {
      console.error(`[client] sendRequest failed: ${error.message}`)
      this.handleRequestResponse(initiatedTransfer.id, error.response?.data?.status)
    })

    return initiatedTransfer.id
  }

  private handleRequestResponse(transferId: string, status?: string): void {
    if (status === 'rejected') updateTransfer(transferId, { status: 'rejected' })
    if (status === 'accepted') updateTransfer(transferId, { status: 'accepted' })
    if (!status) updateTransfer(transferId, { status: 'cancelled' })
  }

  sendAccept(peerId: string, acceptReq: AccepteTransferRequest): void {
    // send POST /api/accept to peerDevice suggesting that our user has accepted their TransferRequest
    const device = getDevice(peerId)
    if (!device) {
      console.log('no device found to send accept')
      return
    }

    this.post(device, '/api/accept', acceptReq).catch((error) =>
      console.error(`[client] sendAccept failed: ${error.message}`)
    )
  }

  sendReject(peerId: string, transferId: string): void {
    const device = getDevice(peerId)
    if (!device) {
      console.log('no device found to send reject')
      return
    }

    const body: RejectTransferRequest = { id: transferId, files: [], deviceId: this.device.id }
    this.post(device, '/api/reject', body).catch((error) =>
      console.error(`[client] sendReject failed: ${error.message}`)
    )
  }

  sendComplete(peerId: string, transferId: string): void {
    const device = getDevice(peerId)
    if (!device) {
      console.log('no device found to send completion')
      return
    }

    const body: TransferCompleteNotice = { transferId, deviceId: this.device.id }
    this.post(device, '/api/complete', body).catch((error) =>
      console.error(`[client] sendComplete failed: ${error.message}`)
    )
  }

  sendReady(peerId: string, manifest: Manifest): void {
    // send POST /api/ready to peer with manifest as body so that peer can download these files.
    const device = getDevice(peerId)
    if (!device) {
      console.log('no device found to send manifest url')
      return
    }

    this.post(device, '/api/ready', manifest).catch((error) =>
      console.error(`[client] sendReady failed: ${error.message}`)
    )
  }

  private async post(device: Device, path: string, body: unknown): Promise<void> {
    await axios.post(`${this.baseUrl(device)}${path}`, body, {
      httpsAgent: this.agent,
      timeout: this.timeoutMs
    })
  }

  private baseUrl(device: Device): string {
    return `https://${device.ip}:${device.port}`
  }
}
