import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import BlueprintPage from '@/pages/BlueprintPage';
import PreviewCarousel from '@/components/diorama/PreviewCarousel';
import { useSessionStore } from '@/store/session';
import { setSessionId } from '@/api/client';
import * as diorama from '@/api/diorama';
import * as sessions from '@/api/sessions';
import type { Blueprint, Draft, SessionSnapshot } from '@/types/api';

vi.mock('@/api/diorama', () => ({
  listBlueprints: vi.fn(),
  createBlueprint: vi.fn(),
  selectDraft: vi.fn(),
}));
vi.mock('@/api/sessions', () => ({ getSession: vi.fn() }));
vi.mock('@/hooks/useSessionJob', () => ({ useSessionJob: () => ({ job: null }) }));

const draft: Draft = {
  draftId: 'source-draft',
  no: 1,
  signedUrl: '/source.png',
  thumbUrl: null,
  selected: true,
  artStyle: 'ghibli',
  orientation: 'landscape',
};
const snapshot: SessionSnapshot = {
  sessionId: 'preview-session',
  program: 'paper-diorama',
  state: 'blueprinting',
  activeJobId: null,
  input: {
    referenceAssetId: null,
    artStyle: 'disney',
    decoration: '',
    extraRequest: '',
    layerCount: 3,
    orientation: 'landscape',
  },
  drafts: [draft],
  blueprints: [],
  acknowledged: { intro: true, beforeBlueprint: true },
  quotas: { draft: { used: 1, limit: 3 }, blueprint: { used: 1, limit: 3 } },
};
const blueprint: Blueprint = {
  blueprintId: 'blueprint-1',
  draftId: draft.draftId,
  no: 1,
  layerCount: 3,
  previewUrl: '/source.png',
  assembledPreviewUrl: '/assembled.svg',
  explodedPreviewUrl: '/exploded.svg',
  supports: 2,
  sheetCount: 2,
  base: {
    index: -1,
    role: 'base',
    widthMm: 160,
    heightMm: 70,
    needsSupport: false,
    hasWings: false,
    imageUrl: '/base.png',
  },
  layers: [
    {
      index: 0,
      role: 'mid',
      widthMm: 160,
      heightMm: 122,
      needsSupport: true,
      hasWings: false,
      imageUrl: '/layer-0.png',
    },
    {
      index: 1,
      role: 'mid',
      widthMm: 160,
      heightMm: 122,
      needsSupport: true,
      hasWings: false,
      imageUrl: '/layer-1.png',
    },
    {
      index: 2,
      role: 'back',
      widthMm: 160,
      heightMm: 122,
      needsSupport: false,
      hasWings: true,
      imageUrl: '/back.png',
    },
  ],
  sheetPreviewUrls: ['/sheet-1.svg', '/sheet-2.svg'],
};
function renderPage() {
  const router = createMemoryRouter([{ path: '/diorama/blueprint', element: <BlueprintPage /> }], {
    initialEntries: ['/diorama/blueprint'],
  });
  render(<RouterProvider router={router} />);
}
beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
  setSessionId(snapshot.sessionId);
  useSessionStore.setState(
    { ...useSessionStore.getInitialState(), snapshot: structuredClone(snapshot) },
    true,
  );
  vi.mocked(diorama.listBlueprints).mockResolvedValue(structuredClone([blueprint]));
  vi.mocked(diorama.selectDraft).mockResolvedValue(undefined);
  vi.mocked(diorama.createBlueprint).mockResolvedValue({
    jobId: 'next-job',
    blueprintNo: 2,
    reused: false,
    quota: { used: 2, limit: 3 },
  });
  vi.mocked(sessions.getSession).mockResolvedValue({ ...snapshot, activeJobId: 'next-job' });
});
afterEach(cleanup);

it('uses separate URLs for the source draft, base, standing layers and print sheets', async () => {
  renderPage();
  expect((await screen.findByRole('img', { name: '설계도 기준 시안' })).getAttribute('src')).toBe(
    '/source.png',
  );
  expect(screen.getByLabelText('설계도 기준 시안 정보').textContent).toContain('지브리풍');
  fireEvent.click(screen.getByRole('button', { name: '밑판' }));
  expect(screen.getByRole('img', { name: '밑판' }).getAttribute('src')).toBe('/base.png');
  fireEvent.click(screen.getByRole('button', { name: '1번 · 중간' }));
  expect(screen.getByRole('img', { name: '1번 레이어' }).getAttribute('src')).toBe('/layer-0.png');
  fireEvent.click(screen.getByRole('button', { name: '도면 2' }));
  expect(screen.getByRole('img', { name: '인쇄 도면 2' }).getAttribute('src')).toBe('/sheet-2.svg');
  expect(screen.getByText(/서 있는 레이어 3개 \+ 밑판 1개/)).toBeTruthy();
});

