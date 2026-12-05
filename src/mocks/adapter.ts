import {
  AxiosError,
  type AxiosAdapter,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios';
import type { ErrorCode } from '@/types/errorCodes';
import type {
  BlueprintCreateRequest,
  DioramaInput,
  DraftCreateRequest,
  OrientationResponse,
} from '@/types/api';
import {
  ART_STYLES,
  NOTICES,
  PROGRAMS,
  createJob,
  createSessionRecord,
  db,
  nextId,
  persistDb,
  publicJob,
  tickJob,
  type MockSession,
} from './db';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
function respond(config: InternalAxiosRequestConfig, status: number, data: unknown): AxiosResponse {
  return {
    data: data instanceof Blob ? data : structuredClone(data),
    status,
    statusText: 'OK',
    headers: {},
    config,
    request: null,
  };
}
class MockFail extends Error {
  constructor(
    readonly code: ErrorCode,
    readonly status: number,
    message = '',
  ) {
    super(message);
  }
}
const body = <T>(c: InternalAxiosRequestConfig): T =>
  (typeof c.data === 'string' ? JSON.parse(c.data) : (c.data ?? {})) as T;
const session = (id: string) => {
  const s = db.sessions[id];
  if (!s || Date.parse(s.expiresAt) < Date.now()) throw new MockFail('SESSION_NOT_FOUND', 404);
  return s;
};
function editable(s: MockSession) {
  if (s.state === 'done' || s.state === 'finalizing') throw new MockFail('SESSION_LOCKED', 409);
}
function idle(s: MockSession) {
  editable(s);
  if (s.activeJobId) throw new MockFail('JOB_IN_PROGRESS', 409);
}
function snapshot(s: MockSession) {
  const asset = s.input.referenceAssetId ? db.assets[s.input.referenceAssetId] : null;
  return {
    ...s,
    referenceAsset:
      asset?.sessionId === s.sessionId
        ? {
            assetId: asset.assetId,
            signedUrl: asset.signedUrl,
            width: asset.width,
            height: asset.height,
          }
        : null,
    blueprints: s.blueprints.map(({ blueprintId, draftId, no, previewUrl, sheetCount }) => ({
      blueprintId,
      draftId,
      no,
      previewUrl,
      sheetCount,
    })),
  };
}
function readFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new MockFail('INVALID_INPUT', 400));
    reader.readAsDataURL(file);
  });
}
async function imageDimensions(file: File) {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      const dimensions = { width: bitmap.width, height: bitmap.height };
      bitmap.close();
      return dimensions;
    } catch {
      /* 테스트 환경에서 이미지 디코딩을 지원하지 않으면 예시 치수를 쓴다. */
    }
  }
  return { width: 2048, height: 1365 };
}
function mockPdf(): Blob {
  const stream = 'BT /F1 18 Tf 50 770 Td (CCstudio mock PDF - preview only) Tj ET';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((obj, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${obj}\nendobj\n`;
  });
  const start = pdf.length;
  pdf += `xref\n0 6\n0000000000 65535 f \n${offsets
    .slice(1)
    .map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`)
    .join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`;
  return new Blob([pdf], { type: 'application/pdf' });
}
type Handler = (c: InternalAxiosRequestConfig, params: string[]) => unknown | Promise<unknown>;
const routes: Array<[string, RegExp, number, Handler]> = [
  ['GET', /^\/catalog\/programs$/, 200, () => PROGRAMS],
  [
    'GET',
    /^\/catalog\/diorama\/options$/,
    200,
    () => ({ artStyles: ART_STYLES, layerCounts: [3, 4, 5] }),
  ],
  ['GET', /^\/catalog\/notices$/, 200, () => NOTICES],
  [
    'POST',
    /^\/sessions$/,
    201,
    () => {
      const s = createSessionRecord();
      return {
        sessionId: s.sessionId,
        expiresAt: s.expiresAt,
        quotas: s.quotas,
        acknowledged: s.acknowledged,
      };
    },
  ],
  ['GET', /^\/sessions\/([^/]+)$/, 200, (_c, [sid]) => snapshot(session(sid))],
  [
    'POST',
    /^\/sessions\/([^/]+)\/program$/,
    204,
    (c, [sid]) => {
      const program = body<{ program: string }>(c).program;
      if (!PROGRAMS.some((item) => item.key === program)) throw new MockFail('INVALID_INPUT', 400);
      if (program !== 'paper-diorama') throw new MockFail('PROGRAM_NOT_AVAILABLE', 501);
      const s = session(sid);
      editable(s);
      s.program = program;
      return null;
    },
  ],
  [
    'POST',
    /^\/sessions\/([^/]+)\/acknowledgements$/,
    204,
    (c, [sid]) => {
      const { key } = body<{ key: 'intro' | 'beforeBlueprint' }>(c);
      if (key !== 'intro' && key !== 'beforeBlueprint') throw new MockFail('INVALID_INPUT', 400);
      session(sid).acknowledged[key] = true;
      return null;
    },
  ],
  [
    'POST',
    /^\/sessions\/([^/]+)\/assets$/,
    201,
    async (c, [sid]) => {
      editable(session(sid));
      const file = (c.data as FormData).get('file');
      if (
        !(file instanceof File) ||
        !['image/jpeg', 'image/png'].includes(file.type) ||
        !file.size ||
        file.size > 20 * 1024 * 1024
      )
        throw new MockFail('INVALID_INPUT', 400);
      const asset = {
        assetId: nextId('ast'),
        signedUrl: await readFile(file),
        ...(await imageDimensions(file)),
      };
      db.assets[asset.assetId] = { ...asset, sessionId: sid };
      return asset;
    },
  ],
  [
    'DELETE',
    /^\/sessions\/([^/]+)\/assets\/([^/]+)$/,
    204,
    (_c, [sid, id]) => {
      const s = session(sid);
      editable(s);
      if (db.assets[id]?.sessionId !== sid) throw new MockFail('SESSION_NOT_FOUND', 404);
      delete db.assets[id];
      if (s.input.referenceAssetId === id) s.input.referenceAssetId = null;
      return null;
    },
  ],
  [
    'PUT',
    /^\/sessions\/([^/]+)\/diorama\/input$/,
    204,
    (c, [sid]) => {
      const s = session(sid);
      editable(s);
      const input = body<DioramaInput>(c);
      if (
        (input.artStyle !== null && !ART_STYLES.some((style) => style.key === input.artStyle)) ||
        ![3, 4, 5].includes(input.layerCount) ||
        !['landscape', 'portrait'].includes(input.orientation) ||
        input.decoration.length > 300 ||
        input.extraRequest.length > 300
      )
        throw new MockFail('INVALID_INPUT', 400);
      s.input = input;
      return null;
    },
  ],
  [
    'PATCH',
    /^\/sessions\/([^/]+)\/diorama\/orientation$/,
    200,
    (c, [sid]) => {
      const s = session(sid);
      editable(s);
      const { orientation } = body<OrientationResponse>(c);
      if (!['landscape', 'portrait'].includes(orientation))
        throw new MockFail('INVALID_INPUT', 400);
      s.input.orientation = orientation;
      return { orientation };
    },
  ],
  [
    'POST',
    /^\/sessions\/([^/]+)\/diorama\/drafts$/,
    202,
    (c, [sid]) => {
      const s = session(sid);
      idle(s);
      if (!s.program) throw new MockFail('INVALID_INPUT', 400, '프로그램을 먼저 선택해주세요.');
      if (!s.acknowledged.intro)
        throw new MockFail('INVALID_INPUT', 400, '시작 전 안내를 확인해주세요.');
      const { includeExtraRequest: include, baseDraftId, ...patch } = body<DraftCreateRequest>(c);
      // 백엔드와 동일하게 전달한 입력 필드만 현재 입력에 반영한 뒤 생성한다.
      const merged = { ...s.input, ...patch } as DioramaInput;
      if (
        (merged.artStyle !== null && !ART_STYLES.some((style) => style.key === merged.artStyle)) ||
        ![3, 4, 5].includes(merged.layerCount) ||
        !['landscape', 'portrait'].includes(merged.orientation) ||
        merged.decoration.length > 300 ||
        merged.extraRequest.length > 300
      )
        throw new MockFail('INVALID_INPUT', 400);
      s.input = merged;
      if (!s.input.artStyle) throw new MockFail('INVALID_INPUT', 400);
      if (baseDraftId && !(include && s.input.extraRequest.trim()))
        throw new MockFail('INVALID_INPUT', 400, '수정할 내용을 추가 요청에 입력해주세요.');
      const source =
        include && s.input.extraRequest.trim()
          ? s.drafts.find((draft) => (baseDraftId ? draft.draftId === baseDraftId : draft.selected))
          : undefined;
      if (baseDraftId && !source)
        throw new MockFail('INVALID_INPUT', 400, '수정할 시안을 찾을 수 없습니다.');
      if (
        source &&
        (source.orientation !== s.input.orientation ||
          (source.artStyle != null && source.artStyle !== s.input.artStyle))
      ) {
        throw new MockFail(
          'INVALID_INPUT',
          400,
          '사진·그림체·방향·꾸미기·레이어 수가 다른 시안은 새로 생성해주세요.',
        );
      }
      const hash = JSON.stringify([
        'draft',
        sid,
        { ...s.input, extraRequest: include ? s.input.extraRequest : '' },
        source?.draftId ?? null,
      ]);
      const existing = s.drafts.find((draft) => draft.draftId === db.hashes[hash]);
      if (existing) {
        if (source)
          s.drafts.forEach((draft) => {
            draft.selected = draft.draftId === existing.draftId;
          });
        return {
          jobId: null,
          draftNo: existing.no,
          reused: true,
          quota: s.quotas.draft,
          draft: existing,
        };
      }
      if (s.quotas.draft.used >= s.quotas.draft.limit) throw new MockFail('QUOTA_EXCEEDED', 409);
      s.quotas.draft.used++;
      const job = createJob(s, 'draft', hash);
      job.baseDraftId = source?.draftId;
      return {
        jobId: job.jobId,
        draftNo: s.drafts.length + 1,
        reused: false,
        quota: s.quotas.draft,
      };
    },
  ],
  ['GET', /^\/sessions\/([^/]+)\/diorama\/drafts$/, 200, (_c, [sid]) => session(sid).drafts],
  [
    'POST',
    /^\/sessions\/([^/]+)\/diorama\/drafts\/([^/]+)\/select$/,
    204,
    (_c, [sid, id]) => {
      const s = session(sid);
      editable(s);
      if (!s.drafts.some((d) => d.draftId === id)) throw new MockFail('SESSION_NOT_FOUND', 404);
      s.drafts.forEach((draft) => {
        draft.selected = draft.draftId === id;
      });
      return null;
    },
  ],
  [
    'POST',
    /^\/sessions\/([^/]+)\/diorama\/blueprints$/,
    202,
    (c, [sid]) => {
      const s = session(sid);
      idle(s);
      const selected = s.drafts.find((d) => d.selected);
      const request = body<BlueprintCreateRequest>(c);
      const target = request.targetLayer ?? null;
      if (
        !selected ||
        (target !== null &&
          (!Number.isInteger(target) || target < 0 || target >= s.input.layerCount)) ||
        (request.layerEditText?.length ?? 0) > 300
      )
        throw new MockFail('INVALID_INPUT', 400);
      // acknowledged: true 를 보내거나, 저장된 beforeBlueprint 확인 기록이 있어야 한다.
      if (request.acknowledged !== true && !s.acknowledged.beforeBlueprint)
        throw new MockFail('INVALID_INPUT', 400, '설계도 안내를 확인해주세요.');
      // 부분 수정은 같은 시안·레이어 수의 최신 설계도를 복사한다.
      const previous = [...s.blueprints]
        .reverse()
        .find(
          (bp) =>
            db.blueprintSource[bp.blueprintId] === `${selected.draftId}:${s.input.layerCount}`,
        );
      if (target !== null && !previous)
        throw new MockFail('INVALID_INPUT', 400, '부분 수정할 설계도가 없습니다.');
      const hash = JSON.stringify([
        'blueprint',
        sid,
        selected.draftId,
        s.input.layerCount,
        target,
        request.layerEditText ?? '',
        target === null ? null : previous?.layers.filter((layer) => layer.index !== target),
      ]);
      const existing = s.blueprints.find((bp) => bp.blueprintId === db.hashes[hash]);
      if (existing)
        return { jobId: null, blueprintNo: existing.no, reused: true, quota: s.quotas.blueprint };
      if (s.quotas.blueprint.used >= s.quotas.blueprint.limit)
        throw new MockFail('QUOTA_EXCEEDED', 409);
      s.quotas.blueprint.used++;
      s.state = 'blueprinting';
      const job = createJob(s, 'blueprint', hash, target, request.layerEditText ?? '');
      job.sourceBlueprintId = previous?.blueprintId;
      return {
        jobId: job.jobId,
        blueprintNo: s.blueprints.length + 1,
        reused: false,
        quota: s.quotas.blueprint,
      };
    },
  ],
  [
    'GET',
    /^\/sessions\/([^/]+)\/diorama\/blueprints$/,
    200,
    (_c, [sid]) => session(sid).blueprints,
  ],
  [
    'POST',
    /^\/sessions\/([^/]+)\/diorama\/blueprints\/([^/]+)\/confirm$/,
    202,
    (c, [sid, id]) => {
      const s = session(sid);
      idle(s);
      if (body<{ confirmed?: boolean }>(c).confirmed !== true)
        throw new MockFail('INVALID_INPUT', 400, '확정을 명시해야 합니다.');
      if (!s.blueprints.some((bp) => bp.blueprintId === id)) throw new MockFail('NOT_FOUND', 404);
      s.state = 'finalizing';
      return { jobId: createJob(s, 'final', '', null, '', id).jobId, blueprintId: id };
    },
  ],
  [
    'GET',
    /^\/sessions\/([^/]+)\/diorama\/final$/,
    200,
    (_c, [sid]) => {
      session(sid);
      const job = Object.values(db.jobs).find(
        (item) => item.sessionId === sid && item.kind === 'final' && item.status === 'succeeded',
      );
      return (
        job?.result ?? {
          ready: false,
          fileName: null,
          sheetCount: null,
          sizeBytes: null,
          savedPath: null,
          downloadUrl: null,
        }
      );
    },
  ],
  [
    'GET',
    /^\/sessions\/([^/]+)\/diorama\/final\/download$/,
    200,
    (_c, [sid]) => {
      if (session(sid).state !== 'done') throw new MockFail('SESSION_NOT_FOUND', 404);
      return mockPdf();
    },
  ],
  [
    'GET',
    /^\/jobs\/([^/]+)$/,
    200,
    (c, [id]) => {
      const job = db.jobs[id];
      if (!job || job.sessionId !== c.headers.get('X-Session-Id'))
        throw new MockFail('SESSION_NOT_FOUND', 404);
      return publicJob(job);
    },
  ],
  [
    'POST',
    /^\/admin\/auth$/,
    200,
    (c) => {
      if (body<{ password: string }>(c).password !== '1234')
        throw new MockFail('ADMIN_UNAUTHORIZED', 401);
      const token = nextId('adm');
      db.idempotency[token] = { expires: Date.now() + 600000, data: null };
      return { adminToken: token, expiresIn: 600 };
    },
  ],
  [
    'POST',
    /^\/admin\/sessions\/([^/]+)\/grants$/,
    200,
    (c, [sid]) => {
      const payload = body<
        | { kind: 'draft' | 'blueprint'; amount?: number }
        | Array<{ kind: 'draft' | 'blueprint'; amount?: number }>
      >(c);
      const items = Array.isArray(payload) ? payload : [payload];
      const invalid = items.some(
        ({ kind, amount = 1 }) =>
          !['draft', 'blueprint'].includes(kind) || !Number.isInteger(amount) || amount < 1,
      );
      // 한 항목이라도 잘못되면 전체를 적용하지 않는다.
      if (!items.length || invalid) throw new MockFail('INVALID_INPUT', 400);
      const s = session(sid);
      for (const { kind, amount = 1 } of items) s.quotas[kind].limit += amount;
      return { quotas: s.quotas };
    },
  ],
  [
    'POST',
    /^\/admin\/sessions\/([^/]+)\/reset$/,
    200,
    (_c, [sid]) => {
      session(sid);
      delete db.sessions[sid];
      for (const [id, asset] of Object.entries(db.assets))
        if (asset.sessionId === sid) delete db.assets[id];
      for (const [id, job] of Object.entries(db.jobs))
        if (job.sessionId === sid) delete db.jobs[id];
      for (const hash of Object.keys(db.hashes)) if (hash.includes(sid)) delete db.hashes[hash];
      return { sessionId: createSessionRecord().sessionId };
    },
  ],
];

export const mockAdapter: AxiosAdapter = async (config) => {
  await sleep(100);
  const method = (config.method ?? 'get').toUpperCase();
  const url = (config.url ?? '').split('?')[0];
  try {
    Object.values(db.jobs).forEach(tickJob);
    const pathSid = /^\/(?:admin\/)?sessions\/([^/]+)/.exec(url)?.[1];
    if (pathSid && pathSid !== config.headers.get('X-Session-Id'))
      throw new MockFail('SESSION_NOT_FOUND', 404);
    if (url.startsWith('/admin/') && url !== '/admin/auth') {
      const token = String(config.headers.get('Authorization') ?? '').replace(/^Bearer /, '');
      if (
        !token.startsWith('adm_') ||
        !db.idempotency[token] ||
        db.idempotency[token].expires < Date.now()
      )
        throw new MockFail('ADMIN_UNAUTHORIZED', 401);
    }
    const idempotency = config.headers.get('Idempotency-Key');
    const cacheKey = idempotency ? `${method}:${url}:${String(idempotency)}` : null;
    const cached = cacheKey ? db.idempotency[cacheKey] : null;
    if (cached && cached.expires > Date.now()) return respond(config, 202, cached.data);
    for (const [routeMethod, pattern, status, handler] of routes) {
      if (method !== routeMethod) continue;
      const match = pattern.exec(url);
      if (!match) continue;
      const data = await handler(config, match.slice(1));
      if (cacheKey)
        db.idempotency[cacheKey] = { expires: Date.now() + 600000, data: structuredClone(data) };
      persistDb();
      return respond(config, status, data);
    }
    throw new MockFail('UNKNOWN', 404, `목 어댑터에 ${method} ${url} 라우트가 없습니다.`);
  } catch (error) {
    if (!(error instanceof MockFail)) throw error;
    const response = respond(config, error.status, {
      error: { code: error.code, message: error.message },
    });
    throw new AxiosError('Mock error', String(error.status), config, null, response);
  }
};
