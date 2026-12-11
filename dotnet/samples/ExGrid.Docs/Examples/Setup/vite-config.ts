// vite.config.ts, beside your plugins: keep the family's stylesheets as written when Vite builds.
import { defineConfig } from 'vite';

export default defineConfig({
    build: {
        cssTarget: ['chrome123', 'edge123'],
    },
});
