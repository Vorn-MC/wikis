# Vorn-MC wikis

MDX documentation for the Vorn-MC Minecraft mods, published at https://vorn-mc.github.io/wikis/.

- **Invsize** — configurable inventory size for Minecraft 1.20.1.
- **StackableTools** — stackable tools, potions and enchanted books.

## Structure

- `wiki/content/` — MDX sources, one directory per mod.
- `wiki/wiki.css` — docs stylesheet.
- `scripts/build-wiki.mjs` — static site build.
- `scripts/sync-wiki.mjs` — GitHub wiki and gist sync.
- `.github/workflows/pages.yml` — build and deploy to GitHub Pages.

## Local development

```bash
npm install
npm run build      # writes _site/
npm run wiki:sync  # pushes wikis and updates gists (needs a token)
```

`wiki:sync` reads `WIKI_TOKEN` (or `GITHUB_PAT`), which must have `repo` and `gist` scopes. GitHub does not expose an API to create wiki pages, so each wiki must contain one page before the first sync.

GitHub Free only enables wikis on public repositories. StackableTools is public, so its wiki is live. Invsize is private; its documentation is available here and in the gist, and its wiki will sync once the repository is public or the organisation moves to GitHub Team.
