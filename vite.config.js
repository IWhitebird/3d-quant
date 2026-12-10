import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // relative asset paths, so the build works from any sub-path (GitHub Pages, etc.)
  build: { chunkSizeWarningLimit: 1000 }, // three.js is one large, unavoidable chunk
  test: { include: ['tests/**/*.test.js'] },
});
