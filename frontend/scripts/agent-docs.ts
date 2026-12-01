/**
 * Builds the agent-facing surface of the site from the same portfolio data the
 * UI renders: markdown twins of every page, an llms.txt index, a full dump, a
 * JSON profile, a JSON Resume, and the search corpus.
 *
 * Everything is derived, never hand-maintained. Edit portfolio-data.toml.
 */

export const DEFAULT_SITE_URL = 'https://pxndey.com'

export interface AgentDoc {
  /** Site path of the markdown twin, e.g. /projects/j2j-coapply.md */
  path: string
  title: string
  /** Search facet: profile | experience | project | publication | education | skills | contact | systems */
  kind: string
  summary: string
  markdown: string
}

export interface SitePerson {
  name: string
  headline: string
  location: string
  affiliation: string
  summary: string
  availability: string
  website: string
  github: string
  linkedin: string
  emailWork: string
  emailPersonal: string
  resume: string
}

const clean = (value: unknown): string =>
  typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : ''

const str = (value: unknown): string => (typeof value === 'string' ? value : '')

const bullets = (items: unknown): string =>
  Array.isArray(items)
    ? items.filter((item) => typeof item === 'string' && item.trim()).map((item) => `- ${item}`).join('\n')
    : ''

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function getPerson(data: any, siteUrl: string): SitePerson {
  const person = data.person ?? {}
  return {
    name: clean(person.name) || 'Anushk Pandey',
    headline: clean(person.headline) || 'ML researcher & software engineer',
    location: clean(person.location) || 'New York, NY',
    affiliation: clean(person.affiliation) || 'M.S. Computer Science, New York University',
    summary: clean(person.summary),
    availability: clean(person.availability),
    website: str(person.website) || siteUrl,
    github: str(person.github) || 'https://github.com/pxndey',
    linkedin: str(person.linkedin),
    emailWork: str(person.emailWork),
    emailPersonal: str(person.emailPersonal),
    resume: str(person.resume) || `${siteUrl}/Resume.pdf`,
  }
}

export function projectSlug(project: any): string {
  return str(project.slug) || slugify(str(project.projectName) || 'project')
}

function metricLines(metrics: unknown): string {
  if (!Array.isArray(metrics)) return ''
  return metrics
    .filter((metric) => metric && (metric.value || metric.label))
    .map((metric) => {
      const value = clean(metric.value)
      const label = clean(metric.label)
      return value && label ? `- **${value}** — ${label}` : `- ${value || label}`
    })
    .join('\n')
}

