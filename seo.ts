/**
 * What search engines, link previews and answer engines read.
 *
 * Every `web/*.html` is a page of the website. A page says only what is its own: a title, a
 * description and its text. This adds the rest while building: the address search engines should
 * keep, the preview for shared links, the structured facts, and on the guides the top and the foot
 * of the page. It also writes `sitemap.xml`, `robots.txt` and `llms.txt`, and stops the build when
 * a page breaks one of the rules at the bottom of this file.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { HtmlTagDescriptor, Plugin } from 'vite'
import { LANGUAGES, SETTING_CHOICES } from './shared/protocol.ts'

/** Where the website lives. Set SITE_URL when you host your own, so search engines keep your address. */
const SITE = (process.env.SITE_URL || 'https://www.betterskribbl.com').replace(/\/$/, '')
const NAME = 'BetterSkribbl'
const REPOSITORY = 'https://github.com/CodeWithInferno/betterskribbl'
const SUMMARY = 'A free, open source drawing and guessing game for the browser, in the style of skribbl. One player draws a word, everyone else races to guess it. No account, no ads.'
const PREVIEW = { file: '/og.png', width: 1200, height: 630, alt: 'BetterSkribbl: a free drawing and guessing game' }
/** The order of the guides in every menu. A guide that is missing here comes after these. */
const MENU = ['how-to-play', 'private-rooms', 'custom-words', 'skribbl-alternative', 'faq']
const TITLE_MAX = 60
const DESCRIPTION_LENGTH = [110, 160] as const
/** Crawlers call a page with fewer words to read "thin". Only words that are there without a script count. */
const WORDS_MIN = 200

/** Numbers the pages may quote as `{{name}}`, taken from the rules so they are never out of date. */
const FACTS: Record<string, string> = {
  languages: String(Object.keys(LANGUAGES).length),
  maxPlayers: String(Math.max(...SETTING_CHOICES.maxPlayers)),
  maxRounds: String(Math.max(...SETTING_CHOICES.rounds)),
  minDrawSeconds: String(Math.min(...SETTING_CHOICES.drawSeconds)),
  maxDrawSeconds: String(Math.max(...SETTING_CHOICES.drawSeconds)),
  maxWordChoices: String(Math.max(...SETTING_CHOICES.wordCount)),
  maxHints: String(Math.max(...SETTING_CHOICES.hints)),
}

