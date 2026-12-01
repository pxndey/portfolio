/**
 * Runtime helpers over the generated agent docs: route lookup, markdown
 * content negotiation, and a small TF-IDF passage search.
 */

import {
  SITE_URL,
  agentDocs,
  agentProfile,
  llmsFullTxt,
  llmsTxt,
  resumeJson,
} from '../data/agent.generated'

export type { AgentDoc } from '../data/agent.generated'

export { SITE_URL, agentDocs, agentProfile, llmsFullTxt, llmsTxt, resumeJson }

export const docsByPath = new Map(agentDocs.map((doc) => [doc.path, doc]))

const pageAliases: Record<string, string> = {
  '/': '/about.md',
  '/about': '/about.md',
  '/work': '/experience.md',
  '/experience': '/experience.md',
  '/education': '/academics.md',
  '/academics': '/academics.md',
  '/skills': '/tools.md',
  '/tools': '/tools.md',
  '/publications': '/research.md',
  '/research': '/research.md',
  '/contact': '/contact.md',
  '/status': '/status.md',
  '/systems': '/status.md',
  '/projects': '/projects.md',
}

/** The markdown twin of a SPA route, if one exists. */
export function docForRoute(pathname: string) {
  const direct = docsByPath.get(pathname)
  if (direct) return direct

  const route = pathname.replace(/\/+$/, '') || '/'
  const alias = pageAliases[route]
  if (alias) return docsByPath.get(alias)

  if (route.startsWith('/projects/')) {
    return docsByPath.get(`${route}.md`)
  }

  return undefined
}

function quality(accept: string, type: string): number {
  for (const part of accept.split(',')) {
    const [media, ...params] = part.trim().split(';')
    if (media.trim().toLowerCase() !== type) continue
    const q = params.map((param) => param.trim()).find((param) => param.startsWith('q='))
    return q ? Number.parseFloat(q.slice(2)) || 0 : 1
  }
  return 0
}

/** True when a client explicitly prefers markdown over HTML. */
export function prefersMarkdown(request: Request): boolean {
  const accept = request.headers.get('accept') ?? ''
  if (!accept.toLowerCase().includes('text/markdown')) return false
  return quality(accept, 'text/markdown') >= quality(accept, 'text/html')
}

/**
 * Known AI crawlers and agents. These get markdown for page routes even though
 * they ask for text/html, because the app shell is empty without JavaScript.
 * Search engines are deliberately not on this list.
 */
const AGENT_USER_AGENT =
  /(gptbot|chatgpt-user|oai-searchbot|claudebot|anthropic-ai|claude-web|perplexitybot|google-extended|ccbot|bytespider|amazonbot|applebot-extended|meta-externalagent|cohere-ai|youbot|ai2bot|diffbot)/i

export function isAgentRequest(request: Request): boolean {
  return AGENT_USER_AGENT.test(request.headers.get('user-agent') ?? '')
}

// ---------------------------------------------------------------------------
// Search
// ---------------------------------------------------------------------------

interface Passage {
  docPath: string
  title: string
  kind: string
  heading: string
  text: string
  tokens: string[]
}

const STOP_WORDS = new Set(
  'a an and are as at be been by can do does for from had has have how i if in into is it its of on or our so than that the their them then there these they this to was we were what when where which who why will with would you your'.split(
    ' ',
  ),
)

function stem(token: string): string {
  if (token.length > 4 && token.endsWith('ies')) return `${token.slice(0, -3)}y`
  if (token.length > 4 && /(?:s|x|z|ch|sh)es$/.test(token)) return token.slice(0, -2)
  if (token.length > 3 && token.endsWith('s')) return token.slice(0, -1)
  return token
}

function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9][a-z0-9.+#_-]*/g) ?? [])
    .filter((token) => token.length > 1 && !STOP_WORDS.has(token))
    .map(stem)
}

function buildPassages(): Passage[] {
  const passages: Passage[] = []

  for (const doc of agentDocs) {
    let heading = doc.title
    let buffer: string[] = []

    const flush = () => {
      const text = buffer.join(' ').trim()
      buffer = []
      if (text.length < 30) return
      passages.push({
        docPath: doc.path,
        title: doc.title,
        kind: doc.kind,
        heading,
        text,
        tokens: tokenize(`${doc.title} ${doc.summary} ${heading} ${text}`),
      })
    }

    for (const raw of doc.markdown.split('\n')) {
      const line = raw.trim()
      if (!line) continue

      const headingMatch = /^#{1,6}\s+(.*)$/.exec(line)
      if (headingMatch) {
        flush()
        heading = headingMatch[1]
        continue
      }

      buffer.push(line.replace(/^[-*]\s+/, ''))
      if (buffer.join(' ').length > 600) flush()
    }
    flush()
  }

  return passages
}

const passages = buildPassages()

const documentFrequency = new Map<string, number>()
const passageTokenCounts = passages.map((passage) => {
  const counts = new Map<string, number>()
  for (const token of passage.tokens) counts.set(token, (counts.get(token) ?? 0) + 1)
  for (const token of counts.keys()) {
    documentFrequency.set(token, (documentFrequency.get(token) ?? 0) + 1)
  }
  return counts
})

export interface AgentSearchResult {
  title: string
  kind: string
  heading: string
  url: string
  text: string
  score: number
}

export interface AgentSearchResponse {
  query: string
  kind: string | null
  count: number
  results: AgentSearchResult[]
}

export function searchAgentDocs(
  query: string,
  options: { kind?: string; limit?: number } = {},
): AgentSearchResponse {
  const kind = options.kind?.trim() || null
  const limit = Math.min(Math.max(Number(options.limit) || 5, 1), 20)
  const queryTokens = [...new Set(tokenize(query))]

  const ranked = passages
    .map((passage, index) => {
      if (kind && passage.kind !== kind) return null

      const counts = passageTokenCounts[index]
      const headingTokens = new Set(tokenize(`${passage.title} ${passage.heading}`))
      let score = 0

      for (const term of queryTokens) {
        const termCount = counts.get(term) ?? 0
        if (!termCount) continue
        const idf = Math.log(1 + passages.length / (documentFrequency.get(term) ?? 1))
        score += (1 + Math.log(termCount)) * idf
        if (headingTokens.has(term)) score += 2.5
      }

      if (!score) return null

      const phrase = query.trim().toLowerCase()
      if (phrase.length > 3 && passage.text.toLowerCase().includes(phrase)) score += 4
      score /= Math.sqrt(1 + passage.tokens.length / 80)
      return { passage, score }
    })
    .filter((entry): entry is { passage: Passage; score: number } => entry !== null)
    .sort((a, b) => b.score - a.score)

  // Two passages per document is enough context without drowning the rest of
  // the site out when a single page (e.g. a project) matches hard.
  const perDoc = new Map<string, number>()
  const results: AgentSearchResult[] = []

  for (const { passage, score } of ranked) {
    if (results.length >= limit) break
    const used = perDoc.get(passage.docPath) ?? 0
    if (used >= 2) continue
    perDoc.set(passage.docPath, used + 1)
    results.push({
      title: passage.title,
      kind: passage.kind,
      heading: passage.heading,
      url: `${SITE_URL}${passage.docPath}`,
      text: passage.text,
      score: Number(score.toFixed(3)),
    })
  }

  return {
    query,
    kind,
    count: results.length,
    results,
  }
}
