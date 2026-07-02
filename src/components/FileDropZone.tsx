import React from 'react';
import { useDragDrop } from '@/hooks/useDragDrop';
import { useFileStore } from '@/stores/useFileStore';

interface FileDropZoneProps {
  children: React.ReactNode;
}

export function FileDropZone({ children }: FileDropZoneProps) {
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
        <div className="drop-zone-empty">
          <div className="drop-zone-icon">📁</div>
          <p className="drop-zone-text">
            Drag &amp; drop .jxr / .wdp files to convert to Ultra HDR JPEG
          </p>
          <p className="drop-zone-hint">
            or use &quot;Add Folder...&quot; to select a directory
          </p>
        </div>
      ) : (
        children
      )}
    </div>
  );
}
