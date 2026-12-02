import { createWriteStream } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import https from 'node:https'
import axios from 'axios'
import type { Manifest } from '../../shared/types'
import type { DownloaderOptions } from '../types/types'
import { getTransfer, reportTransferProgress, updateTransfer } from '../store/BackendStore'

export class Downloader {
  private readonly options: DownloaderOptions
  private readonly agent: https.Agent

  constructor(options: DownloaderOptions) {
    this.options = options
    this.agent = new https.Agent({ rejectUnauthorized: false, keepAlive: true })
  }

  // given a manifest, download all files from it into the user's downloads folder/transends
  async download(manifest: Manifest): Promise<void> {
    const transferId = manifest.transferId
    const transfer = getTransfer(transferId)
    if (!transfer) {
      console.log(`[downloader] no transfer found for ${transferId}`)
      return
    }

    const baseUrl = `https://${transfer.peerDevice.ip}:${transfer.peerDevice.port}`
    const targetDir = join(this.options.downloadDir, transferId)
    await mkdir(targetDir, { recursive: true })

    updateTransfer(transferId, { status: 'downloading' })

    for (const [fileId, relativeUrl] of Object.entries(manifest.files)) {
      const name = transfer.files.find((file) => file.id === fileId)?.name ?? fileId
      const fullUrl = `${baseUrl}${relativeUrl}`
      await this.downloadFile(transferId, fileId, name, fullUrl, targetDir)
    }

    updateTransfer(transferId, { status: 'completed' })
    this.options.onComplete?.(transferId)
  }

  private downloadFile(
    transferId: string,
    fileId: string,
    name: string,
    url: string,
    dir: string
  ): Promise<void> {
    const destination = join(dir, name)

    return new Promise((resolve, reject) => {
      axios
        .get(url, {
          httpsAgent: this.agent,
          responseType: 'stream',
          timeout: this.options.timeoutMs ?? 0,
          onDownloadProgress: (event) => reportTransferProgress(transferId, fileId, event.loaded)
        })
        .then((response) => {
          const writer = createWriteStream(destination)
          response.data.pipe(writer)
          writer.on('finish', () => resolve())
          writer.on('error', reject)
          response.data.on('error', reject)
        })
        .catch(reject)
    })
  }
}
