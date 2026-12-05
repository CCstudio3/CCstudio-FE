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
  /** 첫 시안이 완성되면 꾸미기(4단계)는 잠그고 시안 고치기(6단계)를 연다. */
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
    <div className="flex flex-col gap-6 pt-1">
      <ReferenceUploader
        step={1}
        previewUrl={referencePreviewUrl}
        uploading={uploading}
        onPick={onPickFile}
        onRemove={onRemoveFile}
        onRetry={onRetryReference}
      />

      <OrientationSelector step={2} value={input.orientation} onChange={onSelectOrientation} />

      <ArtStyleCards
        step={3}
        options={artStyles}
        value={input.artStyle}
        onChange={(artStyle) => onPatch({ artStyle })}
      />

      <div className="flex flex-col gap-2">
        <TextField
          step={4}
          tag="선택"
          title="원하는 모습 적기"
          value={input.decoration}
          disabled={hasDrafts || readOnly}
          placeholder="예: 사람과 화분만 남기고, 따뜻한 크리스마스 분위기로 만들어주세요."
          rows={5}
          hint={
            readOnly
              ? '이 시안을 만들 때 적은 내용이에요.'
              : hasDrafts
                ? '첫 시안을 만들 때 적은 내용이에요. 바꾸고 싶은 부분은 아래 6번 ‘시안 고치기’에 적어주세요.'
                : '비워둬도 괜찮아요. 무엇을 적을지 모르겠다면 아래 예시를 눌러보세요. {{ }} 안의 말만 원하는 대로 바꾸면 돼요.'
          }
          onChange={(decoration) => onPatch({ decoration })}
        />
        <div className="flex flex-wrap gap-2" aria-label="원하는 모습 예시 문장">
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
                    '300자까지 적을 수 있어요. 적은 내용을 조금 줄이면 예시를 넣을 수 있어요.',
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
      </div>

      <LayerCountRadio
        step={5}
        value={input.layerCount}
        options={layerCounts}
        onChange={(layerCount) => onPatch({ layerCount })}
      />

      <TextField
        step={6}
        tag="시안이 나온 뒤"
        title="시안 고치기"
        value={input.extraRequest}
        disabled={!hasDrafts || readOnly}
        placeholder={
          readOnly
            ? '이 시안을 고칠 때 적은 내용이에요.'
            : hasDrafts
              ? '예: 고양이를 조금 더 작게 해주세요.'
              : '첫 시안이 나오면 여기에 고치고 싶은 부분을 적을 수 있어요.'
        }
        hint={
          readOnly
            ? '완성된 작업이에요. 위쪽 버튼으로 시안과 설계도를 다시 보거나 다운로드할 수 있어요.'
            : hasDrafts
              ? '지금 화면에 보이는 시안을 바탕으로 고쳐드려요. 적은 뒤 ‘시안 만들기’를 눌러주세요.'
              : undefined
        }
        onChange={(extraRequest) => onPatch({ extraRequest })}
      />
    </div>
  );
}
