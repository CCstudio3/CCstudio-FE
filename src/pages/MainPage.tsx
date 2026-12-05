import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import AppHeader from '@/components/layout/AppHeader';
import Container from '@/components/layout/Container';
import Panel from '@/components/layout/Panel';
import PageNavigation from '@/components/layout/PageNavigation';
import StaffCallButton from '@/components/common/StaffCallButton';
import Modal from '@/components/common/Modal';
import TouchButton from '@/components/common/TouchButton';
import PreviewCarousel from '@/components/diorama/PreviewCarousel';
import OptionPanel from '@/components/diorama/OptionPanel';
import QuotaButton, { type DisabledReason } from '@/components/diorama/QuotaButton';
import Lightbox from '@/components/diorama/Lightbox';
import * as catalogApi from '@/api/catalog';
import * as dioramaApi from '@/api/diorama';
import * as sessionsApi from '@/api/sessions';
import { rememberDecoration, rememberedDecoration, useSessionStore } from '@/store/session';
import { useAsyncAction } from '@/hooks/useAsyncAction';
import { useSessionJob } from '@/hooks/useSessionJob';
import { toast } from '@/store/toast';
import { ROUTES } from '@/paths';
import type { DioramaOptions, Notice } from '@/types/api';

export default function MainPage() {
  const navigate = useNavigate();
  const snapshot = useSessionStore((s) => s.snapshot);
  const reference = useSessionStore((s) => s.reference);
  const { pending, run } = useAsyncAction();
  const { job } = useSessionJob();
  const [catalog, setCatalog] = useState<{ options: DioramaOptions; notices: Notice[] } | null>(
    null,
  );
  const [catalogError, setCatalogError] = useState(false);
  const [reload, setReload] = useState(0);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [zoomed, setZoomed] = useState<string | null>(null);
  const [beforeBlueprintOpen, setBeforeBlueprintOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  useEffect(() => {
    let active = true;
    setCatalogError(false);
    void Promise.all([catalogApi.getDioramaOptions(), catalogApi.getNotices()])
      .then(([options, notices]) => {
        if (active) setCatalog({ options, notices });
      })
      .catch(() => {
        if (active) setCatalogError(true);
      });
    return () => {
      active = false;
    };
  }, [reload]);
  if (!snapshot) return null;
  if (!snapshot.program) return <Navigate to={ROUTES.programSelect} replace />;
  const completed = ['finalizing', 'done'].includes(snapshot.state);
  const { sessionId, input, quotas, drafts, activeJobId, acknowledged } = snapshot;
  const generating = activeJobId !== null;
  const busy = pending || generating;
  const index = Math.max(
    0,
    previewId ? drafts.findIndex((draft) => draft.draftId === previewId) : drafts.length - 1,
  );
  const draftDisabled: DisabledReason = completed
    ? 'completed'
    : generating
      ? 'generating'
      : pending || !catalog
        ? 'loading'
        : quotas.draft.used >= quotas.draft.limit
          ? 'quota'
          : !input.artStyle
            ? 'missingInput'
            : null;
  const blueprintDisabled: DisabledReason = completed
    ? 'completed'
    : generating
      ? 'generating'
      : pending || !catalog
        ? 'loading'
        : drafts.length === 0
          ? 'missingDraft'
          : quotas.blueprint.used >= quotas.blueprint.limit
            ? 'quota'
            : null;
  const store = () => useSessionStore.getState();
  const notice = (key: Notice['key']) => catalog?.notices.find((item) => item.key === key);
  const introLines = (notice('intro')?.body ?? '').split(/\r?\n/).filter((line) => line.trim());
  const beforeBlueprintBody = notice('beforeBlueprint')?.body.replace(
    '설계도를 확정하면 앞 단계로 되돌릴 수 없습니다.',
    '확정 후에도 시안과 설계도를 다시 볼 수 있어요. 다만, 수정은 할 수 없어요.',
  );
  const makeDraft = () =>
    run(async () => {
      const selected = drafts[index];
      await store().saveInput();
      const latest = store().snapshot;
      if (latest?.sessionId !== sessionId) return;
      // 꾸미기는 첫 시안까지만 쓸 수 있으니, 그 문장을 남겨 이후에도 보여준다.
      if (drafts.length === 0) rememberDecoration(sessionId, latest.input.decoration);
      const includeExtraRequest = !!selected && latest.input.extraRequest.trim().length > 0;
      const result = await dioramaApi.createDraft(sessionId, {
        includeExtraRequest,
        ...(includeExtraRequest ? { baseDraftId: selected.draftId } : {}),
      });
      if (store().snapshot?.sessionId !== sessionId) return;
      store().updateSnapshot({
        activeJobId: result.jobId,
        quotas: { ...quotas, draft: result.quota },
      });
      setPreviewId(result.draft?.draftId ?? null);
      if (result.reused) toast.info('이전과 동일한 요청이라 기존 시안을 불러왔어요.');
      await store().refresh();
    });
  const makeBlueprint = () =>
    run(async () => {
      await store().saveInput();
      if (!acknowledged.beforeBlueprint) await store().acknowledge('beforeBlueprint');
      const selected = drafts[index];
      if (!selected) return;
      await dioramaApi.selectDraft(sessionId, selected.draftId);
      const result = await dioramaApi.createBlueprint(sessionId, {
        targetLayer: null,
        layerEditText: '',
        acknowledged: true,
      });
      if (store().snapshot?.sessionId !== sessionId) return;
      store().updateSnapshot({
        activeJobId: result.jobId,
        state: 'blueprinting',
        quotas: { ...quotas, blueprint: result.quota },
      });
      setBeforeBlueprintOpen(false);
      if (result.reused) toast.info('이전과 동일한 요청이라 기존 설계도를 불러왔어요.');
      navigate(result.reused ? `${ROUTES.blueprint}?no=${result.blueprintNo}` : ROUTES.blueprint);
      await store().refresh();
    });
  const upload = (file: File) =>
    run(async () => {
      setUploading(true);
      try {
        const asset = await sessionsApi.uploadAsset(sessionId, file);
        if (store().snapshot?.sessionId !== sessionId) return;
        store().setReference(asset);
        store().patchInput({ referenceAssetId: asset.assetId });
        await store().saveInput();
        await store().selectOrientation(asset.height > asset.width ? 'portrait' : 'landscape');
      } finally {
        setUploading(false);
      }
    });
  const remove = () =>
    run(async () => {
      if (!input.referenceAssetId) return;
      await store().saveInput();
      await sessionsApi.deleteAsset(sessionId, input.referenceAssetId);
      if (store().snapshot?.sessionId !== sessionId) return;
      store().setReference(null);
      store().patchInput({ referenceAssetId: null });
      await store().saveInput();
    });
  return (
    <>
      <AppHeader title="종이 디오라마 만들기" right={<StaffCallButton />} />
      <PageNavigation
        previous={{ to: ROUTES.programSelect, label: '프로그램 선택' }}
        next={{
          to: ROUTES.blueprint,
          label: '설계도 보기',
          disabled:
            !completed && snapshot.state !== 'blueprinting' && snapshot.blueprints.length === 0,
        }}
        disabled={pending || uploading}
      />
      <main className="flex-1 min-h-0 flex">
        <Container size="wide" className="workspace-layout flex-1 min-h-0">
          <Panel>
            <PreviewCarousel
              drafts={drafts}
              currentIndex={index}
              loading={generating && snapshot.state === 'drafting'}
              queuePosition={job?.queuePosition}
              onChangeIndex={(next) => setPreviewId(drafts[next]?.draftId ?? null)}
              onExpand={(draft) => setZoomed(draft.signedUrl)}
              onRetry={() => void run(() => store().refresh())}
            />
          </Panel>
          <Panel
            scroll
            footer={
              <div className="flex flex-col gap-2.5">
                <QuotaButton
                  label="시안 만들기"
                  quota={quotas.draft}
                  disabledReason={draftDisabled}
                  onClick={() => void makeDraft()}
                />
                <QuotaButton
                  label="최종 설계도 생성"
                  variant="secondary"
                  quota={quotas.blueprint}
                  disabledReason={blueprintDisabled}
                  onClick={() =>
                    acknowledged.beforeBlueprint
                      ? void makeBlueprint()
                      : setBeforeBlueprintOpen(true)
                  }
                />
              </div>
            }
          >
            {catalogError && (
              <div role="alert" className="mb-4">
                <p>선택 옵션을 불러오지 못했어요.</p>
                <TouchButton onClick={() => setReload((value) => value + 1)}>
                  다시 불러오기
                </TouchButton>
              </div>
            )}
            {!catalog && !catalogError && <p role="status">선택 옵션을 불러오고 있어요…</p>}
            {catalog && (
              <fieldset disabled={busy || completed} className="min-w-0 border-0 p-0 m-0">
                <OptionPanel
                  input={
                    drafts.length > 0 && !input.decoration.trim()
                      ? { ...input, decoration: rememberedDecoration(sessionId) }
                      : input
                  }
                  artStyles={catalog.options.artStyles}
                  layerCounts={catalog.options.layerCounts}
                  referencePreviewUrl={reference?.signedUrl ?? null}
                  uploading={uploading}
                  hasDrafts={drafts.length > 0}
                  readOnly={completed}
                  onPatch={store().patchInput}
                  onPickFile={(file) => void upload(file)}
                  onRemoveFile={() => void remove()}
                  onRetryReference={() => void run(() => store().refresh())}
                  onSelectOrientation={(orientation) =>
                    void run(() => store().selectOrientation(orientation))
                  }
                />
                {input.referenceAssetId && !reference && (
                  <div className="mt-3 text-sm">
                    <p>올려주신 사진이 저장되어 있어요.</p>
                    <TouchButton variant="secondary" onClick={() => void remove()}>
                      사진 삭제
                    </TouchButton>
                  </div>
                )}
              </fieldset>
            )}
          </Panel>
        </Container>
      </main>
      <Modal
        open={!acknowledged.intro && !!catalog}
        title={notice('intro')?.title ?? '시작하기 전에'}
        footer={
          <TouchButton
            disabled={pending}
            onClick={() => void run(() => store().acknowledge('intro'))}
          >
            확인했어요
          </TouchButton>
        }
      >
        <div className="space-y-1">
          {introLines.map((line, index) => (
            <p
              key={index}
              className={index === introLines.length - 1 ? 'text-danger font-semibold' : undefined}
            >
              {line}
            </p>
          ))}
        </div>
      </Modal>
      <Modal
        open={beforeBlueprintOpen}
        title={notice('beforeBlueprint')?.title ?? '최종 설계도를 만들기 전에'}
        onClose={pending ? undefined : () => setBeforeBlueprintOpen(false)}
        footer={
          <>
            <TouchButton
              variant="secondary"
              disabled={pending}
              onClick={() => setBeforeBlueprintOpen(false)}
            >
              취소
            </TouchButton>
            <TouchButton disabled={pending} onClick={() => void makeBlueprint()}>
              계속하기
            </TouchButton>
          </>
        }
      >
        {beforeBlueprintBody}
      </Modal>
      <Lightbox src={zoomed} onClose={() => setZoomed(null)} />
    </>
  );
}