function dateParts(duration: string): { start?: string; end?: string } {
  const [start, end] = duration.split(/\s*[-–—]\s*/)
  const iso = (value: string) => {
    if (!value || /present/i.test(value)) return undefined
    const parsed = new Date(`${value} 1`)
    if (Number.isNaN(parsed.getTime())) return undefined
    return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}`
  }
  return { start: iso(start), end: iso(end ?? '') }
}

/** Build every markdown document. Order is also the llms.txt order. */
export function buildAgentDocs(data: any, siteUrl: string = DEFAULT_SITE_URL): AgentDoc[] {
  const person = getPerson(data, siteUrl)
  const work: any[] = Array.isArray(data.workExperience) ? data.workExperience : []
  const education: any[] = Array.isArray(data.education) ? data.education : []
  const publications: any[] = Array.isArray(data.publications) ? data.publications : []
  const projects: any[] = Array.isArray(data.projects) ? data.projects : []
  const toolGroups: any[] = Array.isArray(data.toolGroups) ? data.toolGroups : []
  const statusItems: any[] = Array.isArray(data.statusItems) ? data.statusItems : []

  const docs: AgentDoc[] = []

  // ---------------------------------------------------------------- profile
  const current = work.filter((role) => /present/i.test(str(role.duration)))
  const about: string[] = [
    `# ${person.name}`,
    '',
    `> ${person.headline}. ${person.summary || 'Computer vision, neural data, and the infrastructure behind them.'}`,
    '',
    `- **Location:** ${person.location}`,
    `- **Affiliation:** ${person.affiliation}`,
  ]
  if (person.availability) about.push(`- **Availability:** ${person.availability}`)
  about.push('', '## Right now', '')
  if (current.length) {
    for (const role of current) {
      const company = clean(role.company)
      const detail = clean((role.responsibilities ?? [])[0] ?? role.role)
      about.push(`- **${clean(role.role)}${company ? `, ${company}` : ''}** — ${detail}`)
    }
  } else {
    about.push('- Open to new roles.')
  }
  about.push('', '## Summary', '', person.summary || 'See the experience and projects documents for detail.')
  about.push('', '## Education', '')
  for (const school of education) {
    about.push(
      `- **${clean(school.degree)}** — ${clean(school.institution)}${school.duration ? ` (${clean(school.duration)})` : ''}`,
    )
  }
  about.push('', '## Links', '')
  about.push(
    bullets([
      person.website && `Website: ${person.website}`,
      person.github && `GitHub: ${person.github}`,
      person.linkedin && `LinkedIn: ${person.linkedin}`,
      person.emailWork && `Email (professional): ${person.emailWork}`,
      person.emailPersonal && `Email (personal): ${person.emailPersonal}`,
      person.resume && `Resume (PDF): ${person.resume}`,
    ]),
  )
  about.push(
    '',
    '## Documents',
    '',
    bullets([
      `Experience: ${siteUrl}/experience.md`,
      `Projects: ${siteUrl}/projects.md`,
      `Research: ${siteUrl}/research.md`,
      `Academics: ${siteUrl}/academics.md`,
      `Tools: ${siteUrl}/tools.md`,
      `Contact: ${siteUrl}/contact.md`,
      `Everything: ${siteUrl}/llms-full.txt`,
      `JSON profile: ${siteUrl}/api/agent`,
      `Search: ${siteUrl}/api/agent/search?q=<question>`,
    ]),
  )
  docs.push({
    path: '/about.md',
    title: person.name,
    kind: 'profile',
    summary: `${person.headline}. ${person.affiliation}.`,
    markdown: about.join('\n'),
  })

  // -------------------------------------------------------------- experience
  const experience: string[] = [
    '# Experience',
    '',
    `Roles across research, teaching, and industry. Current location: ${person.location}.`,
    '',
  ]
  for (const role of work) {
    experience.push(`## ${clean(role.role)}${role.company ? ` — ${clean(role.company)}` : ''}`, '')
    if (role.duration) experience.push(`- **Period:** ${clean(role.duration)}`)
    if (role.location) experience.push(`- **Location:** ${clean(role.location)}`)
    const metrics = metricLines(role.metrics)
    if (metrics) experience.push('', '### Results', '', metrics)
    const responsibilities = bullets(role.responsibilities)
    if (responsibilities) experience.push('', '### Responsibilities', '', responsibilities)
    experience.push('')
  }
  docs.push({
    path: '/experience.md',
    title: 'Experience',
    kind: 'experience',
    summary: `Work history: ${work.map((role) => clean(role.role)).filter(Boolean).join(', ')}.`,
    markdown: experience.join('\n').trim() + '\n',
  })

  // ---------------------------------------------------------------- projects
  const usedSlugs = new Set<string>()
  const projectEntries = projects.map((project) => {
    const base = projectSlug(project)
    let slug = base
    let index = 2
    while (usedSlugs.has(slug)) slug = `${base}-${index++}`
    usedSlugs.add(slug)
    return { project, slug }
  })

  const projectIndex: string[] = ['# Projects', '', `${projects.length} projects, with a page per project.`, '']
  for (const category of ['personal', 'academic']) {
    const group = projectEntries.filter(({ project }) => str(project.category) === category)
    if (!group.length) continue
    projectIndex.push(`## ${category === 'personal' ? 'Personal' : 'Academic'}`, '')
    for (const { project, slug } of group) {
      const headline = clean((project.description ?? [])[0])
      const metric = Array.isArray(project.metrics) && project.metrics[0]
        ? ` **${clean(project.metrics[0].value)}** ${clean(project.metrics[0].label)}.`
        : ''
      projectIndex.push(
        `- [${clean(project.projectName)}](${siteUrl}/projects/${slug}.md) — ${clean(project.technologies)}. ${headline}${metric}`,
      )
    }
    projectIndex.push('')
  }
  docs.push({
    path: '/projects.md',
    title: 'Projects',
    kind: 'project',
    summary: `Every project: ${projects.map((project) => clean(project.projectName)).filter(Boolean).join(', ')}.`,
    markdown: projectIndex.join('\n').trim() + '\n',
  })

  for (const { project, slug } of projectEntries) {
    const name = clean(project.projectName)
    const description: string[] = Array.isArray(project.description) ? project.description : []
    const lines: string[] = [`# ${name}`, '', clean(description[0]) || '', '']
    const facts: string[] = []
    if (project.duration) facts.push(`- **Period:** ${clean(project.duration)}`)
    if (project.technologies) facts.push(`- **Stack:** ${clean(project.technologies)}`)
    if (project.role) facts.push(`- **Role:** ${clean(project.role)}`)
    if (project.category) facts.push(`- **Category:** ${clean(project.category)}`)
    if (Array.isArray(project.tags) && project.tags.length) facts.push(`- **Tags:** ${project.tags.join(', ')}`)
    if (project.liveLink) facts.push(`- **Live:** ${clean(project.liveLink)}`)
    if (project.githubLink) facts.push(`- **Source:** ${clean(project.githubLink)}`)
    if (facts.length) lines.push(...facts)
    const metrics = metricLines(project.metrics)
    if (metrics) lines.push('', '## Results', '', metrics)
    if (description.length > 1) lines.push('', '## Details', '', bullets(description.slice(1)))
    lines.push('', '## Related', '', `- All projects: ${siteUrl}/projects.md`, `- Machine-readable profile: ${siteUrl}/api/agent`)
    docs.push({
      path: `/projects/${slug}.md`,
      title: name,
      kind: 'project',
      summary: clean(description[0]),
      markdown: lines.join('\n').trim() + '\n',
    })
  }

  // ---------------------------------------------------------------- research
  const research: string[] = [
    '# Research',
    '',
    `Publications and submitted work. ${publications.length} paper${publications.length === 1 ? '' : 's'}.`,
    '',
  ]
  for (const paper of publications) {
    research.push(`## ${clean(paper.paperName)}`, '')
    if (paper.journalName) research.push(`- **Venue:** ${clean(paper.journalName)}`)
    if (paper.publicationYear) research.push(`- **Year:** ${clean(paper.publicationYear)}`)
    if (Array.isArray(paper.authors) && paper.authors.length) {
      research.push(`- **Authors:** ${paper.authors.join(', ')}`)
    }
    if (paper.doi) research.push(`- **DOI:** ${clean(paper.doi)}`)
    const highlights = bullets(paper.highlights)
    if (highlights) research.push('', '### Highlights', '', highlights)
    research.push('')
  }
  docs.push({
    path: '/research.md',
    title: 'Research',
    kind: 'publication',
    summary: `Peer-reviewed and submitted papers: ${publications.map((paper) => clean(paper.paperName)).filter(Boolean).join('; ')}.`,
    markdown: research.join('\n').trim() + '\n',
  })

  // -------------------------------------------------------------- academics
  const academics: string[] = ['# Academics', '', `Degrees and coursework. Based in ${person.location}.`, '']
  if (education.length) {
    const studied = education
      .map(
        (school) =>
          `${clean(school.institution)} (${clean(school.degree)}${school.duration ? `, ${clean(school.duration)}` : ''})`,
      )
      .join(', ')
    academics.push(`Anushk studied at ${studied}.`, '')
  }
  for (const school of education) {
    academics.push(`## ${clean(school.degree)} — ${clean(school.institution)}`, '')
    if (school.duration) academics.push(`- **Period:** ${clean(school.duration)}`)
    if (school.location) academics.push(`- **Location:** ${clean(school.location)}`)
    if (school.marks) academics.push(`- **GPA / marks:** ${clean(school.marks)}`)
    if (Array.isArray(school.coursework) && school.coursework.length) {
      academics.push(`- **Coursework:** ${school.coursework.join(', ')}`)
    }
    if (Array.isArray(school.semesters)) {
      for (const semester of school.semesters) {
        academics.push('', `### ${clean(semester.term)}`, '')
        if (semester.note) academics.push(`- ${clean(semester.note)}`)
        if (Array.isArray(semester.courses) && semester.courses.length) {
          academics.push(`- Courses: ${semester.courses.join(', ')}`)
        }
      }
    }
    if (Array.isArray(school.extracurriculars)) {
      for (const activity of school.extracurriculars) {
        academics.push('', `### ${clean(activity.role)} — ${clean(activity.organization)}`, '')
        if (activity.duration) academics.push(`- **Period:** ${clean(activity.duration)}`)
        const details = bullets(activity.details)
        if (details) academics.push('', details)
      }
    }
    academics.push('')
  }
  docs.push({
    path: '/academics.md',
    title: 'Academics',
    kind: 'education',
    summary: education
      .map((school) => `${clean(school.degree)}, ${clean(school.institution)}`)
      .filter(Boolean)
      .join('; '),
    markdown: academics.join('\n').trim() + '\n',
  })

  // ------------------------------------------------------------------ tools
  const tools: string[] = ['# Tools', '', 'What I reach for day to day, across ML, web, and the homelab.', '']
  for (const group of toolGroups) {
    tools.push(`## ${clean(group.groupName)}`, '')
    if (Array.isArray(group.tools)) tools.push(bullets(group.tools.map((tool: string) => clean(tool))))
    tools.push('')
  }
  docs.push({
    path: '/tools.md',
    title: 'Tools',
    kind: 'skills',
    summary: `Stack: ${toolGroups.flatMap((group) => (group.tools ?? []).map((tool: string) => clean(tool))).filter(Boolean).join(', ')}.`,
    markdown: tools.join('\n').trim() + '\n',
  })

  // ---------------------------------------------------------------- contact
  const contact: string[] = [
    '# Contact',
    '',
    `Based in ${person.location}. Professional inquiries to the NYU address, everything else to the personal inbox.`,
    '',
    '## Email',
    '',
  ]
  if (person.emailWork) contact.push(`- **Professional:** ${person.emailWork}`)
  if (person.emailPersonal) contact.push(`- **Personal:** ${person.emailPersonal}`)
  contact.push('', '## Social', '')
  if (person.github) contact.push(`- **GitHub:** ${person.github}`)
  if (person.linkedin) contact.push(`- **LinkedIn:** ${person.linkedin}`)
  contact.push('', '## Resume', '', `- ${person.resume}`)
  docs.push({
    path: '/contact.md',
    title: 'Contact',
    kind: 'contact',
    summary: `Contact details: ${person.emailWork || person.emailPersonal}, GitHub, LinkedIn.`,
    markdown: contact.join('\n').trim() + '\n',
  })

  // ----------------------------------------------------------------- status
  const status: string[] = [
    '# Systems',
    '',
    'Live services this site and its author depend on. The status page reports the result of an HTTP check per service; nothing here is seeded.',
    '',
  ]
  for (const item of statusItems) {
    status.push(`- **${clean(item.name)}** — ${clean(item.url)}`)
  }
  docs.push({
    path: '/status.md',
    title: 'Systems',
    kind: 'systems',
    summary: `Live service checks: ${statusItems.map((item) => clean(item.name)).filter(Boolean).join(', ')}.`,
    markdown: status.join('\n').trim() + '\n',
  })

  return docs
}

