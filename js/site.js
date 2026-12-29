// Page chrome and the two scroll-driven lists: the header, the classroom's time of day and the six stops. The districts page has only the header.
const html = document.documentElement;
const top = document.querySelector('.top');
const menu = top.querySelector('.menu');

function setMenu(open) {
  top.classList.toggle('is-open', open);
  menu.setAttribute('aria-expanded', open);
  menu.textContent = open ? 'Close' : 'Menu';
}
menu.addEventListener('click', () => setMenu(!top.classList.contains('is-open')));
top.querySelector('.top-links').addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && top.classList.contains('is-open')) { setMenu(false); menu.focus(); }
});

const past = () => top.classList.toggle('is-past', scrollY > 24);
addEventListener('scroll', past, { passive: true });
past();

const finale = document.querySelector('.finale');
if (finale) new IntersectionObserver(([entry]) => {
  top.classList.toggle('is-away', entry.isIntersecting);
}, { rootMargin: '0px 0px -95% 0px' }).observe(finale);

/* ---------- the classroom's sky ---------- */
// Morning violet, brand blue by mid-morning, bright noon, deep afternoon. White text passes 4.5:1 on all.
const SKY = [[480, [58, 63, 143]], [540, [23, 64, 139]], [720, [22, 82, 166]], [810, [23, 64, 139]], [900, [15, 44, 97]]];
const day = document.getElementById('day');
if (day) document.addEventListener('classroom:time', (e) => {
  const t = Math.min(900, Math.max(480, e.detail.minutes));
  const i = Math.max(1, SKY.findIndex(([at]) => at >= t));
  const [a, from] = SKY[i - 1], [b, to] = SKY[i];
  const k = (t - a) / (b - a);
  day.dataset.field = `rgb(${from.map((v, n) => Math.round(v + (to[n] - v) * k)).join(',')})`;
  document.dispatchEvent(new Event('field'));
});

/* ---------- six stops ---------- */
const trip = document.querySelector('.how-trip');
if (trip) sixStops();
function sixStops() {
  const stage = trip.querySelector('.how-stage'), road = trip.querySelector('.slot');
  const steps = [...trip.querySelectorAll('.how-step')];
  const roomy = matchMedia('(min-height:540px) and (prefers-reduced-motion:no-preference)');
  const pin = () => { html.classList.toggle('how-pin', roomy.matches && !html.classList.contains('no-world')); travel(); };
  let at = 0;
  function travel() {
    const box = trip.getBoundingClientRect();
    const p = Math.min(0.9999, Math.max(0, -box.top / Math.max(1, box.height - stage.offsetHeight)));
    road.dataset.p = p.toFixed(4);
    // the planet turns during the last quarter of each stop; the words change halfway through the turn
    const now = Math.min(steps.length - 1, Math.floor(p * steps.length + 0.14));
    if (now !== at) { steps[at].classList.remove('is-now'); steps[now].classList.add('is-now'); at = now; }
  }
  addEventListener('scroll', travel, { passive: true });
  addEventListener('resize', travel);
  roomy.addEventListener('change', pin);
  new MutationObserver(() => { if (html.classList.contains('no-world') && html.classList.contains('how-pin')) pin(); }).observe(html, { attributes: true, attributeFilter: ['class'] });
  pin();
}
