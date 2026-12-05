import type { ArtStyle } from '@/types/api';

const LABELS: Record<ArtStyle, string> = {
  ghibli: '지브리풍',
  disney: '디즈니풍 · 클래식 손그림 2D',
  realistic: '실사풍',
};

export function artStyleLabel(style: string | null | undefined): string {
  switch (style) {
    case 'ghibli':
    case 'disney':
    case 'realistic':
      return LABELS[style];
    default:
      return '그림체 정보 없음';
  }
}
