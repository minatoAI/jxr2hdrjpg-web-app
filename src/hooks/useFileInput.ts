import { useCallback, useRef } from 'react';
import { useFileStore } from '@/stores/useFileStore';

export function useFileInput() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const { addFiles } = useFileStore();

  const openFileDialog = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const openFolderDialog = useCallback(() => {
    folderInputRef.current?.click();
  }, []);

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const fileList = e.target.files;
      if (!fileList || fileList.length === 0) return;
      const files = Array.from(fileList);
      addFiles(files);
      e.target.value = '';
    },
    [addFiles],
  );

  const handleFolderChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const fileList = e.target.files;
      if (!fileList || fileList.length === 0) return;
      const files = Array.from(fileList);
      addFiles(files);
      e.target.value = '';
    },
    [addFiles],
  );

  return {
    fileInputRef,
    folderInputRef,
    openFileDialog,
    openFolderDialog,
    handleFileChange,
    handleFolderChange,
  };
}
