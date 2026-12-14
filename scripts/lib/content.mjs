import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import matter from 'gray-matter'

export const CONTENT_DIR = fileURLToPath(new URL('../../wiki/content/', import.meta.url))

export const MODS = [
  { slug: 'invsize', name: 'Invsize', repo: 'Invsize', blurb: 'Configurable inventory size for Minecraft 1.20.1.' },
  { slug: 'stackabletools', name: 'StackableTools', repo: 'StackableTools', blurb: 'Stackable tools, potions and enchanted books.' },
  { slug: 'groundrules', name: 'Ground Rules', repo: 'GroundRules', blurb: 'Smarter structure placement for Minecraft 26.x.' },
  { slug: 'wayweaver', name: 'Wayweaver', repo: 'Wayweaver', blurb: 'Scenic, terrain-following roads between villages and structures.' },
]

export function pageUrl(mod, slug) {
  const prefix = mod ? `${mod}/` : ''
  return `/${prefix}${slug === 'index' ? '' : `${slug}/`}`
}

async function walk(dir) {
  const out = []
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...(await walk(full)))
    else out.push(full)
  }
  return out
}

export async function loadPages() {
  const files = (await walk(CONTENT_DIR)).filter((f) => f.endsWith('.mdx'))
  const pages = []
  for (const file of files) {
    const rel = path.relative(CONTENT_DIR, file)
    const parts = rel.split(path.sep)
    const mod = parts.length > 1 ? parts[0] : null
    const slug = path.basename(file, '.mdx')
    const raw = await fs.readFile(file, 'utf8')
    const { data, content } = matter(raw)
    pages.push({
      file,
      rel,
      mod,
      slug,
      url: pageUrl(mod, slug),
      title: data.title || (slug === 'index' ? (mod || 'Documentation') : slug),
      description: data.description || '',
      order: Number.isFinite(data.order) ? data.order : 99,
      body: content,
    })
  }
  return pages.sort(
    (a, b) =>
      (a.mod || '').localeCompare(b.mod || '') ||
      a.order - b.order ||
      a.title.localeCompare(b.title),
  )
}
