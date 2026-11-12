import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { rehypeHeadingIds, unified } from '@astrojs/markdown-remark';
import rehypeAutolinkHeadings from 'rehype-autolink-headings';
import { rehypeCodeBlocks } from './src/lib/rehype-code-blocks';
import { shikiDark, shikiLight } from './src/lib/shiki-themes';

export default defineConfig({
  site: 'https://louismccormack.com',
  // 'preserve' keeps Jekyll's URLs: [slug].astro builds to /slug.html, which
  // GitHub Pages serves at /slug, and about/index.astro builds to /about/.
  build: { format: 'preserve' },
  trailingSlash: 'ignore',
  integrations: [
    sitemap({
      filter: (page) => !page.endsWith('/404'),
      // Directory pages (about, tags) are served with a trailing slash; posts without.
      serialize: (item) => ({ ...item, url: item.url.replace(/\/(about|tags(\/[^/]+)?)$/, '/$1/') }),
    }),
  ],
  markdown: {
    shikiConfig: {
      themes: { light: shikiLight, dark: shikiDark },
      defaultColor: false,
    },
    processor: unified({
      rehypePlugins: [
        rehypeHeadingIds,
        [
          rehypeAutolinkHeadings,
          {
            behavior: 'append',
            test: ['h2', 'h3'],
            properties: { className: ['heading-anchor'], ariaHidden: 'true', tabIndex: -1 },
            content: { type: 'text', value: '#' },
          },
        ],
        rehypeCodeBlocks,
      ],
    }),
  },
});
