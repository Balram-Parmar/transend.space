
import { createReadStream } from 'node:fs'
import type { Application, Request, Response } from 'express'
import type { File, Manifest } from '../../shared/types'
import type { HosterOptions } from '../types/types'

export class Hoster {
  readonly app: Application
  private readonly hosted = new Map<string, Map<string, File>>()
  private readonly onProgress?: HosterOptions['onProgress']

  constructor(options: HosterOptions) {
    this.app = options.app
    this.onProgress = options.onProgress

    this.app.get('/transfer/:transferId/:fileId', (req, res) =>
      this.serve(req, res)
    )
  }

  host(transferId: string, files: File[]): Manifest {
    const manifest: Manifest = { transferId, files: {} }
    const filesById = new Map<string, File>()

    for (const file of files) {
      if (file.id === 'transferId') {
        throw new Error('File ID cannot be "transferId"')
      }

      if (filesById.has(file.id)) {
        throw new Error(`Duplicate file ID: ${file.id}`)
      }

      filesById.set(file.id, file)

      manifest.files[file.id] =
        `/transfer/${encodeURIComponent(transferId)}/${encodeURIComponent(file.id)}`
    }

    this.hosted.set(transferId, filesById)

    return manifest
  }

  unhost(transferId: string): void {
    this.hosted.delete(transferId)
  }

  private serve(req: Request, res: Response): void {
    const transferId = String(req.params.transferId)
    const fileId = String(req.params.fileId)

    const file = this.hosted.get(transferId)?.get(fileId)

    if (!file) {
      res.status(404).json({ error: 'File not found' })
      return
    }

    res.setHeader('Content-Type', file.type)
    res.setHeader('Content-Length', file.size)
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${file.name.replace(/["\\\r\n]/g, '_')}"`
    )

    const stream = createReadStream(file.path)

    if (this.onProgress) {
      let sent = 0
      let lastReport = 0
      const report = (force = false): void => {
        const now = Date.now()
        if (!force && now - lastReport < 150) return
        lastReport = now
        this.onProgress?.(transferId, fileId, sent)
      }

      stream.on('data', (chunk: string | Buffer) => {
        sent += typeof chunk === 'string' ? Buffer.byteLength(chunk) : chunk.length
        report()
      })
      stream.on('end', () => report(true))
    }

    stream.on('error', () => {
      if (!res.headersSent) {
        res.status(500).end()
      } else {
        res.destroy()
      }
    })

    stream.pipe(res)
  }
}
