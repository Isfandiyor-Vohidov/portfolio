{
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;

  // Визитка: нажатие переворачивает, мышь наклоняет
  const card = document.getElementById('card');
  card.addEventListener('click', () => {
    card.classList.remove('live');
    card.setAttribute('aria-pressed', String(card.getAttribute('aria-pressed') !== 'true'));
  });
  if (mouse && !calm) {
    card.addEventListener('pointermove', e => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      card.style.setProperty('--ry', `${x * 22}deg`);
      card.style.setProperty('--rx', `${y * -18}deg`);
    });
    card.addEventListener('transitionend', () => card.matches(':hover') && card.classList.add('live'));
    card.addEventListener('pointerleave', () => {
      card.classList.remove('live');
      card.style.setProperty('--ry', '0deg');
      card.style.setProperty('--rx', '0deg');
    });

    // Первый экран: окно и телефон чуть сдвигаются за мышью
    const hero = document.querySelector('.hero'), stage = document.querySelector('.stage');
    hero.addEventListener('pointermove', e => {
      stage.style.setProperty('--x', (e.clientX / innerWidth - 0.5).toFixed(3));
      stage.style.setProperty('--y', (e.clientY / innerHeight - 0.5).toFixed(3));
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
