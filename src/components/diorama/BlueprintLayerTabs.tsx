import type { BlueprintLayer } from '@/types/api';
import SelectionButton from '@/components/common/SelectionButton';

export type BlueprintView =
  | { kind: 'all' }
  | { kind: 'base' }
  | { kind: 'layer'; index: number }
  | { kind: 'sheet'; index: number };

interface BlueprintLayerTabsProps {
  layers: BlueprintLayer[];
  hasBase: boolean;
  sheetCount: number;
  view: BlueprintView;
  onSelect: (view: BlueprintView) => void;
}

const ROLE_LABEL: Record<BlueprintLayer['role'], string> = {
  mid: '중간',
  back: '뒷판',
};

export default function BlueprintLayerTabs({
  layers,
  hasBase,
  sheetCount,
  view,
  onSelect,
}: BlueprintLayerTabsProps) {
  return (
    <div className="space-y-3">
      <div className="flex gap-2 flex-wrap" aria-label="시안과 구성품">
        <SelectionButton onClick={() => onSelect({ kind: 'all' })} selected={view.kind === 'all'}>
          전체
        </SelectionButton>
        {hasBase && (
          <SelectionButton
            onClick={() => onSelect({ kind: 'base' })}
            selected={view.kind === 'base'}
          >
            밑판
          </SelectionButton>
        )}
        {layers.map((layer) => (
          <SelectionButton
            key={layer.index}
            onClick={() => onSelect({ kind: 'layer', index: layer.index })}
            selected={view.kind === 'layer' && view.index === layer.index}
          >
            {layer.index + 1}번 · {ROLE_LABEL[layer.role]}
          </SelectionButton>
        ))}
      </div>
      {sheetCount > 0 && (
        <section aria-label="인쇄 도면">
          <p className="mb-2 text-sm font-bold">인쇄 도면 · 접착면·날개·지지대 포함</p>
          <div className="flex gap-2 flex-wrap">
            {Array.from({ length: sheetCount }, (_, index) => (
              <SelectionButton
                key={index}
                onClick={() => onSelect({ kind: 'sheet', index })}
                selected={view.kind === 'sheet' && view.index === index}
              >
                도면 {index + 1}
              </SelectionButton>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
