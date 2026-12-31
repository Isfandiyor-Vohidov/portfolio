// Бургер: открывает меню на весь экран, пока оно открыто, остальная страница недоступна
{
  const root = document.documentElement, bar = document.querySelector('.bar'), burger = bar.querySelector('.burger'), names = burger.dataset.names.split('|');
  const open = on => {
    if (on === root.classList.contains('menu-open')) return;
    root.classList.toggle('menu-open', on);
    burger.setAttribute('aria-expanded', on); burger.setAttribute('aria-label', names[+on]);
    for (const el of document.body.children) if (el !== bar && !el.matches('script,.swap')) el.inert = on;
  };
  burger.addEventListener('click', () => open(!root.classList.contains('menu-open')));
  bar.addEventListener('click', e => { if (e.target.closest('nav a,.logo')) open(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && root.classList.contains('menu-open')) { open(false); burger.focus(); } });
  matchMedia('(min-width:1001px)').addEventListener('change', e => e.matches && open(false));
  addEventListener('pageshow', e => e.persisted && open(false));
}
