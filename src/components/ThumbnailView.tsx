import { useFileStore, downloadFile, getOutputFilename } from '@/stores/useFileStore';
import { ContextMenu } from '@/components/ContextMenu';
import { useState, useCallback, useMemo } from 'react';
import type { FileEntry } from '@/types';

const HDR_ICON = (
  <svg
    className="thumbnail-hdr-icon"
    viewBox="0 0 48 48"
    width="32"
    height="32"
    fill="none"
  >
    <rect x="2" y="2" width="44" height="44" rx="6" fill="currentColor" />
    <text
      x="24"
      y="30"
      textAnchor="middle"
      fontSize="16"
      fontWeight="bold"
      fill="#fff"
    >
      HDR
    </text>
  </svg>
);

const DOWNLOAD_ICON = (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="7 10 12 15 17 10" />
    <line x1="12" y1="15" x2="12" y2="3" />
  </svg>
);

export function ThumbnailView() {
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
    <div className="thumbnail-view">
      <div className="thumbnail-grid">
        {entries.map((entry) => (
          <ThumbnailItem
            key={entry.id}
            entry={entry}
            onContextMenu={handleContextMenu}
          />
        ))}
      </div>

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

function ThumbnailItem({
  entry,
  onContextMenu,
}: {
  entry: FileEntry;
  onContextMenu: (e: React.MouseEvent, id: string) => void;
}) {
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
      className="thumbnail-item"
      onContextMenu={(e) => onContextMenu(e, entry.id)}
    >
      <div className="thumbnail-image-area">
        {entry.downloadUrl ? (
          <img
            className="thumbnail-img"
            src={entry.downloadUrl}
            alt={entry.fileName}
            loading="lazy"
          />
        ) : (
          <div className="thumbnail-placeholder">{HDR_ICON}</div>
        )}
        {entry.status === 'done' && entry.downloadUrl && (
          <div className="thumbnail-download-overlay" onClick={handleDownload}>
            {DOWNLOAD_ICON}
          </div>
        )}
      </div>

      <div className="thumbnail-name" title={entry.fileName}>
        {entry.fileName}
      </div>

      <div className="thumbnail-status">
        <StatusSymbol status={entry.status} />
      </div>
    </div>
  );
}

function StatusSymbol({ status }: { status: FileEntry['status'] }) {
  switch (status) {
    case 'done':
      return <span className="status-icon status-done">✓</span>;
    case 'error':
    case 'cancelled':
      return <span className="status-icon status-fail">✗</span>;
    case 'converting':
    case 'analyzing':
      return <span className="status-icon status-spinner">⟳</span>;
    case 'queued':
    default:
      return <span className="status-icon status-queued">○</span>;
  }
}
