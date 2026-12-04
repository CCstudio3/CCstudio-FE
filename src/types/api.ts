import type { components } from './generated-api';
import type { ErrorCode } from './errorCodes';

type Schema = components['schemas'];
// 백엔드의 str/int 중 UI에서 선택 가능한 값만 좁힌다.
export type ProgramId = 'paper-diorama' | 'paper-doll' | 'my-song' | 'my-video';
export type ArtStyle = 'ghibli' | 'disney' | 'realistic';
export type LayerCount = 3 | 4 | 5;
export type SessionState = 'created' | 'drafting' | 'blueprinting' | 'finalizing' | 'done';
export type JobStatus = 'queued' | 'running' | 'succeeded' | 'failed';
export type JobKind = 'draft' | 'blueprint' | 'final';
export type QuotaKind = 'draft' | 'blueprint';
export type AckKey = 'intro' | 'beforeBlueprint';
export type Quota = Schema['Quota'];
export type Quotas = Schema['Quotas'];
export type Acknowledged = Record<AckKey, boolean>;
export type Program = Omit<Schema['ProgramItem'], 'key'> & { key: ProgramId };
export type ArtStyleOption = Omit<Schema['ArtStyleItem'], 'key'> & { key: ArtStyle };
export type DioramaOptions = { artStyles: ArtStyleOption[]; layerCounts: LayerCount[] };
export type Notice = Omit<Schema['Notice'], 'key'> & { key: AckKey };
export type DioramaInput = Required<
  Omit<Schema['DioramaInputSchema'], 'artStyle' | 'layerCount'>
> & {
  artStyle: ArtStyle | null;
  layerCount: LayerCount;
};
export type Asset = Schema['AssetUploadResponse'];
export type Draft = Omit<Schema['DraftItem'], 'selected'> & { selected: boolean };
export type BlueprintLayer = Omit<Schema['LayerSpec'], 'role' | 'needsSupport'> & {
  role: 'base' | 'mid' | 'back';
  needsSupport: boolean;
};
export type Blueprint = Omit<Schema['BlueprintResult'], 'layers'> & { layers: BlueprintLayer[] };
export type SessionSnapshot = Omit<
  Schema['SessionState'],
  'program' | 'state' | 'input' | 'acknowledged' | 'drafts'
> & {
  program: ProgramId | null;
  state: SessionState;
  input: DioramaInput;
  acknowledged: Acknowledged;
  drafts: Draft[];
};
export type SessionCreateResponse = Schema['SessionCreateResponse'];
export type Job<TResult = unknown> = Omit<Schema['JobStatus'], 'status' | 'result' | 'error'> & {
  status: JobStatus;
  result: TResult | null;
  error: { code: ErrorCode; message: string } | null;
};
export type DraftCreateRequest = Schema['DraftCreateRequest'];
export type DraftCreateResponse = Omit<Schema['DraftCreateResponse'], 'draft'> & {
  draft?: Draft | null;
};
// 이 응답은 백엔드가 dict로 반환해 OpenAPI에 응답 모델이 없다.
export interface BlueprintCreateResponse {
  jobId: string | null;
  blueprintNo: number;
  reused: boolean;
  quota: Quota;
}
export type BlueprintCreateRequest = Schema['BlueprintCreateRequest'];
export type FinalMeta = Schema['FinalMeta'];
export type AdminAuthResponse = Schema['AdminAuthResponse'];
export type AdminGrantRequest = Omit<Schema['GrantRequest'], 'kind'> & { kind: QuotaKind };
