import { useEffect } from 'react';
import { useSessionStore } from '@/store/session';

// 페이지보다 오래 사는 AppLayout에서 실행해 화면 이동에도 저장한다.
export function useDebouncedInputSave(delayMs = 500) {
  const version = useSessionStore((s) => s.inputVersion);
  const savedVersion = useSessionStore((s) => s.savedVersion);
  const saveInput = useSessionStore((s) => s.saveInput);
  useEffect(() => {
    if (version === savedVersion) return;
    const timer = window.setTimeout(() => {
      // 실패는 store에 남아 재시도 UI에 표시된다.
      void saveInput().catch(() => {});
    }, delayMs);
    return () => clearTimeout(timer);
  }, [version, savedVersion, delayMs, saveInput]);
}
