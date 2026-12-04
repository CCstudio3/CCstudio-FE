import type { ReactNode } from 'react';

interface ContainerProps {
  children: ReactNode;
  /** 'content' 는 읽는 화면, 'wide' 는 좌우 2단 작업 화면 */
  size?: 'content' | 'wide';
  className?: string;
}

/**
 * 좌우 여백과 최대 폭을 한 곳에서 관리한다.
 * 기준 해상도는 노트북 1440x900. 그보다 넓은 모니터에서는 가운데 정렬된다.
 */
export default function Container({ children, size = 'content', className = '' }: ContainerProps) {
  const max = size === 'wide' ? 'max-w-[1600px]' : 'max-w-[1200px]';
  return <div className={`w-full ${max} mx-auto px-8 2xl:px-12 ${className}`}>{children}</div>;
}
