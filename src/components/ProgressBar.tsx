interface ProgressBarProps {
  /** Progress value between 0 and 100 */
  value: number;
  /** Whether conversion is active */
  active: boolean;
}

export function ProgressBar({ value, active }: ProgressBarProps) {
  const clampedValue = Math.min(100, Math.max(0, value));

  return (
    <div className={`progress-bar-container ${active ? 'active' : ''}`}>
      <div
        className="progress-bar-fill"
        style={{ width: `${clampedValue}%` }}
      />
    </div>
  );
}
