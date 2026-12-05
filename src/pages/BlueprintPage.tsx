import { useEffect, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import AppHeader from '@/components/layout/AppHeader';
import Container from '@/components/layout/Container';
import Panel from '@/components/layout/Panel';
import PageNavigation from '@/components/layout/PageNavigation';
import StaffCallButton from '@/components/common/StaffCallButton';
import TouchButton from '@/components/common/TouchButton';
import ConfirmDialog from '@/components/common/ConfirmDialog';
import Skeleton from '@/components/common/Skeleton';
import ProgressBar from '@/components/common/ProgressBar';
import BlueprintLayerTabs, { type BlueprintView } from '@/components/diorama/BlueprintLayerTabs';
import { artStyleLabel } from '@/components/diorama/artStyles';
import TextField from '@/components/diorama/TextField';
import QuotaButton from '@/components/diorama/QuotaButton';
import { useSessionStore } from '@/store/session';
import { useSessionJob } from '@/hooks/useSessionJob';
import { useAsyncAction } from '@/hooks/useAsyncAction';
import * as dioramaApi from '@/api/diorama';
import { ApiError } from '@/api/client';
import { toast } from '@/store/toast';
import { ROUTES } from '@/paths';
import type { Blueprint } from '@/types/api';

function blueprintStage(progress: number) {
  if (progress < 15) return '장면의 구성품을 확인하고 있어요';
  if (progress < 55) return '레이어를 분리하고 있어요';
  if (progress < 70) return '구성품 크기를 측정하고 있어요';
  if (progress < 80) return '실제 크기를 계산하고 있어요';
  if (progress < 90) return '지지대와 종이 매수를 계산하고 있어요';
  return '인쇄 도면 미리보기를 만들고 있어요';
}

export default function BlueprintPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedNo = Number(searchParams.get('no')) || null;
  const snapshot = useSessionStore((s) => s.snapshot);
  const { job } = useSessionJob();
  const { pending, run } = useAsyncAction();
  const [blueprints, setBlueprints] = useState<Blueprint[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const [view, setView] = useState<BlueprintView>({ kind: 'all' });
  const [editText, setEditText] = useState('');
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const sid = snapshot?.sessionId;
  const activeJobId = snapshot?.activeJobId;
  useEffect(() => {
    if (!sid) return;
    let active = true;
    setLoading(true);
    setLoadError(false);
    void dioramaApi
      .listBlueprints(sid)
      .then((data) => {
        if (active) setBlueprints(data);
      })
      .catch(() => {
        if (active) setLoadError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [sid, activeJobId, reload]);
  if (!snapshot) return null;
  const completed = ['finalizing', 'done'].includes(snapshot.state);
  if (!snapshot.program || !snapshot.acknowledged.beforeBlueprint || snapshot.drafts.length === 0)
    return <Navigate to={ROUTES.main} replace />;
  const current = blueprints.find((bp) => bp.no === selectedNo) ?? blueprints.at(-1) ?? null;
  const sheets = current?.sheetPreviewUrls ?? [];
  const invalidView =
    (view.kind === 'base' && !current?.base) ||
    (view.kind === 'assembled' && !current?.assembledPreviewUrl) ||
    (view.kind === 'exploded' && !current?.explodedPreviewUrl) ||
    (view.kind === 'layer' && !current?.layers.some((item) => item.index === view.index)) ||
    (view.kind === 'sheet' && !sheets[view.index]);
  const activeView = invalidView ? ({ kind: 'all' } as const) : view;
  const targetLayer = activeView.kind === 'layer' ? activeView.index : null;
  const part =
    activeView.kind === 'base'
      ? current?.base
      : current?.layers.find((item) => item.index === targetLayer);
  const warnedParts = [...(current?.base ? [current.base] : []), ...(current?.layers ?? [])].filter(
    (item) => (item.warnings?.length ?? 0) > 0,
  );
  const sourceDraft = snapshot.drafts.find((item) => item.draftId === current?.draftId);
  const generating =
    snapshot.state === 'blueprinting' &&
    !!activeJobId &&
    (!job || ['queued', 'running'].includes(job.status));
  const busy = !!activeJobId || pending || loading || loadError;
  const imageUrl =
    activeView.kind === 'sheet'
      ? sheets[activeView.index]
      : activeView.kind === 'assembled'
        ? current?.assembledPreviewUrl
        : activeView.kind === 'exploded'
          ? current?.explodedPreviewUrl
          : (part?.imageUrl ?? current?.previewUrl);
  const imageLabel =
    activeView.kind === 'sheet'
      ? `인쇄 도면 ${activeView.index + 1}`
      : activeView.kind === 'assembled'
        ? '완성 모습'
        : activeView.kind === 'exploded'
          ? '레이어 펼쳐 보기'
          : part?.role === 'base'
            ? '밑판'
            : part
              ? `${part.index + 1}번 레이어`
              : '설계도 기준 시안';
  const store = () => useSessionStore.getState();
  const regenerate = () =>
    run(async () => {
      if (store().snapshot?.sessionId !== snapshot.sessionId) return;
      if (current && targetLayer !== null) {
        const layerCount = current.layerCount;
        if (layerCount !== 3 && layerCount !== 4 && layerCount !== 5) {
          throw new ApiError(
            'INVALID_INPUT',
            '이전 규격의 설계도예요. 전체를 선택해 다시 만들어주세요.',
            400,
          );
        }
        store().patchInput({ layerCount });
      }
      await store().saveInput();
      if (store().snapshot?.sessionId !== snapshot.sessionId) return;
      if (current) {
        await dioramaApi.selectDraft(snapshot.sessionId, current.draftId);
        if (store().snapshot?.sessionId !== snapshot.sessionId) return;
      }
      const result = await dioramaApi.createBlueprint(snapshot.sessionId, {
        targetLayer: current ? targetLayer : null,
        layerEditText: editText,
        acknowledged: true,
      });
      if (store().snapshot?.sessionId !== snapshot.sessionId) return;
      store().updateSnapshot({
        activeJobId: result.jobId,
        state: 'blueprinting',
        quotas: { ...snapshot.quotas, blueprint: result.quota },
      });
      if (result.reused) toast.info('이전과 동일한 요청이라 기존 설계도를 불러왔어요.');
      setSearchParams(result.reused ? { no: String(result.blueprintNo) } : {}, { replace: true });
      await store().refresh();
      setReload((value) => value + 1);
    });
  const confirm = () =>
    run(async () => {
      if (!current) return;
      const result = await dioramaApi.confirmBlueprint(snapshot.sessionId, current.blueprintId);
      if (store().snapshot?.sessionId !== snapshot.sessionId) return;
      store().updateSnapshot({ activeJobId: result.jobId, state: 'finalizing' });
      setConfirmOpen(false);
      navigate(ROUTES.download);
    });
  return (
    <>
      <AppHeader title="설계도 선택" right={<StaffCallButton />} />
      <PageNavigation
        previous={{ to: ROUTES.main, label: '시안 보기' }}
        next={{ to: ROUTES.download, label: '다운로드', disabled: !completed }}
        disabled={pending}
      />
      <main className="flex-1 min-h-0 flex">
        <Container size="wide" className="workspace-layout flex-1 min-h-0">
          <Panel>
            {generating ? (
              <>
                <Skeleton
                  className="flex-1 min-h-0"
                  label="설계도를 만들고 있어요"
                  queuePosition={job?.queuePosition}
                />
                <div className="mt-4">
                  <ProgressBar
                    value={job?.progress ?? 0}
                    stageLabel={blueprintStage(job?.progress ?? 0)}
                  />
                </div>
              </>
            ) : loading ? (
              <Skeleton className="flex-1" label="설계도를 불러오고 있어요" />
            ) : loadError ? (
              <div role="alert">
                <p>설계도를 불러오지 못했어요.</p>
                <TouchButton onClick={() => setReload((value) => value + 1)}>
                  다시 불러오기
                </TouchButton>
              </div>
            ) : current ? (
              <>
                <p
                  className="shrink-0 mb-3 text-sm text-ink-soft"
                  aria-label="설계도 기준 시안 정보"
                >
                  기준 시안{sourceDraft ? ` ${sourceDraft.no}` : ''} ·{' '}
                  {artStyleLabel(sourceDraft?.artStyle)}
                </p>
                {failedImage === imageUrl ? (
                  <div className="flex-1 grid place-content-center gap-3 text-center text-ink-soft">
                    <p>설계도 미리보기를 불러오지 못했어요.</p>
                    <TouchButton
                      variant="secondary"
                      onClick={() => {
                        setFailedImage(null);
                        setReload((value) => value + 1);
                      }}
                    >
                      미리보기 다시 불러오기
                    </TouchButton>
                  </div>
                ) : (
                  <img
                    src={imageUrl ?? undefined}
                    onError={() => setFailedImage(imageUrl ?? null)}
                    alt={imageLabel}
                    className="flex-1 min-h-0 w-full object-contain rounded-xl bg-surface-deep"
                  />
                )}
                {(activeView.kind === 'assembled' || activeView.kind === 'exploded') && (
                  <p className="mt-2 text-xs text-ink-soft">
                    출력 조각의 실제 크기로 본 조립 모습이에요. 펼쳐 보기는 레이어 간격을 넓혀
                    보여줘요.
                  </p>
                )}
                <fieldset disabled={pending} className="shrink-0 mt-4 min-w-0">
                  <BlueprintLayerTabs
                    layers={current.layers}
                    hasBase={!!current.base}
                    hasAssembled={!!current.assembledPreviewUrl}
                    hasExploded={!!current.explodedPreviewUrl}
                    sheetCount={sheets.length}
                    view={activeView}
                    onSelect={setView}
                  />
                  <p className="mt-3 text-sm text-ink-soft">
                    서 있는 레이어 {current.layerCount}개{current.base ? ' + 밑판 1개' : ''} ·
                    지지대 {current.supports}개 · 종이 {current.sheetCount}장
                  </p>
                  {part && (
                    <p className="text-sm text-ink-soft">
                      {part.widthMm} × {part.heightMm}mm ·{' '}
                      {part.hasWings
                        ? '양옆 날개를 접어서 세워요'
                        : part.needsSupport
                          ? '지지대가 필요해요'
                          : '지지대 없이 만들어요'}
                    </p>
                  )}
                  {warnedParts.length > 0 && (
                    <p role="status" className="mt-2 text-sm text-ink-soft">
                      {warnedParts
                        .map((item) =>
                          item.role === 'base' ? '밑판' : `${item.index + 1}번 레이어`,
                        )
                        .join(', ')}
                      의 제작 규격을 확인해주세요. 밑판 수정은 전체 설계도를 다시 만들어 적용해요.
                    </p>
                  )}
                </fieldset>
              </>
            ) : (
              <p>아직 설계도가 없어요. 설계도 생성 버튼을 눌러주세요.</p>
            )}
          </Panel>
          <Panel
            scroll
            footer={
              <div className="flex flex-col gap-2.5">
                <QuotaButton
                  label={
                    current
                      ? activeView.kind !== 'all' && activeView.kind !== 'layer'
                        ? '전체 설계도 다시 생성'
                        : '설계도 다시 생성'
                      : '설계도 생성'
                  }
                  quota={snapshot.quotas.blueprint}
                  disabledReason={
                    completed
                      ? 'completed'
                      : generating
                        ? 'generating'
                        : busy
                          ? 'loading'
                          : snapshot.quotas.blueprint.used >= snapshot.quotas.blueprint.limit
                            ? 'quota'
                            : null
                  }
                  onClick={() => void regenerate()}
                />
                <TouchButton
                  variant="secondary"
                  block
                  className="h-14"
                  disabled={completed || !current || busy}
                  onClick={() => setConfirmOpen(true)}
                >
                  {completed ? '확정된 작업이에요' : '이 설계도로 확정'}
                </TouchButton>
              </div>
            }
          >
            <TextField
              title="고치고 싶은 부분"
              value={editText}
              disabled={busy || completed}
              placeholder={
                targetLayer === null
                  ? '전체를 어떻게 고칠지 적어주세요'
                  : `${targetLayer + 1}번 레이어를 어떻게 고칠지 적어주세요`
              }
              rows={6}
              onChange={setEditText}
              hint={
                completed
                  ? '완료한 설계도를 보고 있어요. 위쪽 ‘다음’을 누르면 파일을 내려받을 수 있어요.'
                  : activeView.kind === 'base'
                    ? '밑판 수정은 전체 설계도를 다시 만들어 적용해요.'
                    : activeView.kind === 'sheet'
                      ? '전체 설계도를 다시 만들거나, 레이어를 선택해 해당 부분만 고칠 수 있어요.'
                      : '왼쪽에서 레이어를 고르면 그 레이어만 고칠 수 있어요. 밑판은 별도로 만들어요.'
              }
            />
          </Panel>
        </Container>
      </main>
      <ConfirmDialog
        open={confirmOpen}
        busy={pending}
        title="설계도를 확정할까요?"
        message={`남은 수정 기회 ${Math.max(0, snapshot.quotas.blueprint.limit - snapshot.quotas.blueprint.used)}회가 사라집니다. 확정 후에도 시안과 설계도를 다시 볼 수 있지만, 수정할 수는 없어요.`}
        confirmLabel="확정"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => void confirm()}
      />
    </>
  );
}
