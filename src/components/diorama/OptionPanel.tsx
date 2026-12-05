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
  /** 첫 시안이 완성되면 꾸미기는 잠그고 추가 요청을 연다. */
  hasDrafts: boolean;
  readOnly?: boolean;
  onPatch: (patch: Partial<DioramaInput>) => void;
  onPickFile: (file: File) => void;
  onRemoveFile: () => void;
  onRetryReference: () => void;
  onSelectOrientation: (orientation: Orientation) => void;
}

/** 입력 저장은 페이지의 디바운스 훅이 맡는다. */
export default function OptionPanel({
  input,
  artStyles,
  layerCounts,
  referencePreviewUrl,
  uploading,
  hasDrafts,
  readOnly = false,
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
        title="시안 꾸미기"
        value={input.decoration}
        disabled={hasDrafts || readOnly}
        placeholder="사진 속에 남기고 싶은 것, 원하는 분위기나 옷차림을 자유롭게 적어주세요."
        rows={5}
        hint={
          readOnly
            ? '완료한 시안의 꾸미기 내용이에요.'
            : hasDrafts
              ? '시안이 완성되었어요. 바꾸고 싶은 부분은 아래 ‘추가 요청’에 적어주세요.'
              : '아래 버튼을 누르면 프롬프트 예시 문장이 추가돼요. {{ }} 안의 내용은 원하는 모습에 맞게 바꿔주세요.'
        }
        onChange={(decoration) => onPatch({ decoration })}
      />
      <div className="flex flex-wrap gap-2 -mt-3" aria-label="시안 꾸미기 프롬프트 예시">
        {DECORATION_EXAMPLES.map((example) => (
          <button
            type="button"
            key={example.label}
            disabled={hasDrafts || readOnly}
            className="min-h-11 px-3 rounded-xl border border-line bg-card text-sm text-ink-soft enabled:hover:bg-surface-deep disabled:cursor-not-allowed disabled:opacity-50 transition-colors"
            onClick={() => {
              if (hasDrafts || readOnly) return;
              const decoration = [input.decoration, `프롬프트 예시: ${example.text}`]
                .filter(Boolean)
                .join('\n');
              if (decoration.length > 300) {
                toast.info(
                  '300자까지 적을 수 있어요. 내용을 조금 줄이면 예시 문장을 넣을 수 있어요.',
                );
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
        disabled={!hasDrafts || readOnly}
        placeholder={
          readOnly
            ? '완료한 시안의 추가 요청 내용이에요.'
            : hasDrafts
              ? '시안에서 바꾸고 싶은 부분을 적어주세요. 예: 고양이를 조금 더 작게 해주세요.'
              : '시안이 완성되면 이곳에서 원하는 부분을 바꿔볼 수 있어요.'
        }
        hint={
          readOnly
            ? '확정된 작업이에요. 위쪽 버튼으로 시안과 설계도를 다시 보거나 다운로드할 수 있어요.'
            : hasDrafts
              ? '지금 보고 있는 시안을 바탕으로 수정해드려요. 내용을 적고 ‘시안 만들기’를 눌러주세요.'
              : undefined
        }
        onChange={(extraRequest) => onPatch({ extraRequest })}
      />
    </div>
  );
}
