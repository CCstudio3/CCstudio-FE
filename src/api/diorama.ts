import { client, withIdempotencyKey } from './client';
import type {
  Blueprint,
  BlueprintCreateRequest,
  BlueprintCreateResponse,
  BlueprintConfirmResponse,
  Draft,
  DraftCreateRequest,
  DraftCreateResponse,
  FinalMeta,
} from '@/types/api';

export const createDraft = (sid: string, body: DraftCreateRequest = {}) =>
  client
    .post<DraftCreateResponse>(`/sessions/${sid}/diorama/drafts`, body, withIdempotencyKey())
    .then((r) => r.data);

export const listDrafts = (sid: string) =>
  client.get<Draft[]>(`/sessions/${sid}/diorama/drafts`).then((r) => r.data);

export const selectDraft = (sid: string, draftId: string) =>
  client.post<void>(`/sessions/${sid}/diorama/drafts/${draftId}/select`).then((r) => r.data);

export const createBlueprint = (sid: string, body: BlueprintCreateRequest) =>
  client
    .post<BlueprintCreateResponse>(
      `/sessions/${sid}/diorama/blueprints`,
      body,
      withIdempotencyKey(),
    )
    .then((r) => r.data);

export const listBlueprints = (sid: string) =>
  client.get<Blueprint[]>(`/sessions/${sid}/diorama/blueprints`).then((r) => r.data);

export const confirmBlueprint = (sid: string, blueprintId: string) =>
  client
    .post<BlueprintConfirmResponse>(
      `/sessions/${sid}/diorama/blueprints/${blueprintId}/confirm`,
      { confirmed: true },
      withIdempotencyKey(),
    )
    .then((r) => r.data);

export const getFinalMeta = (sid: string) =>
  client.get<FinalMeta>(`/sessions/${sid}/diorama/final`).then((r) => r.data);

// 다운로드도 X-Session-Id 헤더가 필요하므로 일반 링크 대신 같은 클라이언트를 쓴다.
export const downloadFinal = (sid: string) =>
  client
    .get<Blob>(`/sessions/${sid}/diorama/final/download`, { responseType: 'blob' })
    .then((r) => r.data);
