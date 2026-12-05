import Skeleton from '@/components/common/Skeleton';
import TouchButton from '@/components/common/TouchButton';
import { useState } from 'react';
import type { Draft } from '@/types/api';
import { artStyleLabel } from './artStyles';

interface PreviewCarouselProps {
  drafts: Draft[];
  currentIndex: number;
  loading?: boolean;
  queuePosition?: number | null;
  onChangeIndex: (index: number) => void;
  onExpand: (draft: Draft) => void;
  onRetry: () => void;
}

/**
 * 프레젠테이션 컴포넌트. 데이터는 페이지가 가져오고 여기는 props 만 받는다.
 * 부모 높이를 꽉 채우고, 이미지는 남는 높이에 맞춰 줄어든다.
 */
export default function PreviewCarousel({
  drafts,
  currentIndex,
  loading = false,
  queuePosition = null,
  onChangeIndex,
  onExpand,
  onRetry,
}: PreviewCarouselProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  if (loading) {
    return (
      <Skeleton
        className="flex-1 min-h-0"
        label="시안을 만들고 있어요"
        queuePosition={queuePosition}
      />
    );
  }

  if (drafts.length === 0) {
    return (
      <div className="flex-1 min-h-0 rounded-xl border-2 border-dashed border-line grid place-items-center text-ink-soft">
        아직 만들어진 시안이 없어요
      </div>
    );
  }

  const current = drafts[Math.min(currentIndex, drafts.length - 1)];

  return (
    <>
      <p aria-label="현재 시안 정보" className="shrink-0 mb-3 text-sm text-ink-soft">
        시안 {current.no} · {artStyleLabel(current.artStyle)}
      </p>
      <div className="relative flex-1 min-h-0">
        {failedUrl === current.signedUrl ? (
          <div className="h-full grid place-content-center gap-3 text-center text-ink-soft">
            <p>시안 미리보기를 불러오지 못했어요.</p>
            <TouchButton
              variant="secondary"
              onClick={() => {
                setFailedUrl(null);
                onRetry();
              }}
            >
              미리보기 다시 불러오기
            </TouchButton>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onExpand(current)}
            aria-label={`시안 ${current.no} 확대`}
            className="w-full h-full"
          >
            <img
              src={current.signedUrl}
              onError={() => setFailedUrl(current.signedUrl)}
              alt={`시안 ${current.no}`}
              className="w-full h-full object-contain rounded-xl bg-surface-deep cursor-zoom-in"
            />
          </button>
        )}
        {drafts.length > 1 && (
          <>
            <ArrowButton side="left" onClick={() => onChangeIndex(Math.max(0, currentIndex - 1))} />
            <ArrowButton
              side="right"
              onClick={() => onChangeIndex(Math.min(drafts.length - 1, currentIndex + 1))}
            />
          </>
        )}
      </div>

      {drafts.length > 1 && (
        <div className="shrink-0 mt-3 flex gap-2.5">
          {drafts.map((draft, index) => (
            <button
              key={draft.draftId}
              onClick={() => onChangeIndex(index)}
              className={`w-20 h-14 rounded-lg overflow-hidden border-2 ${
                index === currentIndex ? 'border-brand' : 'border-transparent opacity-60'
              }`}
            >
              <img
                src={draft.thumbUrl ?? draft.signedUrl}
                alt={`시안 ${draft.no} 썸네일`}
                className="w-full h-full object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </>
  );
}

function ArrowButton({ side, onClick }: { side: 'left' | 'right'; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-label={side === 'left' ? '이전 시안' : '다음 시안'}
      className={`absolute top-1/2 -translate-y-1/2 ${side === 'left' ? 'left-3' : 'right-3'}
        w-14 h-14 rounded-full grid place-items-center text-white text-2xl`}
      style={{ background: 'rgba(0,0,0,0.35)' }}
    >
      {side === 'left' ? '‹' : '›'}
    </button>
  );
}
