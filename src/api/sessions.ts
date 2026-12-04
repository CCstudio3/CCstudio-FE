import { client } from './client';
import type {
  AckKey,
  Asset,
  DioramaInput,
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
  return client.post<Asset>(`/sessions/${sid}/assets`, form).then((r) => r.data);
};

export const deleteAsset = (sid: string, assetId: string) =>
  client.delete<void>(`/sessions/${sid}/assets/${assetId}`).then((r) => r.data);

export const saveDioramaInput = (sid: string, input: DioramaInput) =>
  client.put<void>(`/sessions/${sid}/diorama/input`, input).then((r) => r.data);
