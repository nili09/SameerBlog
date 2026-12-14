import { statSync } from 'node:fs';
// Turns an essay's Markdown into a sequence of reading "moments".
// The author's words are never removed or rewritten: paragraphs are only
// split, regrouped, and short sentences are lifted (in place, in order)
// into large statements so that every scroll reveals something.

export type Block =
  | { kind: 'prose'; paras: string[] }
  | { kind: 'statement'; text: string; key?: string; align: 'left' | 'right' }
  | { kind: 'quote'; html: string; cite?: string }
  | { kind: 'chapter'; title: string; n: number }
  | { kind: 'sub'; html: string }
  | { kind: 'figure'; src: string; alt: string; href?: string }
  | { kind: 'linkout'; href: string; label: string }
  | { kind: 'list'; items: string[]; ordered: boolean; start: number }
  | { kind: 'rule' };

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function inline(md: string): string {
  let s = esc(md.replace(/&nbsp;|\u00a0/g, ' ').replace(/&amp;/g, '&').replace(/\ufeff/g, '').trim());
  s = s.replace(/\[([^\]]*)\]\(([^)]*)\)/g, (_m, t, u) => {
    u = u.trim();
    if (!u || /\s/.test(u) || !/^(https?:|\/|#|mailto:)/.test(u)) return t;
    const ext = /^https?:/.test(u) && !/sam33r\.com/.test(u);
    const href = u.replace(/^https?:\/\/(www\.)?sam33r\.com\/home\//, '/writing/');
    return t.trim() ? `<a href="${href}"${ext ? ' rel="noopener" target="_blank"' : ''}>${t}</a>` : '';
  });
  s = s.replace(/\*\*\*([^*]+?)\*\*\*/g, '<strong><em>$1</em></strong>');
  s = s.replace(/\*\*([^*]+?)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*])\*([^*\n]+?)\*(?!\*)/g, '$1<em>$2</em>');
  s = s.replace(/\*{2,3}/g, ''); // markers orphaned when a sentence was lifted out
  s = s.replace(/^#{1,6}\s+/, '').replace(/\s-?#{1,6}\s+/g, ' ').replace(/\s#{1,6}$/, '');
  return s.replace(/\s+/g, ' ');
}

export const plain = (md: string) =>
  md.replace(/&nbsp;|\u00a0/g, ' ').replace(/&amp;/g, '&').replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const decode = (s: string) =>
  s.replace(/&nbsp;|\u00a0/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&rsquo;/g, '’').replace(/\ufeff/g, '').replace(/\s+/g, ' ').trim();

