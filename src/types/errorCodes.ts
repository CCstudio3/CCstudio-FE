/*
  백엔드 ErrorCode enum이 원본이다.
  generated-api.ts 의 ErrorCode 와 같은 목록을 유지한다.
  문구는 서버 message 가 비었을 때만 쓴다.
*/
export const ERROR_CODES = [
  'SESSION_NOT_FOUND',
  'PROGRAM_NOT_AVAILABLE',
  'QUOTA_EXCEEDED',
  'JOB_IN_PROGRESS',
  'INVALID_INPUT',
  'CONTENT_REJECTED',
  'SESSION_LOCKED',
  'ADMIN_UNAUTHORIZED',
  'UPSTREAM_FAILED',
  'LAYOUT_FAILED',
  'JOB_CANCELLED',
  'NOT_FOUND',
  'INTERNAL_ERROR',
  // 아래 두 개는 서버 코드가 아니라 프론트에서만 쓰는 값
  'NETWORK_ERROR',
  'UNKNOWN',
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : '알 수 없는 오류가 발생했어요.';
}

/** 서버 message 가 없을 때 쓰는 기본 문구 */
export const ERROR_FALLBACK_MESSAGE: Record<ErrorCode, string> = {
  SESSION_NOT_FOUND: '세션이 만료되었어요. 처음 화면에서 다시 시작해주세요.',
  PROGRAM_NOT_AVAILABLE: '준비 중인 프로그램이에요.',
  QUOTA_EXCEEDED: '생성 기회를 모두 사용했어요. 직원에게 말씀해주세요.',
  JOB_IN_PROGRESS: '아직 만들고 있어요. 잠시만 기다려주세요.',
  INVALID_INPUT: '입력을 다시 확인해주세요.',
  CONTENT_REJECTED: '사용할 수 없는 사진이나 문구예요.',
  SESSION_LOCKED: '설계도를 확정한 뒤에는 앞 단계를 바꿀 수 없어요.',
  ADMIN_UNAUTHORIZED: '비밀번호가 맞지 않아요.',
  UPSTREAM_FAILED: '잠시 뒤 다시 시도해주세요. 기회는 차감되지 않았어요.',
  LAYOUT_FAILED: '조각을 종이에 배치하지 못했어요. 설계도를 다시 만들어주세요.',
  JOB_CANCELLED: '작업이 취소되었어요. 직원에게 말씀해주세요.',
  NOT_FOUND: '찾을 수 없어요.',
  INTERNAL_ERROR: '서버에 문제가 생겼어요. 직원에게 말씀해주세요.',
  NETWORK_ERROR: '네트워크에 연결할 수 없어요. 직원에게 말씀해주세요.',
  UNKNOWN: '알 수 없는 오류가 발생했어요.',
};
