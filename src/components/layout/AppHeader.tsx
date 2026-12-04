import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '@/paths';
import { BrandMark, BrandWordmark } from './BrandLogo';
import Container from './Container';
import { useSessionStore } from '@/store/session';
import { useAsyncAction } from '@/hooks/useAsyncAction';
import { useNavigate } from 'react-router-dom';

interface AppHeaderProps {
  /** 로고 오른쪽에 붙는 화면 이름 */
  title?: string;
  right?: ReactNode;
}

/** 모든 화면 왼쪽 위에 로고. 누르면 처음 화면으로 가지만 세션은 그대로 살아있다. */
export default function AppHeader({ title, right }: AppHeaderProps) {
  const navigate = useNavigate();
  const { pending, run } = useAsyncAction();
  return (
    <header className="shrink-0 border-b border-line">
      <Container size="wide" className="h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            to={ROUTES.programSelect}
            aria-label="처음 화면"
            aria-disabled={pending}
            onClick={(event) => {
              if (
                event.button !== 0 ||
                event.metaKey ||
                event.ctrlKey ||
                event.shiftKey ||
                event.altKey
              )
                return;
              event.preventDefault();
              void run(async () => {
                await useSessionStore.getState().saveInput();
                navigate(ROUTES.programSelect);
              });
            }}
            className="flex items-center gap-2.5 h-11 px-2 -mx-2 rounded-xl active:bg-brand-soft"
          >
            <BrandMark size={34} />
            <BrandWordmark />
          </Link>
          {title && (
            <>
              <span className="text-line text-xl">/</span>
              <span className="text-base text-ink-soft">{title}</span>
            </>
          )}
        </div>
        {right}
      </Container>
    </header>
  );
}
