import { useFileStore, downloadAllFiles } from '@/stores/useFileStore';
import type { ViewMode } from '@/types';

interface ControlBarProps {
  onConvert: () => void;
  onCancel: () => void;
  statusText: string;
}

export function ControlBar({ onConvert, onCancel, statusText }: ControlBarProps) {
  const entries = useFileStore((s) => s.entries);
  const isConverting = useFileStore((s) => s.isConverting);
  const viewMode = useFileStore((s) => s.viewMode);
  const setViewMode = useFileStore((s) => s.setViewMode);
  const clear = useFileStore((s) => s.clear);

  const canConvert = !isConverting && entries.length > 0;
  const canCancel = isConverting;
  const hasDoneEntries = entries.some((e) => e.status === 'done' && e.downloadUrl);

  const handleViewChange = (mode: ViewMode) => {
    setViewMode(mode);
  };

  return (
    <div className="control-bar">
      <div className="control-bar-actions">
        <button
          className="btn btn-primary"
          onClick={onConvert}
          disabled={!canConvert}
        >
          Convert All
        </button>
        <button
          className="btn btn-secondary"
          onClick={onCancel}
          disabled={!canCancel}
        >
          Cancel
        </button>
        <button
          className="btn btn-secondary"
          onClick={clear}
        >
          Clear
        </button>
        <button
          className="btn btn-secondary"
          onClick={() => downloadAllFiles(entries)}
          disabled={!hasDoneEntries}
        >
          Download All
        </button>
        <span className="status-text">{statusText}</span>
      </div>

      <div className="control-bar-view-toggle">
        <button
          className={`btn btn-toggle ${viewMode === 'list' ? 'active' : ''}`}
          onClick={() => handleViewChange('list')}
        >
          List
        </button>
        <button
          className={`btn btn-toggle ${viewMode === 'thumbnail' ? 'active' : ''}`}
          onClick={() => handleViewChange('thumbnail')}
        >
          Thumbnails
        </button>
      </div>
    </div>
  );
}
