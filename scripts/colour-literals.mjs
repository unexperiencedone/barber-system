// Shared by the ESLint rule and the CI check: what counts as a raw colour literal.
// Raw colours are only allowed in packages/ui/tokens.css (decision T5).
export const COLOUR_LITERAL =
  /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![0-9a-z_-])|\b(?:rgba?|hsla?|oklch|oklab)\(\s*[\d.]/gi;
export const TOKENS_FILE = 'packages/ui/tokens.css';
