import ReferenceUploader from './ReferenceUploader';
import ArtStyleCards from './ArtStyleCards';
import OrientationSelector from './OrientationSelector';
import LayerCountRadio from './LayerCountRadio';
import TextField from './TextField';
import { toast } from '@/store/toast';
import type { ArtStyleOption, DioramaInput, LayerCount, Orientation } from '@/types/api';

const DECORATION_EXAMPLES = [
  {
    label: '구성품·추가·표정',
    text: '구성품은 {{서 있는 사람}}, {{화분}}, {{창문}}을 유지하고 나머지는 제외해줘. {{서 있는 사람}} 왼쪽에 {{흰색 고양이}}를 추가해줘. {{서 있는 사람}}의 표정은 {{활짝 웃는 표정}}으로 바꿔줘.',
  },
  {
    label: '분위기',
    text: '전체 분위기는 {{따뜻한 크리스마스 저녁}}으로 바꿔줘. 배경에 {{은은한 조명과 눈}}을 더하고, 색감은 {{포근한 빨강과 금색}}으로 맞춰줘.',
  },
  {
    label: '옷차림',
    text: '{{서 있는 사람}}의 옷을 {{흰색 털 장식이 있는 빨간 산타복}}으로 바꿔줘. {{산타 모자와 검은 부츠}}도 착용하게 해줘. 얼굴과 표정, 자세는 그대로 유지해줘.',
  },
] as const;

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
        placeholder="구성품·분위기·옷차림 등 원하는 모습을 적거나 아래 예시를 눌러보세요"
        rows={5}
        hint="예시를 누르면 문장이 추가돼요. {{중괄호 안}}을 원하는 내용으로 바꿔주세요."
        onChange={(decoration) => onPatch({ decoration })}
      />
      <div className="flex flex-wrap gap-2 -mt-3" aria-label="꾸미기 예시">
        {DECORATION_EXAMPLES.map((example) => (
          <button
            type="button"
            key={example.label}
            className="min-h-11 px-3 rounded-xl border border-line bg-card text-sm text-ink-soft hover:bg-surface-deep transition-colors"
            onClick={() => {
              const decoration = [input.decoration, example.text].filter(Boolean).join('\n');
              if (decoration.length > 300) {
                toast.info('예시를 추가하면 300자를 넘어요. 입력 내용을 줄인 뒤 다시 눌러주세요.');
                return;
              }
              onPatch({ decoration });
            }}
          >
            {example.label}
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
