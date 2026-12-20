import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // relative asset paths, so the build works from any sub-path (GitHub Pages, etc.)
  server: { port: 11000, strictPort: true }, // fixed dev port, so it never collides with other projects on 5173
  build: { chunkSizeWarningLimit: 1500 }, // one chunk: three.js plus all fifty scenes
});
