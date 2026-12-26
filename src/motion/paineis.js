// Painéis que sobem e seções que ficam (paineis.css). Preso à rolagem:
//  --abre  no painel: de 0 (o topo dele entra pelo pé da tela) a 1 (o topo chegou a ~um terço da tela);
//  --cobre na seção de baixo: de 0 a 1 enquanto o painel a cobre (ela recua um nada e escurece).
import { gsap, rampa } from './base.js';

export function paineis() {
  const ficas = [...document.querySelectorAll('[data-fica]')];
  function mede() {
    for (const secao of ficas) secao.style.setProperty('--fica-topo', `${Math.min(0, innerHeight - secao.offsetHeight)}px`);
  }
  mede();
  const ro = new ResizeObserver(mede);
  ficas.forEach((f) => ro.observe(f));
  addEventListener('resize', mede);

  const lista = [...document.querySelectorAll('[data-painel]')].map((el) => {
    const antes = el.previousElementSibling;
    const fica = antes?.hasAttribute('data-fica') ? antes : null;
    return { el, fica, coberto: fica ?? antes?.querySelector('.prova__quadro') ?? null, abre: -1, cobre: -1 };
  });
  function le() {
    const A = innerHeight;
    for (const p of lista) {
      const topo = p.el.getBoundingClientRect().top;
      const abre = +rampa(topo, A, A * 0.34).toFixed(4);
      if (abre !== p.abre) {
        p.abre = abre;
        p.el.style.setProperty('--abre', abre);
        p.el.classList.toggle('is-aberto', abre >= 1);
      }
      // a seção que fica só começa a escurecer quando gruda (o painel está encostado no pé dela)
      const inicio = p.fica ? Math.min(A, p.fica.offsetHeight) : A;
      const cobre = +rampa(topo, inicio, A * 0.12).toFixed(3);
      if (p.coberto && cobre !== p.cobre) {
        p.cobre = cobre;
        p.coberto.style.setProperty('--cobre', cobre);
      }
    }
  }
  gsap.ticker.add(le);
  le();
  return { mede };
}
