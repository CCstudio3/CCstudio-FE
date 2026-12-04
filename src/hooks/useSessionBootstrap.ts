import { useEffect } from 'react';
import { useSessionStore } from '@/store/session';

/** 어느 페이지로 새로고침해 들어와도 세션이 살아있게 한다. */
export function useSessionBootstrap() {
  const bootstrap = useSessionStore((s) => s.bootstrap);
  const snapshot = useSessionStore((s) => s.snapshot);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  return snapshot;
}
