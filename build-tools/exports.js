const SITE = 'https://romanovsky.me/'

// Keep contact details, consent and source metadata out of both machine-readable CVs.
function publicCv({ lang, profile, skills, jobs, independentWork, education, certificates, projects, publications }) {
  const { name, role, location, website, summary, qualifications, languages, domains } = profile
  const { linkedin, github, telegram, habr, flru } = profile.links
  const links = { linkedin, github, telegram }
  if (lang === 'ru') Object.assign(links, { habr, flru })

  return {
    lang,
    profile: { name, role, location, website, links, summary, qualifications, languages, domains },
    skills: skills.map(({ label, items }) => ({ label, items })),
    jobs: jobs.map(({ company, url, employment, location, period, start, end, positions }) => ({
      company, url, employment, location, period, start, end,
      positions: positions.map(({ role, period, start, end, client, location, employment, sections, technologies }) => ({
        role, period, start, end, location, employment,
        client: client && { name: client.name, url: client.url },
        sections: sections.map(({ title, bullets }) => ({ title, bullets })),
        technologies
      }))
    })),
    independentWork: independentWork.map(({ title, role, period, description, location, start, end }) => ({
      title, role, period, description, location, start, end
    })),
    education: education.map(({ school, url, location, degree, period, start, end }) => ({
      school, url, location, degree, period, start, end
    })),
    certificates: certificates.map(({ name, issuer, id, period, date, url }) => ({
      name, issuer, id, period, date, url
    })),
    projects: projects.map(({ name, description, technologies, url }) => ({
      name, description, technologies, url
    })),
    publications: publications.map(({ title, publisher, period, date, url }) => ({
      title, publisher, period, date, url
    }))
  }
}

function markdown(cv, t) {
  const { profile } = cv
  const list = items => items.map(item => `- ${item}`).join('\n')
  const link = (label, url) => url ? `[${label}](${url})` : label
  const line = (...fields) => fields.filter(Boolean).join(' · ')
  const sections = [
    `# ${profile.name}`,
    profile.role,
    profile.location,
    [`[${profile.website}](${SITE})`, ...Object.values(profile.links)].join(' · ')
  ]
  function section(key, body) {
    if (body) sections.push(`## ${t(key)}`, body)
  }

  section('summary', profile.summary.join('\n\n'))
  section('qualifications', list(profile.qualifications))
  section('skills', list(cv.skills.map(({ label, items }) => `${label}: ${items.join(', ')}`)))
  section('languages', list(profile.languages))
  section('domains', list(profile.domains))
  sections.push(`## ${t('experience')}`)
  for (const job of cv.jobs) {
    sections.push(`### ${link(job.company, job.url)}`)
    const details = line(job.positions.length > 1 && job.period, job.employment, job.location)
    if (details) sections.push(details)
    for (const position of job.positions) {
      const { client, employment, location } = position
      sections.push(`#### ${line(position.role, client && link(client.name, client.url), position.period)}`)
      const context = line(employment, location)
      if (context) sections.push(context)
      for (const part of position.sections) {
        if (part.title) sections.push(`##### ${part.title}`)
        if (part.bullets.length) sections.push(list(part.bullets))
      }
      if (position.technologies.length) {
        sections.push(`${t('technologies')}: ${position.technologies.join(', ')}`)
      }
    }
  }
  section('independentWork', cv.independentWork.map(({ title, role, period, description, location }) =>
    [`### ${title}`, line(role, period, location), description].join('\n\n')).join('\n\n'))
  section('education', list(cv.education.map(({ degree, school, url, location, period }) =>
    line(degree, link(school, url), location, period))))
  section('certificates', list(cv.certificates.map(({ name, issuer, period, id, url }) =>
    line(link(name, url), issuer, period, id && `ID: ${id}`))))
  section('projects', cv.projects.map(({ name, description, technologies, url }) => {
    const parts = [`### ${link(name, url)}`, description]
    if (technologies.length) parts.push(`${t('technologies')}: ${technologies.join(', ')}`)
    return parts.join('\n\n')
  }).join('\n\n'))
  section('publications', list(cv.publications.map(({ title, publisher, period, url }) =>
    line(link(title, url), publisher, period))))
  return sections.join('\n\n') + '\n'
}

export function publicFiles(pages) {
  const files = {}
  const urls = []
  const index = [`# ${pages[0].profile.name}`, '', `> ${pages[0].profile.role}`]
  for (const page of pages) {
    const cv = publicCv(page)
    const prefix = cv.lang === 'en' ? '' : `${cv.lang}/`
    const home = SITE + prefix
    files[`${prefix}cv.json`] = JSON.stringify(cv, null, 2) + '\n'
    files[`${prefix}cv.md`] = markdown(cv, page.t)
    urls.push(home, home + 'cv/')
    index.push('', `## ${cv.lang === 'en' ? 'English' : 'Русский'}`, '',
      `- [CV (Markdown)](${home}cv.md)`,
      `- [CV (JSON)](${home}cv.json)`,
      `- [CV (HTML)](${home}cv/)`,
      `- [CV (PDF)](${home}cv.pdf)`,
      `- [${cv.profile.name}](${home})`)
  }
  files['llms.txt'] = index.join('\n') + '\n'
  files['sitemap.xml'] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map(url => `  <url><loc>${url}</loc></url>`),
    '</urlset>'
  ].join('\n') + '\n'
  files['robots.txt'] = `User-agent: *\nAllow: /\n\nSitemap: ${SITE}sitemap.xml\n`
  return files
}
