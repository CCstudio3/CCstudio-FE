import type { ArtStyle, ArtStyleOption } from '@/types/api';
import SelectionButton from '@/components/common/SelectionButton';

interface ArtStyleCardsProps {
  options: ArtStyleOption[];
  value: ArtStyle | null;
  onChange: (style: ArtStyle) => void;
}

export default function ArtStyleCards({ options, value, onChange }: ArtStyleCardsProps) {
  return (
    <section>
      <h3 className="text-sm font-bold mb-2">그림체</h3>
      <div className="grid grid-cols-3 gap-3">
        {options.map((option) => (
          <SelectionButton
            key={option.key}
            onClick={() => onChange(option.key)}
            selected={value === option.key}
          >
            {option.title}
            {option.key === 'disney' && (
              <span className="block mt-1 text-xs font-normal">클래식 손그림 2D</span>
            )}
          </SelectionButton>
        ))}
      </div>
      <p className="mt-2 text-xs text-ink-soft">선택한 그림체로 다음 시안을 만들어요.</p>
    </section>
  );
}
