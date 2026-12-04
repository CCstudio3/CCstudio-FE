import type { ReactNode } from 'react';

interface ContainerProps {
  children: ReactNode;
  /** 'content' 는 읽는 화면, 'wide' 는 좌우 2단 작업 화면 */
  size?: 'content' | 'wide';
  className?: string;
}

/**
 * 좌우 여백과 최대 폭을 한 곳에서 관리한다.
 * 작업 화면은 넓은 모니터에서도 좌우 공간을 충분히 사용한다.
 */
export default function Container({ children, size = 'content', className = '' }: ContainerProps) {
  const width =
    size === 'wide'
      ? 'max-w-[1920px] px-6 sm:px-8 xl:px-12 2xl:px-16'
      : 'max-w-[1200px] px-6 sm:px-8';
  return <div className={`w-full ${width} mx-auto ${className}`}>{children}</div>;
}
