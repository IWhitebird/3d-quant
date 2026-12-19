import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // relative asset paths, so the build works from any sub-path (GitHub Pages, etc.)
  server: { port: 11000, strictPort: true }, // fixed dev port, so it never collides with other projects on 5173
  build: { chunkSizeWarningLimit: 1000 }, // three.js is one large, unavoidable chunk
});
