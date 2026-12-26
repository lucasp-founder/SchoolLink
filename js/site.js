// Page chrome: the menu, the header colour, and a hero that changes with the classroom's time of day.
const top = document.querySelector('.top');
const menu = top.querySelector('.menu');
const hero = document.querySelector('.hero');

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

new IntersectionObserver(([entry]) => {
  top.classList.toggle('is-past', !entry.isIntersecting);
}, { rootMargin: '-72px 0px 0px' }).observe(hero);

new IntersectionObserver(([entry]) => {
  top.classList.toggle('is-away', entry.isIntersecting);
}, { rootMargin: '0px 0px -95% 0px' }).observe(document.querySelector('.finale'));

// Morning violet, brand blue by mid-morning, bright noon, deep afternoon. White text passes 4.5:1 on all.
const SKY = [[480, [58, 63, 143]], [540, [23, 64, 139]], [720, [22, 82, 166]], [810, [23, 64, 139]], [900, [15, 44, 97]]];
document.addEventListener('classroom:time', (e) => {
  const t = Math.min(900, Math.max(480, e.detail.minutes));
  const i = Math.max(1, SKY.findIndex(([at]) => at >= t));
  const [a, from] = SKY[i - 1], [b, to] = SKY[i];
  const k = (t - a) / (b - a);
  document.documentElement.style.setProperty('--hero', `rgb(${from.map((v, n) => Math.round(v + (to[n] - v) * k)).join(' ')})`);
});
