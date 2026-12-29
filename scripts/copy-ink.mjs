// Keep the vendored JavaScript and its licence next to the compiled adapter and worker.
import { cpSync } from 'node:fs';
cpSync(new URL('../src/ink/vendor/', import.meta.url), new URL('../dist/ink/vendor/', import.meta.url), { recursive: true });
