// Scroll choreography: fade-up reveals, word-by-word statements,
// image wipes, a 1px reading-progress line.
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

const splitWords = (node: Node) => {
  for (const c of [...node.childNodes]) {
    if (c.nodeType === 3) {
      const frag = document.createDocumentFragment();
      (c.textContent ?? '').split(/(\s+)/).forEach((w) => {
        if (!w) return;
        if (/^\s+$/.test(w)) { frag.append(' '); return; }
        const s = document.createElement('span');
        s.className = 'wd';
        s.textContent = w;
        frag.append(s);
      });
      c.replaceWith(frag);
    } else if (c.nodeType === 1) splitWords(c);
  }
};
for (const el of document.querySelectorAll<HTMLElement>('.w')) {
  if (el.dataset.split) continue;
  el.dataset.split = '1';
  splitWords(el);
}

const io = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    e.target.classList.add('in');
    io.unobserve(e.target);
  }
}, { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });

document.querySelectorAll<HTMLElement>('.r, .fig').forEach((el) => {
  const group = el.parentElement?.querySelectorAll(':scope > .r');
  if (group && group.length > 1) el.style.transitionDelay = `${Math.min([...group].indexOf(el), 4) * 90}ms`;
  io.observe(el);
});

const statements = [...document.querySelectorAll<HTMLElement>('.w')];
const bar = document.getElementById('bar');
let queued = false;
const tick = () => {
  queued = false;
  const h = document.documentElement;
  const max = h.scrollHeight - innerHeight;
  if (bar) bar.style.transform = `scaleX(${max > 0 ? h.scrollTop / max : 0})`;
  if (reduce) return;
  for (const w of statements) {
    const r = w.getBoundingClientRect();
    if (r.bottom < -200 || r.top > innerHeight + 200) continue;
    const p = Math.max(0, Math.min(1, (innerHeight * 0.85 - r.top) / (innerHeight * 0.5)));
    const ws = w.querySelectorAll('.wd');
    const n = Math.round(p * ws.length);
    ws.forEach((s, i) => s.classList.toggle('on', i < n));
  }
};
const onScroll = () => { if (!queued) { queued = true; requestAnimationFrame(tick); } };
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', onScroll);
if (reduce) document.querySelectorAll('.wd').forEach((s) => s.classList.add('on'));
tick();
