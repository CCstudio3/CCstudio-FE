import { client } from './client';
import type {
  AckKey,
  Asset,
  DioramaInput,
  Orientation,
  OrientationResponse,
  ProgramId,
  SessionCreateResponse,
  SessionSnapshot,
} from '@/types/api';

export const createSession = () =>
  client.post<SessionCreateResponse>('/sessions').then((r) => r.data);

export const getSession = (sid: string) =>
  client.get<SessionSnapshot>(`/sessions/${sid}`).then((r) => r.data);

export const selectProgram = (sid: string, program: ProgramId) =>
  client.post<void>(`/sessions/${sid}/program`, { program }).then((r) => r.data);

export const acknowledge = (sid: string, key: AckKey) =>
  client.post<void>(`/sessions/${sid}/acknowledgements`, { key }).then((r) => r.data);

export const uploadAsset = (sid: string, file: File) => {
  const form = new FormData();
  form.append('file', file);
  // 이미지 검수는 서버에서 30초 제한으로 최대 세 번 시도한다.
  return client
    .post<Asset>(`/sessions/${sid}/assets`, form, { timeout: 120000 })
    .then((r) => r.data);
};

export const deleteAsset = (sid: string, assetId: string) =>
  client.delete<void>(`/sessions/${sid}/assets/${assetId}`).then((r) => r.data);

export const saveDioramaInput = (sid: string, input: DioramaInput) =>
  client.put<void>(`/sessions/${sid}/diorama/input`, input).then((r) => r.data);

export const selectOrientation = (sid: string, orientation: Orientation) =>
  client
    .patch<OrientationResponse>(`/sessions/${sid}/diorama/orientation`, { orientation })
    .then((r) => r.data);
