// Entradas por tempo: o que tem .entra, .linhas ou data-varre-titulo ganha .is-visto quando chega à tela (uma vez só).
// O CSS faz o resto (base.css). A cena do hero cuida dos próprios textos.
export function revela() {
  const alvos = [...document.querySelectorAll('.entra, .linhas, [data-varre-titulo]')].filter((el) => !el.closest('.cena'));
  if (!('IntersectionObserver' in window)) { alvos.forEach((el) => el.classList.add('is-visto')); return; }
  const io = new IntersectionObserver((lista) => {
    for (const e of lista) {
      if (!e.isIntersecting) continue;
      e.target.classList.add('is-visto');
      io.unobserve(e.target);
    }
  }, { rootMargin: '0px 0px -9% 0px', threshold: 0.12 });
  alvos.forEach((el) => io.observe(el));
}
