import { useFileStore, formatFileSize, formatResolution } from '@/stores/useFileStore';
import { ContextMenu } from '@/components/ContextMenu';
import { useState, useCallback } from 'react';
import type { FileEntry } from '@/types';

export function FileListView() {
  const entries = useFileStore((s) => s.entries);
  const removeFile = useFileStore((s) => s.removeFile);

  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    entryId: string;
  } | null>(null);

  const handleContextMenu = useCallback(
    (e: React.MouseEvent, entryId: string) => {
      e.preventDefault();
      setContextMenu({ x: e.clientX, y: e.clientY, entryId });
    },
    [],
  );

  const handleRemove = useCallback(() => {
    if (contextMenu) {
      removeFile(contextMenu.entryId);
      setContextMenu(null);
    }
  }, [contextMenu, removeFile]);

  const closeContextMenu = useCallback(() => {
    setContextMenu(null);
  }, []);

  return (
    <div className="file-list-view">
      {/* Column headers */}
      <div className="file-list-header">
        <span className="col-name">Name</span>
        <span className="col-size">Size</span>
        <span className="col-resolution">Resolution</span>
        <span className="col-format">Format</span>
        <span className="col-colorspace">Color Space</span>
        <span className="col-status">Status</span>
      </div>

      {/* File rows */}
      <div className="file-list-body">
        {entries.map((entry) => (
          <FileListRow
            key={entry.id}
            entry={entry}
            onContextMenu={handleContextMenu}
          />
        ))}
      </div>

      {/* Context menu */}
      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          onClose={closeContextMenu}
          items={[
            { label: 'Remove from queue', onClick: handleRemove },
          ]}
        />
      )}
    </div>
  );
}

// Individual row component for performance
function FileListRow({
  entry,
  onContextMenu,
}: {
  entry: FileEntry;
  onContextMenu: (e: React.MouseEvent, id: string) => void;
}) {
  const statusDisplay = getStatusDisplay(entry);

  return (
    <div
      className="file-list-row"
      onContextMenu={(e) => onContextMenu(e, entry.id)}
    >
      <span className="col-name" title={entry.fileName}>
        {entry.fileName}
      </span>
      <span className="col-size">{formatFileSize(entry.fileSize)}</span>
      <span className="col-resolution">
        {formatResolution(entry.imageWidth, entry.imageHeight)}
      </span>
      <span className="col-format">
        {entry.isHDR && entry.pixelFormat
          ? entry.pixelFormat
          : entry.isHDR
            ? 'HDR'
            : entry.pixelFormat || ''}
      </span>
      <span className="col-colorspace">{entry.colorSpace}</span>
      <span className={`col-status status-${entry.status}`}>
        {statusDisplay}
      </span>
    </div>
  );
}

function getStatusDisplay(entry: FileEntry): string {
  switch (entry.status) {
    case 'done':
      return '✓ Done';
    case 'error':
      return `✗ ${entry.errorMessage || 'Error'}`;
    case 'cancelled':
      return '✗ Cancelled';
    case 'converting':
      return '⟳ Converting...';
    case 'analyzing':
      return '⟳ Analyzing...';
    case 'queued':
    default:
      return 'Queued';
  }
}
