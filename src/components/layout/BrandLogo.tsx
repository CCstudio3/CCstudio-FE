interface BrandLogoProps {
  /** 마크 한 변의 px */
  size?: number;
  className?: string;
}

/**
 * 로고 마크(아치 + 전등 + CC + 궤도 + 반짝임)를 SVG 로 그린 것.
 * 최종본은 원본 파일로 교체한다. public/logo.svg 를 넣으면 이 컴포넌트만 바꾸면 된다.
 */
export function BrandMark({ size = 34, className = '' }: BrandLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M14 54 V28 a18 18 0 0 1 36 0 V54"
        stroke="var(--color-ink)"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <rect x="9" y="53" width="46" height="5.5" rx="2.75" fill="var(--color-ink)" />
      <path d="M32 13 V22" stroke="var(--color-ink)" strokeWidth="3" strokeLinecap="round" />
      <path d="M22 32 A10 10 0 0 1 42 32 Z" fill="var(--color-ink)" />
      <ellipse cx="32" cy="32" rx="5.5" ry="2.4" fill="var(--color-cream)" />
      <path
        d="M31 38.3 A7 7 0 1 0 31 49.7"
        stroke="var(--color-ink)"
        strokeWidth="5.5"
        strokeLinecap="round"
      />
      <path
        d="M42 38.3 A7 7 0 1 0 42 49.7"
        stroke="var(--color-ink)"
        strokeWidth="5.5"
        strokeLinecap="round"
      />
      <ellipse
        cx="33"
        cy="45"
        rx="15"
        ry="5.5"
        stroke="var(--color-brand-light)"
        strokeWidth="3.2"
        transform="rotate(-16 33 45)"
      />
      <path
        d="M47 29 Q48.2 33.3 52 34.3 Q48.2 35.3 47 39.6 Q45.8 35.3 42 34.3 Q45.8 33.3 47 29 Z"
        fill="var(--color-accent)"
      />
    </svg>
  );
}

interface WordmarkProps {
  /** 'full' 은 영문 태그라인까지, 'compact' 는 한글만 */
  variant?: 'full' | 'compact';
}

export function BrandWordmark({ variant = 'compact' }: WordmarkProps) {
  return (
    <span className="flex flex-col leading-none">
      <span className="text-lg font-black tracking-tight">
        <span className="text-brand">크크</span>
        <span className="text-ink"> 스튜디오</span>
      </span>
      {variant === 'full' && (
        <span className="mt-1.5 text-[10px] font-semibold tracking-[0.3em] text-ink-soft">
          AI CREATIVE TECH STUDIO
        </span>
      )}
    </span>
  );
}
