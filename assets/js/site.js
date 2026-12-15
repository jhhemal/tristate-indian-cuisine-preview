// Progressive enhancement only: the page works without this file.
(() => {
  const D = JSON.parse(document.getElementById('site-data').textContent);
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- open now (America/New_York), split lunch/dinner on weekdays ---------- */
  const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const fmt = (m) => { if (m % 1440 === 0) return 'midnight'; if (m === 720) return 'noon'; const h = Math.floor(m / 60) % 24, mm = m % 60; return `${h % 12 || 12}${mm ? ':' + String(mm).padStart(2, '0') : ''} ${h >= 12 ? 'pm' : 'am'}`; };
  function nowNY() {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' })
      .formatToParts(new Date()).map((x) => [x.type, x.value]));
    return { d: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday), m: (+p.hour % 24) * 60 + +p.minute };
  }
  function status() {
    const { d, m } = nowNY();
    const slots = D.hours[d].slots.map(([o, c]) => [toMin(o), toMin(c)]);
    for (let i = 0; i < slots.length; i++) {
      const [o, c] = slots[i];
      const next = slots[i + 1];
      if (m >= o && m < c) {
        if (c - m <= 30) return ['closing', 'Closing soon', `closes at ${fmt(c)}${next ? `, back at ${fmt(next[0])}` : ''}`];
        return ['open', 'Open now', `until ${fmt(c)}${next ? `, then ${fmt(next[0])}–${fmt(next[1])}` : ''}`];
      }
      if (m < o) return ['closed', 'Closed now', `opens ${i ? 'again' : 'today'} at ${fmt(o)}`];
    }
    const t = D.hours[(d + 1) % 7].slots[0][0];
    return ['closed', 'Closed now', `opens tomorrow at ${fmt(toMin(t))}`];
  }
  function paint() {
    const [state, main, sub] = status();
    $$('[data-status]').forEach((el) => { el.dataset.state = state; $('.s-main', el).textContent = main; $('.s-sub', el).textContent = sub; });
    const d = nowNY().d;
    $$('.hours tr').forEach((tr) => tr.classList.toggle('today', +tr.dataset.day === d));
  }
  paint(); setInterval(paint, 60000);

  /* ---------- header: shadow once scrolled, hides while reading the menu downward ---------- */
  const menuSec = $('#menu');
  let lastY = scrollY, ticking = false;
  const onScroll = () => {
    const y = scrollY;
    root.classList.toggle('scrolled', y > 8);
    if (menuSec) {
      const r = menuSec.getBoundingClientRect();
      const inMenu = r.top < 80 && r.bottom > innerHeight * 0.5;
      if (!inMenu || y < lastY - 4) root.classList.remove('head-hidden');
      else if (y > lastY + 4) root.classList.add('head-hidden');
    }
    lastY = y; ticking = false;
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });

  /* ---------- pitch notes (?notes=1) ---------- */
  if (root.classList.contains('notes-on')) {
    let pop = null;
    const close = () => { if (pop) { pop.remove(); pop = null; } };
    document.addEventListener('click', (e) => {
      const b = e.target.closest('.pn');
      if (!b) { if (!e.target.closest('.note-pop')) close(); return; }
      e.preventDefault();
      if (pop && pop.dataset.for === b.dataset.note) { close(); return; }
      const n = D.notes[b.dataset.note];
      close();
      pop = document.createElement('div'); pop.className = 'note-pop'; pop.setAttribute('role', 'status'); pop.dataset.for = b.dataset.note;
      pop.innerHTML = '<b></b><span></span>'; pop.firstChild.textContent = `${n.n}. ${n.title}`; pop.lastChild.textContent = n.text;
      document.body.append(pop);
    });
    const off = $('.notes-off');
    if (off) off.addEventListener('click', () => { root.classList.remove('notes-on'); close(); });
  }

  /* ---------- menu: search, show-all, active chip ---------- */
  const menu = $('#menu-body');
  if (menu) {
    const q = $('#menu-q'), rows = $$('.mi', menu), cats = $$('.mcat', menu), out = $('#menu-result'), empty = $('#menu-empty');
    $$('.no-js-hide', menu).forEach((b) => b.classList.remove('no-js-hide'));
    const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9&$. ]/g, ' ');
    rows.forEach((r) => { r.dataset.s = norm(`${r.textContent} ${r.querySelector('.veg') ? 'veg vegetarian' : ''} ${r.querySelector('.hot') ? 'spicy hot' : ''}`); });
    const run = () => {
      const terms = norm(q.value).split(/\s+/).filter(Boolean);
      let n = 0;
      rows.forEach((r) => { const ok = terms.every((w) => r.dataset.s.includes(w)); r.hidden = !ok; if (ok) n++; });
      cats.forEach((c) => { const k = $$('.mi', c).filter((r) => !r.hidden).length, el = $('.mcat-n', c); c.hidden = !k; el.textContent = terms.length ? `${k} of ${el.dataset.n}` : `${el.dataset.n} ${+el.dataset.n === 1 ? 'item' : 'items'}`; });
      menu.classList.toggle('filtering', terms.length > 0);
      out.textContent = terms.length ? `${n} ${n === 1 ? 'dish matches' : 'dishes match'} “${q.value.trim()}”` : '';
      empty.classList.toggle('show', n === 0);
    };
    let t; q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 120); });
    q.addEventListener('focus', () => {
      if (innerWidth >= 860) return;
      const y = q.getBoundingClientRect().top + scrollY - 76;
      if (y > scrollY + 40) scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
    });
    q.closest('form').addEventListener('submit', (e) => { e.preventDefault(); run(); q.blur(); });
    const reset = $('#menu-reset');
    if (reset) reset.addEventListener('click', () => { q.value = ''; run(); q.focus(); });
    $$('.more', menu).forEach((b) => b.addEventListener('click', () => {
      const c = b.closest('.mcat'); c.classList.add('open'); b.setAttribute('aria-expanded', 'true');
      const r = $$('.mi', c)[3]; if (r) { r.tabIndex = -1; r.focus({ preventScroll: true }); }
    }));
    $$('a[href^="#m-"]').forEach((a) => a.addEventListener('click', () => { const el = document.getElementById(a.hash.slice(1)); if (el) el.classList.add('open'); }));

    const chips = $$('.chip'), rail = $('.chips ul');
    const mark = (id) => chips.forEach((c) => {
      const hit = c.hash === '#' + id;
      c.classList.toggle('on', hit);
      if (hit) { c.setAttribute('aria-current', 'true'); rail.scrollTo({ left: c.parentElement.offsetLeft - rail.clientWidth / 2 + c.clientWidth / 2, behavior: reduce ? 'auto' : 'smooth' }); } else c.removeAttribute('aria-current');
    });
    const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && mark(e.target.id)), { rootMargin: '-35% 0px -60% 0px' });
    cats.forEach((c) => io.observe(c));
  }

  /* ---------- click-to-load map ---------- */
  const load = $('[data-map-load]');
  if (load) load.addEventListener('click', (e) => {
    e.preventDefault();
    const card = $('[data-map]');
    if (card.querySelector('iframe')) return;
    const f = document.createElement('iframe');
    f.src = D.mapEmbed; f.title = D.mapTitle; f.loading = 'lazy'; f.referrerPolicy = 'no-referrer-when-downgrade';
    card.append(f);
  });
})();
