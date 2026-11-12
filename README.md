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

## Add a post

1. Create `src/content/blog/<slug>.md`. The filename becomes the URL: `my-post.md` is published at `/my-post`.
2. Start it with front matter:

   ```yaml
   ---
   title: "My post"
   date: 2026-11-12 10:00:00 +0000
   description: "One sentence shown under the title, in search results and in the feed."
   tags: [AWS, Software Engineering]
   image: '/images/my-post.png' # optional, used for link previews
   draft: true # optional, hides the post from production builds
   ---
   ```

3. Put images in `public/images/` and reference them as `/images/name.png`.
4. Use `##` for section headings. The "In this post" contents list is built from them when a post has two or more.

The schema in `src/content.config.ts` validates the front matter, and the build fails on a missing or wrong field.

The home page headline and intro live in `src/site.config.ts`.

## How deploys work

`.github/workflows/deploy.yml` runs on every push to `master`. It can also be started by hand from the Actions tab. It builds with `withastro/action` and publishes `dist/` with `actions/deploy-pages`. The repository's Pages source must be set to "GitHub Actions" in Settings → Pages.

The custom domain comes from `public/CNAME`. `public/.nojekyll` stops GitHub Pages from running Jekyll over the output.

Posts build to `/<slug>.html`, which GitHub Pages serves at `/<slug>`. These are the same URLs the old Jekyll site used.
