const KONAMI = 'arrowup arrowup arrowdown arrowdown arrowleft arrowright arrowleft arrowright b a'.split(' ')
const HELP = 'whoami   skills   projects   secret   clear   sudo   su'
const ROOT_HELP = HELP + '\nroot   exit   rm -rf /'
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

async function playReboot(commandLine) {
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
  events.textContent = commandLine + '\n'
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
  const greeting = log.textContent
  const prompt = dialog.querySelector('label[for="command"]')
  const userPrompt = prompt.textContent
  let isRoot = false
  function setRoot(active) {
    isRoot = active
    prompt.textContent = active ? 'root:~#' : userPrompt
  }

  const toggleSecret = () => document.documentElement.classList.toggle('alt')
  const commands = {
    sudo: dialog.dataset.sudo,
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
    const input = field.value.trim().toLowerCase().replace(/\s+/g, ' ')
    field.value = ''
    if (!input || !dialog.open) return

    const line = (isRoot ? '# ' : '$ ') + input
    const sudo = input.startsWith('sudo ')
    const command = sudo ? input.slice(5) : input
    const elevated = isRoot || sudo

    if (elevated && /^rm -rf(?: (?:\/|\/?\*{1,2}))?$/.test(command)) {
      dialog.close()
      setRoot(false)
      log.textContent = greeting
      playReboot(line)
      return
    }
    if (command === 'clear') {
      log.textContent = ''
      return
    }
    let response
    if (['su', 'su root', 'root'].includes(command) || input === 'sudo -i') {
      setRoot(true)
    } else if (command === 'exit' && isRoot) {
      setRoot(false)
    } else if (command === 'help') {
      response = elevated ? ROOT_HELP : HELP
    } else if (command === 'whoami' && elevated) {
      response = 'root'
    } else if (command === 'rm' || command.startsWith('rm ')) {
      response = elevated ? 'rm -rf /' : dialog.dataset.denied
    } else {
      if (command === 'secret') toggleSecret()
      response = Object.hasOwn(commands, command) ? commands[command] : dialog.dataset.unknown
    }

    log.append((log.hasChildNodes() ? '\n' : '') + line)
    if (response) log.append('\n' + response)
    log.scrollTop = log.scrollHeight
  })
}
