const KONAMI = 'arrowup arrowup arrowdown arrowdown arrowleft arrowright arrowleft arrowright b a'.split(' ')
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

async function playReboot(command) {
  const screen = document.querySelector('#screen')
  const strip = screen.querySelector('.strip')
  const events = screen.querySelector('.events')
  const portrait = document.querySelector('.art .portrait')
  const home = portrait.parentElement

  // Only the copies of the section names disappear. The page stays intact.
  strip.replaceChildren()
  for (const link of document.querySelectorAll('.menu a')) {
    const label = document.createElement('span')
    label.textContent = link.textContent
    strip.append(label)
  }
  events.textContent = '$ ' + command + '\n'
  screen.showModal()
  try {
    screen.querySelector('.face').append(portrait)
    portrait.classList.add('alarmed')
    await wait(240)
    for (const label of [...strip.children].reverse()) {
      label.classList.add('gone')
      const status = document.createElement('i')
      status.textContent = events.dataset.removed
      events.append(status, '  /' + label.textContent.toLowerCase() + '\n')
      await wait(235)
    }
    await wait(170)
    screen.classList.add('off')
    await wait(1180)
    screen.classList.add('restart')
    await wait(970)
  } finally {
    portrait.classList.remove('alarmed')
    home.prepend(portrait)
    screen.close()
    screen.classList.remove('off', 'restart')
  }
  portrait.scrollIntoView({ block: 'center', behavior: 'instant' })
  if (matchMedia('(pointer: fine)').matches) {
    document.querySelector('.logo').focus({ preventScroll: true })
  }
  portrait.classList.add('annoyed')
  setTimeout(() => portrait.classList.remove('annoyed'), 1050)
}

export function initTerminal() {
  const dialog = document.querySelector('#term')
  if (!dialog) return

  const screen = document.querySelector('#screen')
  const log = dialog.querySelector('#log')
  const field = dialog.querySelector('#command')
  const prompt = log.textContent
  const toggleSecret = () => document.documentElement.classList.toggle('alt')
  const commands = {
    help: 'whoami   skills   projects   secret   clear',
    whoami: document.querySelector('.logo').getAttribute('aria-label') + ' · ' + document.querySelector('.role').textContent,
    skills: [...document.querySelectorAll('.skills dd')].map(el => el.textContent).join(' · '),
    projects: [...document.querySelectorAll('.work h3')].map(el => el.textContent.trim()).join(' · '),
    secret: '↑ ↑ ↓ ↓ ← → ← → B A'
  }

  document.querySelector('.terminal').addEventListener('click', () => dialog.showModal())
  dialog.querySelector('.close').addEventListener('click', () => dialog.close())
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return
    const box = dialog.getBoundingClientRect()
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) dialog.close()
  })

  const keys = []
  document.addEventListener('keydown', event => {
    if (dialog.open || screen.open || event.isComposing || event.repeat) return
    keys.push(event.key.toLowerCase())
    if (keys.length > KONAMI.length) keys.shift()
    if (keys.length === KONAMI.length && keys.every((key, index) => key === KONAMI[index])) {
      toggleSecret()
    }
  })

  screen.addEventListener('cancel', event => event.preventDefault())
  dialog.querySelector('form').addEventListener('submit', event => {
    event.preventDefault()
    const command = field.value.trim().toLowerCase()
    field.value = ''
    if (!command || !dialog.open) return
    if (/^rm\s+-rf(?:\s+(?:\/|\/?\*{1,2}))?$/.test(command)) {
      dialog.close()
      log.textContent = prompt
      playReboot(command)
      return
    }
    if (command === 'clear') {
      log.textContent = ''
      return
    }
    if (command === 'secret') toggleSecret()
    const response = Object.hasOwn(commands, command) ? commands[command] : dialog.dataset.unknown
    log.append((log.textContent ? '\n' : '') + '$ ' + command + '\n' + response)
    log.scrollTop = log.scrollHeight
  })
}
