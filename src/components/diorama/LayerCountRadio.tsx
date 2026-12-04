import type { LayerCount } from '@/types/api';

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
          <button
            key={option}
            onClick={() => onChange(option)}
            aria-pressed={value === option}
            className={`flex-1 min-h-11 rounded-xl border-2 font-semibold ${
              value === option ? 'border-brand bg-brand-soft text-brand-dark' : 'border-line'
            }`}
          >
            {option}단
          </button>
        ))}
      </div>
    </section>
  );
}
