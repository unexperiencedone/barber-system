import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { AA_BODY, contrastRatio, parseColorTokens, readColorTokens, TEXT_PAIRS } from '../src/tokens';

const tokens = readColorTokens(fileURLToPath(new URL('../tokens.css', import.meta.url)));

describe('WCAG AA contrast for every text/background token pair (fails CI below 4.5:1)', () => {
  it.each(TEXT_PAIRS)('%s on %s', (fg, bg) => {
    expect(tokens[fg], `missing token ${fg}`).toBeDefined();
    expect(tokens[bg], `missing token ${bg}`).toBeDefined();
    const ratio = contrastRatio(tokens[fg]!, tokens[bg]!);
    expect(ratio, `${fg} on ${bg} = ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(AA_BODY);
  });
});

describe('token parser', () => {
  it('resolves var() references, skips comments and `initial`', () => {
    const t = parseColorTokens(
      '/* --color-x: #000; */ --color-*: initial; --color-a: #fff; --color-b: var(--color-a);',
    );
    expect(t).toEqual({ a: '#fff', b: '#fff' });
    expect(() => parseColorTokens('--color-a: var(--color-missing);')).toThrow();
  });

  it('computes known WCAG ratios', () => {
    expect(contrastRatio('#000', '#fff')).toBeCloseTo(21, 0);
    expect(contrastRatio('#ffffff', '#ffffff')).toBe(1);
  });
});
