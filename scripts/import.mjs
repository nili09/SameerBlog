// Imports the sam33r.com archive (archive/sam33r-archive.json) into
// src/content and writes Cloudflare redirects from the old Squarespace URLs.
// Usage: npm run import -- [path/to/sam33r-archive.json]
import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const src = process.argv[2] ?? 'archive/sam33r-archive.json';
const { posts, pages } = JSON.parse(readFileSync(src, 'utf8'));
// original image URL -> file in public/images/essays (see scripts/image-manifest.json)
let images = {};
try { images = JSON.parse(readFileSync('scripts/image-manifest.json', 'utf8')); } catch {}
const localImage = (u) => (images[u] ? `/images/essays/${images[u]}` : u);
const slugify = (s) => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const ent = (s) => String(s ?? '').replace(/&amp;/g, '&').replace(/&nbsp;|\u00a0/g, ' ').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
const yaml = (s) => JSON.stringify(String(s ?? ''));

const dir = 'src/content/essays';
mkdirSync(dir, { recursive: true });
for (const f of readdirSync(dir)) if (f.endsWith('.md')) rmSync(join(dir, f));

const redirects = ['/home /writing 301', '/home/ /writing 301', '/about-us /about 301', '/contact-us /contact 301'];
const topics = new Set();
const used = new Set();

for (const p of posts) {
  let title = ent(p.title).replace(/\s+[-–—]\s+By Sameer Sankhe\s*$/i, '').trim();
  let subtitle = '';
  const m = title.match(/^(.{12,}?):\s+(.{12,})$/);
  if (m) { title = m[1]; subtitle = m[2]; }

  let slug = p.slug;
  if (/^[a-z0-9]{20,}$/.test(slug) || used.has(slug)) slug = slugify(title).slice(0, 80);
  used.add(slug);

  // the body sometimes repeats the title as its first line
  let body = (p.body ?? '').trim().replace(/(!\[[^\]]*\]\()([^)\s]+)\)/g, (_m, a, u) => `${a}${localImage(u)})`);
  const first = body.split('\n')[0].replace(/^#+\s*/, '').replace(/[*_]/g, '').trim();
  if (first && p.title.startsWith(first)) body = body.split('\n').slice(1).join('\n').trim();

  const fm = [
    '---',
    `title: ${yaml(title)}`,
    subtitle && `subtitle: ${yaml(subtitle)}`,
    `date: ${p.date}`,
    `topics: [${(p.categories ?? []).map(yaml).join(', ')}]`,
    p.excerpt && `excerpt: ${yaml(ent(p.excerpt).replace(/\s+/g, ' ').trim())}`,
    p.hero && `hero: ${yaml(localImage(p.hero))}`,
    `legacy: ${yaml(p.url)}`,
    '---',
  ].filter(Boolean).join('\n');
  writeFileSync(join(dir, `${slug}.md`), `${fm}\n\n${body}\n`);

  const old = new URL(p.url).pathname.replace(/\/$/, '');
  redirects.push(`${old} /writing/${slug} 301`);
  for (const c of p.categories ?? []) topics.add(c);
}
for (const t of topics) redirects.push(`/home/category/${encodeURIComponent(t)} /topics/${slugify(t)} 301`);

const lead = (md) => {
  const para = md.split(/\n{2,}/)[0];
  return { lead: para.length <= 200 ? para : '', rest: para.length <= 200 ? md.split(/\n{2,}/).slice(1).join('\n\n') : md };
};
mkdirSync('src/content/pages', { recursive: true });
for (const [path, name, title] of [['/about-us', 'about', 'About']]) {
  const md = (pages[path] ?? '').trim().replace(/(!\[[^\]]*\]\()([^)\s]+)\)/g, (_m, a, u) => `${a}${localImage(u)})`);
  const { lead: l, rest } = lead(md);
  writeFileSync(`src/content/pages/${name}.md`, `---\ntitle: ${yaml(title)}\n${l ? `lead: ${yaml(l)}\n` : ''}---\n\n${rest}\n`);
}

writeFileSync('public/_redirects', redirects.join('\n') + '\n');
console.log(`Imported ${posts.length} essays, ${topics.size} topics, ${redirects.length} redirects.`);