type Page = {
  file: string
  /** As in the address bar: `/` or `/how-to-play`. */
  path: string
  html: string
  title: string
  description: string
  /** Short, for menus. */
  name: string
  /** The day its text last changed, as 2026-12-27. */
  updated: string
  /** The game itself, as opposed to a guide to read. */
  isApp: boolean
  /** Kept out of search results: rooms, and the page for addresses that do not exist. */
  isHidden: boolean
  questions: { question: string; answer: string }[]
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" }
/** What a reader sees of a piece of HTML. */
const text = (html: string): string => html.replace(/<[^>]*>/g, ' ').replace(/&(#?\w+);/g, (all, name: string) => ENTITIES[name] ?? all).replace(/\s+/g, ' ').trim()
const urlOf = (path: string): string => SITE + path

function readPages(root: string): Page[] {
  const pages = readdirSync(root).filter((file) => file.endsWith('.html')).map((file): Page => {
    const html = readFileSync(join(root, file), 'utf8').replace(/\{\{(\w+)\}\}/g, (_, name: string) => {
      if (!FACTS[name]) throw new Error(`${file}: {{${name}}} is not one of ${Object.keys(FACTS).join(', ')}`)
      return FACTS[name]
    })
    const find = (pattern: RegExp): string => pattern.exec(html)?.[1] ?? ''
    const slug = file.replace(/\.html$/, '')
    const faq = find(/<section class="faq"[^>]*>([\s\S]*?)<\/section>/)
    return {
      file, html,
      path: slug === 'index' ? '/' : `/${slug}`,
      title: text(find(/<title>([\s\S]*?)<\/title>/)),
      description: text(find(/<meta name="description" content="([^"]*)"/)),
      name: find(/data-name="([^"]*)"/),
      updated: find(/data-updated="(\d{4}-\d\d-\d\d)"/),
      isApp: html.includes('id="app"'),
      isHidden: /<meta name="robots" content="[^"]*noindex/.test(html),
      questions: [...faq.matchAll(/<h3>([\s\S]*?)<\/h3>([\s\S]*?)(?=<h[23]>|$)/g)].map(([, question, answer]) => ({ question: text(question!), answer: text(answer!) })),
    }
  })
  const place = (page: Page): number => (MENU.indexOf(page.file.replace(/\.html$/, '')) + 1) || MENU.length + 1
  return pages.sort((a, b) => place(a) - place(b) || a.file.localeCompare(b.file))
}

const guidesOf = (pages: Page[]): Page[] => pages.filter((page) => !page.isApp && !page.isHidden)

// ---------------------------------------------------------------- what a page gains

function facts(page: Page): object[] {
  const site = { '@id': `${SITE}/#website` }
  const game = { '@id': `${SITE}/#game` }
  const list: object[] = []
  if (page.path === '/') {
    list.push(
      { '@type': 'WebSite', ...site, url: `${SITE}/`, name: NAME, alternateName: ['Better Skribbl', 'betterskribbl'], description: SUMMARY, inLanguage: 'en' },
      {
        '@type': ['VideoGame', 'WebApplication'], ...game, name: NAME, url: `${SITE}/`, description: SUMMARY, image: urlOf(PREVIEW.file),
        applicationCategory: 'GameApplication', operatingSystem: 'Any', browserRequirements: 'A current browser with JavaScript', gamePlatform: 'Web browser',
        genre: ['Drawing game', 'Party game', 'Word game'], playMode: 'MultiPlayer',
        numberOfPlayers: { '@type': 'QuantitativeValue', minValue: Math.min(...SETTING_CHOICES.maxPlayers), maxValue: Math.max(...SETTING_CHOICES.maxPlayers) },
        inLanguage: Object.keys(LANGUAGES), isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        license: 'https://opensource.org/licenses/MIT', sameAs: [REPOSITORY],
      },
    )
  } else {
    list.push(
      { '@type': 'WebPage', '@id': `${urlOf(page.path)}#page`, url: urlOf(page.path), name: page.title, description: page.description, dateModified: page.updated, inLanguage: 'en', isPartOf: site, about: game },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [{ name: NAME, item: `${SITE}/` }, { name: text(page.name), item: urlOf(page.path) }].map((entry, i) => ({ '@type': 'ListItem', position: i + 1, ...entry })),
      },
    )
  }
  if (page.questions.length > 0) {
    list.push({ '@type': 'FAQPage', mainEntity: page.questions.map(({ question, answer }) => ({ '@type': 'Question', name: question, acceptedAnswer: { '@type': 'Answer', text: answer } })) })
  }
  return list
}

