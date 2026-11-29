import { invoke } from '@tauri-apps/api/core';
import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';
import type { ExtractedFile } from './fontLoader';

export interface ScannedNativeFontFile {
  path: string;
  fileName: string;
  relativePath: string;
  fileSizeBytes: number;
  rootPath: string;
}

interface ElectronBridge {
  getPathForFile?: (file: File) => string;
  pickFolders?: () => Promise<string[]>;
  pickFiles?: () => Promise<string[]>;
  scanFontPaths?: (paths: string[]) => Promise<ScannedNativeFontFile[]>;
  readFontFile?: (filePath: string) => Promise<ArrayBuffer>;
}

function getElectronBridge(): ElectronBridge | null {
  if (typeof window === 'undefined') return null;
  const bridge = (window as unknown as { typefolioElectron?: ElectronBridge })
    .typefolioElectron;
  return bridge || null;
}

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export function isElectronRuntime(): boolean {
  return Boolean(getElectronBridge());
}

export function isDesktopRuntime(): boolean {
  return isTauriRuntime() || isElectronRuntime();
}

export async function pickNativeFolders(): Promise<string[]> {
  if (isTauriRuntime()) {
    return await invoke<string[]>('pick_font_folders');
  }
  const electron = getElectronBridge();
  if (electron?.pickFolders) {
    return await electron.pickFolders();
  }
  return [];
}

export async function pickNativeFiles(): Promise<string[]> {
  if (isTauriRuntime()) {
    return await invoke<string[]>('pick_font_files');
  }
  const electron = getElectronBridge();
  if (electron?.pickFiles) {
    return await electron.pickFiles();
  }
  return [];
}

export async function scanNativeFontPaths(
  paths: string[]
): Promise<ScannedNativeFontFile[]> {
  if (paths.length === 0) return [];
  if (isTauriRuntime()) {
    return await invoke<ScannedNativeFontFile[]>('scan_font_paths', { paths });
  }
  const electron = getElectronBridge();
  if (electron?.scanFontPaths) {
    return await electron.scanFontPaths(paths);
  }
  return [];
}

export async function readNativeFontFile(
  filePath: string
): Promise<ArrayBuffer> {
  if (isTauriRuntime()) {
    return await invoke<ArrayBuffer>('read_font_file', { path: filePath });
  }
  const electron = getElectronBridge();
  if (electron?.readFontFile) {
    return await electron.readFontFile(filePath);
  }
  throw new Error('Native file reader is unavailable');
}

export function getElectronDroppedPaths(dataTransfer: DataTransfer): string[] {
  const electron = getElectronBridge();
  if (!electron?.getPathForFile) return [];
  const paths: string[] = [];
  for (let i = 0; i < dataTransfer.files.length; i++) {
    const file = dataTransfer.files[i];
    const p = electron.getPathForFile(file);
    if (p) paths.push(p);
  }
  return paths;
}

export async function subscribeTauriDragDrop(callbacks: {
  onEnter: () => void;
  onLeave: () => void;
  onDrop: (paths: string[]) => void;
}): Promise<() => void> {
  if (!isTauriRuntime()) return () => {};
  try {
    const unlisten = await getCurrentWebviewWindow().onDragDropEvent(
      (event) => {
        if (event.payload.type === 'enter' || event.payload.type === 'over') {
          callbacks.onEnter();
        } else if (event.payload.type === 'leave') {
          callbacks.onLeave();
        } else if (event.payload.type === 'drop') {
          callbacks.onLeave();
          const paths = event.payload.paths || [];
          if (paths.length > 0) {
            callbacks.onDrop(paths);
          }
        }
      }
    );
    return unlisten;
  } catch {
    return () => {};
  }
}

export interface BrowserHandlePermissionAPI {
  queryPermission?: (desc: {
    mode: 'read' | 'readwrite';
  }) => Promise<PermissionState>;
  requestPermission?: (desc: {
    mode: 'read' | 'readwrite';
  }) => Promise<PermissionState>;
}

export async function queryBrowserHandlePermission(
  handle: FileSystemHandle
): Promise<PermissionState> {
  const h = handle as unknown as BrowserHandlePermissionAPI;
  if (typeof h.queryPermission === 'function') {
    try {
      return await h.queryPermission({ mode: 'read' });
    } catch {
      return 'prompt';
    }
  }
  return 'granted';
}

export async function requestBrowserHandlePermission(
  handle: FileSystemHandle
): Promise<PermissionState> {
  const h = handle as unknown as BrowserHandlePermissionAPI;
  if (typeof h.requestPermission === 'function') {
    try {
      return await h.requestPermission({ mode: 'read' });
    } catch {
      return 'denied';
    }
  }
  return 'granted';
}

async function walkBrowserDirectoryHandle(
  dirHandle: FileSystemDirectoryHandle,
  prefix: string,
  out: ExtractedFile[],
  depth = 0
): Promise<void> {
  if (depth > 16) return;
  const iterable = dirHandle as unknown as {
    values: () => AsyncIterable<FileSystemHandle>;
  };
  for await (const entry of iterable.values()) {
    if (entry.kind === 'file') {
      try {
        const file = await (entry as FileSystemFileHandle).getFile();
        out.push({
          file,
          relativePath: prefix ? `${prefix}/${file.name}` : file.name,
        });
      } catch {
        // ignore unreadable entry
      }
    } else if (entry.kind === 'directory' && !entry.name.startsWith('.')) {
      const nextPrefix = prefix ? `${prefix}/${entry.name}` : entry.name;
      await walkBrowserDirectoryHandle(
        entry as FileSystemDirectoryHandle,
        nextPrefix,
        out,
        depth + 1
      );
    }
  }
}

export async function extractFilesFromBrowserHandles(
  handles: FileSystemHandle[]
): Promise<ExtractedFile[]> {
  const out: ExtractedFile[] = [];
  for (const handle of handles) {
    if (handle.kind === 'file') {
      try {
        const file = await (handle as FileSystemFileHandle).getFile();
        out.push({ file, relativePath: file.name });
      } catch {
        // ignore
      }
    } else if (handle.kind === 'directory') {
      try {
        await walkBrowserDirectoryHandle(
          handle as FileSystemDirectoryHandle,
          handle.name,
          out
        );
      } catch {
        // ignore
      }
    }
  }
  return out;
}

export async function extractHandlesFromDataTransfer(
  dataTransfer: DataTransfer
): Promise<FileSystemHandle[]> {
  const items = Array.from(dataTransfer.items || []);
  const handlePromises: Array<Promise<FileSystemHandle | null>> = [];
  for (const item of items) {
    const withHandle = item as DataTransferItem & {
      getAsFileSystemHandle?: () => Promise<FileSystemHandle | null>;
    };
    if (
      item.kind === 'file' &&
      typeof withHandle.getAsFileSystemHandle === 'function'
    ) {
      handlePromises.push(
        withHandle.getAsFileSystemHandle().catch(() => null)
      );
    }
  }
  if (handlePromises.length === 0) return [];
  const results = await Promise.all(handlePromises);
  return results.filter((h): h is FileSystemHandle => h !== null);
}