it('sends zero for the first standing layer without counting the base', async () => {
  renderPage();
  await screen.findByRole('img', { name: '설계도 기준 시안' });
  fireEvent.click(screen.getByRole('button', { name: '1번 · 중간' }));
  fireEvent.change(screen.getByLabelText('고치고 싶은 부분'), {
    target: { value: '사람을 더 크게' },
  });
  fireEvent.click(screen.getByRole('button', { name: /설계도 다시 생성/ }));
  await waitFor(() =>
    expect(diorama.createBlueprint).toHaveBeenCalledWith(snapshot.sessionId, {
      targetLayer: 0,
      layerEditText: '사람을 더 크게',
      acknowledged: true,
    }),
  );
});

it('regenerates the whole blueprint for a base edit instead of sending minus one', async () => {
  renderPage();
  await screen.findByRole('img', { name: '설계도 기준 시안' });
  fireEvent.click(screen.getByRole('button', { name: '밑판' }));
  fireEvent.click(screen.getByRole('button', { name: /전체 설계도 다시 생성/ }));
  await waitFor(() =>
    expect(diorama.createBlueprint).toHaveBeenCalledWith(snapshot.sessionId, {
      targetLayer: null,
      layerEditText: '',
      acknowledged: true,
    }),
  );
});

it('handles old responses without a base, print sheets or recorded art style', async () => {
  const legacy = structuredClone(blueprint);
  delete legacy.base;
  delete legacy.sheetPreviewUrls;
  delete legacy.assembledPreviewUrl;
  delete legacy.explodedPreviewUrl;
  vi.mocked(diorama.listBlueprints).mockResolvedValue([legacy]);
  useSessionStore.setState({ snapshot: { ...snapshot, drafts: [{ ...draft, artStyle: null }] } });
  renderPage();
  await screen.findByRole('img', { name: '설계도 기준 시안' });
  expect(screen.getByLabelText('설계도 기준 시안 정보').textContent).toContain('그림체 정보 없음');
  expect(screen.queryByRole('button', { name: '밑판' })).toBeNull();
  expect(screen.queryByRole('button', { name: '도면 1' })).toBeNull();
  expect(screen.queryByRole('button', { name: '완성 모습' })).toBeNull();
  expect(screen.queryByRole('button', { name: '레이어 펼쳐 보기' })).toBeNull();
});

it('shows each draft art style from its response and tolerates older null values', () => {
  const props = {
    drafts: [draft, { ...draft, draftId: 'legacy', no: 2, artStyle: null }],
    currentIndex: 0,
    onChangeIndex: vi.fn(),
    onExpand: vi.fn(),
    onRetry: vi.fn(),
  };
  const { rerender } = render(<PreviewCarousel {...props} />);
  expect(screen.getByLabelText('현재 시안 정보').textContent).toContain('지브리풍');
  rerender(<PreviewCarousel {...props} currentIndex={1} />);
  expect(screen.getByLabelText('현재 시안 정보').textContent).toContain('그림체 정보 없음');
});

it('keeps the return button available while the blueprint list is stalled', () => {
  vi.mocked(diorama.listBlueprints).mockImplementation(() => new Promise<Blueprint[]>(() => {}));
  renderPage();
  expect(
    screen.getByRole('button', { name: '이전: 시안 보기' }).getAttribute('disabled'),
  ).toBeNull();
});

it('shows actual-piece assembly and exploded views while keeping all as the source draft', async () => {
  renderPage();
  await screen.findByRole('img', { name: '설계도 기준 시안' });
  fireEvent.click(screen.getByRole('button', { name: '완성 모습' }));
  expect(screen.getByRole('img', { name: '완성 모습' }).getAttribute('src')).toBe('/assembled.svg');
  fireEvent.click(screen.getByRole('button', { name: '레이어 펼쳐 보기' }));
  expect(screen.getByRole('img', { name: '레이어 펼쳐 보기' }).getAttribute('src')).toBe(
    '/exploded.svg',
  );
  fireEvent.click(screen.getByRole('button', { name: '전체' }));
  expect(screen.getByRole('img', { name: '설계도 기준 시안' }).getAttribute('src')).toBe(
    '/source.png',
  );
});
