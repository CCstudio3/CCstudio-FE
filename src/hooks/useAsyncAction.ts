import { useCallback, useRef, useState } from 'react';
import { ApiError } from '@/api/client';
import { useSessionStore } from '@/store/session';
import { toast } from '@/store/toast';
import { errorMessage } from '@/types/errorCodes';

export function useAsyncAction() {
  const running = useRef(false);
  const [pending, setPending] = useState(false);
  const run = useCallback(async (action: () => Promise<void>) => {
    if (running.current) return;
    running.current = true;
    setPending(true);
    try {
      await action();
    } catch (error) {
      toast.error(errorMessage(error));
      if (error instanceof ApiError && error.code === 'SESSION_NOT_FOUND') {
        try {
          await useSessionStore.getState().refresh();
        } catch (refreshError) {
          if (refreshError instanceof ApiError && refreshError.code === 'SESSION_NOT_FOUND') {
            useSessionStore.setState({
              snapshot: null,
              bootError: '세션이 만료되었어요. 다시 시작해주세요.',
            });
          }
        }
      }
      if (
        error instanceof ApiError &&
        ['JOB_IN_PROGRESS', 'SESSION_LOCKED', 'NETWORK_ERROR'].includes(error.code)
      ) {
        try {
          await useSessionStore.getState().refresh();
        } catch {
          /* 원래 오류는 이미 표시했다. */
        }
      }
    } finally {
      running.current = false;
      setPending(false);
    }
  }, []);
  return { pending, run };
}
