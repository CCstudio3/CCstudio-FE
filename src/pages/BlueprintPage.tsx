import { useEffect, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import AppHeader from '@/components/layout/AppHeader';
import Container from '@/components/layout/Container';
import Panel from '@/components/layout/Panel';
import TouchButton from '@/components/common/TouchButton';
import ConfirmDialog from '@/components/common/ConfirmDialog';
import Skeleton from '@/components/common/Skeleton';
import ProgressBar from '@/components/common/ProgressBar';
import BlueprintLayerTabs from '@/components/diorama/BlueprintLayerTabs';
import TextField from '@/components/diorama/TextField';
import QuotaButton from '@/components/diorama/QuotaButton';
import { useSessionStore } from '@/store/session';
import { useSessionJob } from '@/hooks/useSessionJob';
import { useAsyncAction } from '@/hooks/useAsyncAction';
import * as dioramaApi from '@/api/diorama';
import { toast } from '@/store/toast';
import { ROUTES } from '@/paths';
import type { Blueprint } from '@/types/api';

function blueprintStage(progress: number) {
  if (progress < 55) return '레이어를 분리하고 있어요';
  if (progress < 70) return '구성품 목록을 추출하고 있어요';
  if (progress < 80) return '실제 크기를 계산하고 있어요';
  if (progress < 90) return '지지대와 종이 매수를 계산하고 있어요';
  return '미리보기를 합성하고 있어요';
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
  const [targetLayer, setTargetLayer] = useState<number | null>(0);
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
  if (['finalizing', 'done'].includes(snapshot.state))
    return <Navigate to={ROUTES.download} replace />;
  if (!snapshot.program || !snapshot.acknowledged.beforeBlueprint || snapshot.drafts.length === 0)
    return <Navigate to={ROUTES.main} replace />;
  const current = blueprints.find((bp) => bp.no === selectedNo) ?? blueprints.at(-1) ?? null;
  const warnedLayers = current?.layers.filter((item) => (item.warnings?.length ?? 0) > 0) ?? [];
  const generating = !!activeJobId;
  const busy = generating || pending || loading || loadError;
  const layer = current?.layers.find((item) => item.index === targetLayer);
  const imageUrl = layer?.imageUrl ?? current?.previewUrl;
  const store = () => useSessionStore.getState();
  const regenerate = () =>
    run(async () => {
      await store().saveInput();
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
      <AppHeader
        title="설계도 선택"
        right={
          <TouchButton variant="ghost" disabled={busy} onClick={() => navigate(ROUTES.main)}>
            시안으로 돌아가기
          </TouchButton>
        }
      />
      <main className="flex-1 min-h-0 flex">
        <Container size="wide" className="flex-1 min-h-0 py-5 grid grid-cols-2 gap-6">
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
                    src={imageUrl}
                    onError={() => setFailedImage(imageUrl ?? null)}
                    alt={layer ? `${layer.index + 1}번 레이어` : `설계도 ${current.no}`}
                    className="flex-1 min-h-0 w-full object-contain rounded-xl bg-surface-deep"
                  />
                )}
                <fieldset disabled={pending} className="shrink-0 mt-4 min-w-0">
                  <BlueprintLayerTabs
                    layers={current.layers}
                    selectedIndex={targetLayer}
                    onSelect={setTargetLayer}
                  />
                  <p className="mt-3 text-sm text-ink-soft">
                    지지대 {current.supports}개 · 종이 {current.sheetCount}장
                  </p>
                  {layer && (
                    <p className="text-sm text-ink-soft">
                      {layer.widthMm} × {layer.heightMm}mm ·{' '}
                      {layer.hasWings
                        ? '양옆 날개를 접어서 세워요'
                        : layer.needsSupport
                          ? '지지대가 필요해요'
                          : '지지대 없이 만들어요'}
                    </p>
                  )}
                  {warnedLayers.length > 0 && (
                    <p role="status" className="mt-2 text-sm text-ink-soft">
                      {warnedLayers.map((item) => `${item.index + 1}번`).join(', ')} 레이어의 제작
                      규격을 확인해주세요. 필요하면 해당 레이어를 선택해 다시 만들 수 있어요.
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
                  label={current ? '설계도 다시 생성' : '설계도 생성'}
                  quota={snapshot.quotas.blueprint}
                  disabledReason={
                    generating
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
                  disabled={!current || busy}
                  onClick={() => setConfirmOpen(true)}
                >
                  이 설계도로 확정
                </TouchButton>
              </div>
            }
          >
            <TextField
              title="고치고 싶은 부분"
              value={editText}
              disabled={busy}
              placeholder={
                targetLayer === null
                  ? '전체를 어떻게 고칠지 적어주세요'
                  : `${targetLayer + 1}번 레이어를 어떻게 고칠지 적어주세요`
              }
              rows={6}
              onChange={setEditText}
              hint="왼쪽에서 레이어를 고르면 그 레이어만 고칠 수 있어요. 더 빨리 만들어집니다."
            />
          </Panel>
        </Container>
      </main>
      <ConfirmDialog
        open={confirmOpen}
        busy={pending}
        title="설계도를 확정할까요?"
        message={`남은 수정 기회 ${Math.max(0, snapshot.quotas.blueprint.limit - snapshot.quotas.blueprint.used)}회가 사라집니다. 확정 후에는 앞 단계로 돌아갈 수 없어요.`}
        confirmLabel="확정"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => void confirm()}
      />
    </>
  );
}
