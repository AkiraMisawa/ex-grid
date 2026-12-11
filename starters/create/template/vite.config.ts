import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
    plugins: [react()],
    build: {
        target: 'es2022',
        // The grid's stylesheet is kept as written. Its default colours are light-dark() pairs, which a lower CSS
        // target rewrites into variables the page would then have to set. Chrome and Edge read light-dark() from 123.
        cssTarget: ['chrome123', 'edge123'],
        // The page is one chunk: about 0.9 MB with the grid alone and 1.2 MB under MUI, a third of that compressed.
        // Vite's default limit would warn about it on every build.
        chunkSizeWarningLimit: 2048,
    },
});
