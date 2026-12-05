import { create } from 'zustand';
import { setSessionId, getSessionId, ApiError } from '@/api/client';
import * as sessionsApi from '@/api/sessions';
import type {
  AckKey,
  Asset,
  DioramaInput,
  Orientation,
  ProgramId,
  SessionSnapshot,
} from '@/types/api';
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

/*
  첫 시안 이후 서버 입력의 꾸미기가 비어 돌아올 수 있어,
  시안 생성에 쓴 꾸미기 문장을 세션별로 따로 남겨 잠긴 칸에 보여준다.
*/
const DECORATION_KEY = 'ccstudio.usedDecoration';
export function rememberDecoration(sid: string, decoration: string) {
  if (decoration.trim()) writeCache(DECORATION_KEY, { sid, decoration });
}
export function rememberedDecoration(sid: string): string {
  const cached = readCache<{ sid: string; decoration: string }>(DECORATION_KEY);
  return cached?.sid === sid ? cached.decoration : '';
}

function restoreReference(
  server: SessionSnapshot,
  input: DioramaInput,
  local: Asset | null,
): Asset | null {
  const assetId = input.referenceAssetId;
  if (!assetId) return null;
  if (server.referenceAsset?.assetId === assetId) return server.referenceAsset;
  // 아직 PUT에 반영되지 않은 새 업로드만 로컬 미리보기를 유지한다.
  if (server.input.referenceAssetId !== assetId && local?.assetId === assetId) return local;
  return null;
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
  selectOrientation: (orientation: Orientation) => Promise<void>;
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
      const input = dirty ? { ...snapshot.input, ...cached.input } : snapshot.input;
      if (!dirty) writeCache(DRAFT_KEY, null);
      const asset = readCache<{ sid: string; asset: Asset }>(ASSET_KEY);
      const reference = restoreReference(
        snapshot,
        input,
        asset?.sid === snapshot.sessionId ? asset.asset : null,
      );
      writeCache(ASSET_KEY, reference ? { sid: snapshot.sessionId, asset: reference } : null);
      set({
        snapshot: { ...snapshot, input },
        inputVersion: dirty ? 1 : 0,
        savedVersion: 0,
        reference,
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
    let snapshot: SessionSnapshot;
    try {
      snapshot = await sessionsApi.getSession(sid);
    } catch (error) {
      if (
        sid === getSessionId() &&
        error instanceof ApiError &&
        error.code === 'SESSION_NOT_FOUND'
      ) {
        set({
          snapshot: null,
          reference: null,
          bootError: '세션이 만료되었어요. 다시 시작해주세요.',
        });
      }
      throw error;
    }
    if (sid !== getSessionId()) return;
    set((state) => {
      const input =
        (state.inputVersion !== state.savedVersion || state.inputVersion !== version) &&
        state.snapshot?.sessionId === sid
          ? state.snapshot.input
          : snapshot.input;
      const reference = restoreReference(snapshot, input, state.reference);
      writeCache(ASSET_KEY, reference ? { sid, asset: reference } : null);
      return { snapshot: { ...snapshot, input }, reference };
    });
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
  selectOrientation: async (orientation) => {
    const current = get().snapshot;
    if (
      !current ||
      ['finalizing', 'done'].includes(current.state) ||
      current.input.orientation === orientation
    )
      return;
    const sid = current.sessionId;
    // 이전 방향이 든 PUT을 먼저 끝내 PATCH 결과를 덮어쓰지 않게 한다.
    await get().saveInput();
    if (get().snapshot?.sessionId !== sid) return;
    const result = await sessionsApi.selectOrientation(sid, orientation);
    if (get().snapshot?.sessionId !== sid) return;
    set((state) => {
      if (!state.snapshot) return {};
      const input = { ...state.snapshot.input, orientation: result.orientation };
      const dirty = state.inputVersion !== state.savedVersion;
      const version = state.inputVersion + 1;
      writeCache(DRAFT_KEY, dirty ? { sid, input } : null);
      return {
        snapshot: { ...state.snapshot, input },
        inputVersion: version,
        savedVersion: dirty ? state.savedVersion : version,
      };
    });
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
