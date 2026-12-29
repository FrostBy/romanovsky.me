import { defineConfig } from 'vite'
import { viteConvertPugInHtml } from '@mish.dev/vite-convert-pug-in-html'
import { pages, structuredData } from './build-tools/content.js'
import { cvAssets } from './build-tools/assets.js'

export default defineConfig(({command}) => ({
  root: 'src',
  publicDir: 'public',
  plugins: [
    viteConvertPugInHtml({
      locals: { pages, structuredData, production: command === 'build' },
      pugOptions: { pretty: false }
    }),
    cvAssets(Object.values(pages))
  ],
  css: {
    preprocessorOptions: {
      scss: {
        api: 'modern-compiler'
      }
    }
  },
  build: {
    outDir: '../dist',
    emptyOutDir: true
  }
}))
