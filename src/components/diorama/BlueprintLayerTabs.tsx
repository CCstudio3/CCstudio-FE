import type { BlueprintLayer } from '@/types/api';

interface BlueprintLayerTabsProps {
  layers: BlueprintLayer[];
  selectedIndex: number | null;
  onSelect: (index: number | null) => void;
}

const ROLE_LABEL: Record<BlueprintLayer['role'], string> = {
  base: '밑판',
  mid: '중간',
  back: '뒷판',
};

export default function BlueprintLayerTabs({
  layers,
  selectedIndex,
  onSelect,
}: BlueprintLayerTabsProps) {
  return (
    <div className="flex gap-2 flex-wrap">
      <button
        onClick={() => onSelect(null)}
        aria-pressed={selectedIndex === null}
        className={`h-11 px-4 rounded-xl border-2 text-sm font-semibold ${
          selectedIndex === null ? 'border-brand bg-brand-soft' : 'border-line'
        }`}
      >
        전체
      </button>
      {layers.map((layer) => (
        <button
          key={layer.index}
          onClick={() => onSelect(layer.index)}
          aria-pressed={selectedIndex === layer.index}
          className={`h-11 px-4 rounded-xl border-2 text-sm font-semibold ${
            selectedIndex === layer.index ? 'border-brand bg-brand-soft' : 'border-line'
          }`}
        >
          {layer.index + 1}번 · {ROLE_LABEL[layer.role]}
        </button>
      ))}
    </div>
  );
}
