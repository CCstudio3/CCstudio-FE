import SelectionButton from '@/components/common/SelectionButton';
import StepTitle from './StepTitle';
import type { Orientation } from '@/types/api';

interface OrientationSelectorProps {
  step: number;
  value: Orientation;
  onChange: (value: Orientation) => void;
}

export default function OrientationSelector({ step, value, onChange }: OrientationSelectorProps) {
  return (
    <section aria-labelledby="orientation-title">
      <h3 id="orientation-title" className="text-sm font-bold mb-2">
        <StepTitle step={step}>방향 고르기</StepTitle>
      </h3>
      <div className="flex gap-3">
        <SelectionButton
          className="flex-1"
          selected={value === 'landscape'}
          onClick={() => onChange('landscape')}
        >
          가로
        </SelectionButton>
        <SelectionButton
          className="flex-1"
          selected={value === 'portrait'}
          onClick={() => onChange('portrait')}
        >
          세로
        </SelectionButton>
      </div>
      <p className="mt-2 text-xs text-ink-soft">
        사진을 올리면 사진 모양에 맞춰 골라드려요. 원하면 직접 바꿀 수 있어요.
      </p>
    </section>
  );
}
