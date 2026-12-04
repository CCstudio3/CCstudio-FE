import { client } from './client';
import type { DioramaOptions, Notice, Program } from '@/types/api';

export const getPrograms = () => client.get<Program[]>('/catalog/programs').then((r) => r.data);

export const getDioramaOptions = () =>
  client.get<DioramaOptions>('/catalog/diorama/options').then((r) => r.data);

export const getNotices = () => client.get<Notice[]>('/catalog/notices').then((r) => r.data);
