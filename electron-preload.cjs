const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('typefolioElectron', {
  getPathForFile: (file) => {
    try {
      return webUtils.getPathForFile(file);
    } catch {
      return '';
    }
  },
  pickFolders: () => ipcRenderer.invoke('typefolio:pick-folders'),
  pickFiles: () => ipcRenderer.invoke('typefolio:pick-files'),
  scanFontPaths: (paths) => ipcRenderer.invoke('typefolio:scan-paths', paths),
  readFontFile: (filePath) => ipcRenderer.invoke('typefolio:read-font', filePath),
});
