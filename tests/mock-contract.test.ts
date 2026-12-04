import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { client, setSessionId, setAdminToken } from '@/api/client';
import { mockAdapter } from '@/mocks/adapter';
import { db } from '@/mocks/db';
import * as sessions from '@/api/sessions';
import * as diorama from '@/api/diorama';
import * as catalog from '@/api/catalog';
import { getJob } from '@/api/jobs';
import * as admin from '@/api/admin';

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
  await request(
    sessions.saveDioramaInput(created.sessionId, {
      referenceAssetId: null,
      artStyle: 'ghibli',
      decoration: 'sea & sand <trees>',
      extraRequest: '',
      layerCount: 3,
    }),
  );
  return created.sessionId;
}
beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  setSessionId(null);
  setAdminToken(null);
  Object.assign(db, { sessions: {}, jobs: {}, assets: {}, hashes: {}, idempotency: {}, seq: 0 });
  client.defaults.adapter = mockAdapter;
});
afterEach(() => vi.useRealTimers());
describe('backend response contract', () => {
  it('returns catalog arrays and key/title/price fields', async () => {
    const programs = await request(catalog.getPrograms());
    expect(programs).toHaveLength(4);
    expect(programs[0]).toMatchObject({
      key: 'paper-diorama',
      title: '종이 디오라마',
      price: 15000,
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
    expect(blueprints[0].layers[0]).toMatchObject({
      widthMm: 200,
      heightMm: 86,
      needsSupport: false,
    });
    expect(blueprints[0].layers[1].imageUrl).toContain('data:image/svg+xml');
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
});
