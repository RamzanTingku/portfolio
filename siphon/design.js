// The two looks. Loaded in <head> without defer, so choosing v1 never flashes v2.
(() => {
  const root = document.documentElement;
  try { if (localStorage.getItem('siphon.design') === 'v1') root.dataset.design = 'v1'; } catch { /* private mode */ }
  document.addEventListener('DOMContentLoaded', () => {
    const buttons = document.querySelectorAll('.design button');
    const show = () => buttons.forEach((b) => b.setAttribute('aria-pressed', b.value === root.dataset.design));
    buttons.forEach((b) => b.addEventListener('click', () => {
      root.dataset.design = b.value;
      try { localStorage.setItem('siphon.design', b.value); } catch { /* lasts until the page closes */ }
      show();
    }));
    show();
  });
})();
