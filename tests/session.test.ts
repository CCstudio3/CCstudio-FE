import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '@/api/sessions';
import { ApiError, setSessionId } from '@/api/client';
import { useSessionStore } from '@/store/session';
import type { Asset, SessionSnapshot } from '@/types/api';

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
const reference: Asset = {
  assetId: 'photo-1',
  signedUrl: '/api/v1/files/photo.png?exp=200&sig=fresh',
  width: 1600,
  height: 1200,
};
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
  it('does not invalidate a replacement session when an old refresh reports expiry', async () => {
    const oldRead = deferred<void>();
    vi.mocked(api.getSession)
      .mockImplementationOnce(async () => {
        await oldRead.promise;
        throw new ApiError('SESSION_NOT_FOUND', 'expired', 404);
      })
      .mockResolvedValueOnce({ ...snapshot(), sessionId: 'new-session' });
    const refresh = store()
      .refresh()
      .catch((error: unknown) => error);
    await store().replaceSession('new-session');
    oldRead.resolve();
    await refresh;
    expect(store().snapshot?.sessionId).toBe('new-session');
    expect(store().bootError).toBeNull();
  });
  it('preserves the session and unsaved input on a failed refresh connection', async () => {
    store().patchInput({ decoration: 'keep my text' });
    vi.mocked(api.getSession).mockRejectedValueOnce(new ApiError('NETWORK_ERROR', 'offline', 0));
    await expect(store().refresh()).rejects.toThrow('offline');
    expect(store().snapshot?.input.decoration).toBe('keep my text');
    expect(store().bootError).toBeNull();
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
  it('restores a photo from the session response without a browser cache', async () => {
    useSessionStore.setState(useSessionStore.getInitialState(), true);
    const server = snapshot();
    server.input.referenceAssetId = reference.assetId;
    server.referenceAsset = reference;
    vi.mocked(api.getSession).mockResolvedValue(server);
    await store().bootstrap();
    expect(store().reference).toEqual(reference);
  });
  it('uses the fresh signed URL instead of the expired photo cache on reload', async () => {
    useSessionStore.setState(useSessionStore.getInitialState(), true);
    localStorage.setItem(
      'ccstudio.reference',
      JSON.stringify({
        sid: 'test-session',
        asset: { ...reference, signedUrl: '/expired.png' },
      }),
    );
    const server = snapshot();
    server.input.referenceAssetId = reference.assetId;
    server.referenceAsset = reference;
    vi.mocked(api.getSession).mockResolvedValue(server);
    await store().bootstrap();
    expect(store().reference?.signedUrl).toBe(reference.signedUrl);
    expect(JSON.parse(localStorage.getItem('ccstudio.reference')!).asset.signedUrl).toBe(
      reference.signedUrl,
    );
  });
  it('renews the photo URL while preserving unsaved text', async () => {
    const server = snapshot();
    server.input.referenceAssetId = reference.assetId;
    server.referenceAsset = reference;
    useSessionStore.setState({
      snapshot: { ...server, referenceAsset: null },
      reference: { ...reference, signedUrl: '/expired.png' },
    });
    vi.mocked(api.getSession).mockResolvedValue(server);
    store().patchInput({ decoration: 'unsaved text' });
    await store().refresh();
    expect(store().snapshot?.input.decoration).toBe('unsaved text');
    expect(store().reference).toEqual(reference);
  });
  it('preserves an uploaded photo whose input PUT is still pending', async () => {
    const server = snapshot();
    server.input.referenceAssetId = reference.assetId;
    server.referenceAsset = reference;
    useSessionStore.setState({ snapshot: structuredClone(server), reference });
    vi.mocked(api.getSession).mockResolvedValue(server);
    const uploaded = { ...reference, assetId: 'photo-2', signedUrl: '/new-upload.png' };
    store().setReference(uploaded);
    store().patchInput({ referenceAssetId: uploaded.assetId });
    await store().refresh();
    expect(store().reference).toEqual(uploaded);
    expect(store().snapshot?.input.referenceAssetId).toBe(uploaded.assetId);
    useSessionStore.setState(useSessionStore.getInitialState(), true);
    await store().bootstrap();
    expect(store().reference).toEqual(uploaded);
    expect(store().snapshot?.input.referenceAssetId).toBe(uploaded.assetId);
  });
  it.each([null, { ...reference, assetId: 'unrelated-photo' }])(
    'does not restore a stale cached photo when the server reference is %j',
    async (referenceAsset) => {
      useSessionStore.setState(useSessionStore.getInitialState(), true);
      localStorage.setItem(
        'ccstudio.reference',
        JSON.stringify({ sid: 'test-session', asset: reference }),
      );
      const server = snapshot();
      server.input.referenceAssetId = reference.assetId;
      server.referenceAsset = referenceAsset;
      vi.mocked(api.getSession).mockResolvedValue(server);
      await store().bootstrap();
      expect(store().reference).toBeNull();
      expect(localStorage.getItem('ccstudio.reference')).toBeNull();
    },
  );
  it('clears the preview when the photo is removed on the server', async () => {
    const old = snapshot();
    old.input.referenceAssetId = reference.assetId;
    store().setReference(reference);
    useSessionStore.setState({ snapshot: old });
    await store().refresh();
    expect(store().reference).toBeNull();
    expect(localStorage.getItem('ccstudio.reference')).toBeNull();
  });
});
