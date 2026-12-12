import fs from 'node:fs/promises'
import path from 'node:path'
import { evaluate } from '@mdx-js/mdx'
import * as runtime from 'react/jsx-runtime'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import remarkGfm from 'remark-gfm'
import rehypeSlug from 'rehype-slug'
import rehypePrettyCode from 'rehype-pretty-code'
import { MODS, loadPages } from './lib/content.mjs'

const root = process.cwd()
const outDir = path.join(root, '_site')
const SITE = 'https://vorn-mc.github.io/wikis'

const esc = (s = '') =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const Callout = ({ type = 'note', title, children }) =>
  React.createElement(
    'aside',
    { className: `callout callout-${type}` },
    title ? React.createElement('p', { className: 'callout-title' }, title) : null,
    React.createElement('div', { className: 'callout-body' }, children),
  )

const Badge = ({ children }) => React.createElement('span', { className: 'badge' }, children)

const components = { Callout, Badge }

async function renderMdx(body) {
  const { default: Content } = await evaluate(body, {
    ...runtime,
    remarkPlugins: [remarkGfm],
    rehypePlugins: [
      rehypeSlug,
      [rehypePrettyCode, { theme: 'github-dark-default', keepBackground: true }],
    ],
  })
  return renderToStaticMarkup(React.createElement(Content, { components }))
}

function sidebarHtml(pages, current) {
  const groups = MODS.map((mod) => {
    const links = pages
      .filter((p) => p.mod === mod.slug)
      .sort((a, b) => a.order - b.order)
      .map((p) => {
        const active = p.url === current.url ? ' aria-current="page"' : ''
        return `<li><a href="${p.url}"${active}>${esc(p.title)}</a></li>`
      })
      .join('')
    return `<div class="side-group">
      <p class="side-heading">${esc(mod.name)}</p>
      <ul>${links}</ul>
    </div>`
  }).join('')

  const overviewActive = current.url === '/' ? ' aria-current="page"' : ''
  const nav = `<nav class="side-nav" aria-label="Documentation">
    <a class="side-overview" href="/"${overviewActive}>Overview</a>
    ${groups}
  </nav>`

  return `<div class="side-desktop">${nav}</div>
  <details class="side-mobile">
    <summary>Documentation menu</summary>
    ${nav}
  </details>`
}

function pagerHtml(pages, page) {
  if (!page.mod) return ''
  const siblings = pages.filter((p) => p.mod === page.mod).sort((a, b) => a.order - b.order)
  const i = siblings.findIndex((p) => p.url === page.url)
  const prev = i > 0 ? siblings[i - 1] : null
  const next = i >= 0 && i < siblings.length - 1 ? siblings[i + 1] : null
  if (!prev && !next) return ''
  return `<nav class="pager" aria-label="${esc(page.title)} navigation">
    ${prev ? `<a class="pager-prev" href="${prev.url}"><span>Previous</span>${esc(prev.title)}</a>` : '<span></span>'}
    ${next ? `<a class="pager-next" href="${next.url}"><span>Next</span>${esc(next.title)}</a>` : '<span></span>'}
  </nav>`
}

function layout({ pages, page, html }) {
  const depth = page.url.split('/').filter(Boolean).length
  const up = '../'.repeat(depth)
  const mod = MODS.find((m) => m.slug === page.mod)
  const siteName = mod ? `${mod.name} — Vorn-MC Docs` : 'Documentation — Vorn-MC'
  const fullTitle = page.slug === 'index' && page.mod
    ? `${mod.name} — Vorn-MC Docs`
    : page.slug === 'index'
      ? 'Documentation — Vorn-MC'
      : `${page.title} — ${siteName}`
  const crumbs = [
    `<a href="/">Docs</a>`,
    ...(mod ? [`<a href="/${mod.slug}/">${esc(mod.name)}</a>`] : []),
    ...(page.slug === 'index' ? [] : [`<span>${esc(page.title)}</span>`]),
  ].join('<span class="crumb-sep">/</span>')

  const sidebar = sidebarHtml(pages, page)
  const pager = pagerHtml(pages, page)
  const editUrl = `https://github.com/Vorn-MC/wikis/blob/main/wiki/content/${page.rel.split(path.sep).join('/')}`

  const document = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(page.description)}">
