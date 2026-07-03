import { useFileStore, formatFileSize, formatResolution, downloadFile, getOutputFilename } from '@/stores/useFileStore';
import { ContextMenu } from '@/components/ContextMenu';
import { useState, useCallback, useMemo } from 'react';
import type { FileEntry } from '@/types';

const DOWNLOAD_ICON = (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="7 10 12 15 17 10" />
    <line x1="12" y1="15" x2="12" y2="3" />
  </svg>
);

export function FileListView() {
  const entries = useFileStore((s) => s.entries);
  const removeFile = useFileStore((s) => s.removeFile);

  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    entryId: string;
  } | null>(null);

  const contextEntry = useMemo(
    () => entries.find((e) => e.id === contextMenu?.entryId) ?? null,
    [entries, contextMenu],
  );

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

  const handleDownloadFromMenu = useCallback(() => {
    if (contextEntry?.status === 'done' && contextEntry.downloadUrl) {
      downloadFile(contextEntry.downloadUrl, getOutputFilename(contextEntry.fileName));
      setContextMenu(null);
    }
  }, [contextEntry]);

  const closeContextMenu = useCallback(() => {
    setContextMenu(null);
  }, []);

  const contextItems = useMemo(() => {
    const items: { label: string; onClick: () => void }[] = [];
    if (contextEntry?.status === 'done' && contextEntry.downloadUrl) {
      items.push({ label: 'Download', onClick: handleDownloadFromMenu });
    }
    items.push({ label: 'Remove from queue', onClick: handleRemove });
    return items;
  }, [contextEntry, handleDownloadFromMenu, handleRemove]);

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
          items={contextItems}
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

  const handleDownload = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      if (entry.downloadUrl) {
        downloadFile(entry.downloadUrl, getOutputFilename(entry.fileName));
      }
    },
    [entry.downloadUrl, entry.fileName],
  );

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
        <span>{statusDisplay}</span>
        {entry.status === 'done' && entry.downloadUrl && (
          <button
            className="btn-download-icon"
            onClick={handleDownload}
            title="Download"
          >
            {DOWNLOAD_ICON}
          </button>
        )}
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
