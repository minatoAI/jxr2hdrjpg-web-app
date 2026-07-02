import { useFileStore } from '@/stores/useFileStore';

interface OutputDirBarProps {
  onAddFolder: () => void;
}

export function OutputDirBar({ onAddFolder }: OutputDirBarProps) {
  const outputDirPrefix = useFileStore((s) => s.outputDirPrefix);
  const setOutputDirPrefix = useFileStore((s) => s.setOutputDirPrefix);
  const isConverting = useFileStore((s) => s.isConverting);

  return (
    <div className="output-dir-bar">
      <div className="output-dir-input-group">
        <label className="output-dir-label">Output prefix</label>
        <input
          type="text"
          className="output-dir-input"
          placeholder="Same as input (auto)"
          value={outputDirPrefix}
          onChange={(e) => setOutputDirPrefix(e.target.value)}
          disabled={isConverting}
        />
      </div>
      <button
        className="btn btn-secondary"
        onClick={onAddFolder}
        disabled={isConverting}
      >
        Add Folder...
      </button>
    </div>
  );
}
