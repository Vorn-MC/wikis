import fs from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import { execFileSync } from 'node:child_process'
import { MODS, loadPages } from './lib/content.mjs'

const root = process.cwd()
const GISTS_FILE = path.join(root, 'wiki/.gists.json')
const TOKEN = process.env.WIKI_TOKEN || process.env.GITHUB_PAT || process.env.GITHUB_TOKEN
const DRY = process.argv.includes('--dry-run')
const GIST_ONLY = process.argv.includes('--gist-only')
const ONLY_MOD = process.argv.find((arg) => arg.startsWith('--mod='))?.slice('--mod='.length) || null
const API = 'https://api.github.com'
const SITE = 'https://vorn-mc.github.io/wikis'

const WIKI_NAMES = {
  index: 'Home',
  installation: 'Installation',
  configuration: 'Configuration',
  modes: 'Modes',
  'datapack-rules': 'Datapack-rules',
  'placement-rules': 'Placement-rules',
  classification: 'Classification',
  presets: 'Presets',
  commands: 'Commands-and-API',
  faq: 'FAQ',
  'supported-versions': 'Supported-versions',
  'how-it-works': 'How-it-works',
  troubleshooting: 'Troubleshooting',
  contributing: 'Contributing',
  credits: 'Credits',
}

const LEGACY_PAGES = ['How-it-works-?.md']

const WIKI_NAMES_BY_MOD = {
  groundrules: { commands: 'Commands' },
  wayweaver: { commands: 'Commands' },
}

const wikiName = (slug, mod) =>
  (mod && WIKI_NAMES_BY_MOD[mod.slug]?.[slug]) ||
  WIKI_NAMES[slug] ||
  slug.replace(/(^|-)([a-z])/g, (_, dash, letter) => (dash ? '-' : '') + letter.toUpperCase())

const attr = (attrs, name) => {
  const match = new RegExp(`${name}="([^"]*)"`).exec(attrs)
  return match ? match[1] : ''
}

function convertCallouts(body) {
  return body.replace(/<Callout([^>]*)>([\s\S]*?)<\/Callout>/g, (_, attrs, inner) => {
    const type = attr(attrs, 'type') || 'note'
    const title = attr(attrs, 'title')
    const label = title || ({ warning: 'Warning', danger: 'Important', tip: 'Tip' }[type] || 'Note')
    const lines = inner.trim().split('\n').map((line) => line.trimEnd())
    return `> **${label}**\n>\n${lines.map((line) => (line ? `> ${line}` : '>')).join('\n')}`
  })
}

function wikiMarkdown(page, pages, mod) {
  const byUrl = new Map(pages.map((p) => [p.url, p]))
  const target = (url) => {
    const clean = url.endsWith('/') ? url : `${url}/`
    if (clean === '/') return `${SITE}/`
    const found = byUrl.get(clean)
    if (!found) return url
    if (!found.mod) return `${SITE}${clean}`
    if (found.mod === mod.slug) return wikiName(found.slug, mod)
    const other = MODS.find((m) => m.slug === found.mod)
    return `https://github.com/Vorn-MC/${other.repo}/wiki/${wikiName(found.slug, other)}`
  }

  let body = convertCallouts(page.body)
  body = body.replace(/<code>(.*?)<\/code>/g, '`$1`')
  body = body.replace(/<Badge>(.*?)<\/Badge>/g, '$1')
  body = body.replace(/\]\((\/wiki\/[^)\s]*)\)/g, (_, url) => `](${target(url)})`)
  body = body.trim()
  return `${body}\n`
}

function sidebar(mod, pages) {
  const links = pages
    .filter((p) => p.mod === mod.slug)
    .sort((a, b) => a.order - b.order)
    .map((p) => `- [${p.title}](${wikiName(p.slug, mod)})`)
    .join('\n')
  return `## ${mod.name}\n\n${links}\n\n[All Vorn-MC docs](${SITE}/)\n`
}

function footer(mod, gist) {
  return [
    '[Vorn-MC](https://github.com/Vorn-MC)',
    `[Docs](${SITE}/${mod.slug}/)`,
    `[MDX source](https://github.com/Vorn-MC/wikis/tree/main/wiki/content/${mod.slug})`,
    gist ? `[Gist](${gist.url})` : '',
  ]
    .filter(Boolean)
    .join(' · ') + '\n'
}

function gistMarkdown(files, mod, pages) {
  const names = new Map(
    pages.filter((p) => p.mod === mod.slug).map((p) => [wikiName(p.slug, mod), p.slug]),
  )
  const out = {}
  for (const [name, content] of Object.entries(files)) {
    out[name] = content.replace(/\]\(([A-Za-z0-9-]+)\)/g, (match, link) => {
      if (!names.has(link)) return match
      return `](https://github.com/Vorn-MC/${mod.repo}/wiki/${link})`
    })
  }
  return out
}

async function api(url, options = {}) {
  const response = await fetch(`${API}${url}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'vorn-mc-docs',
      ...(options.headers || {}),
    },
  })
  if (!response.ok) {
    throw new Error(`${options.method || 'GET'} ${url} -> ${response.status} ${await response.text()}`)
  }
  return response.json()
}

async function readGists() {
  try {
    return JSON.parse(await fs.readFile(GISTS_FILE, 'utf8'))
  } catch {
    return {}
  }
}

async function publishGist(mod, files, gists) {
  const description = `Vorn-MC wiki — ${mod.name} (generated from MDX)`
  const payload = Object.fromEntries(
    Object.entries(files).map(([name, content]) => [name, { content }]),
  )
  const existing = gists[mod.slug]
  let data
  if (existing?.id) {
    const current = await api(`/gists/${existing.id}`)
    const removed = Object.fromEntries(
      Object.keys(current.files)
        .filter((name) => !(name in files))
        .map((name) => [name, null]),
    )
    data = await api(`/gists/${existing.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ description, files: { ...payload, ...removed } }),
    })
  } else {
    data = await api('/gists', {
      method: 'POST',
      body: JSON.stringify({ description, public: true, files: payload }),
    })
  }
  gists[mod.slug] = { id: data.id, url: data.html_url }
  await fs.writeFile(GISTS_FILE, `${JSON.stringify(gists, null, 2)}\n`)
  return gists[mod.slug]
}

