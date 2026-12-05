// Storybook for ma: every part in its states. The stories import ma straight from ../src; Lit
// resolves from this folder's own install, so Storybook needs nothing from ma's.
export default {
  stories: ['../stories/**/*.stories.ts'],
  framework: { name: '@storybook/web-components-vite', options: {} },
  core: { disableTelemetry: true },
  viteFinal: (config: { resolve?: object; server?: object }) => ({ ...config, resolve: { ...config.resolve, dedupe: ['lit', '@lit/reactive-element', 'lit-html', 'lit-element'] }, server: { ...config.server, fs: { allow: ['..'] } } }),
};
