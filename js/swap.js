// Переход между закатной и зелёной версией: из кнопки раскрывается фон другой версии, на нём рисуется логотип.
// Новая страница начинается с того же экрана с готовым логотипом и плавно его убирает.
{
  const here = document.currentScript.dataset.here, there = here === 'green' ? 'sunset' : 'green';
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = ms => new Promise(ok => setTimeout(ok, ms));
  const read = (box, key) => { try { return box()[key]; } catch {} };
  const session = () => sessionStorage, local = () => localStorage;
  const dark = to => to === 'green' ? read(local, 'theme') === 'night' : read(local, 'sunset') !== 'light';

  const sheet = (to, state) => {
    const el = document.createElement('div');
    el.className = `swap ${to} ${state}${dark(to) ? ' dark' : ''}`;
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = `<svg viewBox="-1 -1 29 24"><defs><linearGradient id="swap-a" x2=".7" y2="1"><stop/><stop offset="1"/></linearGradient><linearGradient id="swap-b" x1="1" x2=".3" y2="1"><stop/><stop offset="1"/></linearGradient></defs>
      <path pathLength="1" d="M1.3 0h5.1c.5 0 .9.3 1.1.7l6.3 12.500-3.700 7.300L.2 1.700C-.2.900.4 0 1.300 0z"/><path pathLength="1" d="M20.600 0h5.100c.9 0 1.500.9 1.100 1.700l-8.300 16.400-4-5.200L19.500.7c.2-.4.6-.7 1.100-.7z"/><path pathLength="1" d="M14 14l3.900 5.100-1.100 2.200c-.2.400-.6.700-1.100.7h-4.900c-.4 0-.7-.4-.5-.8z"/></svg>`;
    document.body.prepend(el);
    return el;
  };

  // Пришли по кнопке: логотип уже нарисован, ждём страницу и открываем её
  if (read(session, 'swap') === here && !calm) {
    const el = sheet(here, 'ready'), loaded = new Promise(ok => addEventListener('load', ok, { once: true }));
    Promise.race([loaded.then(() => document.fonts.ready), wait(1500)]).then(() => wait(120)).then(() => { el.classList.add('leave'); return wait(650); }).then(() => el.remove());
  }
  try { sessionStorage.removeItem('swap'); } catch {}

  let busy = false;
  addEventListener('click', async e => {
    const link = e.target.closest?.('a.other');
    if (!link || calm || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (busy) return;
    busy = true;
    const r = (link.querySelector('i') || link).getBoundingClientRect(), el = sheet(there, 'draw');
    el.style.setProperty('--x', `${r.left + r.width / 2}px`); el.style.setProperty('--y', `${r.top + r.height / 2}px`);
    try { sessionStorage.swap = there; } catch {}
    await wait(1250);
    location.href = link.href;
  });
  // Страницу другой версии скачиваем заранее, как только к кнопке подвели мышь или палец
  const early = e => {
    const link = e.target.closest?.('a.other');
    if (!link || document.querySelector('link[rel=prefetch]')) return;
    document.head.append(Object.assign(document.createElement('link'), { rel: 'prefetch', href: link.href }));
  };
  addEventListener('pointerover', early, { passive: true }); addEventListener('focusin', early);
  // Кнопка «Назад» возвращает страницу из памяти вместе с экраном перехода: убираем его
  addEventListener('pageshow', e => { if (!e.persisted) return; busy = false; document.querySelectorAll('.swap').forEach(el => el.remove()); try { sessionStorage.removeItem('swap'); } catch {} });
}
