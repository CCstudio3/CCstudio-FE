import TouchButton from '@/components/common/TouchButton';
import type { Quota } from '@/types/api';

export type DisabledReason =
  'generating' | 'quota' | 'missingInput' | 'missingDraft' | 'loading' | 'completed' | null;

interface QuotaButtonProps {
  label: string;
  quota: Quota;
  disabledReason: DisabledReason;
  variant?: 'primary' | 'secondary';
  onClick: () => void;
}

const TOOLTIP: Record<Exclude<DisabledReason, null>, string> = {
  generating: '만들고 있어요. 잠시만 기다려주세요.',
  quota: '기회를 모두 사용했어요. 직원에게 말씀해주세요.',
  missingInput: '그림체를 먼저 골라주세요.',
  missingDraft: '먼저 시안을 만들어주세요.',
  loading: '잠시만 기다려주세요.',
  completed: '확정된 작업이에요. 시안과 설계도를 다시 볼 수 있어요.',
};

/**
 * 괄호 안 숫자는 used/limit 이다. 1/3 은 "3번 중 1번 썼다"는 뜻.
 * 비활성 사유 3종의 안내 문구를 서로 다르게 보여준다.
 */
export default function QuotaButton({
  label,
  quota,
  disabledReason,
  variant = 'primary',
  onClick,
}: QuotaButtonProps) {
  return (
    <div className="w-full">
      <TouchButton
        block
        variant={variant}
        className="h-14 text-base"
        disabled={disabledReason !== null}
        onClick={onClick}
      >
        {label} ({quota.used}/{quota.limit})
      </TouchButton>
      {disabledReason && (
        <p className="mt-1.5 text-xs text-ink-soft text-center">{TOOLTIP[disabledReason]}</p>
      )}
    </div>
  );
}
