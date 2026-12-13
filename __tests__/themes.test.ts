/// <reference types="jest" />
import { THEMES } from '../src/theme/themes';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

describe('Phase 3 & 4 themes and contrast', () => {
  it('uses 5 distinct shades of pink on Default Pink pages', () => {
    const pinkBgs = Object.values(THEMES.pink.pageBg);
    expect(new Set(pinkBgs).size).toBe(5);
  });

  it('meets WCAG AA >= 4.5 contrast for text on every page background in every theme', () => {
    for (const theme of Object.values(THEMES)) {
      for (const bg of Object.values(theme.pageBg)) {
        expect(contrastRatio(theme.text, bg)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});
