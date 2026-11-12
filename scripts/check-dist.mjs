// Fails the build when a page in dist/ links to an internal page or image that
// was not built. Astro does not check files served from public/.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, posix, relative } from 'node:path';

const dist = 'dist';

function htmlFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return htmlFiles(path);
    return name.endsWith('.html') ? [path] : [];
  });
}

// GitHub Pages serves /slug from slug.html and /dir/ from dir/index.html.
function resolves(urlPath) {
  const p = join(dist, decodeURIComponent(urlPath));
  return [p, `${p}.html`, join(p, 'index.html')].some((c) => existsSync(c) && statSync(c).isFile());
}

const missing = [];
let checked = 0;
for (const file of htmlFiles(dist)) {
  const html = readFileSync(file, 'utf8');
  const pageUrl = '/' + relative(dist, file).split('\\').join('/');
  for (const [, attr] of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    if (/^([a-z]+:|\/\/|#)/i.test(attr)) continue;
    const target = posix.resolve(posix.dirname(pageUrl), attr.split(/[?#]/)[0]);
    checked++;
    if (!resolves(target)) missing.push(`${pageUrl} -> ${attr}`);
  }
}

if (missing.length) {
  console.error(`check-dist: ${missing.length} broken internal link(s):`);
  for (const m of missing) console.error(`  ${m}`);
  process.exit(1);
}
console.log(`check-dist: ${checked} internal links and images resolve.`);
