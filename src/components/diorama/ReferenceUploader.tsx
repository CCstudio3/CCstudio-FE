import { useId, useState } from 'react';
import { toast } from '@/store/toast';
import TouchButton from '@/components/common/TouchButton';
import StepTitle from './StepTitle';

interface ReferenceUploaderProps {
  step: number;
  previewUrl: string | null;
  uploading?: boolean;
  onPick: (file: File) => void;
  onRemove: () => void;
  onRetry: () => void;
}

export default function ReferenceUploader({
  step,
  previewUrl,
  uploading = false,
  onPick,
  onRemove,
  onRetry,
}: ReferenceUploaderProps) {
  const inputId = useId();
  const [dragging, setDragging] = useState(false);
  const [failedPreview, setFailedPreview] = useState<string | null>(null);
  const pick = (file?: File) => {
    if (!file || uploading) return;
    if (!['image/jpeg', 'image/png'].includes(file.type))
      return toast.error('JPG 또는 PNG 사진만 올릴 수 있어요.');
    if (!file.size) return toast.error('사진 파일이 비어 있어요. 다른 사진을 골라주세요.');
    if (file.size > 20 * 1024 * 1024)
      return toast.error('사진은 20MB까지 올릴 수 있어요. 용량이 더 작은 사진을 골라주세요.');
    onPick(file);
  };
  return (
    <section>
      <h3 className="text-sm font-bold mb-2">
        <StepTitle step={step}>사진 올리기</StepTitle>
      </h3>
      {previewUrl ? (
        <div
          className={`relative ${failedPreview === previewUrl ? 'w-full max-w-xs' : 'w-36 h-24'}`}
        >
          {failedPreview === previewUrl ? (
            <div className="rounded-xl border border-line p-3 text-sm text-ink-soft">
              <p>사진은 저장되어 있지만 화면에 표시하지 못했어요. 다시 불러와주세요.</p>
              <TouchButton
                variant="secondary"
                className="mt-2"
                disabled={uploading}
                onClick={() => {
                  setFailedPreview(null);
                  onRetry();
                }}
              >
                사진 다시 불러오기
              </TouchButton>
            </div>
          ) : (
            <img
              src={previewUrl}
              alt="업로드한 사진"
              onError={() => setFailedPreview(previewUrl)}
              className="w-full h-full object-cover rounded-xl"
            />
          )}
          <button
            type="button"
            disabled={uploading}
            onClick={onRemove}
            aria-label="사진 삭제"
            className="absolute -top-2 -right-2 w-11 h-11 rounded-full bg-ink text-white grid place-items-center"
          >
            ×
          </button>
        </div>
      ) : (
        <div
          onDragOver={(event) => {
            event.preventDefault();
            if (!event.currentTarget.closest('fieldset')?.disabled) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            if (!event.currentTarget.closest('fieldset')?.disabled)
              pick(event.dataTransfer.files[0]);
          }}
        >
          <label
            htmlFor={inputId}
            className={`w-full min-h-24 rounded-xl border-2 border-dashed grid place-items-center p-3 text-sm text-ink-soft cursor-pointer ${dragging ? 'border-brand bg-brand-soft' : 'border-line'}`}
          >
            {uploading
              ? '사진을 살펴보고 있어요. 잠시만 기다려주세요…'
              : '여기를 눌러 사진을 고르거나, 사진을 끌어다 놓아주세요.'}
            <input
              id={inputId}
              type="file"
              accept="image/jpeg,image/png"
              disabled={uploading}
              className="sr-only"
              onChange={(event) => {
                pick(event.target.files?.[0]);
                event.target.value = '';
              }}
            />
          </label>
        </div>
      )}
      <p className="mt-2 text-xs text-ink-soft">
        디오라마로 만들고 싶은 사진 한 장을 올려주세요. JPG·PNG, 20MB까지 올릴 수 있어요.
      </p>
    </section>
  );
}
