import { useId } from 'react';
import StepTitle from './StepTitle';

interface TextFieldProps {
  title: string;
  /** 주면 제목 앞에 단계 번호를 붙인다. */
  step?: number;
  tag?: string;
  value: string;
  placeholder?: string;
  maxLength?: number;
  rows?: number;
  disabled?: boolean;
  hint?: string;
  onChange: (value: string) => void;
}

export default function TextField({
  title,
  step,
  tag,
  value,
  placeholder,
  maxLength = 300,
  rows = 3,
  disabled = false,
  hint,
  onChange,
}: TextFieldProps) {
  const inputId = useId();
  return (
    <section>
      <div className="flex items-baseline justify-between mb-2">
        {/* 번호와 태그는 label 밖에 두어 라벨 문구가 제목만 되게 한다. */}
        <div className="text-sm font-bold">
          {step === undefined ? (
            <label htmlFor={inputId}>{title}</label>
          ) : (
            <StepTitle step={step} tag={tag} muted={disabled}>
              <label htmlFor={inputId}>{title}</label>
            </StepTitle>
          )}
        </div>
        <span className="text-xs text-ink-soft">
          {value.length}/{maxLength}
        </span>
      </div>
      <textarea
        id={inputId}
        aria-describedby={hint ? `${inputId}-hint` : undefined}
        value={value}
        placeholder={placeholder}
        maxLength={maxLength}
        disabled={disabled}
        rows={rows}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-xl border border-line bg-card p-3 text-[15px] resize-none
          disabled:bg-surface-deep disabled:text-ink-soft placeholder:text-ink-soft/60"
      />
      {hint && (
        <p id={`${inputId}-hint`} className="mt-2 text-xs text-ink-soft">
          {hint}
        </p>
      )}
    </section>
  );
}
