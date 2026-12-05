import type { ReactNode } from 'react';

interface StepTitleProps {
  step: number;
  children: ReactNode;
  /** 필수/선택 같은 짧은 표시 */
  tag?: string;
  /** 지금은 쓸 수 없는 단계를 흐리게 보여준다. */
  muted?: boolean;
}

/**
 * 시안 입력 순서를 번호로 보여준다.
 * 번호와 태그는 aria-hidden 이라 라벨의 접근 가능한 이름은 제목만 남는다.
 */
export default function StepTitle({ step, children, tag, muted = false }: StepTitleProps) {
  return (
    <span className="inline-flex items-center gap-2">
      <span
        aria-hidden="true"
        className={`grid place-items-center w-6 h-6 rounded-full text-xs font-bold shrink-0 ${
          muted ? 'bg-surface-deep text-ink-soft' : 'bg-brand text-white'
        }`}
      >
        {step}
      </span>
      <span className={muted ? 'text-ink-soft' : undefined}>{children}</span>
      {tag && (
        <span
          aria-hidden="true"
          className="rounded-full bg-surface-deep px-2 py-0.5 text-[11px] font-semibold text-ink-soft"
        >
          {tag}
        </span>
      )}
    </span>
  );
}
