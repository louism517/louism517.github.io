# louismccormack.com

This is the source of [louismccormack.com](https://louismccormack.com), a static [Astro](https://astro.build) site. Posts are Markdown files, and a push to `master` publishes the site to GitHub Pages.

## Run it locally

Node is pinned in `mise.toml`.

```sh
mise install
npm ci
npm run dev       # http://localhost:4321 with live reload
npm run build     # type check, build to dist/, then check every internal link and image
npm run preview   # serve dist/ as it will be deployed
```

`npm run build` fails when a page links to a page or image that does not exist in `dist/`. Astro does not check files in `public/`, so `scripts/check-dist.mjs` does it.

After editing a Markdown plugin in `src/lib/`, delete `node_modules/.astro` before building. The content cache does not notice plugin changes and serves the old post HTML.

## Write and edit posts

Each post is one Markdown file in `src/content/blog/`. To change a post, edit its file directly, and the site rebuilds from it.

1. Run `npm run dev` and open the post at `http://localhost:4321/<slug>`. The page reloads as you save.
2. Edit the `.md` file. Its front matter holds the fields below, and the body under it is plain Markdown.
3. Run `npm run build` before committing. It fails on a missing or wrong front matter field and on a broken internal link or image.
4. Commit and push to `master` to publish.

To add a post, create `src/content/blog/<slug>.md` and start it with this front matter:

```yaml
---
title: "My post"
date: 2026-11-12 10:00:00 +0000
description: "One sentence shown under the title, in link previews and in the feed."
tags: [AWS, Software Engineering]
image: '/images/my-post.png' # optional, used for link previews
draft: true # optional, see below
---
```

The schema in `src/content.config.ts` defines these fields.

### Rules that keep posts rendering correctly

- The filename is the URL: `my-post.md` is published at `/my-post`. Never rename an existing post, or every link to it breaks.
- Keep each link URL on one line. A URL wrapped across lines renders as raw Markdown text. Wrapping the prose itself is fine.
- Use `##` for section headings. The "In this post" contents list is built from them when a post has two or more. `###` works for sub-sections but stays out of the list.
- Put images in `public/images/` and reference them as `/images/name.png`. They fill the column width. Kramdown attributes such as `{:width="80%"}` no longer work.
- `description` appears under the title, in link previews and in the RSS feed, so it should be a real sentence, not a copy of the title.
- `date` sets the post's order and the date shown. It wins over any date in the filename, so new posts need no date in the filename.
- `draft: true` shows a post in `npm run dev` but leaves it out of the built site and the feed. Remove the line to publish.

The home page headline and intro live in `src/site.config.ts`.

## How deploys work

`.github/workflows/deploy.yml` runs on every push to `master`. It can also be started by hand from the Actions tab. It builds with `withastro/action` and publishes `dist/` with `actions/deploy-pages`. The repository's Pages source must be set to "GitHub Actions" in Settings → Pages.

The custom domain comes from `public/CNAME`. `public/.nojekyll` stops GitHub Pages from running Jekyll over the output.

Posts build to `/<slug>.html`, which GitHub Pages serves at `/<slug>`. These are the same URLs the old Jekyll site used.
