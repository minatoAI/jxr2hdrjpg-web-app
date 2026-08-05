import React from 'react';
import { useDragDrop } from '@/hooks/useDragDrop';
import { useFileStore } from '@/stores/useFileStore';

interface FileDropZoneProps {
  children: React.ReactNode;
  onOpenFiles: () => void;
}

export function FileDropZone({ children, onOpenFiles }: FileDropZoneProps) {
  const { isDragOver, handleDragOver, handleDragLeave, handleDrop } =
    useDragDrop();
  const entries = useFileStore((s) => s.entries);

  return (
    <div
      className={`file-drop-zone${isDragOver ? ' drag-over' : ''}`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {entries.length === 0 ? (
        <button
          type="button"
          className="drop-zone-empty"
          onClick={onOpenFiles}
          aria-label="Choose JXR or WDP files"
        >
          <div className="drop-zone-icon">📁</div>
          <p className="drop-zone-text">
            Drag &amp; drop .jxr / .wdp files to convert to Ultra HDR JPEG
          </p>
          <p className="drop-zone-hint">
            or click here to choose files, or use &quot;Add Folder...&quot; to select a directory
          </p>
        </button>
      ) : (
        children
      )}
    </div>
  );
}
