// Camadas: a sanfona de três colunas. A coluna abre no hover (mouse), no foco, no clique e no toque; nunca pela
// rolagem. Só uma aberta por vez.
export function camadas() {
  const abas = [...document.querySelectorAll('[data-aba]')];
  if (!abas.length) return;
  const abre = (alvo) => {
    for (const a of abas) {
      const vez = a === alvo;
      a.classList.toggle('is-ativa', vez);
      a.setAttribute('aria-expanded', String(vez));
    }
  };
  const html = document.documentElement;
  for (const a of abas) {
    a.addEventListener('pointerenter', (ev) => { if (ev.pointerType === 'mouse' && !html.classList.contains('is-scrolling')) abre(a); });
    a.addEventListener('pointermove', (ev) => { if (ev.pointerType === 'mouse' && !a.classList.contains('is-ativa') && !html.classList.contains('is-scrolling')) abre(a); }, { passive: true });
    a.addEventListener('focus', () => abre(a));
    a.addEventListener('click', () => abre(a));
    a.addEventListener('keydown', (ev) => {
      const i = abas.indexOf(a);
      if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') { ev.preventDefault(); abas[(i + 1) % abas.length].focus(); }
      if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') { ev.preventDefault(); abas[(i + abas.length - 1) % abas.length].focus(); }
    });
  }
}
