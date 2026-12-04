import type {
  Asset,
  Blueprint,
  DioramaInput,
  Draft,
  Job,
  JobKind,
  Notice,
  Program,
  SessionSnapshot,
} from '@/types/api';
import { placeholderImage, STYLE_SWATCH } from './placeholder';

export interface MockSession extends Omit<SessionSnapshot, 'blueprints'> {
  blueprints: Blueprint[];
  expiresAt: string;
}
export interface MockJob extends Job {
  kind: JobKind;
  sessionId: string;
  startedAt: number;
  durationMs: number;
  input: DioramaInput;
  hash: string;
  targetLayer: number | null;
  editText: string;
  blueprintId?: string;
}
interface MockDb {
  sessions: Record<string, MockSession>;
  jobs: Record<string, MockJob>;
  assets: Record<string, Asset & { sessionId: string }>;
  hashes: Record<string, string>;
  idempotency: Record<string, { expires: number; data: unknown }>;
  seq: number;
}
const DB_KEY = 'ccstudio.mock.v2';
const empty = (): MockDb => ({
  sessions: {},
  jobs: {},
  assets: {},
  hashes: {},
  idempotency: {},
  seq: 0,
});
function load(): MockDb {
  try {
    return JSON.parse(localStorage.getItem(DB_KEY) ?? 'null') ?? empty();
  } catch {
    return empty();
  }
}
export const db = load();
export function persistDb() {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
  } catch {
    // 오래된 DB를 복원해 변경이 사라진 것처럼 보이지 않게 한다.
    try {
      localStorage.removeItem(DB_KEY);
    } catch {
      /* 저장소 접근 제한 */
    }
  }
}
export const nextId = (prefix: string) => `${prefix}_${(++db.seq).toString().padStart(3, '0')}`;
export const PROGRAMS: Program[] = [
  { key: 'paper-diorama', title: '종이 디오라마', price: 15000, available: true },
  { key: 'paper-doll', title: '종이 인형', price: 12000, available: false },
  { key: 'my-song', title: '나만의 노래', price: 18000, available: false },
  { key: 'my-video', title: '나만의 영상', price: 20000, available: false },
];
export const NOTICES: Notice[] = [
  {
    key: 'intro',
    title: '시작하기 전에 확인해주세요',
    body: '업로드하신 사진은 작업이 끝난 뒤 24시간 안에 자동으로 삭제됩니다. 시안과 설계도는 7일간 보관됩니다.\n\n임시 최종본과 설계도는 각각 3번까지 만들 수 있어요.',
  },
  {
    key: 'beforeBlueprint',
    title: '최종 설계도를 만들기 전에',
    body: '현재 보고 있는 시안을 기준으로 레이어를 분리합니다. 왼쪽에서 레이어를 고르면 그 레이어만 수정할 수 있어요.\n\n설계도를 확정하면 앞 단계로 돌아갈 수 없어요.',
  },
];
export const ART_STYLES = (['ghibli', 'disney', 'realistic'] as const).map((key, index) => ({
  key,
  title: ['지브리풍', '디즈니풍', '실사풍'][index],
  thumbUrl: placeholderImage({
    label: ['지브리풍', '디즈니풍', '실사풍'][index],
    bg: STYLE_SWATCH[key],
    width: 320,
    height: 240,
  }),
}));

export function createSessionRecord(): MockSession {
  const s: MockSession = {
    sessionId: nextId('sess'),
    program: null,
    state: 'created',
    quotas: { draft: { used: 0, limit: 3 }, blueprint: { used: 0, limit: 3 } },
    acknowledged: { intro: false, beforeBlueprint: false },
    input: {
      referenceAssetId: null,
      artStyle: null,
      decoration: '',
      extraRequest: '',
      layerCount: 3,
    },
    drafts: [],
    blueprints: [],
    activeJobId: null,
    expiresAt: new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString(),
  };
  db.sessions[s.sessionId] = s;
  return s;
}
const DURATION: Record<JobKind, number> = { draft: 7000, blueprint: 9000, final: 3000 };
export function createJob(
  s: MockSession,
  kind: JobKind,
  hash = '',
  targetLayer: number | null = null,
  editText = '',
  blueprintId?: string,
): MockJob {
  const job: MockJob = {
    jobId: nextId('job'),
    kind,
    status: 'queued',
    progress: 0,
    queuePosition: 0,
    result: null,
    error: null,
    sessionId: s.sessionId,
    startedAt: Date.now(),
    durationMs: DURATION[kind],
    input: structuredClone(s.input),
    hash,
    targetLayer,
    editText,
    blueprintId,
  };
  db.jobs[job.jobId] = job;
  s.activeJobId = job.jobId;
  return job;
}

