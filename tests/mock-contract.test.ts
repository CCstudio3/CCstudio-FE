import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { client, setSessionId, setAdminToken } from '@/api/client';
import { mockAdapter } from '@/mocks/adapter';
import { db } from '@/mocks/db';
import * as sessions from '@/api/sessions';
import * as diorama from '@/api/diorama';
import * as catalog from '@/api/catalog';
import { getJob } from '@/api/jobs';
import * as admin from '@/api/admin';
import { AxiosError } from 'axios';

async function request<T>(promise: Promise<T>): Promise<T> {
  // catch를 먼저 붙여 가짜 시계 진행 중의 의도된 HTTP 실패도 처리한다.
  const handled = promise.then(
    (value) => ({ value }),
    (error: unknown) => ({ error }),
  );
  await vi.advanceTimersByTimeAsync(150);
  const result = await handled;
  if ('error' in result) throw result.error;
  return result.value;
}
async function start() {
  const created = await request(sessions.createSession());
  setSessionId(created.sessionId);
  await request(sessions.selectProgram(created.sessionId, 'paper-diorama'));
  await request(sessions.acknowledge(created.sessionId, 'intro'));
  await request(
    sessions.saveDioramaInput(created.sessionId, {
      referenceAssetId: null,
      artStyle: 'ghibli',
      decoration: 'sea & sand <trees>',
      extraRequest: '',
      layerCount: 3,
      orientation: 'landscape',
    }),
  );
  return created.sessionId;
}
beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  setSessionId(null);
  setAdminToken(null);
  Object.assign(db, {
    sessions: {},
    jobs: {},
    assets: {},
    hashes: {},
    blueprintSource: {},
    idempotency: {},
    seq: 0,
  });
  client.defaults.adapter = mockAdapter;
});
afterEach(() => vi.useRealTimers());
describe('backend response contract', () => {
  it('persists direction changes and keeps each blueprint tied to its source draft', async () => {
    const sid = await start();
    expect(await request(sessions.selectOrientation(sid, 'portrait'))).toEqual({
      orientation: 'portrait',
    });
    const created = await request(diorama.createDraft(sid));
    await vi.advanceTimersByTimeAsync(7000);
    await request(getJob(created.jobId!));
    const [portrait] = await request(diorama.listDrafts(sid));
    expect(portrait.orientation).toBe('portrait');
    await request(sessions.selectOrientation(sid, 'landscape'));
    const input = (await request(sessions.getSession(sid))).input;
    await request(sessions.saveDioramaInput(sid, { ...input, artStyle: 'disney' }));
    const landscapeJob = await request(diorama.createDraft(sid));
    await vi.advanceTimersByTimeAsync(7000);
    await request(getJob(landscapeJob.jobId!));
    const drafts = await request(diorama.listDrafts(sid));
    expect(drafts.map((draft) => draft.orientation)).toEqual(['portrait', 'landscape']);
    expect(drafts.map((draft) => draft.artStyle)).toEqual(['ghibli', 'disney']);
    await request(diorama.selectDraft(sid, portrait.draftId));
    const generated = await request(
      diorama.createBlueprint(sid, { acknowledged: true, layerEditText: '' }),
    );
    await vi.advanceTimersByTimeAsync(9000);
    await request(getJob(generated.jobId!));
    const [blueprint] = await request(diorama.listBlueprints(sid));
    expect(decodeURIComponent(blueprint.layers[0].imageUrl)).toContain('#dcebe2');
    expect(blueprint).toMatchObject({ draftId: portrait.draftId, previewUrl: portrait.signedUrl });
    expect(blueprint.layers[0].widthMm).toBeCloseTo(91.5, 2);
    const restored = await request(sessions.getSession(sid));
    expect(restored.input.orientation).toBe('landscape');
    expect(restored.input.artStyle).toBe('disney');
    expect(restored.blueprints[0]).toMatchObject({
      draftId: portrait.draftId,
      previewUrl: portrait.signedUrl,
    });
    await expect(
      request(client.patch(`/sessions/${sid}/diorama/orientation`, { orientation: 'invalid' })),
    ).rejects.toMatchObject({ code: 'INVALID_INPUT' });
  });
  it('returns catalog arrays and key/title/price fields', async () => {
    const programs = await request(catalog.getPrograms());
    expect(programs).toHaveLength(4);
    expect(programs[0]).toMatchObject({
      key: 'paper-diorama',
      title: '종이 디오라마',
      description: '사진 한 장을 입체 종이 디오라마 설계도로 만들어 드립니다.',
      price: 22000,
    });
    const sid = await start();
    await expect(request(sessions.selectProgram(sid, 'my-song'))).rejects.toMatchObject({
      code: 'PROGRAM_NOT_AVAILABLE',
    });
  });
  it('completes draft → layers → final with reuse, idempotency and locking', async () => {
    const sid = await start();
    const created = await request(diorama.createDraft(sid, { includeExtraRequest: false }));
    await vi.advanceTimersByTimeAsync(7000);
    expect((await request(getJob(created.jobId!))).status).toBe('succeeded');
    const reused = await request(diorama.createDraft(sid, { includeExtraRequest: false }));
    expect(reused).toMatchObject({ reused: true, jobId: null, quota: { used: 1 } });
    const drafts = await request(diorama.listDrafts(sid));
    expect(drafts).toHaveLength(1);
    await request(diorama.selectDraft(sid, drafts[0].draftId));
    const url = `/sessions/${sid}/diorama/blueprints`;
    const payload = { targetLayer: null, layerEditText: '', acknowledged: true };
    const config = { headers: { 'Idempotency-Key': 'same-request' } };
    const bp = await request(client.post(url, payload, config));
    const duplicate = await request(client.post(url, payload, config));
    expect(duplicate.data.jobId).toBe(bp.data.jobId);
    await vi.advanceTimersByTimeAsync(9000);
    await request(getJob(bp.data.jobId));
    const blueprints = await request(diorama.listBlueprints(sid));
    expect(blueprints[0]).toMatchObject({
      draftId: drafts[0].draftId,
      previewUrl: drafts[0].signedUrl,
    });
    expect(blueprints[0].layerCount).toBe(3);
    expect(blueprints[0].layers).toHaveLength(3);
    expect(blueprints[0].layers.map((layer) => layer.index)).toEqual([0, 1, 2]);
    expect(blueprints[0].layers.map((layer) => layer.role)).toEqual(['mid', 'mid', 'back']);
    expect(blueprints[0].base).toMatchObject({ index: -1, role: 'base', needsSupport: false });
    expect(blueprints[0].base!.widthMm).toBeCloseTo(162.67, 2);
    expect(blueprints[0].base!.heightMm).toBeCloseTo(69.71, 2);
    expect(blueprints[0].sheetPreviewUrls).toHaveLength(blueprints[0].sheetCount);
    expect(blueprints[0].sheetPreviewUrls![0]).not.toBe(blueprints[0].layers[0].imageUrl);
    expect(blueprints[0].layers[1].imageUrl).toContain('data:image/svg+xml');
    expect(blueprints[0].layers[2]).toMatchObject({
      role: 'back',
      hasWings: true,
      needsSupport: false,
      warnings: [],
    });
    const state = await request(sessions.getSession(sid));
    expect(state.blueprints[0]).not.toHaveProperty('layers');
    const final = await request(diorama.confirmBlueprint(sid, blueprints[0].blueprintId));
    await expect(
      request(diorama.createDraft(sid, { includeExtraRequest: false })),
    ).rejects.toMatchObject({
      code: 'SESSION_LOCKED',
    });
    await vi.advanceTimersByTimeAsync(3000);
    await request(getJob(final.jobId));
    expect(await request(diorama.getFinalMeta(sid))).toMatchObject({ ready: true, sheetCount: 3 });
    const pdf = await request(diorama.downloadFinal(sid));
    expect(pdf.type).toBe('application/pdf');
    expect((await request(sessions.getSession(sid))).activeJobId).toBeNull();
    await expect(request(sessions.selectProgram(sid, 'paper-diorama'))).rejects.toMatchObject({
      code: 'SESSION_LOCKED',
    });
    await expect(request(sessions.selectOrientation(sid, 'portrait'))).rejects.toMatchObject({
      code: 'SESSION_LOCKED',
    });
  });
  it('requires program and intro acknowledgement before a draft, and merges only supplied fields', async () => {
    const { sessionId: sid } = await request(sessions.createSession());
    setSessionId(sid);
    await expect(request(diorama.createDraft(sid, { artStyle: 'ghibli' }))).rejects.toMatchObject({
      code: 'INVALID_INPUT',
    });
    await request(sessions.selectProgram(sid, 'paper-diorama'));
    await expect(request(diorama.createDraft(sid, { artStyle: 'ghibli' }))).rejects.toMatchObject({
      code: 'INVALID_INPUT',
    });
    await request(sessions.acknowledge(sid, 'intro'));
    await request(diorama.createDraft(sid, { artStyle: 'disney', decoration: 'sea' }));
    expect((await request(sessions.getSession(sid))).input).toMatchObject({
      artStyle: 'disney',
      decoration: 'sea',
      extraRequest: '',
      layerCount: 3,
    });
    await vi.advanceTimersByTimeAsync(7000);
    await request(diorama.createDraft(sid, { extraRequest: 'tree', includeExtraRequest: true }));
    expect((await request(sessions.getSession(sid))).input).toMatchObject({
      artStyle: 'disney',
      decoration: 'sea',
      extraRequest: 'tree',
    });
  });
  it('requires acknowledgement, a compatible source for layer edits, and explicit confirmation', async () => {
    const sid = await start();
    await request(diorama.createDraft(sid));
    await vi.advanceTimersByTimeAsync(7000);
    const full = { targetLayer: null, layerEditText: '', acknowledged: false };
    await expect(request(diorama.createBlueprint(sid, full))).rejects.toMatchObject({
      code: 'INVALID_INPUT',
    });
    await expect(
      request(diorama.createBlueprint(sid, { ...full, targetLayer: 0, acknowledged: true })),
    ).rejects.toMatchObject({ code: 'INVALID_INPUT' });
    await request(diorama.createBlueprint(sid, { ...full, acknowledged: true }));
    await vi.advanceTimersByTimeAsync(9000);
    const [blueprint] = await request(diorama.listBlueprints(sid));
    const url = `/sessions/${sid}/diorama/blueprints/${blueprint.blueprintId}/confirm`;
    await expect(request(client.post(url))).rejects.toMatchObject({ code: 'INVALID_INPUT' });
    await expect(request(client.post(url, { confirmed: false }))).rejects.toMatchObject({
      code: 'INVALID_INPUT',
    });
    await request(diorama.createDraft(sid, { decoration: 'another scene' }));
    await vi.advanceTimersByTimeAsync(7000);
    const drafts = await request(diorama.listDrafts(sid));
    await request(diorama.selectDraft(sid, drafts[1].draftId));
    await expect(
      request(diorama.createBlueprint(sid, { ...full, targetLayer: 1 })),
    ).rejects.toMatchObject({ code: 'INVALID_INPUT' });
    expect((await request(sessions.getSession(sid))).quotas.blueprint.used).toBe(1);
  });
  it('requires admin authentication and replaces a reset session', async () => {
    const sid = await start();
    await expect(request(admin.grant(sid, { kind: 'draft', amount: 1 }))).rejects.toMatchObject({
      code: 'ADMIN_UNAUTHORIZED',
    });
    await request(admin.auth('1234'));
    expect((await request(admin.grant(sid, { kind: 'draft', amount: 1 }))).draft.limit).toBe(4);
    const fresh = await request(admin.resetSession(sid));
    setSessionId(fresh.sessionId);
    expect((await request(sessions.getSession(fresh.sessionId))).input.decoration).toBe('');
    expect(db.sessions[sid]).toBeUndefined();
  });
  it('includes the current photo in session restoration and returns null for a missing file', async () => {
    const sid = await start();
    const asset = {
      assetId: 'reference-1',
      signedUrl: '/api/v1/files/photo.png?sig=fresh',
      width: 1600,
      height: 1200,
    };
    db.assets[asset.assetId] = { ...asset, sessionId: sid };
    const before = await request(sessions.getSession(sid));
    await request(
      sessions.saveDioramaInput(sid, { ...before.input, referenceAssetId: asset.assetId }),
    );
    const restored = await request(sessions.getSession(sid));
    expect(restored.referenceAsset).toEqual(asset);
    expect(restored.referenceAsset).not.toHaveProperty('sessionId');
    delete db.assets[asset.assetId];
    const missing = await request(sessions.getSession(sid));
    expect(missing.input.referenceAssetId).toBe(asset.assetId);
    expect(missing.referenceAsset).toBeNull();
  });
  it('preserves a specific upstream failure message instead of replacing it with fixed text', async () => {
    const message = '사진 검수 서비스가 응답하지 않았어요. 다시 시도해주세요.';
    client.defaults.adapter = async (config) => {
      throw new AxiosError('upstream failed', '502', config, null, {
        data: { error: { code: 'UPSTREAM_FAILED', message } },
        status: 502,
        statusText: 'Bad Gateway',
        headers: {},
        config,
      });
    };
    await expect(request(sessions.getSession('any-session'))).rejects.toMatchObject({
      code: 'UPSTREAM_FAILED',
      message,
    });
  });
});
