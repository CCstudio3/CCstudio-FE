import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import AppHeader from '@/components/layout/AppHeader';
import Container from '@/components/layout/Container';
import PageNavigation from '@/components/layout/PageNavigation';
import ProgressBar from '@/components/common/ProgressBar';
import TouchButton from '@/components/common/TouchButton';
import BrandLogo from '@/components/layout/BrandLogo';
import { useSessionJob } from '@/hooks/useSessionJob';
import { useAsyncAction } from '@/hooks/useAsyncAction';
import { useSessionStore } from '@/store/session';
import * as dioramaApi from '@/api/diorama';
import { ROUTES } from '@/paths';
import type { FinalMeta } from '@/types/api';

function finalStage(progress: number) {
  if (progress <= 20) return '접착 탭을 붙이고 있어요';
  if (progress <= 40) return '지지대 전개도를 만들고 있어요';
  if (progress <= 70) return '도면을 배치하고 종이 매수를 확인하고 있어요';
  if (progress < 100) return 'PDF 도면을 만들고 있어요';
  return '출력용 폴더에 저장했어요';
}

export default function DownloadPage() {
  const navigate = useNavigate();
  const snapshot = useSessionStore((s) => s.snapshot);
  const { job } = useSessionJob();
  const { pending, run } = useAsyncAction();
  const [meta, setMeta] = useState<FinalMeta | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [reload, setReload] = useState(0);
  const sid = snapshot?.sessionId;
  const state = snapshot?.state;
  useEffect(() => {
    if (!sid || (state !== 'done' && state !== 'finalizing')) return;
    let active = true;
    setLoadError(false);
    void dioramaApi
      .getFinalMeta(sid)
      .then((data) => {
        if (active) setMeta(data);
      })
      .catch(() => {
        if (active) setLoadError(true);
      });
    return () => {
      active = false;
    };
  }, [sid, state, reload]);
  if (!snapshot) return null;
  if (!['finalizing', 'done'].includes(snapshot.state))
    return <Navigate to={snapshot.program ? ROUTES.blueprint : ROUTES.programSelect} replace />;
  const done = meta?.ready === true;
  const progress = done ? 100 : (job?.progress ?? 0);
  const download = () =>
    run(async () => {
      const blob = await dioramaApi.downloadFinal(snapshot.sessionId);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = meta?.fileName ?? 'ccstudio-diorama.pdf';
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  return (
    <>
      <AppHeader />
      <PageNavigation
        previous={{ to: ROUTES.blueprint, label: '설계도 보기' }}
        disabled={pending}
      />
      <main className="flex-1 min-h-0 flex">
        <Container className="flex-1 min-h-0 overflow-y-auto flex flex-col items-center justify-center gap-6 py-6">
          <BrandLogo variant="stacked" className="w-[180px]" />
          <h1 className="text-[28px] font-bold">
            {done ? '설계도가 완성됐어요' : '설계도를 만들고 있어요'}
          </h1>
          <div className="w-full max-w-[640px]">
            <ProgressBar value={progress} stageLabel={finalStage(progress)} />
          </div>
          <TouchButton
            className="h-14 px-14"
            disabled={!done || pending}
            onClick={() => void download()}
          >
            {done ? '설계도 다운로드' : '잠시만 기다려주세요'}
          </TouchButton>
          {(loadError || (state === 'done' && meta && !meta.ready)) && (
            <div role="alert" className="text-center">
              <p>저장된 파일 정보를 확인하지 못했어요.</p>
              <TouchButton variant="secondary" onClick={() => setReload((value) => value + 1)}>
                파일 다시 확인
              </TouchButton>
            </div>
          )}
          {done && (
            <div className="text-ink-soft text-center leading-relaxed">
              <p>CCstudio 폴더에 저장됐어요. 직원에게 출력을 요청해주세요.</p>
              {meta.sheetCount != null && (
                <p>
                  종이 {meta.sheetCount}장이 필요합니다.
                  {meta.sheetCount > 3 ? ' 직원에게 말씀해주세요.' : ''}
                </p>
              )}
              {meta.savedPath && (
                <details className="mt-2 text-sm">
                  <summary>저장 위치 확인</summary>
                  <p className="break-all">{meta.savedPath}</p>
                </details>
              )}
              <TouchButton variant="ghost" className="mt-3" onClick={() => navigate(ROUTES.start)}>
                처음 화면으로
              </TouchButton>
            </div>
          )}
        </Container>
      </main>
    </>
  );
}