export function tickJob(job: MockJob) {
  if (job.status === 'succeeded' || job.status === 'failed') return;
  const s = db.sessions[job.sessionId];
  if (!s) return;
  const ratio = Math.min(1, (Date.now() - job.startedAt) / job.durationMs);
  if (ratio < 1) {
    job.status = ratio < 0.1 ? 'queued' : 'running';
    job.progress = Math.floor(ratio * 99);
    return;
  }
  job.status = 'succeeded';
  job.progress = 100;
  s.activeJobId = null;
  if (job.kind === 'draft') {
    const no = s.drafts.length + 1;
    const draft: Draft = {
      draftId: nextId('drf'),
      no,
      signedUrl: placeholderImage({
        label: `시안 ${no}`,
        sub: job.input.decoration || '꾸미기 입력 없음',
        bg: STYLE_SWATCH[job.input.artStyle ?? 'ghibli'],
      }),
      thumbUrl: placeholderImage({
        label: `${no}`,
        bg: STYLE_SWATCH[job.input.artStyle ?? 'ghibli'],
        width: 200,
        height: 140,
      }),
      selected: no === 1,
    };
    s.drafts.push(draft);
    job.result = draft;
    db.hashes[job.hash] = draft.draftId;
  } else if (job.kind === 'blueprint') {
    const no = s.blueprints.length + 1;
    const previous = s.blueprints.at(-1);
    const layers = Array.from({ length: job.input.layerCount }, (_, index) => {
      const old = previous?.layers[index];
      if (old && job.targetLayer !== null && index !== job.targetLayer) return structuredClone(old);
      const role =
        index === 0
          ? ('base' as const)
          : index === job.input.layerCount - 1
            ? ('back' as const)
            : ('mid' as const);
      return {
        index,
        role,
        widthMm: 200,
        heightMm: role === 'base' ? 86 : 148,
        needsSupport: role !== 'base',
        imageUrl: placeholderImage({
          label: `${index + 1}번 레이어`,
          sub: job.editText || `설계도 ${no}`,
          bg: STYLE_SWATCH[job.input.artStyle ?? 'ghibli'],
        }),
      };
    });
    const bp: Blueprint = {
      blueprintId: nextId('bp'),
      no,
      layerCount: layers.length,
      previewUrl: placeholderImage({
        label: `설계도 ${no}`,
        sub: `${layers.length}단 구성`,
        bg: '#f1ecf7',
      }),
      layers,
      supports: layers.length + 2,
      sheetCount: layers.length >= 5 ? 4 : 3,
    };
    s.blueprints.push(bp);
    s.state = 'blueprinting';
    job.result = bp;
    db.hashes[job.hash] = bp.blueprintId;
  } else {
    s.state = 'done';
    job.result = {
      ready: true,
      fileName: `ccstudio_diorama_${s.sessionId}.pdf`,
      sheetCount: s.blueprints.find((bp) => bp.blueprintId === job.blueprintId)?.sheetCount ?? 3,
      sizeBytes: 600,
      savedPath: `C:\\Users\\ccstudio\\Desktop\\CCstudio\\${s.sessionId}.pdf`,
      downloadUrl: `/api/v1/sessions/${s.sessionId}/diorama/final/download`,
    };
  }
}
export function publicJob(job: MockJob): Job {
  return {
    jobId: job.jobId,
    status: job.status,
    progress: job.progress,
    queuePosition: job.queuePosition,
    result: job.result,
    error: job.error,
  };
}
