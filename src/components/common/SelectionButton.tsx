import type { ButtonHTMLAttributes } from 'react';

interface SelectionButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  selected: boolean;
}

export default function SelectionButton({
  selected,
  className = '',
  children,
  ...props
}: SelectionButtonProps) {
  return (
    <button
      {...props}
      type="button"
      aria-pressed={selected}
      className={`min-h-12 rounded-xl border-2 px-4 py-2 text-base font-semibold transition-colors ${
        selected
          ? 'border-brand bg-brand-soft text-brand-dark'
          : 'border-line bg-card text-ink enabled:hover:border-brand-light'
      } ${className}`}
    >
      {children}
    </button>
  );
}
