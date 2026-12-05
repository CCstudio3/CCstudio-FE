import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAsyncAction } from '@/hooks/useAsyncAction';
import AppHeader from '@/components/layout/AppHeader';
import Container from '@/components/layout/Container';
import Modal from '@/components/common/Modal';
import TouchButton from '@/components/common/TouchButton';
import AdminModal from '@/components/admin/AdminModal';
import * as catalogApi from '@/api/catalog';
import { ApiError } from '@/api/client';
import { useSessionStore } from '@/store/session';
import { ROUTES } from '@/paths';
import type { Program } from '@/types/api';

/**
 * 화면 1. 프로그램 4개를 전부 노출한다.
 * 디오라마 외 3개는 회색 처리하지 않고, 눌렀을 때 501 을 받아 "준비 중" 모달을 띄운다.
 */
export default function ProgramSelectPage() {
  const navigate = useNavigate();
  const selectProgram = useSessionStore((s) => s.selectProgram);

  const [programs, setPrograms] = useState<Program[]>([]);
  const [notReady, setNotReady] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [catalogError, setCatalogError] = useState(false);
  const [reload, setReload] = useState(0);
  const { pending, run } = useAsyncAction();

  useEffect(() => {
    let active = true;
    setCatalogError(false);
    void catalogApi
      .getPrograms()
      .then((data) => {
        if (active) setPrograms(data);
      })
      .catch(() => {
        if (active) setCatalogError(true);
      });
    return () => {
      active = false;
    };
  }, [reload]);

  const goToCurrentStage = () => {
    const state = useSessionStore.getState().snapshot;
    navigate(
      state?.state === 'done' || state?.state === 'finalizing'
        ? ROUTES.download
        : state?.state === 'blueprinting'
          ? ROUTES.blueprint
          : ROUTES.main,
    );
  };

  const pick = async (program: Program) => {
    try {
      await selectProgram(program.key);
      goToCurrentStage();
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      if (error.code === 'PROGRAM_NOT_AVAILABLE') {
        setNotReady(true);
        return;
      }
      // 설계도를 확정한 뒤에는 프로그램을 다시 고를 수 없다. 하던 단계로 돌려보낸다.
      if (error.code === 'SESSION_LOCKED') {
        await useSessionStore.getState().refresh();
        goToCurrentStage();
        return;
      }
      throw error;
    }
  };

  return (
    <>
      <AppHeader />

      <main className="flex-1 min-h-0 overflow-y-auto">
        <Container size="wide" className="program-select-layout min-h-full">
          <div className="text-center shrink-0">
            <h1 className="text-3xl sm:text-[36px] font-bold leading-tight">
              무엇을 만들어볼까요?
            </h1>
            <p className="mt-2 text-ink-soft">만들고 싶은 프로그램을 하나 골라주세요.</p>
          </div>
          {catalogError && (
            <div role="alert" className="mt-6 text-center">
              <p>프로그램 목록을 불러오지 못했어요.</p>
              <TouchButton className="mt-3" onClick={() => setReload((v) => v + 1)}>
                다시 불러오기
              </TouchButton>
            </div>
          )}
          {!catalogError && programs.length === 0 && (
            <p role="status" className="mt-6 text-center">
              프로그램을 불러오고 있어요…
            </p>
          )}

          <div className="mt-10 2xl:mt-12 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 2xl:gap-6">
            {programs.map((program) => (
              <button
                key={program.key}
                disabled={pending}
                onClick={() => void run(() => pick(program))}
                className="program-card group flex flex-col text-left rounded-[var(--radius-card)] bg-card
                  border border-line p-7 2xl:p-8 shadow-[0_2px_14px_rgba(60,34,80,0.04)]
                  transition-all hover:-translate-y-0.5 hover:border-brand-light
                  hover:shadow-[0_10px_26px_rgba(126,63,212,0.13)]
                  active:translate-y-0 active:border-brand"
              >
                <h2 className="text-[26px] 2xl:text-[30px] font-bold leading-tight">
                  {program.title}
                </h2>
                <p className="mt-4 min-h-16 break-keep text-lg leading-8 text-ink-soft">
                  {program.description ?? ''}
                </p>
                <p className="mt-auto pt-8 text-[22px] 2xl:text-2xl font-bold text-brand">
                  {program.price.toLocaleString()}원
                </p>
              </button>
            ))}
          </div>
        </Container>
      </main>

      {/* 손님이 실수로 누르지 않도록 아주 작게. 클릭 영역은 44px 유지. */}
      <div className="shrink-0">
        <Container size="wide" className="flex justify-end pb-2">
          <button
            onClick={() => setAdminOpen(true)}
            aria-label="관리자"
            className="w-11 h-11 rounded-full text-ink-soft/20 text-xs"
          >
            ●
          </button>
        </Container>
      </div>

      <Modal
        open={notReady}
        title="준비 중입니다"
        onClose={() => setNotReady(false)}
        footer={<TouchButton onClick={() => setNotReady(false)}>확인</TouchButton>}
      >
        이 프로그램은 아직 준비 중이에요. 지금은 종이 디오라마를 이용하실 수 있습니다.
      </Modal>

      <AdminModal open={adminOpen} onClose={() => setAdminOpen(false)} />
    </>
  );
}
