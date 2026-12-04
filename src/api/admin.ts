import { client, setAdminToken } from './client';
import type { AdminAuthResponse, AdminGrantRequest, Quotas } from '@/types/api';

/** 비밀번호 비교는 절대 프론트에서 하지 않는다. 서버만 안다. */
export const auth = async (password: string) => {
  const data = await client
    .post<AdminAuthResponse>('/admin/auth', { password })
    .then((r) => r.data);
  setAdminToken(data.adminToken);
  return data;
};

export const grant = (sid: string, body: AdminGrantRequest) =>
  client.post<{ quotas: Quotas }>(`/admin/sessions/${sid}/grants`, body).then((r) => r.data.quotas);

export const resetSession = (sid: string) =>
  client.post<{ sessionId: string }>(`/admin/sessions/${sid}/reset`).then((r) => r.data);
