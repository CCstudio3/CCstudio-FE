import type { ArtStyle, ArtStyleOption } from '@/types/api';
import SelectionButton from '@/components/common/SelectionButton';
import StepTitle from './StepTitle';

interface ArtStyleCardsProps {
  step: number;
  options: ArtStyleOption[];
  value: ArtStyle | null;
  onChange: (style: ArtStyle) => void;
}

export default function ArtStyleCards({ step, options, value, onChange }: ArtStyleCardsProps) {
  return (
    <section>
      <h3 className="text-sm font-bold mb-2">
        <StepTitle step={step} tag="필수">
          그림체 고르기
        </StepTitle>
      </h3>
      <div className="grid grid-cols-3 gap-3">
        {options.map((option) => (
          <SelectionButton
            key={option.key}
            onClick={() => onChange(option.key)}
            selected={value === option.key}
          >
            {option.title}
          </SelectionButton>
        ))}
      </div>
      <p className="mt-2 text-xs text-ink-soft">
        어떤 느낌의 그림으로 만들지 골라주세요. 그림체를 골라야 시안을 만들 수 있어요.
      </p>
    </section>
  );
}
