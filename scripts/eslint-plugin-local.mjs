// Project-specific lint rules.
import { COLOUR_LITERAL } from './colour-literals.mjs';

const noRawColour = {
  meta: {
    type: 'problem',
    messages: { raw: 'Raw colour "{{v}}": use a semantic token from packages/ui/tokens.css (decision T5).' },
  },
  create(context) {
    const check = (node, text) => {
      for (const m of String(text).matchAll(COLOUR_LITERAL))
        context.report({ node, messageId: 'raw', data: { v: m[0] } });
    };
    return {
      Literal: (node) => typeof node.value === 'string' && check(node, node.value),
      TemplateElement: (node) => check(node, node.value.raw),
    };
  },
};

// core must never read the wall clock: the clock is injected (decision T2).
const noWallClock = {
  meta: {
    type: 'problem',
    messages: { clock: 'Do not read the wall clock in core; take `now` as an argument (decision T2).' },
  },
  create(context) {
    return {
      'CallExpression[callee.object.name="Date"][callee.property.name="now"]': (node) =>
        context.report({ node, messageId: 'clock' }),
      'NewExpression[callee.name="Date"][arguments.length=0]': (node) =>
        context.report({ node, messageId: 'clock' }),
    };
  },
};

export default { rules: { 'no-raw-colour': noRawColour, 'no-wall-clock': noWallClock } };
