// Логика страницы: 3D-сцена, день и ночь, наклон карточек, дуга телефонов, визитка. Обычный скрипт, чтобы кнопки работали и при открытии файла двойным щелчком.
const root = document.documentElement, $ = (q, e = document) => e.querySelector(q), all = (q, e = document) => [...e.querySelectorAll(q)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
const isNight = () => root.dataset.theme === 'night';

/* ---------- Первый экран: сначала картинка, живая сцена подменяет её, когда готова ---------- */
const hero = $('.hero'), desk = $('.desk'), canvas = $('canvas', desk);
const aim = { x: 0, y: 0 }, eye = { x: 0, y: 0 };
let scene, plane, seen = true, running = false, last = 0, still = 0, ratio = Math.min(devicePixelRatio, 2), slow = 0;

const size = () => {
  const w = Math.round(desk.clientWidth * ratio), h = Math.round(desk.clientHeight * ratio);
  if (w && (canvas.width !== w || canvas.height !== h)) { canvas.width = w; canvas.height = h; }
};
const arcs = all('.arcs', hero).map(el => [el, el.matches('.mid') ? -20 : -9]);
const frame = now => {
  if (!seen || document.hidden) { running = false; return; }
  // Пока страница едет, сцена стоит: вся видеокарта отдана прокрутке
  if (now < still) { last = now; requestAnimationFrame(frame); return; }
  const ms = now - last, dt = Math.min(ms, 100) / 1000, s = scene.state; last = now;
  s.time += dt;
  // Взгляд идёт за мышью и прокруткой, а без них медленно плавает
  const k = 1 - Math.exp(-dt * 3.2), sway = Math.sin(s.time * .31) * .13, bob = Math.sin(s.time * .23) * .05;
  eye.x += (aim.x * .52 + sway - eye.x) * k; eye.y += (aim.y * -.26 + bob + Math.min(scrollY / innerHeight, 1) * .3 - eye.y) * k;
  s.eye[0] = eye.x; s.eye[1] = 1.12 + eye.y;
  s.night += ((isNight() ? 1 : 0) - s.night) * (1 - Math.exp(-dt * 3.4));
  scene.render();
  arcs.forEach(([el, k]) => el.style.translate = `${(eye.x * k).toFixed(2)}px ${(-eye.y * k).toFixed(2)}px`);
  // Слабая видеокарта: снижаем чёткость, а не плавность. Паузы от 200 мс не в счёт, это перекрытое окно
  slow = ms > 24 && ms < 200 ? slow + 1 : Math.max(0, slow - 2);
  if (slow > 40 && ratio > .8) { ratio *= .8; slow = 0; size(); }
  requestAnimationFrame(frame);
};
const wake = () => { if (scene && !running && seen && !document.hidden && !calm) { running = true; last = performance.now(); requestAnimationFrame(frame); } };

const boot = async () => {
  if (navigator.connection?.saveData) return;
  const { createScene } = await import('./scene.js');
  size();
  scene = await createScene(canvas, { base: desk.dataset.base, night: isNight() ? 1 : 0 });
  scene.render(); desk.classList.add('live');
  new ResizeObserver(() => { size(); scene.render(); }).observe(desk);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }).observe(hero);
  document.addEventListener('visibilitychange', wake);
  addEventListener('scroll', () => { still = performance.now() + 160; }, { passive: true });
  if (mouse) addEventListener('pointermove', e => { aim.x = e.clientX / innerWidth * 2 - 1; aim.y = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  wake();
  if (!calm) plane = (await import('./plane.js')).fly({ scene, desk, night: isNight });
};
const ready = new Promise(ok => document.readyState === 'complete' ? ok() : addEventListener('load', ok));
ready.then(() => new Promise(ok => (self.requestIdleCallback || setTimeout)(ok, { timeout: 600 }))).then(boot).catch(e => console.info('Без 3D:', e.message));

/* ---------- День и ночь ---------- */
const sun = $('.sun'), tint = $('meta[name=theme-color]');
const paint = () => { sun.setAttribute('aria-pressed', isNight()); tint.content = isNight() ? '#070b11' : '#f4f5fa'; };
paint();
// Горы внизу у дня и ночи свои: вторую картинку готовим заранее, чтобы при смене они не пропали
const ridge = $('.ridge'), other = () => ridge.getBoundingClientRect().top > innerHeight * 1.5 ? null : Promise.race([Promise.all(all(isNight() ? '.day' : '.dark', ridge).map(i => { i.loading = 'eager'; return i.decode().catch(() => {}); })), new Promise(ok => setTimeout(ok, 900))]);
sun.addEventListener('pointerenter', other);
sun.addEventListener('click', async () => {
  await other();
  const turn = () => {
    if (isNight()) delete root.dataset.theme; else root.dataset.theme = 'night';
    paint(); plane?.wake(); try { localStorage.theme = isNight() ? 'night' : 'day'; } catch {}
    if (scene && (calm || !seen)) { scene.state.night = isNight() ? 1 : 0; scene.render(); }
  };
  if (calm || !document.startViewTransition) return turn();
  const r = sun.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  document.startViewTransition(turn).ready.then(() => root.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] }, { duration: 750, easing: 'cubic-bezier(.5,0,.2,1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
});

/* ---------- Карточки и визитка наклоняются за мышью ---------- */
const aimAt = (el, x, y, power = 0) => { for (const [k, v] of [['--ry', `${x * power}deg`], ['--rx', `${-y * power}deg`], ['--lx', x], ['--ly', y]]) el.style.setProperty(k, v); };
const lean = (el, area, power, on) => {
  area.addEventListener('pointermove', e => {
    const r = area.getBoundingClientRect();
    aimAt(el, (e.clientX - r.left) / r.width - .5, (e.clientY - r.top) / r.height - .5, power);
  });
  area.addEventListener('pointerenter', () => setTimeout(() => area.matches(':hover') && el.classList.add(on), 260));
  area.addEventListener('pointerleave', () => { el.classList.remove(on); aimAt(el, 0, 0); });
};
const card = $('#card'), [front, back] = all('.side', card);
if (mouse && !calm) { all('.tile').forEach(t => lean(t, t, 9, 'on')); lean(card, card, 12, 'live'); $('.end').addEventListener('pointermove', e => ridge.style.setProperty('--px', (e.clientX / innerWidth * 2 - 1).toFixed(3)), { passive: true }); }
all('.turn', card).forEach(b => b.addEventListener('click', () => {
  card.classList.remove('live');
  const qr = card.classList.toggle('turned');
  front.inert = qr; back.inert = !qr;
  $('.turn', qr ? back : front).focus({ preventScroll: true });
}));

/* ---------- Телефоны Safario стоят дугой, угол зависит от места в ряду ---------- */
const row = $('.phones'), figures = all('figure', row);
const arc = () => { const half = row.clientWidth / 2, mid = row.scrollLeft + half; figures.forEach(f => f.style.setProperty('--a', Math.max(-1.2, Math.min(1.2, (f.offsetLeft + f.offsetWidth / 2 - row.offsetLeft - mid) / half)).toFixed(3))); };
if (!calm) { row.addEventListener('scroll', arc, { passive: true }); new ResizeObserver(arc).observe(row); }
row.addEventListener('keydown', e => {
  const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (!step) return;
  e.preventDefault(); row.scrollBy({ left: step * figures[0].offsetWidth * 1.1, behavior: calm ? 'auto' : 'smooth' });
});