export function buildLlmsTxt(docs: AgentDoc[], person: SitePerson, siteUrl: string): string {
  const groups: { label: string; kinds: string[] }[] = [
    { label: 'Profile', kinds: ['profile'] },
    { label: 'Experience', kinds: ['experience'] },
    { label: 'Projects', kinds: ['project'] },
    { label: 'Research', kinds: ['publication'] },
    { label: 'Academics', kinds: ['education'] },
    { label: 'Skills', kinds: ['skills'] },
    { label: 'Contact', kinds: ['contact'] },
    { label: 'Systems', kinds: ['systems'] },
  ]

  const lines: string[] = [
    `# ${person.name}`,
    '',
    `> ${person.headline}. ${person.summary || 'Computer vision, neural data, and the infrastructure behind them.'}`,
    '',
    `${person.affiliation}. Based in ${person.location}.${person.availability ? ` ${person.availability}` : ''}`,
    '',
    'This site is readable without a browser. Every page has a markdown twin generated from the same data the UI renders; the JSON endpoints expose the same content.',
    '',
    '## Docs',
    '',
  ]

  for (const group of groups) {
    const entries = docs.filter((doc) => group.kinds.includes(doc.kind) && !doc.path.startsWith('/projects/'))
    if (!entries.length) continue
    for (const doc of entries) {
      lines.push(`- [${doc.title}](${siteUrl}${doc.path}): ${doc.summary}`)
    }
  }

  const projectDocs = docs.filter((doc) => doc.path.startsWith('/projects/'))
  if (projectDocs.length) {
    lines.push('', '### Project pages', '')
    for (const doc of projectDocs) {
      lines.push(`- [${doc.title}](${siteUrl}${doc.path}): ${doc.summary}`)
    }
  }

  lines.push(
    '',
    '## Ask for just what you need',
    '',
    `- [Structured profile](${siteUrl}/api/agent): \`GET /api/agent\` returns the whole profile as JSON.`,
    `- [Search](${siteUrl}/api/agent/search?q=): \`GET /api/agent/search?q=<question>&limit=5\` returns the most relevant passages as JSON, each with a source URL. Optional \`kind\` filter: profile, experience, project, publication, education, skills, contact, systems.`,
    `- [JSON Resume](${siteUrl}/api/resume): the resume in the jsonresume.org schema.`,
    '',
    '## Everything',
    '',
    `- [llms-full.txt](${siteUrl}/llms-full.txt): every document below in one markdown file.`,
    '',
  )

  return lines.join('\n')
}

