interface SkeletonProps {
  className?: string;
  label?: string;
  /** 앞에 N명. queuePosition 을 그대로 넘긴다. */
  queuePosition?: number | null;
}

export default function Skeleton({ className = '', label, queuePosition }: SkeletonProps) {
  return (
    <div
      className={`relative overflow-hidden rounded-[var(--radius-card)] bg-surface-deep ${className}`}
    >
      <div className="absolute inset-0 animate-pulse bg-gradient-to-r from-transparent via-white/50 to-transparent" />
      <div className="relative h-full grid place-items-center gap-2 text-ink-soft">
        {label && <p className="text-base">{label}</p>}
        {queuePosition != null && queuePosition > 0 && (
          <p className="text-sm">앞에 {queuePosition}명</p>
        )}
      </div>
    </div>
  );
}
