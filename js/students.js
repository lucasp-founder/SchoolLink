// "Does an aide job fit your week?" Everything runs in the page; nothing is sent.
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const HOURS = ['8 AM', '9 AM', '10 AM', '11 AM', '12 PM', '1 PM', '2 PM', '3 PM'];
const ROWS = HOURS.length - 1;
const KEY = 'schoollink-week';
const ANSWERS = {
  diploma: ['yes', 'no'],
  units: ['met', 'under', 'unsure'],
  checks: ['yes', 'questions'],
};

// Riverside Unified posting, December 2026: hourly range at 6 hours a day.
const PAY_PER_DAY = [21.59 * 6, 26.24 * 6];

// Weeks are written as class hours per day, by row (0 = 8 to 9 AM).
const WEEKS = {
  example: [[1, 2, 3], [], [1, 2, 3, 5], [], []],
  evening: [[], [], [], [], []],
  mwf: [[0, 1, 2, 3], [], [0, 1, 2, 3], [], [0, 1, 2, 3]],
  clear: [[], [], [], [], []],
};
const HINTS = {
  example: 'This is an example week. Click or drag over the hours to make it yours. Blue is class, yellow is free.',
  evening: 'No class between 8 AM and 3 PM, so every school day is free. Add any daytime class you do have.',
  clear: 'Nothing marked yet. Click or drag over the hours you have class. Blue is class, yellow is free.',
  mwf: 'Class on Monday, Wednesday and Friday mornings. Click or drag to adjust it.',
  mine: 'Click or drag over the hours you have class. Blue is class, yellow is free.',
};

// Built node by node: the security headers block HTML made from strings.
function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}
function drawing(tag, attrs, ...children) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}
const chair = () => drawing('svg', { viewBox: '0 0 60 76', 'aria-hidden': 'true', focusable: 'false' },
  drawing('path', { class: 'legs', d: 'M17 28v16M43 28v16M14 50 8 73M46 50l6 23M21 50l-2 17M39 50l2 17' }),
  drawing('rect', { class: 'shell', x: 10, y: 3, width: 40, height: 27, rx: 8 }),
  drawing('rect', { class: 'shell', x: 6, y: 41, width: 48, height: 11, rx: 5.5 }));

const root = document.querySelector('.students [data-fit]');
if (root) start(root);

