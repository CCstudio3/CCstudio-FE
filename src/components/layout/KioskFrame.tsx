import type { ReactNode } from 'react';

interface KioskFrameProps {
  children: ReactNode;
}

/**
 * 화면 높이를 꽉 채우고 페이지 스크롤은 만들지 않는다.
 * 노트북(1440x900)에서 브라우저 UI를 빼면 쓸 수 있는 높이가 800px 남짓이라,
 * 넘치는 내용은 각 화면의 패널 안에서만 스크롤되게 한다.
 */
export default function KioskFrame({ children }: KioskFrameProps) {
  return <div className="h-screen w-full bg-surface flex flex-col overflow-hidden">{children}</div>;
}
