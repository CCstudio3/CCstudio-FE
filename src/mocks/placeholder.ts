/** 네트워크 없이 쓰는 더미 이미지. SVG 를 data URL 로 만든다. */
export function placeholderImage(opts: {
  label: string;
  sub?: string;
  bg: string;
  fg?: string;
  width?: number;
  height?: number;
}): string {
  const { label, sub = '', bg, fg = '#3c2250', width = 840, height = 592 } = opts;
  const escape = (text: string) =>
    text.replace(
      /[&<>"']/g,
      (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[char]!,
    );
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `<rect width="100%" height="100%" fill="${bg}"/>`,
    `<rect x="24" y="24" width="${width - 48}" height="${height - 48}" fill="none" stroke="${fg}" stroke-opacity="0.18" stroke-width="2" stroke-dasharray="10 8"/>`,
    `<text x="50%" y="46%" text-anchor="middle" font-family="sans-serif" font-size="44" font-weight="700" fill="${fg}">${escape(label)}</text>`,
    sub
      ? `<text x="50%" y="58%" text-anchor="middle" font-family="sans-serif" font-size="22" fill="${fg}" fill-opacity="0.6">${escape(sub)}</text>`
      : '',
    `</svg>`,
  ].join('');
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const STYLE_SWATCH: Record<string, string> = {
  ghibli: '#dcebe2',
  disney: '#e6dcf7',
  realistic: '#e8e3ee',
};
