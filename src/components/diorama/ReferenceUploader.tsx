import { useId, useState } from 'react';
import { toast } from '@/store/toast';
import TouchButton from '@/components/common/TouchButton';

interface ReferenceUploaderProps {
  previewUrl: string | null;
  uploading?: boolean;
  onPick: (file: File) => void;
  onRemove: () => void;
  onRetry: () => void;
}

export default function ReferenceUploader({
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
    if (!file.size || file.size > 20 * 1024 * 1024)
      return toast.error('사진은 0바이트보다 크고 20MB 이하여야 해요.');
    onPick(file);
  };
  return (
    <section>
      <h3 className="text-sm font-bold mb-2">레퍼런스 사진</h3>
      {previewUrl ? (
        <div
          className={`relative ${failedPreview === previewUrl ? 'w-full max-w-xs' : 'w-36 h-24'}`}
        >
          {failedPreview === previewUrl ? (
            <div className="rounded-xl border border-line p-3 text-sm text-ink-soft">
              <p>사진이 등록되어 있어요. 미리보기를 불러올 수 없어요.</p>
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
            {uploading ? '사진을 확인하고 있어요…' : '사진을 끌어다 놓거나 눌러서 선택'}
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
      <p className="mt-2 text-xs text-ink-soft">JPG·PNG, 최대 20MB</p>
    </section>
  );
}
