import { contextBridge, ipcRenderer } from 'electron';
import { installNimiElectronRuntimeBridge } from '@nimiplatform/kit/shell/electron/preload-cjs';

installNimiElectronRuntimeBridge({ contextBridge, ipcRenderer });

contextBridge.exposeInMainWorld('wardrowbeNimiHost', {
  getConnection: () => ipcRenderer.invoke('wardrowbe:get-connection'),
  getReconnectHint: () => ipcRenderer.invoke('wardrowbe:get-reconnect-hint'),
  testConnection: (input: { serverUrl: string; accessToken: string }) =>
    ipcRenderer.invoke('wardrowbe:test-connection', input),
  saveConnection: (input: { serverUrl: string; accessToken: string; label?: string }) =>
    ipcRenderer.invoke('wardrowbe:save-connection', input),
  disconnect: () => ipcRenderer.invoke('wardrowbe:disconnect'),
});
