{
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;

  // Тёмная и светлая тема
  const root = document.documentElement, button = document.querySelector('.theme'), tint = document.querySelector('meta[name=theme-color]');
  const light = () => root.dataset.theme === 'light';
  const paint = () => { button.setAttribute('aria-pressed', light()); if (tint) tint.content = light() ? '#fdf5ed' : '#08070c'; dispatchEvent(new Event('theme')); };
  paint();
  button.addEventListener('click', () => {
    const turn = () => {
      if (light()) delete root.dataset.theme; else root.dataset.theme = 'light';
      paint(); try { localStorage.sunset = light() ? 'light' : 'dark'; } catch {}
    };
    if (calm || !document.startViewTransition) return turn();
    const r = button.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    document.startViewTransition(turn).ready.then(() => root.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] }, { duration: 700, easing: 'cubic-bezier(.5,0,.2,1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
  });

  // Визитка: кнопка переворачивает на QR-код, мышь слегка наклоняет
  const card = document.getElementById('card'), [front, back] = card.querySelectorAll('.side');
  card.querySelectorAll('.turn').forEach(b => b.addEventListener('click', () => {
    card.classList.remove('live');
    const qr = card.classList.toggle('turned');
    front.inert = qr; back.inert = !qr;
    (qr ? back : front).querySelector('.turn').focus({ preventScroll: true });
  }));
  if (mouse && !calm) {
    card.addEventListener('pointermove', e => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      card.style.setProperty('--ry', `${x * 12}deg`);
      card.style.setProperty('--rx', `${y * -10}deg`);
    });
    card.addEventListener('transitionend', () => card.matches(':hover') && card.classList.add('live'));
    card.addEventListener('pointerleave', () => {
      card.classList.remove('live');
      card.style.setProperty('--ry', '0deg');
      card.style.setProperty('--rx', '0deg');
    });
  }

  // Ряд телефонов: стрелки на клавиатуре
  const phones = document.querySelector('.phones');
  phones.addEventListener('keydown', e => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    phones.scrollBy({ left: step * phones.firstElementChild.offsetWidth * 1.1, behavior: calm ? 'auto' : 'smooth' });
  });
}
