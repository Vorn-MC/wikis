# Vorn-MC wikis

MDX documentation for the Vorn-MC Minecraft mods, published at https://vorn-mc.github.io/wikis/.

- **Invsize** — configurable inventory size for Minecraft 1.20.1 (Fabric, Forge).
- **StackableTools** — stackable tools, potions and enchanted books (Fabric, NeoForge, Horizon).
- **Ground Rules** — smarter structure placement for Minecraft 26.x (Fabric, Forge).
- **Wayweaver** — scenic, terrain-following roads between villages and structures (Fabric, 26.1–26.4).

See the [support matrix](https://vorn-mc.github.io/wikis/support-matrix/) for Minecraft versions, loaders, Java versions and config paths.

## Structure

- `wiki/content/` — MDX sources, one directory per mod.
- `wiki/wiki.css` — docs stylesheet.
- `scripts/lib/content.mjs` — mod list and page loader.
- `scripts/build-wiki.mjs` — static site build.
- `scripts/sync-wiki.mjs` — GitHub wiki and gist sync.
- `.github/workflows/pages.yml` — build and deploy to GitHub Pages.

## Add a mod

1. Create `wiki/content/<slug>/index.mdx` with `title`, `description` and `order: 0`.
2. Add the pages of the mod, with increasing `order` values.
3. Add the mod to `MODS` in `scripts/lib/content.mjs`.
4. Add any new page slug to `WIKI_NAMES` in `scripts/sync-wiki.mjs`.
5. Run `npm run build` and check the new pages.

Pages use MDX. `Callout` and `Badge` are the only custom components. Internal links are absolute and start with the mod slug, for example `/groundrules/configuration/`.

## Local development

```bash
npm install
npm run build      # writes _site/
npm run wiki:sync  # pushes wikis and updates gists (needs a token)
npm run wiki:sync -- --mod=wayweaver --gist-only  # update one mod's gist only
```

`wiki:sync` reads `WIKI_TOKEN` (or `GITHUB_PAT`), which must have `repo` and `gist` scopes. GitHub does not expose an API to create wiki pages, so each wiki must contain one page before the first sync.

## Wiki availability

GitHub Free only enables wikis on public repositories, and a wiki must be initialised before it can be cloned.

| Mod | Repository | Wiki |
| --- | --- | --- |
| StackableTools | public | https://github.com/Vorn-MC/StackableTools/wiki |
| Invsize | public | https://github.com/Vorn-MC/Invsize/wiki |
| Ground Rules | public | https://github.com/Vorn-MC/GroundRules/wiki |
| Wayweaver | public | Site only until its wiki is initialised |

The three older public mod wikis are initialised. `npm run wiki:sync` keeps them up to date and mirrors each mod's pages to a multi-file gist; the gist IDs are stored in `wiki/.gists.json`. Wayweaver is public now, but its GitHub wiki has not been initialised yet, so its pages are currently published on the site only.
