import { hostname } from 'node:os'
import path from 'node:path'
import { app } from 'electron'
import { Ssl } from '../utils/Ssl'
import { getTransfer, reportTransferProgress } from '../store/BackendStore'
import {
  ClientOptions,
  DiscoverOptions,
  DownloaderOptions,
  HosterOptions,
  ServerOptions
} from '../types/types'
import { Server, clearPendingRequests } from './Server'
import { Client } from './Client'
import { Downloader } from './Downloader'
import { Hoster } from './Hoster'
import { Discover } from './Discover'

export interface Api {
  server: Server
  client: Client
  downloader: Downloader
  hoster: Hoster
  discover: Discover
}

export const api = {} as Api

async function boot(): Promise<void> {
  const credentials = await Ssl.create(hostname())

  const discoverOptions: DiscoverOptions = { intervalMs: 1500 }
  const serverOptions: ServerOptions = {
    key: credentials.key,
    cert: credentials.cert
  }
  const clientOptions: ClientOptions = { timeoutMs: 10 * 1000 }
  const downloaderOptions: DownloaderOptions = {
    downloadDir: path.join(app.getPath('downloads'), 'transends'),
    onComplete: (transferId) => {
      const transfer = getTransfer(transferId)
      if (transfer) api.client.sendComplete(transfer.peerDevice.id, transferId)
    }
  }

  api.discover = new Discover(discoverOptions)
  api.discover.start()

  api.server = new Server(serverOptions)
  api.client = new Client(clientOptions)
  api.downloader = new Downloader(downloaderOptions)

  const hosterOptions: HosterOptions = {
    app: api.server.app,
    onProgress: reportTransferProgress
  }
  api.hoster = new Hoster(hosterOptions)

  const port = await api.server.start()
  console.log(`[main] server started on port ${port}`)
}

export async function shutdown(): Promise<void> {
  clearPendingRequests()
  api.discover?.stop()
  await api.server?.stop()
  Ssl.reset()
}

app.whenReady().then(() => {
  void boot().catch((error) => console.error(`[main] boot failed: ${error.message}`))
})
