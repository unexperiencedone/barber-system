/**
 * Parse colour tokens out of tokens.css (the single source of truth) and check WCAG contrast.
 * Pure (no file access): the contrast test reads the file with fs, the web app bundles it with `?raw`.
 */

/** `--color-*` tokens from the CSS, with var(--x) references resolved. Keys are names without `--color-`. */
export function parseColorTokens(css: string): Record<string, string> {
  const raw = new Map<string, string>();
  for (const m of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/--color-([a-z0-9-]+)\s*:\s*([^;]+);/g)) {
    if (!raw.has(m[1]!)) raw.set(m[1]!, m[2]!.trim()); // first definition = the palette (section 1)
  }
  const resolveValue = (value: string, seen = new Set<string>()): string => {
    const ref = /^var\(--color-([a-z0-9-]+)\)$/.exec(value);
    if (!ref) return value;
    if (seen.has(ref[1]!) || !raw.has(ref[1]!)) throw new Error(`Unresolvable token reference ${value}`);
    return resolveValue(raw.get(ref[1]!)!, seen.add(ref[1]!));
  };
  return Object.fromEntries(
    [...raw].filter(([, v]) => v !== 'initial').map(([k, v]) => [k, resolveValue(v)]),
  );
}

function luminance(hex: string): number {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? [...h].map((c) => c + c).join('') : h;
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(full.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2.x contrast ratio between two hex colours (1–21). */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** Every text-on-background combination the UI uses. Body text must reach 4.5:1 (WCAG AA). */
export const TEXT_PAIRS: [fg: string, bg: string][] = [
  ['text', 'bg'],
  ['text', 'surface'],
  ['text-muted', 'bg'],
  ['text-muted', 'surface'],
  ['primary', 'bg'],
  ['primary', 'surface'],
  ['action', 'bg'],
  ['on-primary', 'primary'],
  ['on-action', 'action'],
  ['ok', 'ok-bg'],
  ['warn', 'warn-bg'],
  ['late', 'late-bg'],
  ['ok', 'bg'],
  ['warn', 'bg'],
  ['late', 'bg'],
  ['neutral-badge', 'neutral-badge-bg'],
  // mint glass card and its frosted panels
  ['text', 'mint-from'],
  ['text-muted', 'mint-from'],
  ['ok', 'mint-from'],
  ['text-muted', 'glass-solid'],
  // surfaces, live badge and the dark board
  ['text', 'surface-high'],
  ['text-muted', 'surface-low'],
  ['text-muted', 'surface-high'],
  ['primary', 'surface-high'],
  ['on-live', 'live'],
  ['on-board', 'board'],
  ['on-board', 'board-soft'],
  ['board-accent', 'board'],
  ['board-accent', 'board-soft'],
  ['warn', 'surface'],
];

export const AA_BODY = 4.5;