function headOf(page: Page): HtmlTagDescriptor[] {
  const meta = (attrs: Record<string, string>): HtmlTagDescriptor => ({ tag: 'meta', attrs, injectTo: 'head' })
  const link = (attrs: Record<string, string>): HtmlTagDescriptor => ({ tag: 'link', attrs, injectTo: 'head' })
  const own = (property: string): boolean => page.html.includes(`property="${property}"`)
  const tags = [
    meta({ name: 'theme-color', content: '#2456a3' }),
    link({ rel: 'icon', href: '/icon.svg', type: 'image/svg+xml' }),
    link({ rel: 'apple-touch-icon', href: '/apple-touch-icon.png' }),
    link({ rel: 'manifest', href: '/site.webmanifest' }),
    meta({ property: 'og:type', content: 'website' }),
    meta({ property: 'og:site_name', content: NAME }),
    // A room says "you're invited" in its own words. Every other page is previewed by its title.
    ...(own('og:title') ? [] : [meta({ property: 'og:title', content: page.title })]),
    ...(own('og:description') || !page.description ? [] : [meta({ property: 'og:description', content: page.description })]),
    meta({ property: 'og:image', content: urlOf(PREVIEW.file) }),
    meta({ property: 'og:image:width', content: String(PREVIEW.width) }),
    meta({ property: 'og:image:height', content: String(PREVIEW.height) }),
    meta({ property: 'og:image:alt', content: PREVIEW.alt }),
    meta({ name: 'twitter:card', content: 'summary_large_image' }),
  ]
  if (page.isHidden) return tags
  tags.push(link({ rel: 'canonical', href: page.path === '/' ? `${SITE}/` : urlOf(page.path) }), meta({ property: 'og:url', content: page.path === '/' ? `${SITE}/` : urlOf(page.path) }))
  if (page.path === '/') {
    // Proof of ownership for Google Search Console and Bing Webmaster Tools.
    if (process.env.GOOGLE_SITE_VERIFICATION) tags.push(meta({ name: 'google-site-verification', content: process.env.GOOGLE_SITE_VERIFICATION }))
    if (process.env.BING_SITE_VERIFICATION) tags.push(meta({ name: 'msvalidate.01', content: process.env.BING_SITE_VERIFICATION }))
  }
  // "<" is written as an escape, so no text can end the block early.
  const data = JSON.stringify({ '@context': 'https://schema.org', '@graph': facts(page) }).replace(/</g, '\\u003c')
  tags.push({ tag: 'script', attrs: { type: 'application/ld+json' }, children: data, injectTo: 'head' })
  return tags
}

const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

/** A guide is written as a bare `<main>`. This puts the top, the way back and the foot around it. */
function frame(page: Page, pages: Page[]): string {
  const guides = guidesOf(pages)
  const menu = (label: string): string => guides.length === 0 ? '' :
    `<nav aria-label="${label}">${guides.map((guide) => `<a href="${guide.path}"${guide === page ? ' aria-current="page"' : ''}>${guide.name}</a>`).join('')}</nav>`
  const top = `
    <header class="top">
      <a class="brand" href="/"><img src="/logo.svg" width="572" height="116" alt="${NAME}" /></a>
      <a class="play" href="/">Play now</a>
      ${menu('Guides')}
    </header>`
  const crumbs = page.isHidden ? '' : `<nav class="crumbs" aria-label="Breadcrumb"><a href="/">${NAME}</a><span aria-hidden="true">›</span><span>${page.name}</span></nav>`
  const end = `
      ${page.updated ? `<p class="updated">Last updated <time datetime="${page.updated}">${DAY.format(new Date(page.updated))}</time></p>` : ''}
      <p class="again"><a class="play big" href="/">Play ${NAME}</a></p>
    </main>
    <footer class="foot">
      ${menu('All guides')}
      <p>${NAME} is free and <a href="${REPOSITORY}">open source</a>. An independent project, not affiliated with skribbl.io.</p>
    </footer>`
  return page.html
    .replace(/<head>/, '<head>\n    <meta charset="utf-8" />\n    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />')
    .replace(/<\/head>/, '  <link rel="stylesheet" href="/guide.css" />\n  </head>')
    .replace(/<main[^>]*>/, `${top}\n    <main>\n      ${crumbs}`)
    .replace(/<\/main>/, end)
}

// ---------------------------------------------------------------- files beside the pages

function sitemap(pages: Page[]): string {
  const entries = pages.filter((page) => !page.isHidden).sort((a, b) => Number(b.path === '/') - Number(a.path === '/')).map((page) => `  <url><loc>${page.path === '/' ? `${SITE}/` : urlOf(page.path)}</loc>${page.updated ? `<lastmod>${page.updated}</lastmod>` : ''}</url>`)
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</urlset>\n`
}

/** Rooms are not listed here on purpose: a crawler has to be able to open one to read that it should stay out of the results. */
const robots = (): string => `User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /ws\n\nSitemap: ${SITE}/sitemap.xml\n`

/** The same map for language models, as proposed on llmstxt.org. */
function llms(pages: Page[]): string {
  const guides = guidesOf(pages).map((page) => `- [${page.name}](${urlOf(page.path)}): ${page.description}`)
  const parts = [
    `# ${NAME}\n\n> ${SUMMARY}\n\n- [Play](${SITE}/): make a private room or join a public game`,
    ...(guides.length > 0 ? [`## Guides\n\n${guides.join('\n')}`] : []),
    `## Source\n\n- [Code on GitHub](${REPOSITORY}): MIT licensed`,
    'An independent project, not affiliated with skribbl.io.',
  ]
  return `${parts.join('\n\n')}\n`
}

