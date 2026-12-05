import SelectionButton from '@/components/common/SelectionButton';
import type { Orientation } from '@/types/api';

interface OrientationSelectorProps {
  value: Orientation;
  onChange: (value: Orientation) => void;
}

export default function OrientationSelector({ value, onChange }: OrientationSelectorProps) {
  return (
    <section aria-labelledby="orientation-title">
      <h3 id="orientation-title" className="text-sm font-bold mb-2">
        시안 방향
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
      <p className="mt-2 text-xs text-ink-soft">선택한 방향으로 다음 시안을 만들어요.</p>
    </section>
  );
}
