import { client } from './client';
import type { Job } from '@/types/api';

export const getJob = <TResult = unknown>(jobId: string, signal?: AbortSignal) =>
  client.get<Job<TResult>>(`/jobs/${jobId}`, { signal }).then((r) => r.data);
