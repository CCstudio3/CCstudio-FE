import { create } from 'zustand';
import { setSessionId, getSessionId, ApiError } from '@/api/client';
import * as sessionsApi from '@/api/sessions';
import type { AckKey, Asset, DioramaInput, ProgramId, SessionSnapshot } from '@/types/api';
import { errorMessage } from '@/types/errorCodes';

const DRAFT_KEY = 'ccstudio.inputDraft';
const ASSET_KEY = 'ccstudio.reference';
function readCache<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') as T | null;
  } catch {
    return null;
  }
}
function writeCache(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* 저장소를 쓸 수 없어도 메모리의 미저장 입력은 보존한다. */
  }
}

interface SessionStore {
  snapshot: SessionSnapshot | null;
  booting: boolean;
  bootError: string | null;
  inputVersion: number;
  savedVersion: number;
  saving: boolean;
  saveError: string | null;
  reference: Asset | null;
  bootstrap: () => Promise<void>;
  refresh: () => Promise<void>;
  patchInput: (patch: Partial<DioramaInput>) => void;
  saveInput: () => Promise<void>;
  selectProgram: (program: ProgramId) => Promise<void>;
  acknowledge: (key: AckKey) => Promise<void>;
  updateSnapshot: (patch: Partial<SessionSnapshot>) => void;
  setReference: (asset: Asset | null) => void;
  replaceSession: (sessionId: string) => Promise<void>;
}

let saveFlight: { sid: string; promise: Promise<void> } | null = null;

export const useSessionStore = create<SessionStore>((set, get) => ({
  snapshot: null,
  booting: false,
  bootError: null,
  inputVersion: 0,
  savedVersion: 0,
  saving: false,
  saveError: null,
  reference: null,

  bootstrap: async () => {
    if (get().booting || get().snapshot) return;
    set({ booting: true, bootError: null });
    try {
      let snapshot: SessionSnapshot;
      const existing = getSessionId();
      try {
        if (!existing) throw new ApiError('SESSION_NOT_FOUND', '', 404);
        snapshot = await sessionsApi.getSession(existing);
      } catch (error) {
        if (!(error instanceof ApiError) || error.code !== 'SESSION_NOT_FOUND') throw error;
        const created = await sessionsApi.createSession();
        setSessionId(created.sessionId);
        snapshot = await sessionsApi.getSession(created.sessionId);
      }
      const cached = readCache<{ sid: string; input: DioramaInput }>(DRAFT_KEY);
      const editable = snapshot.state !== 'finalizing' && snapshot.state !== 'done';
      const dirty = editable && cached?.sid === snapshot.sessionId && cached.input != null;
      if (dirty) snapshot = { ...snapshot, input: cached.input };
      else writeCache(DRAFT_KEY, null);
      const asset = readCache<{ sid: string; asset: Asset }>(ASSET_KEY);
      if (asset?.sid !== snapshot.sessionId) writeCache(ASSET_KEY, null);
      set({
        snapshot,
        inputVersion: dirty ? 1 : 0,
        savedVersion: 0,
        reference:
          asset?.sid === snapshot.sessionId &&
          asset.asset?.assetId === snapshot.input.referenceAssetId
            ? asset.asset
            : null,
      });
    } catch (error) {
      set({ bootError: errorMessage(error) });
    } finally {
      set({ booting: false });
    }
  },

  refresh: async () => {
    const sid = getSessionId();
    const version = get().inputVersion;
    if (!sid) return;
    const snapshot = await sessionsApi.getSession(sid);
    if (sid !== getSessionId()) return;
    set((state) => ({
      snapshot:
        (state.inputVersion !== state.savedVersion || state.inputVersion !== version) &&
        state.snapshot?.sessionId === sid
          ? { ...snapshot, input: state.snapshot.input }
          : snapshot,
    }));
  },

  patchInput: (patch) => {
    const state = get();
    if (!state.snapshot || ['finalizing', 'done'].includes(state.snapshot.state)) return;
    const input = { ...state.snapshot.input, ...patch };
    if (JSON.stringify(input) === JSON.stringify(state.snapshot.input)) return;
    writeCache(DRAFT_KEY, { sid: state.snapshot.sessionId, input });
    set({
      snapshot: { ...state.snapshot, input },
      inputVersion: state.inputVersion + 1,
      saveError: null,
    });
  },

  saveInput: () => {
    const sid = get().snapshot?.sessionId;
    if (!sid || get().inputVersion === get().savedVersion) return Promise.resolve();
    if (saveFlight?.sid === sid) return saveFlight.promise;
    // 한 세션의 PUT을 직렬화하고 전송 중 바뀐 입력도 이어서 저장한다.
    const promise = (async () => {
      try {
        while (get().snapshot?.sessionId === sid && get().inputVersion !== get().savedVersion) {
          const { snapshot, inputVersion } = get();
          if (!snapshot) return;
          set({ saving: true, saveError: null });
          await sessionsApi.saveDioramaInput(sid, snapshot.input);
          if (get().snapshot?.sessionId !== sid) return;
          set({ savedVersion: inputVersion });
          if (get().inputVersion === inputVersion) writeCache(DRAFT_KEY, null);
        }
      } catch (error) {
        if (get().snapshot?.sessionId === sid) set({ saveError: errorMessage(error) });
        throw error;
      } finally {
        if (get().snapshot?.sessionId === sid) set({ saving: false });
        if (saveFlight?.sid === sid) saveFlight = null;
      }
    })();
    saveFlight = { sid, promise };
    return promise;
  },

  selectProgram: async (program) => {
    const sid = get().snapshot?.sessionId;
    if (!sid) return;
    await get().saveInput();
    await sessionsApi.selectProgram(sid, program);
    await get().refresh();
  },
  acknowledge: async (key) => {
    const sid = get().snapshot?.sessionId;
    if (!sid) return;
    await sessionsApi.acknowledge(sid, key);
    if (get().snapshot?.sessionId === sid)
      set((state) => ({
        snapshot: state.snapshot
          ? { ...state.snapshot, acknowledged: { ...state.snapshot.acknowledged, [key]: true } }
          : null,
      }));
  },
  updateSnapshot: (patch) =>
    set((state) => ({ snapshot: state.snapshot ? { ...state.snapshot, ...patch } : null })),
  setReference: (asset) => {
    writeCache(ASSET_KEY, asset ? { sid: get().snapshot?.sessionId, asset } : null);
    set({ reference: asset });
  },
  replaceSession: async (sessionId) => {
    setSessionId(sessionId);
    writeCache(DRAFT_KEY, null);
    writeCache(ASSET_KEY, null);
    set({
      snapshot: null,
      reference: null,
      inputVersion: 0,
      savedVersion: 0,
      saveError: null,
      saving: false,
      bootError: null,
    });
    await get().bootstrap();
  },
}));