<meta name="theme-color" content="#0B0E12">
<link rel="icon" href="${up}assets/branding/vorn-mc-logo.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${up}assets/branding/vorn-mc-logo-128.png">
<link rel="stylesheet" href="${up}docs.css">
<meta property="og:type" content="article">
<meta property="og:title" content="${esc(fullTitle)}">
<meta property="og:description" content="${esc(page.description)}">
<meta property="og:url" content="${SITE}${page.url}">
<meta property="og:image" content="${SITE}/assets/branding/vorn-mc-logo-1024.png">
<meta property="og:locale" content="en_US">
<link rel="canonical" href="${SITE}${page.url}">
</head>
<body class="docs">
<header class="docs-header">
  <div class="docs-header-inner">
    <a class="docs-brand" href="${up || './'}" aria-label="Vorn-MC docs home">
      <img src="${up}assets/branding/vorn-mc-logo.svg" alt="" width="34" height="34">
      <span>VORN<span class="accent">-MC</span></span>
      <span class="docs-tag">Docs</span>
    </a>
    <nav class="docs-topnav" aria-label="Main">
      <a href="/">Docs</a>
      <a href="https://vorn-mc.github.io/.github/" rel="noopener">Main site</a>
      <a href="https://github.com/Vorn-MC" rel="noopener">GitHub</a>
    </nav>
  </div>
</header>
<div class="docs-shell">
  <aside class="docs-sidebar">${sidebar}</aside>
  <main class="docs-main">
    <div class="crumbs">${crumbs}</div>
    <article class="docs-article">
      <p class="eyebrow">${mod ? `${esc(mod.name)} <span aria-hidden="true">/</span> Wiki` : 'Vorn-MC <span aria-hidden="true">/</span> Docs'}</p>
      <h1>${esc(page.title)}</h1>
      ${page.description ? `<p class="docs-desc">${esc(page.description)}</p>` : ''}
      <div class="prose">${html}</div>
    </article>
    ${pager}
    <footer class="docs-footer">
      <a href="${editUrl}" rel="noopener">Edit this page on GitHub</a>
      <span>·</span>
      <a href="https://github.com/Vorn-MC/wikis/tree/main/wiki/content" rel="noopener">MDX source</a>
    </footer>
  </main>
</div>
</body>
</html>`

  return document.replace(/(href|src)="\/(?!\/)([^"]*)"/g, (_, attr, rest) =>
    rest ? `${attr}="${up}${rest}"` : `${attr}="${up || './'}"`,
  )
}

async function copyDir(from, to) {
  await fs.mkdir(to, { recursive: true })
  for (const entry of await fs.readdir(from, { withFileTypes: true })) {
    const src = path.join(from, entry.name)
    const dest = path.join(to, entry.name)
    if (entry.isDirectory()) await copyDir(src, dest)
    else await fs.copyFile(src, dest)
  }
}

async function main() {
  const pages = await loadPages()
  await fs.rm(outDir, { recursive: true, force: true })
  await fs.mkdir(outDir, { recursive: true })

  await copyDir(path.join(root, 'assets'), path.join(outDir, 'assets'))
  await fs.copyFile(path.join(root, 'wiki/wiki.css'), path.join(outDir, 'docs.css'))
  await fs.writeFile(path.join(outDir, '.nojekyll'), '')

  for (const page of pages) {
    const rendered = await renderMdx(page.body)
    const html = layout({ pages, page, html: rendered })
    const dir = path.join(outDir, page.url.replace(/^\//, ''))
    await fs.mkdir(dir, { recursive: true })
    await fs.writeFile(path.join(dir, 'index.html'), html)
    console.log(`built ${page.url}`)
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
