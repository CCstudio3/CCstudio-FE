import { useId } from 'react';

interface TextFieldProps {
  title: string;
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
        <label htmlFor={inputId} className="text-sm font-bold">
          {title}
        </label>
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
        <p id={`${inputId}-hint`} className="mt-1.5 text-xs text-ink-soft">
          {hint}
        </p>
      )}
    </section>
  );
}
