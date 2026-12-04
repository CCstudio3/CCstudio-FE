import { useToastStore } from '@/store/toast';

const TONE = {
  info: 'bg-ink text-white',
  success: 'bg-brand text-white',
  error: 'bg-danger text-white',
} as const;

export default function ToastHost() {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);

  if (toasts.length === 0) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-10 left-1/2 -translate-x-1/2 z-[60] flex flex-col gap-2 items-center"
    >
      {toasts.map((item) => (
        <button
          key={item.id}
          onClick={() => dismiss(item.id)}
          className={`${TONE[item.tone]} px-6 min-h-11 rounded-xl shadow-lg text-base font-medium`}
        >
          {item.message}
        </button>
      ))}
    </div>
  );
}
