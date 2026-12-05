import { StrictMode } from 'react';
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import AppLayout from '@/components/layout/AppLayout';
import { useDebouncedInputSave } from '@/hooks/useDebouncedInputSave';
import { useAsyncAction } from '@/hooks/useAsyncAction';
import { useSessionStore } from '@/store/session';
import { ApiError, setSessionId } from '@/api/client';
import * as sessions from '@/api/sessions';
import { getJob } from '@/api/jobs';
import type { SessionSnapshot } from '@/types/api';
import { useToastStore } from '@/store/toast';

vi.mock('@/api/sessions', () => ({
  getSession: vi.fn(),
  createSession: vi.fn(),
  saveDioramaInput: vi.fn(),
}));
vi.mock('@/api/jobs', () => ({ getJob: vi.fn() }));
const snapshot: SessionSnapshot = {
  sessionId: 'layout-session',
  program: null,
  state: 'created',
  activeJobId: null,
  input: {
    referenceAssetId: null,
    artStyle: null,
    decoration: '',
    extraRequest: '',
    layerCount: 3,
    orientation: 'landscape',
  },
  drafts: [],
  blueprints: [],
  acknowledged: { intro: false, beforeBlueprint: false },
  quotas: { draft: { used: 0, limit: 3 }, blueprint: { used: 0, limit: 3 } },
};
beforeEach(() => {
  vi.resetAllMocks();
  useToastStore.setState({ toasts: [] });
  localStorage.clear();
  setSessionId(snapshot.sessionId);
  useSessionStore.setState(useSessionStore.getInitialState(), true);
  vi.mocked(sessions.getSession).mockResolvedValue(structuredClone(snapshot));
  vi.mocked(sessions.saveDioramaInput).mockResolvedValue(undefined);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it('renders bootstrap failure and lets the user recover', async () => {
  vi.mocked(sessions.getSession).mockRejectedValueOnce(new ApiError('NETWORK_ERROR', 'offline', 0));
  const router = createMemoryRouter([
    { element: <AppLayout />, children: [{ path: '/', element: <p>session loaded</p> }] },
  ]);
  render(<RouterProvider router={router} />);
  expect(await screen.findByRole('alert')).toHaveProperty('textContent', 'offline');
  fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByText('session loaded')).toBeTruthy();
});

it('does not PUT initial input under StrictMode and debounces real changes', async () => {
  vi.useFakeTimers();
  useSessionStore.setState({ snapshot: structuredClone(snapshot) });
  renderHook(() => useDebouncedInputSave(), { wrapper: StrictMode });
  await act(async () => {
    await vi.advanceTimersByTimeAsync(600);
  });
  expect(sessions.saveDioramaInput).not.toHaveBeenCalled();
  act(() => {
    useSessionStore.getState().patchInput({ decoration: 'first' });
  });
  await act(async () => {
    await vi.advanceTimersByTimeAsync(300);
  });
  act(() => {
    useSessionStore.getState().patchInput({ decoration: 'latest' });
  });
  await act(async () => {
    await vi.advanceTimersByTimeAsync(500);
  });
  expect(sessions.saveDioramaInput).toHaveBeenCalledTimes(1);
  expect(vi.mocked(sessions.saveDioramaInput).mock.calls[0][1].decoration).toBe('latest');
});

it('blocks a second click before React has rerendered', async () => {
  let finish!: () => void;
  const action = vi.fn(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
  );
  const { result } = renderHook(() => useAsyncAction());
  let first!: Promise<void>;
  let second!: Promise<void>;
  act(() => {
    first = result.current.run(action);
    second = result.current.run(action);
  });
  expect(action).toHaveBeenCalledTimes(1);
  await act(async () => {
    finish();
    await Promise.all([first, second]);
  });
  expect(result.current.pending).toBe(false);
});

it('offers session restart only after the session itself is confirmed missing', async () => {
  useSessionStore.setState({ snapshot: structuredClone(snapshot) });
  vi.mocked(sessions.getSession).mockRejectedValueOnce(
    new ApiError('SESSION_NOT_FOUND', 'expired', 404),
  );
  const { result } = renderHook(() => useAsyncAction());
  await act(async () => {
    await result.current.run(async () => {
      throw new ApiError('SESSION_NOT_FOUND', 'expired', 404);
    });
  });
  expect(useSessionStore.getState().snapshot).toBeNull();
  expect(useSessionStore.getState().bootError).toContain('만료');
});

it('recovers from session expiry during job polling without reloading the browser', async () => {
  useSessionStore.setState({ snapshot: { ...snapshot, activeJobId: 'old-job' } });
  vi.mocked(getJob).mockRejectedValue(new ApiError('SESSION_NOT_FOUND', 'expired', 404));
  vi.mocked(sessions.getSession)
    .mockRejectedValueOnce(new ApiError('SESSION_NOT_FOUND', 'expired', 404))
    .mockRejectedValueOnce(new ApiError('SESSION_NOT_FOUND', 'expired', 404))
    .mockResolvedValue({ ...snapshot, sessionId: 'fresh-session' });
  vi.mocked(sessions.createSession).mockResolvedValue({
    sessionId: 'fresh-session',
    expiresAt: '2026-12-04T23:59:59',
    quotas: snapshot.quotas,
    acknowledged: snapshot.acknowledged,
  });
  const router = createMemoryRouter([
    { element: <AppLayout />, children: [{ path: '/', element: <p>session loaded</p> }] },
  ]);
  render(<RouterProvider router={router} />);
  expect(await screen.findByRole('alert')).toHaveProperty(
    'textContent',
    '세션이 만료되었어요. 다시 시작해주세요.',
  );
  fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByText('session loaded')).toBeTruthy();
  expect(useSessionStore.getState().snapshot?.sessionId).toBe('fresh-session');
});

