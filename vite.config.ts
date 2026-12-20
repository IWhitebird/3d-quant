import { defineConfig } from 'vite';

// Where the build is published. Link previews (Open Graph, X cards) need absolute URLs, so index.html says %SITE% and this fills it in.
// Change it here if the site moves to its own domain.
const SITE = 'https://iwhitebird.github.io/3d-quant/';

export default defineConfig({
  plugins: [{ name: 'site-url', transformIndexHtml: html => html.replaceAll('%SITE%', SITE) }],
  base: './', // relative asset paths, so the build works from any sub-path (GitHub Pages, etc.)
  server: { port: 11000, strictPort: true }, // fixed dev port, so it never collides with other projects on 5173
  build: { chunkSizeWarningLimit: 1500 }, // one chunk: three.js plus all fifty scenes
});
