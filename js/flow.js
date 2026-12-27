// What makes the page one continuous thing: the background melting from section to section,
// and one wipe for every far jump. Text on the background flips between ink and white halfway through a blend.
const html = document.documentElement, still = matchMedia('(prefers-reduced-motion:reduce)');
const wipe = document.querySelector('.wipe');
const fields = [...document.querySelectorAll('main > [data-field]')];
const clamp = (v) => Math.min(1, Math.max(0, v));
const mixes = window.CSS?.supports?.('color', 'color-mix(in oklab,red,blue)'); // Safari before 16.2 can't, so it switches instead of blending
const stage = document.querySelector('.hero-stage'), storyPinned = () => getComputedStyle(stage).position === 'sticky';
let last = '', busy = false, queued = false, dest;

function colour() {
  queued = false;
  const H = innerHeight;
  let from = fields[0], to = null, t = 0;
  for (const f of fields.slice(1)) {
    // the hero's door has already turned the window blue by the time the classroom arrives, so that change is instant
    const k = f.id === 'day' ? +(f.getBoundingClientRect().top < (storyPinned() ? H + 2 : H * 0.5)) : clamp((H * 0.7 - f.getBoundingClientRect().top) / (H * 0.22));
    if (k >= 1) from = f; else { if (k > 0) { to = f; t = k; } break; }
  }
  t = Math.round(t * t * (3 - 2 * t) * 100);
  const c = !to || t === 0 ? from.dataset.field : !mixes ? (t > 50 ? to : from).dataset.field : `color-mix(in oklab,${to.dataset.field} ${t}%,${from.dataset.field})`;
  if (c !== last) { last = c; html.style.setProperty('--field', c); }
  html.classList.toggle('is-dark', (to && t > 50 ? to : from).dataset.tone === 'dark');
}
const ask = () => { if (!queued) { queued = true; requestAnimationFrame(colour); } };
addEventListener('scroll', ask, { passive: true });
addEventListener('resize', ask);
document.addEventListener('field', ask);
new MutationObserver(ask).observe(html, { attributes: true, attributeFilter: ['class'] });

const target = () => { try { return document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch { return null; } };
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
function go(at) {
  if (!at || at.id === 'top') scrollTo(0, 0);
  else { at.scrollIntoView(); if (!at.hasAttribute('tabindex')) at.tabIndex = -1; at.focus({ preventScroll: true }); }
  colour();
}
async function travel(at) {
  dest = at;
  const far = Math.abs(at ? at.getBoundingClientRect().top : scrollY) > innerHeight * 1.2;
  if (still.matches || !far || busy) return go(at);
  busy = true;
  wipe.classList.add('in'); await nap(560); go(dest);   // the latest click wins
  await nap(90);
  wipe.classList.replace('in', 'out'); await nap(620); wipe.classList.remove('out'); busy = false;
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  const href = a.getAttribute('href');
  if (location.hash !== href) history.pushState(null, '', href);
  travel(target());
});
// Back and Forward are left to the browser, which returns to the exact place the reader was.
colour();
