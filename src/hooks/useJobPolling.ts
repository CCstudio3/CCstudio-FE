import { useEffect, useRef, useState } from 'react';
import { getJob } from '@/api/jobs';
import { ApiError } from '@/api/client';
import { errorMessage, ERROR_FALLBACK_MESSAGE } from '@/types/errorCodes';
import type { Job } from '@/types/api';

interface Options<TResult> {
  intervalMs?: number;
  onSucceeded?: (result: TResult | null) => void | Promise<void>;
  onFailed?: (error: NonNullable<Job['error']>, job: Job<TResult>) => void | Promise<void>;
  onError?: (error: unknown) => void | Promise<void>;
}

export function useJobPolling<TResult = unknown>(
  jobId: string | null,
  { intervalMs = 2000, onSucceeded, onFailed, onError }: Options<TResult> = {},
) {
  const [state, setState] = useState<{
    id: string | null;
    job: Job<TResult> | null;
    error: string | null;
  }>({ id: null, job: null, error: null });
  const [attempt, setAttempt] = useState(0);
  const callbacks = useRef({ onSucceeded, onFailed, onError });
  useEffect(() => {
    callbacks.current = { onSucceeded, onFailed, onError };
  }, [onSucceeded, onFailed, onError]);

  useEffect(() => {
    if (!jobId) return;
    const controller = new AbortController();
    let timer: number | undefined;
    let failures = 0;
    const poll = async () => {
      let next: Job<TResult>;
      try {
        next = await getJob<TResult>(jobId, controller.signal);
        if (controller.signal.aborted) return;
        failures = 0;
        setState({ id: jobId, job: next, error: null });
      } catch (error) {
        if (controller.signal.aborted) return;
        failures++;
        // 일시적 단절은 재시도하고, 지속 실패나 만료는 사용자에게 알린다.
        if (
          failures >= 3 ||
          (error instanceof ApiError && error.status >= 400 && error.status < 500)
        ) {
          let reportedError = error;
          try {
            await callbacks.current.onError?.(error);
          } catch (callbackError) {
            reportedError = callbackError;
          }
          if (controller.signal.aborted) return;
          setState((old) => ({
            id: jobId,
            job: old.id === jobId ? old.job : null,
            error: errorMessage(reportedError),
          }));
          return;
        }
        timer = window.setTimeout(() => void poll(), intervalMs);
        return;
      }
      try {
        if (next.status === 'succeeded') {
          await callbacks.current.onSucceeded?.(next.result);
          return;
        }
        if (next.status === 'failed' || next.status === 'cancelled') {
          const fallbackCode = next.status === 'cancelled' ? 'JOB_CANCELLED' : 'UNKNOWN';
          await callbacks.current.onFailed?.(
            next.error ?? { code: fallbackCode, message: ERROR_FALLBACK_MESSAGE[fallbackCode] },
            next,
          );
          return;
        }
      } catch (error) {
        if (!controller.signal.aborted) setState((old) => ({ ...old, error: errorMessage(error) }));
        return;
      }
      if (!controller.signal.aborted) timer = window.setTimeout(() => void poll(), intervalMs);
    };
    void poll();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [jobId, intervalMs, attempt]);

  return {
    job: state.id === jobId ? state.job : null,
    error: state.id === jobId ? state.error : null,
    retry: () => setAttempt((value) => value + 1),
  };
}
