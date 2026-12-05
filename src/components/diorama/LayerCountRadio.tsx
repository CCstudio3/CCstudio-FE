import type { LayerCount } from '@/types/api';
import SelectionButton from '@/components/common/SelectionButton';
import StepTitle from './StepTitle';

interface LayerCountRadioProps {
  step: number;
  value: LayerCount;
  onChange: (value: LayerCount) => void;
  options?: LayerCount[];
}

export default function LayerCountRadio({
  step,
  value,
  onChange,
  options = [3, 4, 5],
}: LayerCountRadioProps) {
  return (
    <section>
      <h3 className="text-sm font-bold mb-2">
        <StepTitle step={step}>몇 겹으로 세울까요?</StepTitle>
      </h3>
      <div className="flex gap-3">
        {options.map((option) => (
          <SelectionButton
            key={option}
            onClick={() => onChange(option)}
            selected={value === option}
            className="flex-1"
          >
            {option}단
          </SelectionButton>
        ))}
      </div>
      <p className="mt-2 text-xs text-ink-soft">
        그림을 앞뒤로 겹쳐 세울 장 수예요. 많을수록 더 입체적이에요. 바닥에 까는 밑판은 따로 드려요.
      </p>
    </section>
  );
}
