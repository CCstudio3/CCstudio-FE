import type { ArtStyle, ArtStyleOption } from '@/types/api';
import { useState } from 'react';

interface ArtStyleCardsProps {
  options: ArtStyleOption[];
  value: ArtStyle | null;
  onChange: (style: ArtStyle) => void;
}

export default function ArtStyleCards({ options, value, onChange }: ArtStyleCardsProps) {
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  return (
    <section>
      <h3 className="text-sm font-bold mb-2">그림체</h3>
      <div className="grid grid-cols-3 gap-3">
        {options.map((option) => (
          <button
            key={option.key}
            onClick={() => onChange(option.key)}
            aria-pressed={value === option.key}
            className={`rounded-xl overflow-hidden border-2 text-left ${
              value === option.key ? 'border-brand' : 'border-line'
            }`}
          >
            {failedImages[option.thumbUrl] ? (
              <span className="h-16 grid place-items-center bg-surface-deep text-xs text-ink-soft">
                예시 이미지 준비 중
              </span>
            ) : (
              <img
                src={option.thumbUrl}
                alt={option.title}
                className="w-full h-16 object-cover"
                onError={() =>
                  setFailedImages((previous) => ({ ...previous, [option.thumbUrl]: true }))
                }
              />
            )}
            <span className="block px-3 py-1.5 text-xs font-semibold">{option.title}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
