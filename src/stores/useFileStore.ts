import { create } from 'zustand';
import type { FileEntry, ViewMode } from '@/types';

interface FileStore {
  // State
  entries: FileEntry[];
  outputDirPrefix: string;
  viewMode: ViewMode;
  isConverting: boolean;
  isCancelled: boolean;

  // Actions
  addFiles: (files: File[]) => void;
  removeFile: (id: string) => void;
  clear: () => void;
  updateEntry: (id: string, partial: Partial<FileEntry>) => void;
  setOutputDirPrefix: (dir: string) => void;
  setViewMode: (mode: ViewMode) => void;
  setConverting: (v: boolean) => void;
  setCancelled: (v: boolean) => void;
  reset: () => void;
}

const initialEntries: FileEntry[] = [];

const initialStore = {
  entries: initialEntries,
  outputDirPrefix: '',
  viewMode: 'list' as ViewMode,
  isConverting: false,
  isCancelled: false,
};

export const useFileStore = create<FileStore>()((set) => ({
  ...initialStore,

  addFiles: (files: File[]) =>
    set((state) => {
      const jxrExtensions = new Set(['.jxr', '.wdp']);

      const newEntries: FileEntry[] = files
        .filter((file) => {
          const dot = file.name.lastIndexOf('.');
          if (dot < 0) return false;
          const ext = file.name.substring(dot).toLowerCase();
          return jxrExtensions.has(ext);
        })
        .filter((file) => {
          const lowerName = file.name.toLowerCase();
          return !state.entries.some(
            (entry) => entry.fileName.toLowerCase() === lowerName,
          );
        })
        .map((file) => ({
          id: crypto.randomUUID(),
          file,
          fileName: file.name,
          status: 'queued' as const,
          fileSize: file.size,
          imageWidth: 0,
          imageHeight: 0,
          pixelFormat: '',
          colorSpace: '',
          isHDR: false,
        }));

      if (newEntries.length === 0) return state;

      return { entries: [...state.entries, ...newEntries] };
    }),

  removeFile: (id: string) =>
    set((state) => {
      const entry = state.entries.find((e) => e.id === id);
      if (entry) {
        if (entry.thumbnailUrl) URL.revokeObjectURL(entry.thumbnailUrl);
        if (entry.downloadUrl) URL.revokeObjectURL(entry.downloadUrl);
      }
      return { entries: state.entries.filter((e) => e.id !== id) };
    }),

  clear: () =>
    set((state) => {
      for (const entry of state.entries) {
        if (entry.thumbnailUrl) URL.revokeObjectURL(entry.thumbnailUrl);
        if (entry.downloadUrl) URL.revokeObjectURL(entry.downloadUrl);
      }
      return { ...initialStore };
    }),

  updateEntry: (id: string, partial: Partial<FileEntry>) =>
    set((state) => ({
      entries: state.entries.map((entry) =>
        entry.id === id ? { ...entry, ...partial } : entry,
      ),
    })),

  setOutputDirPrefix: (dir: string) =>
    set({ outputDirPrefix: dir }),

  setViewMode: (mode: ViewMode) =>
    set({ viewMode: mode }),

  setConverting: (v: boolean) =>
    set({ isConverting: v }),

  setCancelled: (v: boolean) =>
    set({ isCancelled: v }),

  reset: () =>
    set((state) => {
      for (const entry of state.entries) {
        if (entry.thumbnailUrl) URL.revokeObjectURL(entry.thumbnailUrl);
        if (entry.downloadUrl) URL.revokeObjectURL(entry.downloadUrl);
      }
      return { ...initialStore };
    }),
}));

// Utility functions

export function formatFileSize(bytes: number): string {
  if (bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.floor(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatResolution(w: number, h: number): string {
  if (w <= 0 || h <= 0) return '';
  return `${w}×${h}`;
}

export function getFileExtension(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  if (dot < 0) return '';
  return fileName.substring(dot).toLowerCase();
}

export function isJxrFile(fileName: string): boolean {
  const ext = getFileExtension(fileName);
  return ext === '.jxr' || ext === '.wdp';
}

// Download utilities

export function getOutputFilename(originalName: string): string {
  const lastDot = originalName.lastIndexOf('.');
  const baseName = lastDot > 0 ? originalName.substring(0, lastDot) : originalName;
  return baseName + '.jpg';
}

export function downloadFile(url: string, filename: string): void {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export function downloadAllFiles(entries: FileEntry[]): void {
  const doneEntries = entries.filter(
    (e) => e.status === 'done' && e.downloadUrl,
  );
  doneEntries.forEach((entry, index) => {
    setTimeout(() => {
      downloadFile(entry.downloadUrl!, getOutputFilename(entry.fileName));
    }, index * 150);
  });
}
