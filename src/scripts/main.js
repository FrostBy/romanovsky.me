import { initTerminal } from './terminal.js'

const root = document.documentElement

function savePreference(key, value) {
  try {
    localStorage.setItem(key, value)
    return localStorage.getItem(key) === value
  } catch {
    return false
  }
}

function initTheme() {
  const button = document.querySelector('.theme')
  const system = matchMedia('(prefers-color-scheme: dark)')
  let preference
  try {
    preference = localStorage.getItem('theme')
  } catch {
    // Use the system theme.
  }

  function applyTheme() {
    const theme = preference === 'dark' || preference === 'light'
      ? preference
      : system.matches ? 'dark' : 'light'
    root.dataset.theme = theme
    button?.setAttribute('aria-pressed', String(theme === 'dark'))
  }

  applyTheme()
  system.addEventListener('change', applyTheme)
  button?.addEventListener('click', () => {
    preference = root.dataset.theme === 'dark' ? 'light' : 'dark'
    savePreference('theme', preference)
    applyTheme()
  })
}

function initLanguage() {
  const link = document.querySelector('a.lang-switch')
  if (!link) return

  function syncHash() {
    link.hash = location.hash
  }

  syncHash()
  window.addEventListener('hashchange', syncHash)
  for (const target of document.querySelectorAll('a.lang-switch, nav a[href="/"]')) {
    target.addEventListener('click', () => {
      const saved = savePreference('lang', target.hreflang || 'en')
      if (saved || target.pathname !== '/') return

      // The destination consumes this one-time hint before rendering, even without a referrer.
      const href = target.href
      const url = new URL(href)
      url.searchParams.set('lang', 'en')
      target.href = url.href
      setTimeout(() => { target.href = href }, 0)
    })
  }
}

function initMenu() {
  const menu = document.querySelector('.menu')
  if (!menu) return

  const entries = [...menu.querySelectorAll('a[href]')]
    .map(link => ({ link, section: document.getElementById(link.hash.slice(1)) }))
    .filter(entry => entry.section)
  if (!entries.length) return

  let current = entries.find(({ link }) => link.hasAttribute('aria-current'))
  function highlight() {
    const top = menu.getBoundingClientRect().bottom
    const atBottom = scrollY + innerHeight >= root.scrollHeight - 2
    // Short end sections can share the same final scroll position.
    const entry = atBottom
      ? entries.find(({ link, section }) => link.hash === location.hash && section.getBoundingClientRect().top >= top) || entries.at(-1)
      : entries.findLast(({ section }) => section.getBoundingClientRect().top <= top + 36) || entries[0]
    if (entry === current) return
    current?.link.removeAttribute('aria-current')
    current = entry
    current.link.setAttribute('aria-current', 'location')
  }

  highlight()
  window.addEventListener('scroll', highlight, { passive: true })
  window.addEventListener('resize', highlight)
  window.addEventListener('hashchange', highlight)
}

function initPortrait() {
  const portrait = document.querySelector('.portrait')
  if (!portrait) return

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  function look(x, y) {
    portrait.style.setProperty('--gx', x * 4.4 + 'px')
    portrait.style.setProperty('--gy', y * 2.7 + 'px')
    portrait.style.setProperty('--turn', x * 3 + 'deg')
  }

  function follow(event) {
    if (reducedMotion.matches) return
    const box = portrait.getBoundingClientRect()
    if (box.bottom < 0 || box.top > innerHeight) return
    const x = event.clientX - box.left - box.width * .5
    const y = event.clientY - box.top - box.height * .41
    const distance = Math.max(100, Math.hypot(x, y))
    look(x / distance, y / distance)
  }

  function reset() {
    look(0, 0)
    delete root.dataset.expression
  }

  document.addEventListener('pointermove', follow, { passive: true })
  document.addEventListener('pointerdown', follow, { passive: true })
  root.addEventListener('pointerleave', reset)
  window.addEventListener('blur', reset)
  window.addEventListener('pageshow', reset)
  reducedMotion.addEventListener('change', reset)

  for (const control of document.querySelectorAll('a[href], button, summary')) {
    function react() {
      root.dataset.expression = control.hasAttribute('data-view-cv') ? 'joy' : 'smile'
    }

    control.addEventListener('pointerenter', react)
    control.addEventListener('focus', react)
    control.addEventListener('pointerleave', () => delete root.dataset.expression)
    control.addEventListener('blur', () => delete root.dataset.expression)
  }
}

async function fetchMarkdown(url) {
  const response = await fetch(url)
  if (!response.ok || response.headers.get('content-type')?.includes('text/html')) {
    throw new Error('CV Markdown unavailable')
  }
  const text = await response.text()
  if (!text.trim()) throw new Error('Empty CV Markdown')
  return text
}

function initCopy() {
  const button = document.querySelector('[data-copy]')
  if (!button) return
  const label = button.querySelector('span')
  const original = label.textContent
  let timer

  button.addEventListener('click', async () => {
    clearTimeout(timer)
    button.disabled = true
    try {
      const clipboard = navigator.clipboard
      const url = button.dataset.copy
      if (clipboard.write && window.ClipboardItem) {
        // WebKit requires starting the write during the original user gesture.
        const item = new ClipboardItem({ 'text/plain': fetchMarkdown(url) })
        await clipboard.write([item])
      } else {
        await clipboard.writeText(await fetchMarkdown(url))
      }
      label.textContent = button.dataset.copied
    } catch {
      label.textContent = button.dataset.error
    } finally {
      button.disabled = false
      timer = setTimeout(() => { label.textContent = original }, 2400)
    }
  })
}

initTheme()
initLanguage()
initMenu()
initPortrait()
initTerminal()
initCopy()
document.querySelector('[data-print]')?.addEventListener('click', () => window.print())

const greeting = document.body.dataset.greeting
if (greeting) {
  const palette = getComputedStyle(root)
  const background = palette.getPropertyValue('--bg')
  const accent = palette.getPropertyValue('--acc')
  const text = palette.getPropertyValue('--ink')
  console.log(
    '%c /\\_/\\ \n( o.o )\n > ^ < \n%c%s',
    `background: ${background}; color: ${accent}; font: bold 22px/1.2 monospace`,
    `background: ${background}; color: ${text}; font: 600 14px/1.6 system-ui`,
    greeting
  )
}
