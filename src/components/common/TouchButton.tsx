import type { ButtonHTMLAttributes, ReactNode } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

interface TouchButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  block?: boolean;
  children: ReactNode;
}

const VARIANT: Record<Variant, string> = {
  primary: 'bg-brand text-white active:bg-brand-dark disabled:bg-line disabled:text-ink-soft',
  secondary:
    'bg-card text-ink border border-line active:bg-surface-deep disabled:text-ink-soft disabled:bg-surface-deep',
  ghost: 'bg-transparent text-ink-soft active:bg-surface-deep',
  danger: 'bg-danger text-white active:opacity-90 disabled:bg-line disabled:text-ink-soft',
};

/** 터치 타겟 최소 44x44px 을 기본으로 보장한다. */
export default function TouchButton({
  variant = 'primary',
  block = false,
  className = '',
  children,
  ...rest
}: TouchButtonProps) {
  return (
    <button
      type="button"
      className={[
        'min-h-11 px-6 rounded-xl text-base font-semibold transition-colors',
        'disabled:cursor-not-allowed',
        VARIANT[variant],
        block ? 'w-full' : '',
        className,
      ].join(' ')}
      {...rest}
    >
      {children}
    </button>
  );
}
