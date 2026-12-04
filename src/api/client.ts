import axios, { type AxiosRequestConfig } from 'axios';
import { ERROR_CODES, ERROR_FALLBACK_MESSAGE, type ErrorCode } from '@/types/errorCodes';

/**
 * 컴포넌트는 axios 를 직접 부르지 않는다. api/ 아래 함수만 호출한다.
 */

const SESSION_STORAGE_KEY = 'ccstudio.sessionId';

let sessionId: string | null = null;
try {
  sessionId = localStorage.getItem(SESSION_STORAGE_KEY);
} catch {
  sessionId = null;
}

export function getSessionId(): string | null {
  return sessionId;
}

export function setSessionId(id: string | null): void {
  sessionId = id;
  try {
    if (id) localStorage.setItem(SESSION_STORAGE_KEY, id);
    else localStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    /* 사파리 프라이빗 모드 등. 메모리에만 들고 간다. */
  }
}

let adminToken: string | null = null;
export function setAdminToken(token: string | null): void {
  adminToken = token;
}

/** 서버가 내려주는 에러 포맷을 그대로 감싼 예외. 화면은 code 만 보고 분기한다. */
export class ApiError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly detail: unknown;

  constructor(code: ErrorCode, message: string, status: number, detail?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.detail = detail;
  }
}

function isErrorCode(value: unknown): value is ErrorCode {
  return typeof value === 'string' && (ERROR_CODES as readonly string[]).includes(value);
}

function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;

  if (
    !axios.isAxiosError<{
      error?: { code?: string; message?: string; detail?: unknown };
    }>(error)
  )
    return new ApiError('UNKNOWN', ERROR_FALLBACK_MESSAGE.UNKNOWN, 0);

  const axiosError = error;

  if (!axiosError.response) {
    return new ApiError('NETWORK_ERROR', ERROR_FALLBACK_MESSAGE.NETWORK_ERROR, 0);
  }

  const body = axiosError.response.data?.error;
  const code: ErrorCode = isErrorCode(body?.code) ? body.code : 'UNKNOWN';
  const message =
    code === 'UPSTREAM_FAILED'
      ? ERROR_FALLBACK_MESSAGE.UPSTREAM_FAILED
      : body?.message || ERROR_FALLBACK_MESSAGE[code];
  return new ApiError(code, message, axiosError.response.status, body?.detail);
}

export const client = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  timeout: 20000,
});

client.interceptors.request.use((config) => {
  if (sessionId) config.headers.set('X-Session-Id', sessionId);
  if (adminToken && config.url?.startsWith('/admin/')) {
    config.headers.set('Authorization', `Bearer ${adminToken}`);
  }
  return config;
});

client.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (axios.isCancel(error)) throw error;
    // Axios는 파일 요청의 JSON 오류도 Blob으로 반환한다.
    if (axios.isAxiosError(error) && error.response?.data instanceof Blob) {
      try {
        error.response.data = JSON.parse(await error.response.data.text());
      } catch {
        /* PDF 오류 본문 */
      }
    }
    throw toApiError(error);
  },
);

/**
 * 생성 계열 POST 에 붙인다. 네트워크 재시도로 같은 요청이 두 번 가도
 * 서버가 10분간 같은 키의 응답을 재사용한다.
 */
export function withIdempotencyKey(config: AxiosRequestConfig = {}): AxiosRequestConfig {
  const key =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return { ...config, headers: { ...config.headers, 'Idempotency-Key': key } };
}

export const IS_MOCK = import.meta.env.VITE_USE_MOCK === 'true';
