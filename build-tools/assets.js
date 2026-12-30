import { resolve } from 'node:path'
import pug from 'pug'
import { compile } from 'sass'
import { publicFiles } from './exports.js'
import { chromium } from 'playwright'
import { chromiumPath, renderPdf } from './pdf.js'

const TYPES = { md: 'text/markdown', txt: 'text/plain', json: 'application/json', xml: 'application/xml' }

async function buildPdf(page) {
  const cv = pug.renderFile(resolve('src/_cv.pug'), { ...page, printPdf: true })
  const html = `<!doctype html><html lang="${page.lang}"><head><meta charset="utf-8"></head><body>${cv}</body></html>`
  return renderPdf(html, compile('src/styles/main.scss').css, {
    author: page.profile.name,
    title: page.seo.resume.title,
    subject: page.seo.resume.description,
    keywords: [...new Set([page.seo.resume.role, ...page.jobs.flatMap(job => job.positions.map(position => position.role)),
      ...page.independentWork.map(work => work.role), ...page.profile.domains,
      'TypeScript', 'Node.js', 'React', 'LLM', 'RAG'])]
  })
}

async function buildPreview(page, isCv) {
  const html = pug.renderFile(resolve('build-tools/preview.pug'), { ...page, isCv })
  const browser = await chromium.launch({ headless: true, executablePath: chromiumPath() })
  try {
    const tab = await browser.newPage({
      viewport: { width: 1200, height: 630 }, offline: true, javaScriptEnabled: false
    })
    await tab.setContent(html)
    return await tab.screenshot({ type: 'png' })
  } finally {
    await browser.close()
  }
}

export function cvAssets(pages) {
  const files = publicFiles(pages)
  const generated = new Map()
  for (const page of pages) {
    generated.set(page.home.slice(1) + 'cv.pdf', () => buildPdf(page))
    generated.set(page.seo.home.image.slice(1), () => buildPreview(page, false))
    generated.set(page.seo.resume.image.slice(1), () => buildPreview(page, true))
  }
  return {
    name: 'cv-assets',
    async generateBundle() {
      for (const [fileName, source] of Object.entries(files)) {
        this.emitFile({ type: 'asset', fileName, source })
      }
      for (const [fileName, render] of generated) {
        this.emitFile({ type: 'asset', fileName, source: await render() })
      }
    },
    configureServer(server) {
      const cache = new Map()
      server.watcher.add(resolve('build-tools/preview.pug'))
      server.watcher.on('change', path => {
        if (/\.(pug|scss|svg)$/.test(path)) cache.clear()
      })
      server.middlewares.use(async (req, res, next) => {
        const file = req.url.split('?')[0].slice(1)
        if (Object.hasOwn(files, file)) {
          res.setHeader('Content-Type', TYPES[file.split('.').pop()] + '; charset=utf-8')
          return res.end(files[file])
        }
        if (!generated.has(file)) return next()
        try {
          if (!cache.has(file)) cache.set(file, generated.get(file)())
          const asset = await cache.get(file)
          res.setHeader('Content-Type', file.endsWith('.pdf') ? 'application/pdf' : 'image/png')
          res.end(asset)
        } catch (error) {
          cache.delete(file)
          next(error)
        }
      })
    }
  }
}
