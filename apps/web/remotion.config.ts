// Remotion Studio / render config. Tailwind v4 so the app's tokens.css (@theme) becomes the same CSS variables here.
import { Config } from '@remotion/cli/config';
import { enableTailwind } from '@remotion/tailwind-v4';

Config.overrideWebpackConfig((config) => enableTailwind(config));