const SPLIT = /(?<=[.!?…”"’])\s+(?=[A-Z“"‘'(0-9])/;
const ABBR = /\b(Mr|Mrs|Ms|Dr|St|vs|etc|e\.g|i\.e|Inc|Ltd|Co|No|U\.S)\.$/;

export function sentences(p: string): string[] {
  const raw = p.split(SPLIT);
  const out: string[] = [];
  for (const s of raw) {
    if (out.length && ABBR.test(out[out.length - 1])) out[out.length - 1] += ' ' + s;
    else out.push(s);
  }
  return out;
}

const isLiftable = (s: string) => {
  const t = plain(s);
  return t.length >= 18 && t.length <= 130 && !/\]\(|!\[/.test(s) && !/^[-–—•]/.test(t) && !/:$/.test(t);
};
const isStriking = (s: string) => /[?!]["”’]?$/.test(plain(s)) || plain(s).length <= 80;

const QUOTE = /^["“](.{20,360})["”](?:[,.]?\s*(?:[-–—]\s*|said\s+|says\s+)?([A-Z][\w .'’-]{1,40}?)[.]?)?$/;

type Raw =
  | { t: 'p'; md: string }
  | { t: 'h'; level: number; md: string }
  | { t: 'img'; src: string; alt: string; href?: string }
  | { t: 'li'; items: string[]; ordered: boolean; start: number }
  | { t: 'bq'; md: string }
  | { t: 'hr' };

function tokenize(md: string): Raw[] {
  const chunks = md.replace(/\r/g, '').split(/\n{2,}/).map((c) => c.trim()).filter(Boolean);
  const out: Raw[] = [];
  for (const c of chunks) {
    const h = c.match(/^(#{1,6})(?:\s+(.*))?$/s);
    if (h) { if (plain(h[2] ?? '')) out.push({ t: 'h', level: h[1].length, md: h[2] }); continue; }
    if (/^---+$/.test(c)) { out.push({ t: 'hr' }); continue; }
    const imgs = [...c.matchAll(/(\[\s*)?!\[([^\]]*)\]\(([^)\s]+)\)(?:\s*\]\(([^)\s]+)\))?/g)];
    if (imgs.length) {
      for (const m of imgs) out.push({ t: 'img', src: m[3], alt: decode(m[2]), href: m[1] && m[4] ? m[4] : undefined });
      const rest = c.replace(/(\[\s*)?!\[[^\]]*\]\([^)]*\)(?:\s*\]\([^)]*\))?/g, '').trim();
      if (plain(rest)) out.push({ t: 'p', md: rest });
      continue;
    }
    if (/^>\s?/.test(c)) { out.push({ t: 'bq', md: c.replace(/^>\s?/gm, '') }); continue; }
    const lines = c.split('\n');
    if (lines.every((l) => /^\s*([-*•]|\d+[.)])\s+/.test(l) || !l.trim())) {
      out.push({ t: 'li', ordered: /^\s*\d/.test(lines[0]), start: parseInt(lines[0].trim()) || 1, items: lines.filter((l) => l.trim()).map((l) => l.replace(/^\s*([-*•]|\d+[.)])\s+/, '')) });
      continue;
    }
    // a paragraph may still carry list lines after a lead-in
    const lead: string[] = [], items: string[] = [];
    for (const l of lines) (/^\s*-\s+/.test(l) ? items : items.length ? items : lead).push(l.replace(/^\s*-\s+/, ''));
    if (items.length && lead.length) {
      out.push({ t: 'p', md: lead.join(' ') });
      out.push({ t: 'li', ordered: false, start: 1, items });
      continue;
    }
    out.push({ t: 'p', md: lines.join(' ').replace(/\s{2,}/g, ' ') });
  }
  // lists written with blank lines between items arrive as separate chunks
  const merged: Raw[] = [];
  for (const r of out) {
    const prev = merged[merged.length - 1];
    if (r.t === 'li' && prev && prev.t === 'li' && prev.ordered === r.ordered) prev.items.push(...r.items);
    else merged.push(r);
  }
  return merged;
}

// Splits a statement so its turn, the part that lands, is set in Regular.
export function accent(t: string): { text: string; key?: string } {
  const ss = sentences(t);
  if (ss.length > 1) {
    const last = ss[ss.length - 1];
    if (last.length <= t.length * 0.6) return { text: ss.slice(0, -1).join(' '), key: last };
  }
  const m = t.match(/^(.{12,}?)(\s+[-–—]\s+|:\s+|;\s+)([^-–—:;]{4,})$/);
  if (m) return { text: m[1] + m[2].trimEnd(), key: m[3] };
  return { text: t };
}

const isIcon = (src: string) => {
  if (!src.startsWith('/')) return false;
  try { return statSync(`public${src}`).size < 4096; } catch { return false; }
};
const siteName = (href: string) => {
  const h = (() => { try { return new URL(href).hostname.replace(/^www\./, ''); } catch { return href; } })();
  const known: Record<string, string> = { 'linkedin.com': 'LinkedIn', 'twitter.com': 'Twitter', 'x.com': 'X', 'github.com': 'GitHub', 'medium.com': 'Medium' };
  return known[h] ?? h;
};

export function compose(md: string): Block[] {
  const raw = tokenize(md);
  // the top heading level becomes full-screen chapters, unless there are
  // so many that they would interrupt more than they reveal
  const levels = raw.filter((r) => r.t === 'h').map((r) => (r as { level: number }).level);
  const top = levels.length ? Math.min(...levels) : 1;
  const tops = levels.filter((l) => l === top).length;
  const chapterLevel = tops <= 12 ? top : 0;
  const blocks: Block[] = [];
  let prose: string[] = [];
  let since = 0; // paragraphs since last non-prose moment
  let align: 'left' | 'right' = 'left';
  let chapter = 0;
  let opened = false;

  const flush = () => { if (prose.length) blocks.push({ kind: 'prose', paras: prose }); prose = []; };
  const lift = (text: string) => {
    flush();
    blocks.push({ kind: 'statement', ...accent(plain(text)), align });
    align = align === 'left' ? 'right' : 'left';
    since = 0;
  };
  const para = (m: string) => {
    prose.push(inline(m));
    since++;
    if (prose.length >= 3) { flush(); }
  };

  for (const r of raw) {
    if (r.t === 'h') {
      flush();
      if (r.level === chapterLevel) blocks.push({ kind: 'chapter', title: plain(r.md), n: ++chapter });
      else blocks.push({ kind: 'sub', html: inline(r.md) });
      since = 0; opened = true;
      continue;
    }
    if (r.t === 'hr') { flush(); blocks.push({ kind: 'rule' }); continue; }
    if (r.t === 'img') {
      flush();
      // a tiny linked image is a social icon: show it as a plain link instead
      if (r.href && isIcon(r.src)) blocks.push({ kind: 'linkout', href: r.href, label: siteName(r.href) });
      else blocks.push({ kind: 'figure', src: r.src, alt: r.alt, href: r.href });
      since = 0; continue;
    }
    if (r.t === 'li') { flush(); blocks.push({ kind: 'list', items: r.items.map(inline), ordered: r.ordered, start: r.start }); since = 0; continue; }
    if (r.t === 'bq') { flush(); blocks.push({ kind: 'quote', html: inline(r.md) }); since = 0; continue; }

    const p = r.md.trim();
    const t = plain(p);
    if (!t) continue;

    // a paragraph that is one quotation becomes a full-screen quote
    const q = t.match(QUOTE);
    if (q && !/\]\(/.test(p)) {
      flush();
      blocks.push({ kind: 'quote', html: esc('“' + q[1] + '”'), cite: q[2] });
      since = 0; opened = true;
      continue;
    }

    const ss = sentences(p);

    // the essay opens on its first striking sentence
    if (!opened) {
      opened = true;
      if (isLiftable(ss[0]) && (isStriking(ss[0]) || ss.length > 1)) {
        let k = 1;
        while (k < ss.length && isStriking(ss[k]) && plain(ss.slice(0, k + 1).join(' ')).length <= 130) k++;
        lift(ss.slice(0, k).join(' '));
        if (ss.length > k) para(ss.slice(k).join(' '));
        continue;
      }
    }

    // a short paragraph of one sentence stands on its own
    if (ss.length === 1 && isLiftable(p) && since >= 1) { lift(p); continue; }

    // otherwise, after a stretch of reading, lift a sentence in place
    if (since >= 3 && ss.length >= 2) {
      let k = ss.findIndex((s, i) => isLiftable(s) && isStriking(s) && (i === 0 || i === ss.length - 1));
      if (k < 0 && since >= 5) k = ss.findIndex((s, i) => isLiftable(s) && (i === 0 || i === ss.length - 1));
      if (k >= 0) {
        if (k > 0) para(ss.slice(0, k).join(' '));
        lift(ss[k]);
        if (k < ss.length - 1) para(ss.slice(k + 1).join(' '));
        continue;
      }
    }

    // very long paragraphs are split at a sentence boundary for breathing room
    if (t.length > 900 && ss.length >= 4) {
      const mid = Math.ceil(ss.length / 2);
      para(ss.slice(0, mid).join(' '));
      para(ss.slice(mid).join(' '));
      continue;
    }
    para(p);
  }
  flush();
  return blocks;
}

export function readingMinutes(md: string) {
  return Math.max(1, Math.round(plain(md).split(' ').length / 230));
}

export const slugify = (s: string) => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