function start(tool) {
  const $ = name => tool.querySelector(`[data-fit-${name}]`);
  const grid = tool.querySelector('.fit-grid');
  const form = $('questions');
  const state = load();
  const cells = []; // cells[day][row]
  const seats = [];
  const touchFirst = matchMedia('(hover: none) and (pointer: coarse)');
  let announceTimer;

  buildGrid();
  for (const [name, value] of Object.entries(state.answers)) {
    form.elements[name].value = value;
  }
  render();
  tool.closest('.students').querySelector('[data-fit-static]').hidden = true;
  tool.hidden = false;

  /* Building */

  function buildGrid() {
    DAYS.forEach((day, d) => {
      $('days').append(el('th', { scope: 'col', 'aria-label': day }, day.slice(0, 3), el('span', { class: 'rest' }, day.slice(3))));

      const seat = el('td', { class: 'fit-seat' }, chair(), el('span'));
      $('seats').append(seat);
      seats.push(seat);
      cells[d] = [];
    });

    for (let r = 0; r < ROWS; r++) {
      const row = el('tr', {}, el('th', { scope: 'row' }, el('span', {}, HOURS[r])));
      DAYS.forEach((day, d) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'fit-cell';
        button.dataset.day = d;
        button.dataset.row = r;
        button.style.setProperty('--row', r);
        button.tabIndex = d === 0 && r === 0 ? 0 : -1;
        button.setAttribute('aria-label', `Class ${day}, ${HOURS[r]} to ${HOURS[r + 1]}`);
        const cell = document.createElement('td');
        cell.append(button);
        row.append(cell);
        cells[d][r] = button;
      });
      $('hours').append(row);
    }
  }

  /* Editing the week */

  function setCell(cell, value) {
    const { day, row } = cell.dataset;
    if (state.week[day][row] === value) return;
    state.week[day][row] = value;
    state.source = 'mine';
    changed();
  }

  function moveFocus(cell) {
    grid.querySelector('.fit-cell[tabindex="0"]').tabIndex = -1;
    cell.tabIndex = 0;
    cell.focus({ preventScroll: true });
  }

  // Mouse and pen paint. Touch is left alone so the page scrolls; a tap arrives as a click.
  let paint = null;
  let ignoreClick = false;

  grid.addEventListener('pointerdown', event => {
    ignoreClick = false;
    const cell = event.target.closest('.fit-cell');
    if (!cell || event.pointerType === 'touch' || event.button !== 0) return;
    event.preventDefault();
    const value = !state.week[cell.dataset.day][cell.dataset.row];
    paint = { id: event.pointerId, type: event.pointerType, value, x: event.clientX, y: event.clientY };
    ignoreClick = true;
    moveFocus(cell);
    setCell(cell, value);
  });

  window.addEventListener('pointermove', event => {
    if (!paint || event.pointerId !== paint.id) return;
    if (!event.buttons) return endPaint();
    // Step along the line so a fast drag does not skip hours.
    const { x, y } = paint;
    const steps = Math.max(1, Math.ceil(Math.hypot(event.clientX - x, event.clientY - y) / 16));
    for (let i = 1; i <= steps; i++) {
      const hit = document.elementFromPoint(
        x + (event.clientX - x) * i / steps,
        y + (event.clientY - y) * i / steps,
      )?.closest('.fit-cell');
      if (hit && grid.contains(hit)) setCell(hit, paint.value);
    }
    paint.x = event.clientX;
    paint.y = event.clientY;
  });

  function endPaint() {
    paint = null;
    // The click that belongs to this press fires first; later ones must count.
    setTimeout(() => { ignoreClick = false; }, 60);
  }
  for (const type of ['pointerup', 'pointercancel']) {
    window.addEventListener(type, event => {
      if (paint && event.pointerId === paint.id) endPaint();
    });
  }
  grid.addEventListener('touchmove', event => {
    if (paint?.type === 'pen' && event.cancelable) event.preventDefault();
  }, { passive: false });

  // Taps, the space and enter keys, and assistive technology.
  grid.addEventListener('click', event => {
    const cell = event.target.closest('.fit-cell');
    if (!cell || (ignoreClick && event.detail > 0)) return;
    moveFocus(cell);
    setCell(cell, !state.week[cell.dataset.day][cell.dataset.row]);
  });

  grid.addEventListener('keydown', event => {
    const cell = event.target.closest('.fit-cell');
    if (!cell || event.altKey || event.ctrlKey || event.metaKey) return;
    let day = Number(cell.dataset.day);
    let row = Number(cell.dataset.row);
    switch (event.key) {
      case 'ArrowLeft': day--; break;
      case 'ArrowRight': day++; break;
      case 'ArrowUp': row--; break;
      case 'ArrowDown': row++; break;
      case 'Home': day = 0; break;
      case 'End': day = DAYS.length - 1; break;
      default: return;
    }
    event.preventDefault();
    const next = cells[day]?.[row];
    if (!next) return;
    moveFocus(next);
    next.scrollIntoView({ block: 'nearest' });
  });

  tool.querySelector('.fit-presets').addEventListener('click', event => {
    const name = event.target.closest('[data-preset]')?.dataset.preset;
    if (!name) return;
    state.week = weekFrom(name);
    state.source = name;
    changed();
  });

  form.addEventListener('change', event => {
    state.answers[event.target.name] = event.target.value;
    changed();
  });
  form.addEventListener('submit', event => event.preventDefault());

  /* Showing the result */

  function changed() {
    render();
    save(state);
    clearTimeout(announceTimer);
    announceTimer = setTimeout(announce, 700);
  }

  function announce() {
    const needs = [...$('needs').children].map(item => `${item.firstChild.textContent}. ${item.lastChild.textContent.trim()}`);
    const pay = $('pay').hidden ? '' : `${$('amount').textContent} ${$('span').textContent}`;
    $('live').textContent = [`${$('verdict').textContent}.`, $('detail').textContent, pay, ...needs]
      .filter(Boolean).join(' ');
  }

  function render() {
    const free = [];
    state.week.forEach((hours, d) => {
      const busy = hours.filter(Boolean).length;
      if (!busy) free.push(d);
      hours.forEach((isClass, r) => {
        const cell = cells[d][r];
        cell.setAttribute('aria-pressed', isClass);
        cell.toggleAttribute('data-start', isClass && !hours[r - 1]);
        cell.toggleAttribute('data-day-free', !busy);
      });
      seats[d].toggleAttribute('data-free', !busy);
      seats[d].lastElementChild.textContent = busy ? `${busy} hr${busy > 1 ? 's' : ''} class` : 'Free';
    });

    const hint = HINTS[state.source];
    $('hint').textContent = touchFirst.matches ? hint.replace('Click or drag over', 'Tap').replace('Click or drag', 'Tap') : hint;
    const { title, detail } = verdict(free, state.source === 'example');
    $('verdict').textContent = title;
    $('detail').textContent = detail;

    const count = free.length;
    $('pay').hidden = count === 0;
    const [low, high] = PAY_PER_DAY.map(pay => Math.round(pay * count));
    $('amount').textContent = `About $${low} to $${high}`;
    $('span').textContent = count === 5
      ? 'for a five-day week, before taxes.'
      : `a week for ${count} day${count > 1 ? 's' : ''}, before taxes.`;
    $('condition').textContent = count === 5 ? '' : 'This depends on finding a shift on those days. ';

    $('needs').replaceChildren(...needs(state.answers).map(([label, text]) => {
      const item = document.createElement('li');
      const strong = document.createElement('strong');
      strong.textContent = label;
      item.append(strong, ` ${text}`);
      return item;
    }));
    $('rule').hidden = !state.answers.units;
  }
}

