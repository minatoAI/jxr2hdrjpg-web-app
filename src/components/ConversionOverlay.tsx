import type { FileEntry } from '@/types';

interface ConversionOverlayProps {
  entries: FileEntry[];
  onCancel: () => void;
}

export function ConversionOverlay({
  entries,
  onCancel,
}: ConversionOverlayProps) {
  const totalCount = entries.length;
  const completedCount = entries.filter(
    (entry) =>
      entry.status === 'done' ||
      entry.status === 'error' ||
      entry.status === 'cancelled',
  ).length;
  const completedPercent =
    totalCount > 0 ? (completedCount / totalCount) * 100 : 0;
  const activeEntry = entries.find(
    (entry) => entry.status === 'converting',
  );

  return (
    <div
      className="conversion-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="conversion-overlay-title"
      aria-busy="true"
    >
      <div className="conversion-overlay-panel">
        <div className="conversion-overlay-spinner" aria-hidden="true" />
        <h2 id="conversion-overlay-title">转换中</h2>
        <p className="conversion-overlay-file" title={activeEntry?.fileName}>
          {activeEntry?.fileName || '正在准备文件...'}
        </p>

        <div
          className="conversion-overlay-progress"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={completedPercent}
          aria-valuetext={`已完成 ${completedCount} / ${totalCount} 个文件`}
        >
          <div
            className="conversion-overlay-progress-complete"
            style={{ width: `${completedPercent}%` }}
          />
          <div className="conversion-overlay-progress-wave" />
        </div>

        <p className="conversion-overlay-count">
          已完成 {completedCount} / {totalCount} 个文件
        </p>
        <button
          type="button"
          className="btn btn-secondary conversion-overlay-cancel"
          onClick={onCancel}
        >
          取消转换
        </button>
      </div>
    </div>
  );
}