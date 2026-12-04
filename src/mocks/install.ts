import { IS_MOCK, client } from '@/api/client';
import { mockAdapter } from './adapter';

/** main.tsx 에서 한 번 호출한다. VITE_USE_MOCK=false 면 아무 일도 하지 않는다. */
export function installMockAdapter(): void {
  if (!IS_MOCK) return;
  client.defaults.adapter = mockAdapter;
  console.info(
    '[ccstudio] 목 모드로 실행 중입니다. 백엔드를 붙이려면 .env 의 VITE_USE_MOCK 를 false 로 바꾸세요.',
  );
}
