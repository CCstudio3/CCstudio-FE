import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAsyncAction } from '@/hooks/useAsyncAction';
import AppHeader from '@/components/layout/AppHeader';
import Container from '@/components/layout/Container';
import PageNavigation from '@/components/layout/PageNavigation';
import Modal from '@/components/common/Modal';
import TouchButton from '@/components/common/TouchButton';
import AdminModal from '@/components/admin/AdminModal';
import * as catalogApi from '@/api/catalog';
import { ApiError } from '@/api/client';
import { useSessionStore } from '@/store/session';
import { ROUTES } from '@/paths';
import type { Program } from '@/types/api';

const PROGRAM_DETAILS: Record<
  Program['key'],
  { title: string; minutes: number; description: string; image: string; imagePosition?: string }
> = {
  'paper-diorama': {
    title: '종이 디오라마 만들기',
    minutes: 90,
    description: '소중한 순간을 입체로 담아, 나만의 작은 세상을 만들어보세요.',
    image: '/programs/paper-diorama.webp',
    imagePosition: '50% 40%',
  },
  'paper-doll': {
    title: '봉제인형 만들기',
    minutes: 90,
    description: '사랑하는 모습을 포근한 인형으로, 오래도록 곁에 간직해보세요.',
    image: '/programs/plush-doll.webp',
    imagePosition: '50% 15%',
  },
  'my-song': {
    title: '노래 만들기',
    minutes: 60,
    description: '우리만의 이야기를 멜로디에 담아, 세상에 하나뿐인 노래를 만들어보세요.',
    image: '/programs/song.webp',
  },
  'my-video': {
    title: '애니메이션 만들기',
    minutes: 90,
    description: '함께한 추억에 생기를 더해, 나만의 애니메이션으로 만나보세요.',
    image: '/programs/animation.webp',
  },
};

/**
 * 화면 1. 프로그램 4개를 전부 노출한다.
 * 디오라마 외 3개는 회색 처리하지 않고, 눌렀을 때 501 을 받아 "준비 중" 모달을 띄운다.
 */
export default function ProgramSelectPage() {
  const navigate = useNavigate();
  const selectProgram = useSessionStore((s) => s.selectProgram);
  const selectedProgram = useSessionStore((s) => s.snapshot?.program);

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

  const pick = async (program: Program) => {
    if (!program.available) {
      setNotReady(true);
      return;
    }
    if (useSessionStore.getState().snapshot?.program === program.key) {
      navigate(ROUTES.main);
      return;
    }
    try {
      await selectProgram(program.key);
      navigate(ROUTES.main);
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      if (error.code === 'PROGRAM_NOT_AVAILABLE') {
        setNotReady(true);
        return;
      }
      if (error.code === 'SESSION_LOCKED') {
        await useSessionStore.getState().refresh();
        if (useSessionStore.getState().snapshot?.program === program.key) {
          navigate(ROUTES.main);
          return;
        }
      }
      throw error;
    }
  };

  return (
    <>
      <AppHeader />
      <PageNavigation
        previous={{ to: ROUTES.start, label: '시작 화면' }}
        next={{ to: ROUTES.main, label: '시안 보기', disabled: !selectedProgram }}
        disabled={pending}
      />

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

          <div className="mx-auto mt-10 2xl:mt-12 w-full xl:w-[85%] 2xl:w-[68%] 2xl:min-w-[1040px] grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 items-start gap-4 2xl:gap-5">
            {programs.map((program) => {
              const details = PROGRAM_DETAILS[program.key];
              return (
                <button
                  key={program.key}
                  disabled={pending}
                  onClick={() => void run(() => pick(program))}
                  className="program-card group w-full min-w-0 flex flex-col overflow-hidden text-left rounded-[17px] bg-card
                  border border-line shadow-[0_2px_14px_rgba(60,34,80,0.04)]
                  transition-all hover:-translate-y-0.5 hover:border-brand-light
                  hover:shadow-[0_10px_26px_rgba(126,63,212,0.13)]
                  active:translate-y-0 active:border-brand"
                >
                  <img
                    src={details.image}
                    alt=""
                    width={768}
                    height={768}
                    decoding="async"
                    style={{ objectPosition: details.imagePosition }}
                    className="h-[40%] w-full shrink-0 object-cover"
                  />
                  <div className="flex flex-1 flex-col p-4 2xl:p-5">
                    <h2 className="text-lg 2xl:text-xl font-bold leading-snug break-keep">
                      {details.title}
                    </h2>
                    <p className="mt-2 text-sm leading-5 text-ink-soft break-keep">
                      {details.description}
                    </p>
                    <div className="mt-auto pt-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-base 2xl:text-lg font-bold text-brand">
                        {program.price.toLocaleString()}원
                      </span>
                      <span className="text-xs text-ink-soft">소요 시간 {details.minutes}분</span>
                    </div>
                  </div>
                </button>
              );
            })}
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
