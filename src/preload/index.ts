import { contextBridge, ipcRenderer } from 'electron'
import { IPC, type Bridge, type TransferDecision } from '../shared/types'


const bridge: Bridge = {
  getBackendState: () => ipcRenderer.invoke(IPC.stateGet),
  onBackendState: (listener) => {

    const handler = (_event: Electron.IpcRendererEvent, state: Parameters<typeof listener>[0]): void => listener(state)

    ipcRenderer.on(IPC.stateChanged, handler)


    return () => {
      ipcRenderer.removeListener(IPC.stateChanged, handler)
    }
  },
  //our user want to sends his decision regarding one transfer
  decideTransfer: (decision: TransferDecision) => ipcRenderer.invoke(IPC.transferDecide, decision),
  //User Clicked a device, Open file select Dialog
  selectFilesToSend: (peerDevice) => ipcRenderer.invoke(IPC.selectFiles, peerDevice),
  windowControls: {
    minimize: () => ipcRenderer.send(IPC.windowMinimize),
    toggleMaximize: () => ipcRenderer.send(IPC.windowToggleMaximize),
    close: () => ipcRenderer.send(IPC.windowClose),
    isMaximized: () => ipcRenderer.invoke(IPC.windowIsMaximized),
    onMaximizeChange: (listener) => {
      const handler = (_event: Electron.IpcRendererEvent, maximized: boolean): void =>
        listener(maximized)

      ipcRenderer.on(IPC.windowMaximizedChanged, handler)

      return () => {
        ipcRenderer.removeListener(IPC.windowMaximizedChanged, handler)
      }
    }
  }
}

try {
  contextBridge.exposeInMainWorld('backend', bridge)
} catch (error) {
  console.error(error)
}
