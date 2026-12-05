import type { components } from './generated-api';
import type { ErrorCode } from './errorCodes';

type Schema = components['schemas'];
// 백엔드의 str/int 중 UI에서 선택 가능한 값만 좁힌다.
export type ProgramId = 'paper-diorama' | 'paper-doll' | 'my-song' | 'my-video';
export type ArtStyle = 'ghibli' | 'disney' | 'realistic';
export type LayerCount = Schema['DioramaInputSchema']['layerCount'];
export type Orientation = Schema['OrientationRequest']['orientation'];
export type OrientationResponse = Schema['OrientationRequest'];
export type SessionState = Schema['SessionState']['state'];
export type JobStatus = Schema['JobStatus']['status'];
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
export type BlueprintPart = Omit<Schema['LayerSpec'], 'role' | 'needsSupport'> & {
  role: 'base' | 'mid' | 'back';
  needsSupport: boolean;
};
export type BlueprintLayer = BlueprintPart & { role: 'mid' | 'back' };
export type BlueprintBase = BlueprintPart & { role: 'base' };
export type Blueprint = Omit<Schema['BlueprintResult'], 'layers' | 'base'> & {
  layers: BlueprintLayer[];
  base?: BlueprintBase | null;
};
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
// 백엔드는 전달한 입력 필드만 현재 입력에 반영하므로 전부 선택 항목이다.
export type DraftCreateRequest = Partial<Schema['DraftCreateRequest']>;
export type DraftCreateResponse = Omit<Schema['DraftCreateResponse'], 'draft'> & {
  draft?: Draft | null;
};
export type BlueprintCreateResponse = Schema['BlueprintCreateResponse'];
export type BlueprintConfirmResponse = Schema['BlueprintConfirmResponse'];
export type BlueprintCreateRequest = Schema['BlueprintCreateRequest'];
export type FinalMeta = Schema['FinalMeta'];
export type AdminAuthResponse = Schema['AdminAuthResponse'];
export type AdminGrantRequest = Omit<Schema['GrantRequest'], 'kind'> & { kind: QuotaKind };
