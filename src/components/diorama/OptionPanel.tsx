import ReferenceUploader from './ReferenceUploader';
import ArtStyleCards from './ArtStyleCards';
import OrientationSelector from './OrientationSelector';
import LayerCountRadio from './LayerCountRadio';
import TextField from './TextField';
import type { ArtStyleOption, DioramaInput, LayerCount, Orientation } from '@/types/api';

interface OptionPanelProps {
  input: DioramaInput;
  artStyles: ArtStyleOption[];
  layerCounts: LayerCount[];
  referencePreviewUrl: string | null;
  uploading?: boolean;
  /** 첫 시안이 나오기 전에는 '추가 요청'을 막는다 */
  extraRequestEnabled: boolean;
  onPatch: (patch: Partial<DioramaInput>) => void;
  onPickFile: (file: File) => void;
  onRemoveFile: () => void;
  onRetryReference: () => void;
  onSelectOrientation: (orientation: Orientation) => void;
}

/** 순수 프레젠테이션. 저장(PUT)은 페이지의 디바운스 훅이 맡는다. */
export default function OptionPanel({
  input,
  artStyles,
  layerCounts,
  referencePreviewUrl,
  uploading,
  extraRequestEnabled,
  onPatch,
  onPickFile,
  onRemoveFile,
  onRetryReference,
  onSelectOrientation,
}: OptionPanelProps) {
  return (
    <div className="flex flex-col gap-5">
      <ReferenceUploader
        previewUrl={referencePreviewUrl}
        uploading={uploading}
        onPick={onPickFile}
        onRemove={onRemoveFile}
        onRetry={onRetryReference}
      />

      <OrientationSelector value={input.orientation} onChange={onSelectOrientation} />

      <ArtStyleCards
        options={artStyles}
        value={input.artStyle}
        onChange={(artStyle) => onPatch({ artStyle })}
      />

      <TextField
        title="꾸미기"
        value={input.decoration}
        placeholder="바닥·양옆·인물에 추가하고 싶은 것을 적어주세요"
        onChange={(decoration) => onPatch({ decoration })}
      />
      <div className="flex flex-wrap gap-2 -mt-3" aria-label="꾸미기 예시">
        {['바닥에 바다와 모래사장', '양옆에 야자수', '인물 주변에 꽃'].map((example) => (
          <button
            type="button"
            key={example}
            className="min-h-11 px-3 rounded-xl border border-line text-xs text-ink-soft"
            onClick={() =>
              onPatch({
                decoration: [input.decoration, example].filter(Boolean).join(', ').slice(0, 300),
              })
            }
          >
            {example}
          </button>
        ))}
      </div>

      <LayerCountRadio
        value={input.layerCount}
        options={layerCounts}
        onChange={(layerCount) => onPatch({ layerCount })}
      />

      <TextField
        title="추가 요청"
        value={input.extraRequest}
        disabled={!extraRequestEnabled}
        placeholder={
          extraRequestEnabled
            ? '고치고 싶은 부분을 적어주세요'
            : '먼저 시안을 만든 뒤 수정할 수 있어요'
        }
        onChange={(extraRequest) => onPatch({ extraRequest })}
      />
    </div>
  );
}
