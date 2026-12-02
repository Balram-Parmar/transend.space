import { join, basename, extname } from 'node:path'
import { randomUUID } from 'node:crypto'
import { stat } from 'node:fs/promises'
import { app, shell, BrowserWindow, ipcMain, dialog } from 'electron'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { getState, subscribe } from '../core/store/BackendStore'
import { resolveTransfer } from '../core/communication/Server'
import { api, shutdown } from '../core/communication/Main'
import type { Device, File } from '../shared/types'
import { getMimeType } from '../core/utils/general'
import { IPC, type TransferDecision } from '../shared/types'

let mainWindow: BrowserWindow | null = null
let quitting = false

function createMainWindow(): void {
  mainWindow = new BrowserWindow({
    width: 900,
    height: 670,
    show: false,
    frame: false,
    icon: join(app.getAppPath(), 'icons/icon.png'),
    webPreferences: {
      preload: join(__dirname, '../preload/index.cjs'),
      sandbox: true,
      contextIsolation: true
    }
  })

  mainWindow.on('ready-to-show', () => mainWindow?.show())

  mainWindow.on('maximize', () => {
    mainWindow?.webContents.send(IPC.windowMaximizedChanged, true)
  })
  mainWindow.on('unmaximize', () => {
    mainWindow?.webContents.send(IPC.windowMaximizedChanged, false)
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId('space.transends')
  createMainWindow()

  ipcMain.handle(IPC.stateGet, () => getState())

  ipcMain.on(IPC.windowMinimize, () => mainWindow?.minimize())
  ipcMain.on(IPC.windowToggleMaximize, () => {
    if (!mainWindow) return
    if (mainWindow.isMaximized()) mainWindow.unmaximize()
    else mainWindow.maximize()
  })
  ipcMain.on(IPC.windowClose, () => mainWindow?.close())
  ipcMain.handle(IPC.windowIsMaximized, () => mainWindow?.isMaximized() ?? false)

  ipcMain.handle(IPC.transferDecide, (_, decision: TransferDecision) => resolveTransfer(decision))

  ipcMain.handle(IPC.selectFiles, async (_event, peerDevice: Device) => {
    if (!mainWindow) {
      console.log("can't open dialog because window is not ready")
      return
    }

    const selection = dialog.showOpenDialogSync(mainWindow, {
      properties: ['openFile', 'multiSelections']
    })
    if (!selection) return

    const files: File[] = []
    for (const filePath of selection) {
      const info = await stat(filePath)
      files.push({
        id: randomUUID(),
        name: basename(filePath),
        path: filePath,
        size: info.size,
        type: getMimeType(extname(filePath)),
        transferedBytes: 0
      })
    }

    api.client.sendRequest(peerDevice.id, files)
    console.log(`sending ${files.length} file(s) to ${peerDevice.name}`)
  })

  subscribe((state) => {
    mainWindow?.webContents.send(IPC.stateChanged, state)
  })

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('before-quit', (event) => {
  if (quitting) return
  quitting = true
  event.preventDefault()
  void shutdown().finally(() => app.quit())
})