export function buildLlmsFullTxt(docs: AgentDoc[], person: SitePerson, siteUrl: string): string {
  const header = [
    `# ${person.name} — full site`,
    '',
    `> ${person.headline}. ${person.affiliation}.`,
    '',
    `Generated from the same data as ${siteUrl}. Every section below is also available as its own markdown file.`,
    '',
  ].join('\n')
  return `${header}\n${docs.map((doc) => doc.markdown.trim()).join('\n\n---\n\n')}\n`
}

export function buildAgentProfile(data: any, docs: AgentDoc[], person: SitePerson, siteUrl: string) {
  const work: any[] = data.workExperience ?? []
  const education: any[] = data.education ?? []
  const publications: any[] = data.publications ?? []
  const projects: any[] = data.projects ?? []
  const toolGroups: any[] = data.toolGroups ?? []
  const statusItems: any[] = data.statusItems ?? []

  return {
    name: person.name,
    headline: person.headline,
    location: person.location,
    affiliation: person.affiliation,
    summary: person.summary,
    availability: person.availability,
    links: {
      website: person.website,
      github: person.github,
      linkedin: person.linkedin,
      emailWork: person.emailWork,
      emailPersonal: person.emailPersonal,
      resume: person.resume,
    },
    currentRoles: work
      .filter((role) => /present/i.test(str(role.duration)))
      .map((role) => ({
        role: clean(role.role),
        company: clean(role.company),
        location: clean(role.location),
        duration: clean(role.duration),
        highlights: role.responsibilities ?? [],
      })),
    work: work.map((role) => ({
      role: clean(role.role),
      company: clean(role.company),
      location: clean(role.location),
      duration: clean(role.duration),
      metrics: role.metrics ?? [],
      highlights: role.responsibilities ?? [],
    })),
    education: education.map((school) => ({
      institution: clean(school.institution),
      degree: clean(school.degree),
      location: clean(school.location),
      duration: clean(school.duration),
      marks: clean(school.marks),
      coursework: school.coursework ?? [],
      semesters: school.semesters ?? [],
      extracurriculars: school.extracurriculars ?? [],
    })),
    publications: publications.map((paper) => ({
      name: clean(paper.paperName),
      venue: clean(paper.journalName),
      year: clean(paper.publicationYear),
      authors: paper.authors ?? [],
      doi: clean(paper.doi),
      highlights: paper.highlights ?? [],
    })),
    projects: projects.map((project) => ({
      name: clean(project.projectName),
      slug: projectSlug(project),
      category: clean(project.category),
      stack: clean(project.technologies),
      duration: clean(project.duration),
      tags: project.tags ?? [],
      metrics: project.metrics ?? [],
      summary: clean((project.description ?? [])[0]),
      details: (project.description ?? []).slice(1),
      live: clean(project.liveLink),
      source: clean(project.githubLink),
      doc: `${siteUrl}/projects/${projectSlug(project)}.md`,
    })),
    skills: toolGroups.map((group) => ({
      group: clean(group.groupName),
      tools: group.tools ?? [],
    })),
    systems: statusItems.map((item) => ({ name: clean(item.name), url: clean(item.url) })),
    docs: docs.map((doc) => ({
      title: doc.title,
      kind: doc.kind,
      url: `${siteUrl}${doc.path}`,
      summary: doc.summary,
    })),
  }
}

