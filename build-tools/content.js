import { readFileSync } from 'node:fs'
import rosetta from 'rosetta'
import profile from '../data/profile.json' with { type: 'json' }
import experience from '../data/experience.json' with { type: 'json' }
import skills from '../data/skills.json' with { type: 'json' }
import education from '../data/education.json' with { type: 'json' }
import projects from '../data/projects.json' with { type: 'json' }
import games from '../data/games.json' with { type: 'json' }
import en from '../src/locales/en.json' with { type: 'json' }
import ru from '../src/locales/ru.json' with { type: 'json' }

// Contact details belong in the rendered CV, outside the public source repository.
const { phone, email } = JSON.parse(process.env.CV_CONTACTS || readFileSync('data/sources/contacts.json', 'utf8'))
const CONTENT = { profile: { ...profile, phone, email }, ...experience, skills, ...education, projects, games }
const SITE = 'https://' + profile.website
const i18n = rosetta({ en, ru })

function localize(value, lang) {
  if (Array.isArray(value)) return value.map(item => localize(item, lang))
  if (!value || typeof value !== 'object') return value
  if ('en' in value || 'ru' in value) {
    if (!value[lang]) throw new Error('Missing CV translation for ' + lang)
    return value[lang]
  }
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, localize(item, lang)]))
}

function month(value, lang) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) throw new Error('Invalid CV date')
  return new Intl.DateTimeFormat(lang, {
    month: 'long', year: 'numeric', timeZone: 'UTC'
  }).format(new Date(value + '-01T00:00:00Z'))
}

function requireFields(record, fields) {
  for (const field of fields) {
    const value = record[field]
    if (typeof value !== 'string' || !value.trim()) throw new Error('Missing CV field: ' + field)
  }
}

function pageData(lang) {
  const page = localize(CONTENT, lang)
  const t = key => {
    const label = i18n.t(key, {}, lang)
    if (!label) throw new Error('Missing translation: ' + lang + '.' + key)
    return label
  }
  requireFields(page.profile, ['name', 'role', 'location', 'phone', 'email', 'website'])
  for (const list of [page.profile.summary, page.profile.qualifications, page.profile.languages,
    page.profile.domains, page.profile.consent, page.jobs, page.independentWork, page.skills, page.education,
    page.certificates, page.projects, page.games, page.publications]) {
    if (!Array.isArray(list) || !list.length) throw new Error('Empty CV section')
  }
  page.profile.about = page.profile.summary[0]
  function period({ start, end }) {
    if (end && start > end) throw new Error('Reversed CV dates')
    return month(start, lang) + ' - ' + (end === null ? t('present') : month(end, lang))
  }
  for (const job of page.jobs) {
    requireFields(job, ['company'])
    if (!job.positions.length) throw new Error('Missing company positions')
    for (const position of job.positions) {
      requireFields(position, ['role'])
      position.period = period(position)
      if (position.sections.some(s => !s.bullets.length)) throw new Error('Empty job details')
    }
    job.positions.sort((a, b) => b.start.localeCompare(a.start))
    job.start = job.positions.at(-1).start
    const ends = job.positions.map(position => position.end)
    job.end = ends.includes(null) ? null : ends.sort().at(-1)
    job.period = period(job)
  }
  page.jobs.sort((a, b) => b.start.localeCompare(a.start))
  for (const work of page.independentWork) {
    requireFields(work, ['title', 'role', 'description'])
    if ('start' in work || 'end' in work) work.period = period(work)
  }
  for (const entry of page.education) {
    requireFields(entry, ['school', 'degree', 'location'])
    entry.period = period(entry)
  }
  for (const cert of page.certificates) {
    requireFields(cert, ['name', 'issuer', 'id'])
    cert.period = month(cert.date, lang)
  }
  for (const project of page.projects) {
    requireFields(project, ['name', 'description'])
  }
  for (const game of page.games) requireFields(game, ['name', 'url', 'icon'])
  for (const publication of page.publications) {
    requireFields(publication, ['title', 'publisher', 'date', 'url'])
    publication.period = new Intl.DateTimeFormat(lang, {
      dateStyle: 'long', timeZone: 'UTC'
    }).format(new Date(publication.date))
  }
  const clients = page.jobs.flatMap(job => job.positions.map(position => position.client)).filter(Boolean)
  for (const client of clients) requireFields(client, ['name', 'url', 'icon'])
  for (const item of [...page.projects, ...page.games, ...page.jobs, ...clients,
    ...page.education, ...page.publications, ...page.certificates]) {
    if (item.url && new URL(item.url).protocol !== 'https:') throw new Error('Invalid external URL')
  }
  const home = lang === 'ru' ? '/ru/' : '/'
  const seo = {}
  for (const key of ['home', 'resume']) {
    const cv = key === 'resume'
    const role = t('seo.role')
    seo[key] = {
      ...t('seo.' + key),
      role,
      title: [page.profile.name, cv && t('cv'), role].filter(Boolean).join(' - '),
      image: '/assets/images/' + key + '-' + lang + '.png'
    }
  }
  return { ...page, lang, t, home, cvUrl: home + 'cv/', site: SITE, seo }
}

export const pages = { en: pageData('en'), ru: pageData('ru') }

export function structuredData(page, isCv) {
  const { profile, lang, home, cvUrl, site, education, skills } = page
  const meta = isCv ? page.seo.resume : page.seo.home
  const person = {
    '@type': 'Person',
    '@id': site + '/#person',
    name: profile.name,
    url: site + home,
    image: site + '/assets/images/avatar.png',
    jobTitle: meta.role,
    description: meta.description,
    sameAs: Object.values(profile.links),
    knowsAbout: skills.flatMap(group => group.items),
    alumniOf: education.map(entry => ({ '@type': 'CollegeOrUniversity', name: entry.school }))
  }
  return JSON.stringify({
    '@context': 'https://schema.org', '@type': 'ProfilePage',
    name: meta.title, description: meta.description, image: site + meta.image,
    url: site + (isCv ? cvUrl : home), inLanguage: lang, mainEntity: person
  }).replaceAll('<', '\\u003c')
}
