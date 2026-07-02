import { useState, useCallback, type DragEvent } from 'react';
import { useFileStore } from '@/stores/useFileStore';

export function useDragDrop() {
  const [isDragOver, setIsDragOver] = useState(false);
  const { addFiles, isConverting } = useFileStore();

  const handleDragOver = useCallback(
    (e: DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (isConverting) return;
      e.dataTransfer.dropEffect = 'copy';
      setIsDragOver(true);
    },
    [isConverting],
  );

  const handleDragLeave = useCallback((e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  }, []);

  const handleDrop = useCallback(
    async (e: DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragOver(false);
      if (isConverting) return;

      const items = e.dataTransfer.items;
      const entries: FileSystemEntry[] = [];

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (!item) continue;
        const entry = item.webkitGetAsEntry();
        if (entry) entries.push(entry);
      }

      const files: File[] = [];
      await collectFiles(entries, files);

      if (files.length > 0) {
        addFiles(files);
      }
    },
    [isConverting, addFiles],
  );

  return { isDragOver, handleDragOver, handleDragLeave, handleDrop };
}

async function collectFiles(
  entries: FileSystemEntry[],
  result: File[],
): Promise<void> {
  for (const entry of entries) {
    if (entry.isFile) {
      const file = await getFile(entry as FileSystemFileEntry);
      result.push(file);
    } else if (entry.isDirectory) {
      const dirEntries = await readDirectory(
        entry as FileSystemDirectoryEntry,
      );
      await collectFiles(dirEntries, result);
    }
  }
}

function getFile(entry: FileSystemFileEntry): Promise<File> {
  return new Promise((resolve, reject) => {
    entry.file(resolve, reject);
  });
}

function readDirectory(
  entry: FileSystemDirectoryEntry,
): Promise<FileSystemEntry[]> {
  return new Promise((resolve, reject) => {
    const reader = entry.createReader();
    const allEntries: FileSystemEntry[] = [];

    function readBatch() {
      reader.readEntries(
        (entries) => {
          if (entries.length === 0) {
            resolve(allEntries);
          } else {
            allEntries.push(...entries);
            readBatch();
          }
        },
        (error) => reject(error),
      );
    }

    readBatch();
  });
}