export function buildResume(data: any, person: SitePerson) {
  const work: any[] = data.workExperience ?? []
  const education: any[] = data.education ?? []
  const publications: any[] = data.publications ?? []
  const projects: any[] = data.projects ?? []
  const toolGroups: any[] = data.toolGroups ?? []

  const location = person.location.split(',').map((part) => part.trim())

  return {
    $schema: 'https://raw.githubusercontent.com/jsonresume/resume-schema/v1.0.0/schema.json',
    basics: {
      name: person.name,
      label: person.headline,
      email: person.emailWork || person.emailPersonal,
      url: person.website,
      summary: person.summary,
      location: {
        city: location[0] ?? '',
        region: location[1] ?? '',
        countryCode: 'US',
      },
      profiles: [
        person.github && { network: 'GitHub', username: '@pxndey', url: person.github },
        person.linkedin && { network: 'LinkedIn', username: 'pandeyanushk', url: person.linkedin },
        person.website && { network: 'Website', username: 'pxndey', url: person.website },
      ].filter(Boolean),
    },
    work: work.map((role) => {
      const dates = dateParts(clean(role.duration))
      return {
        name: clean(role.company),
        position: clean(role.role),
        location: clean(role.location),
        startDate: dates.start,
        endDate: dates.end,
        summary: clean((role.responsibilities ?? [])[0]),
        highlights: role.responsibilities ?? [],
      }
    }),
    education: education.map((school) => {
      const dates = dateParts(clean(school.duration))
      return {
        institution: clean(school.institution),
        area: clean(school.degree),
        studyType: 'degree',
        location: clean(school.location),
        startDate: dates.start,
        endDate: dates.end,
        score: clean(school.marks),
        courses: school.coursework ?? [],
      }
    }),
    skills: toolGroups.map((group) => ({
      name: clean(group.groupName),
      keywords: group.tools ?? [],
    })),
    projects: projects.map((project) => {
      const dates = dateParts(clean(project.duration))
      return {
        name: clean(project.projectName),
        description: clean((project.description ?? [])[0]),
        highlights: (project.description ?? []).slice(1),
        keywords: project.tags ?? [],
        url: clean(project.liveLink) || clean(project.githubLink) || undefined,
        startDate: dates.start,
        endDate: dates.end,
      }
    }),
    publications: publications.map((paper) => ({
      name: clean(paper.paperName),
      publisher: clean(paper.journalName),
      releaseDate: clean(paper.publicationYear),
      authors: (paper.authors ?? []).join(', '),
      url: clean(paper.doi) ? `https://doi.org/${clean(paper.doi)}` : undefined,
      summary: clean((paper.highlights ?? [])[0]),
    })),
  }
}
