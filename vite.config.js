import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  base: './',
  server: {
    fs: { deny: ['.env', '.env.*', '*.pem', '*.crt', '**/.git/**', '**/private/**', '**/server/**', '**/.dev.vars*', '**/.wrangler/**'] },
  },
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        works: fileURLToPath(new URL('./works.html', import.meta.url)),
        beyond: fileURLToPath(new URL('./beyond.html', import.meta.url)),
        cv: fileURLToPath(new URL('./cv.html', import.meta.url)),
        project: fileURLToPath(new URL('./project.html', import.meta.url)),
        admin: fileURLToPath(new URL('./admin.html', import.meta.url)),
      },
    },
  },
});
