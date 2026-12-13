# AGENTS.md — Vorn-MC/wikis

Source of truth for the Vorn-MC documentation: MDX pages, the static site build, the GitHub wikis and the gist sync.

## Organisation-wide instructions

Read [Vorn-MC/.github/AGENTS.md](https://github.com/Vorn-MC/.github/blob/main/AGENTS.md) first. The shared rules apply here, especially:

- English only in code, comments, commit messages and documentation.
- Small, focused commits.
- Push the working branch after every commit so CI runs early.
- Never push directly to `main`; open the pull request early so each push triggers CI.

This file only adds repository-specific details.

## Layout

| Path | Purpose |
| --- | --- |
| `wiki/content/<slug>/` | MDX pages, one directory per mod |
| `scripts/build-wiki.mjs` | Builds `_site/` |
| `scripts/sync-wiki.mjs` | Pushes pages to GitHub wikis and gists |
| `scripts/lib/content.mjs` | Mod list used by the site and the sync |
| `.github/workflows/pages.yml` | Builds and deploys on a push to `main` |
| `assets/` | Static assets copied into the site |

## Build and check

```bash
npm ci
npm run build
```

`npm run wiki:sync` writes to GitHub wikis and gists and needs `WIKI_TOKEN`. Run it only when the user explicitly asks.

## Page conventions

- MDX frontmatter uses `title`, `description` and `order`. `index.mdx` uses order `0`.
- Internal links are absolute and include the mod slug, for example `/groundrules/configuration/`.
- Components are limited to `Callout` and `Badge`.
- Add a new mod to `scripts/lib/content.mjs` and to `WIKI_NAMES` in `scripts/sync-wiki.mjs`.
- Do not commit `node_modules/`, `_site/`, `.openhands/` or tokens.
