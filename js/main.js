{
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;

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
