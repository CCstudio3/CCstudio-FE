import type { BlueprintLayer } from '@/types/api';
import SelectionButton from '@/components/common/SelectionButton';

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
      <SelectionButton onClick={() => onSelect(null)} selected={selectedIndex === null}>
        전체
      </SelectionButton>
      {layers.map((layer) => (
        <SelectionButton
          key={layer.index}
          onClick={() => onSelect(layer.index)}
          selected={selectedIndex === layer.index}
        >
          {layer.index + 1}번 · {ROLE_LABEL[layer.role]}
        </SelectionButton>
      ))}
    </div>
  );
}