async function createGitAuth() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'vorn-git-auth-'))
  const askpass = path.join(dir, 'askpass.sh')
  await fs.writeFile(
    askpass,
    '#!/bin/sh\ncase "$1" in\n  Username*) echo "x-access-token" ;;\n  *) echo "$WIKI_GIT_TOKEN" ;;\nesac\n',
    { mode: 0o700 },
  )
  return {
    env: {
      ...process.env,
      GIT_ASKPASS: askpass,
      GIT_TERMINAL_PROMPT: '0',
      WIKI_GIT_TOKEN: TOKEN,
    },
    async cleanup() {
      await fs.rm(dir, { recursive: true, force: true })
    },
  }
}

const sanitize = (text) => (TOKEN ? String(text).split(TOKEN).join('***') : String(text))

function git(args, { cwd, env, inherit = false } = {}) {
  try {
    return execFileSync('git', args, {
      cwd,
      env,
      encoding: 'utf8',
      stdio: inherit ? 'inherit' : 'pipe',
    })
  } catch (error) {
    const message = sanitize(error.stderr || error.stdout || error.message)
    throw new Error(message.trim())
  }
}

async function syncWiki(mod, files, env) {
  const remote = `https://github.com/Vorn-MC/${mod.repo}.wiki.git`
  try {
    git(['ls-remote', remote], { env })
  } catch {
    return {
      ok: false,
      reason: `Wiki not initialized, or the repository is private on a plan without private wikis. For a public repository, open https://github.com/Vorn-MC/${mod.repo}/wiki, create the first page (title: Home), then run npm run wiki:sync again. GitHub Free only enables wikis on public repositories.`,
    }
  }

  const dir = await fs.mkdtemp(path.join(os.tmpdir(), `vorn-${mod.slug}-wiki-`))
  try {
    git(['clone', '--depth', '1', remote, dir], { env })
    for (const [name, content] of Object.entries(files)) {
      await fs.writeFile(path.join(dir, name), content)
    }
    for (const legacy of LEGACY_PAGES) {
      await fs.rm(path.join(dir, legacy), { force: true })
    }
    git(['add', '-A'], { cwd: dir, env })
    const status = git(['status', '--porcelain'], { cwd: dir, env })
    if (!status.trim()) return { ok: true, changed: false }
    git(
      [
        '-c',
        'user.name=YoannDev90',
        '-c',
        'user.email=yoanndev@outlook.fr',
        'commit',
        '-m',
        'Sync docs from MDX',
      ],
      { cwd: dir, env },
    )
    git(['push', 'origin', 'HEAD:master'], { cwd: dir, env })
    return { ok: true, changed: true }
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
}

async function main() {
  if (!TOKEN) {
    console.error('Set WIKI_TOKEN (repo and gist scope) before running this script.')
    process.exit(1)
  }
  if (DRY) console.log('Dry run: no gist or wiki writes.\n')

  const pages = await loadPages()
  const gists = await readGists()
  const mods = ONLY_MOD ? MODS.filter((mod) => mod.slug === ONLY_MOD) : MODS
  if (ONLY_MOD && mods.length === 0) {
    console.error(`Unknown mod: ${ONLY_MOD}`)
    process.exit(1)
  }
  const auth = DRY || GIST_ONLY ? null : await createGitAuth()

  try {
    for (const mod of mods) {
      const modPages = pages.filter((p) => p.mod === mod.slug)
      const files = Object.fromEntries(
        modPages
          .sort((a, b) => a.order - b.order)
          .map((p) => [`${wikiName(p.slug, mod)}.md`, wikiMarkdown(p, pages, mod)]),
      )
      files['_Sidebar.md'] = sidebar(mod, pages)

      let gist = gists[mod.slug]
      if (!DRY) {
        try {
          gist = await publishGist(mod, gistMarkdown(files, mod, pages), gists)
          console.log(`gist ${mod.name}: ${gist.url}`)
        } catch (error) {
          console.warn(`gist ${mod.name} skipped: ${sanitize(error.message)}`)
        }
      }
      files['_Footer.md'] = footer(mod, gist)

      if (GIST_ONLY) continue

      if (DRY) {
        const preview = path.join(os.tmpdir(), 'vorn-wiki-preview', mod.slug)
        await fs.mkdir(preview, { recursive: true })
        for (const [name, content] of Object.entries(files)) {
          await fs.writeFile(path.join(preview, name), content)
        }
        console.log(`preview ${mod.name}: ${preview}`)
        continue
      }

      const result = await syncWiki(mod, files, auth.env)
      if (!result.ok) {
        console.warn(`wiki ${mod.name}: ${result.reason}`)
        continue
      }
      console.log(`wiki ${mod.name}: ${result.changed ? 'pushed' : 'already up to date'}`)
    }
  } finally {
    if (auth) await auth.cleanup()
  }
}

main().catch((error) => {
  console.error(sanitize(error.stack || error.message))
  process.exit(1)
})
