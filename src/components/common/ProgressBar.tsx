interface ProgressBarProps {
  /** 0~100. GET /jobs/{jobId} 의 progress 를 그대로 넣는다. */
  value: number;
  stageLabel?: string | null;
}

export default function ProgressBar({ value, stageLabel }: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, value));

  return (
    <div className="w-full">
      <div
        role="progressbar"
        aria-label="생성 진행률"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-6 w-full rounded-full bg-surface-deep overflow-hidden border border-line"
      >
        <div
          className="h-full bg-brand transition-[width] duration-500 ease-out"
          style={{ width: `${clamped}%` }}
        />
      </div>
      <div className="mt-3 flex justify-between text-sm text-ink-soft">
        <span>{stageLabel ?? ' '}</span>
        <span>{clamped}%</span>
      </div>
    </div>
  );
}
