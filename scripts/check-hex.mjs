#!/usr/bin/env node
// Fails if any source file outside the tokens file contains a raw colour (hex, rgb(), hsl(), oklch()).
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { COLOUR_LITERAL, TOKENS_FILE } from './colour-literals.mjs';

const SOURCE = /\.(ts|tsx|js|mjs|cjs|jsx|css|json|webmanifest|svg)$/;
// Exceptions: design docs, the regex itself, generated types, and the colour tooling's own tests (they need literals).
const SKIP = [
  /^docs\//,
  /^wireframes\//,
  /^scripts\/colour-literals\.mjs$/,
  /pnpm-lock\.yaml$/,
  /database\.types\.ts$/,
  /^packages\/ui\/test\/contrast\.test\.ts$/,
];

const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
  encoding: 'utf8',
})
  .split('\n')
  .filter((f) => SOURCE.test(f) && f !== TOKENS_FILE && !SKIP.some((re) => re.test(f)));

const hits = [];
for (const file of files) {
  readFileSync(file, 'utf8')
    .split('\n')
    .forEach((line, i) => {
      for (const m of line.matchAll(COLOUR_LITERAL)) hits.push(`${file}:${i + 1}  ${m[0]}`);
    });
}

if (hits.length) {
  console.error(
    `Raw colour values found outside ${TOKENS_FILE} (use a semantic token instead):\n${hits.join('\n')}`,
  );
  process.exit(1);
}
console.log(`check:hex OK, ${files.length} files clean`);
