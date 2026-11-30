import 'server-only';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseColorTokens } from '@barber/ui/tokens';

/**
 * Colour tokens as values, for the few places CSS variables can't reach (manifest, theme-color, generated icon).
 * Read from packages/ui/tokens.css, so the single source stays single. `turbopackIgnore` stops the bundler from
 * tracing the whole repo; next.config.mjs includes just this file in the server output.
 */
export const tokens = parseColorTokens(
  readFileSync(join(/* turbopackIgnore: true */ process.cwd(), '../../packages/ui/tokens.css'), 'utf8'),
);
