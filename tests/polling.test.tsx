import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getJob } from '@/api/jobs';
import { ApiError } from '@/api/client';
import { useJobPolling } from '@/hooks/useJobPolling';
import type { Job } from '@/types/api';

vi.mock('@/api/jobs', () => ({ getJob: vi.fn() }));
const running: Job = {
  jobId: 'job-1',
  status: 'running',
  progress: 30,
  queuePosition: 0,
  result: null,
  error: null,
};
beforeEach(() => {
  vi.useFakeTimers();
  vi.resetAllMocks();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
describe('job polling', () => {
  it('waits for a slow request and fires the completion callback once', async () => {
    let resolve!: (job: Job) => void;
    vi.mocked(getJob)
      .mockImplementationOnce(
        () =>
          new Promise((done) => {
            resolve = done;
          }),
      )
      .mockResolvedValueOnce({ ...running, status: 'succeeded', progress: 100 });
    const onSucceeded = vi.fn();
    renderHook(() => useJobPolling('job-1', { onSucceeded }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(6000);
    });
    expect(getJob).toHaveBeenCalledTimes(1);
    await act(async () => {
      resolve(running);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });
    expect(onSucceeded).toHaveBeenCalledTimes(1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10000);
    });
    expect(getJob).toHaveBeenCalledTimes(2);
  });
  it('aborts on unmount and ignores late results', async () => {
    let resolve!: (job: Job) => void;
    vi.mocked(getJob).mockImplementationOnce(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    );
    const success = vi.fn();
    const { unmount } = renderHook(() => useJobPolling('job-1', { onSucceeded: success }));
    const signal = vi.mocked(getJob).mock.calls[0][1];
    unmount();
    expect(signal?.aborted).toBe(true);
    await act(async () => {
      resolve({ ...running, status: 'succeeded' });
    });
    expect(success).not.toHaveBeenCalled();
  });
  it('stops after repeated errors and allows manual recovery', async () => {
    vi.mocked(getJob).mockRejectedValue(new ApiError('NETWORK_ERROR', 'offline', 0));
    const { result } = renderHook(() => useJobPolling('job-1'));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(6000);
    });
    expect(getJob).toHaveBeenCalledTimes(3);
    expect(result.current.error).toBe('offline');
    vi.mocked(getJob).mockResolvedValue({ ...running, status: 'succeeded' });
    await act(async () => {
      result.current.retry();
    });
    expect(result.current.error).toBeNull();
    expect(result.current.job?.status).toBe('succeeded');
  });
  it('does not keep polling an expired session', async () => {
    vi.mocked(getJob).mockRejectedValue(new ApiError('SESSION_NOT_FOUND', 'expired', 404));
    const { result } = renderHook(() => useJobPolling('job-1'));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10000);
    });
    expect(getJob).toHaveBeenCalledTimes(1);
    expect(result.current.error).toBe('expired');
  });
  it.each([null, { code: 'JOB_CANCELLED', message: 'reset by staff' }] as const)(
    'stops on cancellation and lets the session refresh even when error is %j',
    async (error) => {
      vi.mocked(getJob).mockResolvedValue({ ...running, status: 'cancelled', error });
      const onFailed = vi.fn();
      const onSucceeded = vi.fn();
      renderHook(() => useJobPolling('job-1', { onFailed, onSucceeded }));
      await act(async () => {
        await vi.advanceTimersByTimeAsync(10000);
      });
      expect(getJob).toHaveBeenCalledTimes(1);
      expect(onFailed).toHaveBeenCalledExactlyOnceWith(
        {
          code: 'JOB_CANCELLED',
          message: error?.message ?? '작업이 취소되었어요. 직원에게 말씀해주세요.',
        },
        { ...running, status: 'cancelled', error },
      );
      expect(onSucceeded).not.toHaveBeenCalled();
    },
  );
});
