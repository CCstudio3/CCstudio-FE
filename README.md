# CCstudio-FE

크크 스튜디오 종이 디오라마 프론트엔드. React 18, Vite, TypeScript, Zustand, Tailwind CSS를 사용한다.
개발 환경은 Node.js 22.12 이상이다. [Vitest 요구사항](https://vitest.dev/guide/migration/)에 맞췄다.
백엔드의 최신 라우터·DTO·OpenAPI와 응답 구조를 대조했고, 프로그램 설명과 세션의 사진 복원을 반영했다.

## 실행과 검증

```bash
npm install
npm run dev
npm run typecheck
npm run lint
npm test
npm run test:e2e
npm run format:check
npm run build
```

개발 주소는 http://localhost:5173. 브라우저 테스트는 설치된 Google Chrome과 5174 포트를 사용한다.
다른 환경에서는 `playwright.config.ts`의 `channel`을 변경하고 해당 브라우저를 설치한다.
1280×800 및 1440×900 가로 화면이 기준이며, 작업 화면은 패널 안에서 스크롤한다.

## 백엔드 없이 실행

`.env.example`을 `.env`로 복사하고 `VITE_USE_MOCK=true`로 둔다.

- 프로그램 선택 → 사진 업로드/삭제 → 시안 생성/선택 → 설계도 생성/레이어 수정 → 확정 → PDF 다운로드 흐름을 사용할 수 있다.
- 시안 7초, 설계도 9초, 최종 렌더 3초의 예시 작업을 사용한다. 생성 이미지는 SVG 더미이며 다운로드 파일은 테스트용 PDF다.
- Mock 관리자 비밀번호는 `1234`. 실제 모드의 비밀번호 비교는 백엔드만 수행한다.
- 데이터는 브라우저 저장소에 보관해 새로고침 후에도 복원한다. 저장소가 차단되거나 대용량 사진 때문에 용량이 부족하면 현재 탭에서만 유지된다.
- 실제 이미지 검수·리사이즈·AI 호출·출력용 PC 파일 저장·보관 기한 삭제·다중 사용자 큐는 백엔드에서 처리한다. Mock의 저장 경로 안내는 예시다.
- Mock 데이터는 개발자도구에서 `ccstudio.mock.v2` 저장 항목을 삭제해 비울 수 있다.

## 실제 API 연결

개발 시 `.env`의 `VITE_USE_MOCK=false`로 바꾸고 Vite를 재시작한다. `/api` 요청은 `localhost:8000`으로 프록시된다.
`npm run build`는 `.env.production`을 읽어 기본적으로 Mock을 제외한다. 배포할 `dist/`는 FastAPI 등에서 서빙한다.
React Router의 직접 진입(`/diorama/blueprint` 등)에 대해 서버가 `index.html`을 반환하도록 설정해야 한다.

인증이 필요한 모든 API와 PDF 다운로드는 Axios 클라이언트에서 `X-Session-Id`를 포함한다.
관리자 토큰은 메모리에만 저장하고 관리자 API에만 전송하며, 모달 종료 시 제거한다.

실제 백엔드와 대조해 반영한 차이:

- 카탈로그 프로그램: `key / title / description / price / available`. 프로그램·안내문·시안·설계도 목록은 감싸는 객체 없이 배열을 반환한다.
- 세션의 설계도 목록은 요약 정보다. 화면 3은 설계도 목록 API를 별도로 조회한다.
- 레이어의 `hasWings`, `needsSupport`, `warnings`를 표시한다. 뒷판은 날개로 세우고 별도 지지대를 쓰지 않는다. 치수는 서버 응답을 그대로 표시한다.
- 작업 응답에는 `kind`와 `stageLabel`이 없다. 화면 위치와 진행률에 따라 단계 문구를 표시한다.
- 최종 메타는 준비되지 않았을 때 파일 정보가 `null`이다. 완료 화면은 새로고침 시 메타를 다시 조회한다.
- 업로드는 JPG·PNG, 최대 20MB. 레이어 분리는 설계도 단계이며 최종 단계는 20/40/70/90/100 진행률로 도면을 렌더한다.
- 중복 설계도 응답에는 설계도 객체가 없어도 `blueprintNo`로 기존 결과를 표시한다.
- 세션의 `referenceAsset`으로 사진과 갱신된 서명 URL을 복원한다. 브라우저 캐시는 아직 입력 저장이 끝나지 않은 새 업로드를 복원할 때만 보조로 사용한다. 사진 미리보기 실패 시 세션을 다시 조회할 수 있다.
- 업로드에는 서버 이미지 검수가 포함돼 해당 요청의 제한 시간을 120초로 둔다. 검수 실패·거부 응답은 기존 오류 UI로 표시하며 생성 기회를 사용하지 않는다.

백엔드 연결 후 확인할 항목:

- 실제 업로드 이미지 리사이즈·검수, 생성 실패 시 기회 환불, 여러 PC의 작업 큐, 실제 PDF 및 출력 폴더 저장.

## 저장과 비동기 처리

자동 저장과 작업 폴링은 `AppLayout`에서 실행해 화면 이동 중에도 유지된다.
입력은 500ms 디바운스로 저장하고 PUT을 직렬화한다. 생성·프로그램 선택·로고 이동은 저장 완료를 기다린다.
미저장 입력은 세션 ID와 함께 브라우저에 임시 보관하며, 서버 조회가 최신 입력을 덮어쓰지 않도록 버전을 확인한다.
실패 시 재시도 UI를 표시하고 입력을 유지한다.

폴링은 요청이 끝난 뒤 다음 조회를 예약한다. 화면 종료·세션 교체 시 취소하며, 일시적 오류는 재시도하고 지속 오류는 수동 재시도를 제공한다.
확정 후 앞 단계 직접 진입은 다운로드 화면으로 이동시킨다. 모달은 네이티브 dialog와 포커스 순환·복원, Escape 처리를 사용한다.

## API 타입

`docs/openapi.yaml`은 로컬 백엔드의 스키마 스냅샷이다. 갱신 후 아래 명령을 실행한다.

```bash
npm run generate:api
```

`src/types/generated-api.ts`는 자동 생성 파일이므로 직접 수정하지 않는다. `api.ts`는 이 타입에서 UI 선택값만 좁힌다.
설계도 생성·확정 응답과 프로그램 설명은 생성된 타입을 사용한다. `errorCodes.ts`에는 서버 오류의 기본 문구와 프론트 전용 `NETWORK_ERROR`, `UNKNOWN`을 유지한다.

## 폴더

```text
src/api/          공통 클라이언트와 엔드포인트
src/components/   공통 UI, 레이아웃, 도메인 UI
src/hooks/        저장, 폴링, 세션 초기화, 비동기 동작
src/pages/        프로그램 선택, 시안, 설계도, 다운로드
src/store/        세션과 토스트
src/types/        생성된 API 타입과 UI 타입
src/mocks/        개발용 Axios 어댑터
tests/           저장·폴링 회귀 테스트와 Mock 계약 테스트
e2e/             Chrome에서 전체 사용자 흐름 검증
```
