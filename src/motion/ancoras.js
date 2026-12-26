// Links da página (#secao): rolam até a seção com a rolagem suave. Cada seção diz onde a página deve parar:
// nas que têm palco preso, um pouco depois do começo, com a peça já montada.
import { REDUZIDO, TOQUE } from './base.js';

const PARADA = {
  '#topo': () => 0,
  '#prova': (el) => el.offsetTop + innerHeight * 0.42,
  '#casos': (el) => el.offsetTop - 70,
  '#notas': (el) => el.offsetTop - 90,
};

export function ancoras(lenis, aoIr) {
  document.addEventListener('click', (ev) => {
    const a = ev.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href');
    const alvo = id === '#topo' ? document.body : document.querySelector(id);
    if (!alvo) return;
    ev.preventDefault();
    aoIr?.();
    const topo = Math.max(0, Math.round((PARADA[id] ?? ((el) => el.offsetTop))(alvo)));
    if (lenis && !TOQUE) lenis.scrollTo(topo, { duration: 1.5, easing: (t) => 1 - Math.pow(1 - t, 4), force: true });
    else scrollTo({ top: topo, behavior: REDUZIDO ? 'auto' : 'smooth' });
    if (id !== '#topo') {
      alvo.setAttribute('tabindex', '-1');
      alvo.focus({ preventScroll: true });
    }
  });
}
