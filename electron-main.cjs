const { app, BrowserWindow, dialog, ipcMain } = require('electron');
const fs = require('fs');
const path = require('path');

const SUPPORTED_EXTS = new Set(['.ttf', '.otf', '.woff', '.woff2', '.ttc']);

function isSupportedFont(filePath) {
  return SUPPORTED_EXTS.has(path.extname(filePath).toLowerCase());
}

async function walkDir(dir, rootBase, rootPath, depth, seen, out) {
  if (depth > 16) return;
  let entries;
  try {
    entries = await fs.promises.readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!entry.name.startsWith('.')) {
        await walkDir(fullPath, rootBase, rootPath, depth + 1, seen, out);
      }
    } else if (entry.isFile() && isSupportedFont(fullPath)) {
      const dedupKey = fullPath.toLowerCase();
      if (seen.has(dedupKey)) continue;
      seen.add(dedupKey);
      let fileSizeBytes = 0;
      try {
        const stat = await fs.promises.stat(fullPath);
        fileSizeBytes = stat.size;
      } catch {
        // ignore
      }
      const relativePath = path
        .relative(rootBase, fullPath)
        .replace(/\\/g, '/');
      out.push({
        path: fullPath,
        fileName: entry.name,
        relativePath: relativePath || entry.name,
        fileSizeBytes,
        rootPath,
      });
    }
  }
}

ipcMain.handle('typefolio:pick-folders', async () => {
  const res = await dialog.showOpenDialog({
    title: '选择字体文件夹',
    properties: ['openDirectory', 'multiSelections'],
  });
  return res.canceled ? [] : res.filePaths;
});

ipcMain.handle('typefolio:pick-files', async () => {
  const res = await dialog.showOpenDialog({
    title: '选择字体文件',
    properties: ['openFile', 'multiSelections'],
    filters: [
      {
        name: '字体文件',
        extensions: ['ttf', 'otf', 'woff', 'woff2', 'ttc'],
      },
    ],
  });
  return res.canceled ? [] : res.filePaths;
});

ipcMain.handle('typefolio:scan-paths', async (_event, paths) => {
  const seen = new Set();
  const out = [];
  for (const rawPath of paths || []) {
    try {
      const stat = await fs.promises.stat(rawPath);
      if (stat.isDirectory()) {
        const rootBase = path.dirname(rawPath);
        await walkDir(rawPath, rootBase, rawPath, 0, seen, out);
      } else if (stat.isFile() && isSupportedFont(rawPath)) {
        const dedupKey = rawPath.toLowerCase();
        if (seen.has(dedupKey)) continue;
        seen.add(dedupKey);
        const fileName = path.basename(rawPath);
        out.push({
          path: rawPath,
          fileName,
          relativePath: fileName,
          fileSizeBytes: stat.size,
          rootPath: rawPath,
        });
      }
    } catch {
      // ignore missing paths
    }
  }
  return out;
});

ipcMain.handle('typefolio:read-font', async (_event, filePath) => {
  const buf = await fs.promises.readFile(filePath);
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
});

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 850,
    title: 'TypeFolio 字体预览工作台',
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'electron-preload.cjs'),
    },
  });

  win.loadFile(path.join(__dirname, 'dist', 'index.html'));
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
