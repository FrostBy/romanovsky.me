import { existsSync, readdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { PDFDocument } from 'pdf-lib'
import { chromium } from 'playwright'

export function chromiumPath() {
  const override = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
  if (override) return override
  if (process.platform !== 'win32') return undefined

  const bundled = chromium.executablePath()
  if (existsSync(bundled)) return bundled

  // On Windows reuse Puppeteer's Chrome for Testing, never the user's Chrome.
  const cache = join(homedir(), '.cache', 'puppeteer', 'chrome')
  if (!existsSync(cache)) return undefined
  return readdirSync(cache)
    .filter(name => /^win64-\d+(?:\.\d+){3}$/.test(name))
    .sort((a, b) => b.localeCompare(a, 'en', { numeric: true }))
    .map(name => join(cache, name, 'chrome-win64', 'chrome.exe'))
    .find(existsSync)
}

export async function renderPdf(html, css, { title, author, subject, keywords }) {
  const browser = await chromium.launch({ headless: true, executablePath: chromiumPath() })
  let bytes
  try {
    const page = await browser.newPage({
      javaScriptEnabled: false,
      offline: true,
      serviceWorkers: 'block'
    })
    // With scripts disabled, addStyleTag can wait forever for its load handler.
    await page.setContent(html.replace('</head>', () => `<style>${css}</style></head>`))
    bytes = await page.pdf({
      format: 'A4',
      preferCSSPageSize: true,
      printBackground: true,
      tagged: true
    })
  } finally {
    await browser.close()
  }

  const document = await PDFDocument.load(bytes, { updateMetadata: false })
  document.setTitle(title)
  document.setAuthor(author)
  document.setSubject(subject)
  document.setKeywords(keywords)
  return Buffer.from(await document.save({ updateFieldAppearances: false }))
}
