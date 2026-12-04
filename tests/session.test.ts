import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '@/api/sessions';
import { ApiError, setSessionId } from '@/api/client';
import { useSessionStore } from '@/store/session';
import type { SessionSnapshot } from '@/types/api';

vi.mock('@/api/sessions', () => ({
  getSession: vi.fn(),
  createSession: vi.fn(),
  saveDioramaInput: vi.fn(),
  selectProgram: vi.fn(),
  acknowledge: vi.fn(),
}));
function snapshot(): SessionSnapshot {
  return {
    sessionId: 'test-session',
    program: 'paper-diorama',
    state: 'drafting',
    activeJobId: null,
    input: {
      referenceAssetId: null,
      artStyle: 'ghibli',
      decoration: '',
      extraRequest: '',
      layerCount: 3,
    },
    drafts: [],
    blueprints: [],
    acknowledged: { intro: false, beforeBlueprint: false },
    quotas: { draft: { used: 0, limit: 3 }, blueprint: { used: 0, limit: 3 } },
  };
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
const store = () => useSessionStore.getState();
beforeEach(() => {
  localStorage.clear();
  vi.resetAllMocks();
  setSessionId('test-session');
  useSessionStore.setState({ ...useSessionStore.getInitialState(), snapshot: snapshot() }, true);
  vi.mocked(api.getSession).mockImplementation(async () => snapshot());
  vi.mocked(api.saveDioramaInput).mockResolvedValue(undefined);
  vi.mocked(api.selectProgram).mockResolvedValue(undefined);
});

describe('session persistence', () => {
  it('preserves unsaved input when a session refresh completes', async () => {
    store().patchInput({ decoration: 'keep me' });
    await store().refresh();
    expect(store().snapshot?.input.decoration).toBe('keep me');
    expect(store().inputVersion).not.toBe(store().savedVersion);
  });
  it('serializes PUTs and saves changes made while a PUT is pending', async () => {
    const first = deferred<void>();
    vi.mocked(api.saveDioramaInput).mockImplementationOnce(() => first.promise);
    store().patchInput({ decoration: 'first' });
    const save = store().saveInput();
    store().patchInput({ decoration: 'latest' });
    const sameSave = store().saveInput();
    expect(api.saveDioramaInput).toHaveBeenCalledTimes(1);
    first.resolve();
    await Promise.all([save, sameSave]);
    expect(api.saveDioramaInput).toHaveBeenCalledTimes(2);
    expect(vi.mocked(api.saveDioramaInput).mock.calls[1][1].decoration).toBe('latest');
    expect(store().inputVersion).toBe(store().savedVersion);
  });
  it('waits for input saving before changing programs', async () => {
    const pending = deferred<void>();
    vi.mocked(api.saveDioramaInput).mockImplementationOnce(() => pending.promise);
    store().patchInput({ decoration: 'text' });
    const picking = store().selectProgram('paper-diorama');
    expect(api.selectProgram).not.toHaveBeenCalled();
    pending.resolve();
    await picking;
    expect(api.selectProgram).toHaveBeenCalledTimes(1);
  });
  it('keeps failed input through reload and permits a retry', async () => {
    vi.mocked(api.saveDioramaInput).mockRejectedValueOnce(new Error('offline'));
    store().patchInput({ decoration: 'recover after reload' });
    await expect(store().saveInput()).rejects.toThrow('offline');
    expect(store().saveError).toBe('offline');
    useSessionStore.setState(useSessionStore.getInitialState(), true);
    await store().bootstrap();
    expect(store().snapshot?.input.decoration).toBe('recover after reload');
    await store().saveInput();
    expect(store().saveError).toBeNull();
    expect(localStorage.getItem('ccstudio.inputDraft')).toBeNull();
  });
  it('does not replace newly saved input with an older GET response', async () => {
    const oldRead = deferred<SessionSnapshot>();
    vi.mocked(api.getSession).mockReturnValueOnce(oldRead.promise);
    const refresh = store().refresh();
    store().patchInput({ decoration: 'saved meanwhile' });
    await store().saveInput();
    oldRead.resolve(snapshot());
    await refresh;
    expect(store().snapshot?.input.decoration).toBe('saved meanwhile');
  });
  it('ignores an old session response after an administrator reset', async () => {
    const oldRead = deferred<SessionSnapshot>();
    vi.mocked(api.getSession)
      .mockReturnValueOnce(oldRead.promise)
      .mockResolvedValueOnce({ ...snapshot(), sessionId: 'new-session' });
    const refresh = store().refresh();
    await store().replaceSession('new-session');
    oldRead.resolve(snapshot());
    await refresh;
    expect(store().snapshot?.sessionId).toBe('new-session');
  });
  it('shows bootstrap failure and retries without leaving a permanent spinner', async () => {
    useSessionStore.setState({ snapshot: null });
    vi.mocked(api.getSession).mockRejectedValueOnce(new ApiError('NETWORK_ERROR', 'offline', 0));
    await store().bootstrap();
    expect(store().bootError).toBe('offline');
    expect(store().booting).toBe(false);
    await store().bootstrap();
    expect(store().snapshot?.sessionId).toBe('test-session');
    expect(store().bootError).toBeNull();
  });
});
