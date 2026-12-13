import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

/*
  The app at the root of the GitHub Pages site: /helgurd-com-projects/ opens it
  directly, so the upload, the flashcards and the quiz are one click away.

  It shares the folder with the hand-written project page (docs/project/) and
  the copy at docs/app/, so the output folder is not emptied.
*/
export default defineConfig({
  base: '/helgurd-com-projects/',
  define: {
    'import.meta.env.VITE_STATIC': JSON.stringify('1'),
    'import.meta.env.VITE_HASH_ROUTER': JSON.stringify('1'),
  },
  plugins: [react(), tailwindcss()],
  build: { outDir: 'docs', emptyOutDir: false },
})
