import { useNavigate } from 'react-router-dom';
import Container from './Container';
import TouchButton from '@/components/common/TouchButton';
import { useAsyncAction } from '@/hooks/useAsyncAction';
import { useSessionStore } from '@/store/session';

interface PageLink {
  to: string;
  label: string;
  disabled?: boolean;
}

interface PageNavigationProps {
  previous: PageLink;
  next?: PageLink;
  disabled?: boolean;
}

export default function PageNavigation({ previous, next, disabled }: PageNavigationProps) {
  const navigate = useNavigate();
  const { pending, run } = useAsyncAction();
  const go = (to: string) =>
    run(async () => {
      const store = useSessionStore.getState();
      const snapshot = store.snapshot;
      if (!snapshot) return;
      if (!['finalizing', 'done'].includes(snapshot.state)) await store.saveInput();
      if (useSessionStore.getState().snapshot?.sessionId !== snapshot.sessionId) return;
      navigate(to);
    });
  return (
    <nav aria-label="페이지 이동" className="shrink-0">
      <Container size="wide" className="flex items-center justify-between py-2">
        <TouchButton
          variant="ghost"
          className="px-3"
          aria-label={`이전: ${previous.label}`}
          title={previous.label}
          disabled={disabled || pending || previous.disabled}
          onClick={() => void go(previous.to)}
        >
          <span aria-hidden="true">← </span>이전
        </TouchButton>
        {next && (
          <TouchButton
            variant="ghost"
            className="px-3"
            aria-label={`다음: ${next.label}`}
            title={next.label}
            disabled={disabled || pending || next.disabled}
            onClick={() => void go(next.to)}
          >
            다음<span aria-hidden="true"> →</span>
          </TouchButton>
        )}
      </Container>
    </nav>
  );
}
