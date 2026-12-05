import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import KioskFrame from './KioskFrame';
import ToastHost from '@/components/common/ToastHost';
import { useSessionBootstrap } from '@/hooks/useSessionBootstrap';
import { useDebouncedInputSave } from '@/hooks/useDebouncedInputSave';
import { useJobPolling } from '@/hooks/useJobPolling';
import { useSessionStore } from '@/store/session';
import { toast } from '@/store/toast';
import { ApiError } from '@/api/client';
import TouchButton from '@/components/common/TouchButton';

export default function AppLayout() {
  const snapshot = useSessionBootstrap();
  const bootError = useSessionStore((s) => s.bootError);
  const bootstrap = useSessionStore((s) => s.bootstrap);
  const saveError = useSessionStore((s) => s.saveError);
  const saveInput = useSessionStore((s) => s.saveInput);
  const refresh = useSessionStore((s) => s.refresh);
  useDebouncedInputSave();
  const sid = snapshot?.sessionId;
  const [jobFailure, setJobFailure] = useState<{ sid: string; message: string } | null>(null);
  const polling = useJobPolling(snapshot?.activeJobId ?? null, {
    onSucceeded: async () => {
      if (useSessionStore.getState().snapshot?.sessionId !== sid) return;
      setJobFailure(null);
      await refresh();
    },
    onFailed: async (error, failedJob) => {
      const store = useSessionStore.getState();
      const current = store.snapshot;
      if (!current || current.sessionId !== sid || current.activeJobId !== failedJob.jobId) return;
      // A known terminal job must not keep controls locked while refresh hangs.
      store.updateSnapshot({
        activeJobId: null,
        state: current.state === 'finalizing' ? 'blueprinting' : current.state,
      });
      setJobFailure({ sid: current.sessionId, message: error.message });
      toast.error(error.message);
      try {
        await refresh();
      } catch {
        // Keep the failure visible and navigation available during a disconnection.
      }
    },
    onError: async (error) => {
      if (
        useSessionStore.getState().snapshot?.sessionId === sid &&
        error instanceof ApiError &&
        error.code === 'SESSION_NOT_FOUND'
      ) {
        // 작업이 없는 경우와 실제 세션 만료를 세션 API로 구분한다.
        await refresh();
      }
    },
  });

  return (
    <KioskFrame>
      {snapshot ? (
        <>
          {jobFailure && jobFailure.sid === sid && !snapshot.activeJobId && (
            <div
              role="alert"
              aria-label="작업 실패"
              className="shrink-0 flex items-center justify-center gap-3 p-2 bg-brand-soft text-sm"
            >
              <span>{jobFailure.message}</span>
              <TouchButton variant="secondary" onClick={() => setJobFailure(null)}>
                닫기
              </TouchButton>
            </div>
          )}
          {saveError && (
            <div
              role="alert"
              className="shrink-0 flex items-center justify-center gap-3 p-2 bg-brand-soft text-sm"
            >
              <span>입력을 저장하지 못했어요. {saveError}</span>
              <TouchButton variant="secondary" onClick={() => void saveInput().catch(() => {})}>
                저장 재시도
              </TouchButton>
            </div>
          )}
          {polling.error && (
            <div
              role="alert"
              className="shrink-0 flex items-center justify-center gap-3 p-2 bg-brand-soft text-sm"
            >
              <span>작업 상태를 확인하지 못했어요. {polling.error}</span>
              <TouchButton variant="secondary" onClick={polling.retry}>
                상태 다시 확인
              </TouchButton>
            </div>
          )}
          <Outlet context={polling} />
        </>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center gap-4 text-ink-soft">
          <p role={bootError ? 'alert' : 'status'}>{bootError ?? '준비하고 있어요…'}</p>
          {bootError && <TouchButton onClick={() => void bootstrap()}>다시 시도</TouchButton>}
        </div>
      )}
      <ToastHost />
    </KioskFrame>
  );
}