function verdict(free, isExample) {
  const lead = isExample ? 'In this example, ' : '';
  if (free.length === 5) {
    return {
      title: 'Your week fits a full school-day shift',
      detail: 'You are free Monday to Friday from 8\u00a0AM to 3\u00a0PM. A full shift is about 6 hours a day.',
    };
  }
  if (free.length === 0) {
    return {
      title: 'A school-day shift is a hard fit this term',
      detail: 'You have class every day. Evening or online classes next term would open up your school days. You can still sign up now.',
    };
  }
  const names = new Intl.ListFormat('en-US').format(free.map(d => DAYS[d]));
  return {
    title: free.length === 1 ? 'You have one full day free' : `You have ${['two', 'three', 'four'][free.length - 2]} full days free`,
    detail: `${lead}${names} ${free.length === 1 ? 'is' : 'are'} open. That may suit substitute or part-time work. A full-time shift may not fit.`,
  };
}

function needs({ diploma, units, checks }) {
  const list = [];
  if (diploma === 'no') list.push(['Diploma: needed first', 'Finish your high school diploma or equivalent before you apply for aide jobs.']);
  if (diploma === 'yes') list.push(['Diploma: ready', 'Have a copy or your transcripts to hand.']);
  if (units === 'met') list.push(['College units: you meet the usual rule', 'Your transcripts will show it.']);
  if (units === 'under') list.push(["College units: you would take the district's test", 'SchoolLink helps you practice for it.']);
  if (units === 'unsure') list.push(['College units: check your transcript', "With fewer than 48 units and no AA, you would take the district's test. SchoolLink helps you practice for it."]);
  if (checks === 'yes') list.push(['Fingerprints and TB test: later', 'Both come after a job offer. The results go to the district, not to SchoolLink.']);
  if (checks === 'questions') list.push(['Fingerprints and TB test: ask us', 'You can sign up and ask before you do either one. Both come after a job offer, and the results go to the district.']);
  if (list.length === 0) list.push(['What would you still need?', 'Answer the three quick questions to find out.']);
  return list;
}

/* State */

function weekFrom(name) {
  return WEEKS[name].map(hours => Array.from({ length: ROWS }, (_, r) => hours.includes(r)));
}

function load() {
  const state = { week: weekFrom('example'), source: 'example', answers: {} };
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY));
    const valid = Array.isArray(saved?.week) && saved.week.length === DAYS.length
      && saved.week.every(day => Array.isArray(day) && day.length === ROWS);
    if (!valid) return state;
    state.week = saved.week.map(day => day.map(Boolean));
    state.source = Object.hasOwn(HINTS, saved.source) ? saved.source : 'mine';
    for (const [name, values] of Object.entries(ANSWERS)) {
      if (values.includes(saved.answers?.[name])) state.answers[name] = saved.answers[name];
    }
  } catch { /* Storage is blocked or damaged: start with the example. */ }
  return state;
}

function save(state) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(state));
  } catch { /* Storage is blocked: the tool still works for this visit. */ }
}
