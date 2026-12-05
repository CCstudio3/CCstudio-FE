import type { LayerCount } from '@/types/api';
import SelectionButton from '@/components/common/SelectionButton';

interface LayerCountRadioProps {
  value: LayerCount;
  onChange: (value: LayerCount) => void;
  options?: LayerCount[];
}

export default function LayerCountRadio({
  value,
  onChange,
  options = [3, 4, 5],
}: LayerCountRadioProps) {
  return (
    <section>
      <h3 className="text-sm font-bold mb-2">레이어 구성</h3>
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
      <p className="mt-2 text-xs text-ink-soft">서 있는 레이어 수예요. 밑판은 별도로 만들어요.</p>
    </section>
  );
}
