import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// The engine, the data and the file layer are read from their sources, as tsconfig.json reads them, so the tests run
// against this checkout without a build.
export default defineConfig({
    resolve: {
        alias: {
            '@ex-grid/data': fileURLToPath(new URL('../data/src/index.ts', import.meta.url)),
            '@ex-grid/data-xlsx': fileURLToPath(new URL('../data-xlsx/src/index.ts', import.meta.url)),
            '@ex-grid/pivot-engine': fileURLToPath(new URL('../pivot-engine/src/index.ts', import.meta.url)),
        },
    },
});
