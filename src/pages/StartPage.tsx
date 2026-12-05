import { useNavigate } from 'react-router-dom';
import BrandLogo from '@/components/layout/BrandLogo';
import { ROUTES } from '@/paths';

export default function StartPage() {
  const navigate = useNavigate();
  return (
    <main className="h-dvh bg-surface">
      <button
        type="button"
        onClick={() => navigate(ROUTES.programSelect)}
        aria-label="클릭하면 시작"
        className="flex h-full w-full cursor-pointer flex-col items-center justify-center gap-5 px-6 py-10"
      >
        <BrandLogo variant="stacked" className="w-[min(78vw,640px)] max-h-[65dvh]" />
        <span className="text-sm sm:text-base text-ink-soft tracking-wide">클릭하면 시작</span>
      </button>
    </main>
  );
}
