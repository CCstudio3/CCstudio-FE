import type { ReactNode } from 'react';

interface PanelProps {
  children: ReactNode;
  /** 내용이 넘치면 패널 안에서만 스크롤 */
  scroll?: boolean;
  footer?: ReactNode;
  className?: string;
}

/** 작업 화면의 좌우 카드. 높이를 부모에 맞추고 안쪽만 스크롤한다. */
export default function Panel({ children, scroll = false, footer, className = '' }: PanelProps) {
  return (
    <section
      className={`min-h-0 flex flex-col rounded-[var(--radius-card)] border border-line bg-card
        shadow-[0_2px_14px_rgba(60,34,80,0.04)] ${className}`}
    >
      <div className={`flex-1 min-h-0 p-5 ${scroll ? 'overflow-y-auto' : 'flex flex-col'}`}>
        {children}
      </div>
      {footer && <div className="shrink-0 border-t border-line p-5">{footer}</div>}
    </section>
  );
}
