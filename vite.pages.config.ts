import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

/*
  The app as plain files for GitHub Pages: no Worker, so the routes are
  answered in the browser (see src/lib/localApi.ts), and deep links use `#`
  because Pages has no rewrite rule. Output goes to docs/app/, which the
  project page links to.
*/
export default defineConfig({
  base: '/helgurd-com-projects/app/',
  define: {
    'import.meta.env.VITE_STATIC': JSON.stringify('1'),
    'import.meta.env.VITE_HASH_ROUTER': JSON.stringify('1'),
  },
  plugins: [react(), tailwindcss()],
  build: { outDir: 'docs/app', emptyOutDir: true },
})