it('keeps a valid session when only its polled job is missing', async () => {
  useSessionStore.setState({ snapshot: { ...snapshot, activeJobId: 'missing-job' } });
  vi.mocked(getJob).mockRejectedValue(new ApiError('SESSION_NOT_FOUND', 'job missing', 404));
  const router = createMemoryRouter([
    { element: <AppLayout />, children: [{ path: '/', element: <p>session loaded</p> }] },
  ]);
  render(<RouterProvider router={router} />);
  await act(async () => {});
  expect(screen.getByText('session loaded')).toBeTruthy();
  expect(useSessionStore.getState().snapshot?.sessionId).toBe(snapshot.sessionId);
  expect(useSessionStore.getState().snapshot?.activeJobId).toBeNull();
  expect(useSessionStore.getState().bootError).toBeNull();
});

it('displays the actual job failure message before refreshing the recovered session', async () => {
  const message = '2번 레이어에 사람이 누락됐어요. 기회는 차감되지 않았어요.';
  useSessionStore.setState({ snapshot: { ...snapshot, activeJobId: 'failed-job' } });
  vi.mocked(getJob).mockResolvedValue({
    jobId: 'failed-job',
    status: 'failed',
    progress: 55,
    queuePosition: 0,
    result: null,
    error: { code: 'UPSTREAM_FAILED', message },
  });
  const router = createMemoryRouter([
    { element: <AppLayout />, children: [{ path: '/', element: <p>session loaded</p> }] },
  ]);
  render(<RouterProvider router={router} />);
  expect(await screen.findByRole('status')).toHaveProperty('textContent', message);
  expect(useSessionStore.getState().snapshot?.activeJobId).toBeNull();
});

it.each(['offline', 'pending'] as const)(
  'unlocks a terminal job before session refresh finishes (%s)',
  async (refreshState) => {
    useSessionStore.setState({
      snapshot: { ...snapshot, state: 'finalizing', activeJobId: 'failed-job' },
    });
    const message = '설계도 생성에 실패했어요. 다시 시도해주세요.';
    vi.mocked(getJob).mockResolvedValue({
      jobId: 'failed-job',
      status: 'failed',
      progress: 45,
      queuePosition: 0,
      result: null,
      error: { code: 'LAYOUT_FAILED', message },
    });
    if (refreshState === 'offline') {
      vi.mocked(sessions.getSession).mockRejectedValue(new ApiError('NETWORK_ERROR', 'offline', 0));
    } else {
      vi.mocked(sessions.getSession).mockImplementation(
        () => new Promise<SessionSnapshot>(() => {}),
      );
    }
    const router = createMemoryRouter([
      { element: <AppLayout />, children: [{ path: '/', element: <p>session loaded</p> }] },
    ]);
    render(<RouterProvider router={router} />);
    expect(await screen.findByRole('alert', { name: '작업 실패' })).toHaveProperty(
      'textContent',
      expect.stringContaining(message),
    );
    await waitFor(() => expect(useSessionStore.getState().snapshot?.activeJobId).toBeNull());
    expect(useSessionStore.getState().snapshot?.state).toBe('blueprinting');
    expect(getJob).toHaveBeenCalledTimes(1);
  },
);