// ---------------------------------------------------------------- rules

function problemsOf(pages: Page[], publicFiles: string[]): string[] {
  const known = new Set([...pages.map((page) => page.path), ...publicFiles.map((file) => `/${file}`)])
  return pages.flatMap((page) => {
    const problems: string[] = []
    const expect = (isFine: boolean, problem: string): void => void (isFine || problems.push(`${page.file}: ${problem}`))
    expect(page.title.length > 0 && page.title.length <= TITLE_MAX, `the title has ${page.title.length} characters, search results cut it after ${TITLE_MAX}`)
    for (const href of page.html.matchAll(/href="(\/[^"#?]*)/g)) expect(known.has(href[1]!), `links to ${href[1]}, which does not exist`)
    for (const { question, answer } of page.questions) expect(answer.length > 0, `"${question}" has no answer`)
    if (page.isHidden) return problems
    const [shortest, longest] = DESCRIPTION_LENGTH
    expect(page.description.length >= shortest && page.description.length <= longest, `the description has ${page.description.length} characters, it should have ${shortest} to ${longest}`)
    expect(page.updated !== '', 'needs data-updated="2026-12-27", the day its text last changed')
    if (!page.isApp) expect(page.name !== '', 'needs data-name="…" on <main>, its name in the menus')
    // What a crawler finds that does not run scripts: the page as it is sent.
    const sent = page.isApp ? page.html : frame(page, pages)
    const words = text(/<body[^>]*>([\s\S]*)<\/body>/.exec(sent)?.[1] ?? '').split(' ').length
    expect((sent.match(/<h1[\s>]/g) ?? []).length === 1, 'needs exactly one <h1> in its own text, not drawn by a script')
    expect(/<h2[\s>]/.test(sent), 'needs at least one <h2>')
    expect(words >= WORDS_MIN, `has ${words} words to read without a script, it should have ${WORDS_MIN} or more`)
    expect([...sent.matchAll(/<a [^>]*href="(\/[^"#?]*)/g)].some((href) => href[1] !== page.path), 'links to no other page of the website')
    return problems
  }).concat(
    pages.filter((page) => !page.isHidden && pages.some((other) => other !== page && !other.isHidden && other.title === page.title)).map((page) => `${page.file}: another page has the same title`),
  )
}

export function seo(): Plugin {
  let root = ''
  return {
    name: 'seo',
    // Every page is built, so a new guide is one new file.
    config: (config) => {
      const web = resolve(config.root ?? '.')
      return { build: { rollupOptions: { input: readdirSync(web).filter((file) => file.endsWith('.html')).map((file) => join(web, file)) } } }
    },
    configResolved: (config) => void (root = config.root),
    buildStart() {
      const problems = problemsOf(readPages(root), readdirSync(join(root, 'public')))
      if (problems.length > 0) this.error(`The pages need a fix:\n${problems.join('\n')}`)
    },
    transformIndexHtml: {
      order: 'pre',
      handler(_, context) {
        const pages = readPages(root)
        const page = pages.find((entry) => join(root, entry.file) === context.filename)
        if (!page) return
        let html = page.isApp ? page.html : frame(page, pages)
        // A room carries the first page's reading matter too, put away until somebody goes back there.
        const more = /<!--more-->[\s\S]*<!--\/more-->/.exec(pages.find((entry) => entry.path === '/')?.html ?? '')?.[0]
        if (more && page.path !== '/') html = html.replace('<!--more-->', more.replace('id="more"', 'id="more" hidden'))
        return { html, tags: headOf(page) }
      },
    },
    generateBundle() {
      const pages = readPages(root)
      for (const [fileName, source] of [['sitemap.xml', sitemap(pages)], ['robots.txt', robots()], ['llms.txt', llms(pages)]] as const) {
        this.emitFile({ type: 'asset', fileName, source })
      }
    },
  }
}
