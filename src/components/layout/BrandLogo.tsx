const LOGO_URL = '/brand/ccstudio-logo.png';
const LOGO_WIDTH = 1448;
const LOGO_HEIGHT = 1086;

interface BrandLogoProps {
  variant?: 'horizontal' | 'stacked';
  className?: string;
}

/** 같은 로고 이미지에서 심볼과 한글 이름을 보여줘 작은 헤더에서도 글자가 선명하게 읽힌다. */
export default function BrandLogo({ variant = 'horizontal', className = '' }: BrandLogoProps) {
  if (variant === 'stacked') {
    return (
      <img
        src={LOGO_URL}
        alt="크크스튜디오 · CC STUDIO · AI CREATIVE TECH STUDIO"
        width={LOGO_WIDTH}
        height={LOGO_HEIGHT}
        decoding="async"
        className={`block h-auto object-contain ${className}`}
      />
    );
  }

  return (
    <svg
      viewBox="0 0 1500 310"
      role="img"
      aria-label="크크스튜디오"
      focusable="false"
      className={`block shrink-0 ${className}`}
    >
      <svg x="0" y="20" width="310" height="270" viewBox="375 20 695 605" overflow="hidden">
        <image href={LOGO_URL} width={LOGO_WIDTH} height={LOGO_HEIGHT} />
      </svg>
      <svg x="350" y="60" width="1150" height="190" viewBox="44 645 1360 224" overflow="hidden">
        <image href={LOGO_URL} width={LOGO_WIDTH} height={LOGO_HEIGHT} />
      </svg>
    </svg>
  );
}
