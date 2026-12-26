// Rolando: o hover descansa enquanto a página rola e só volta quando o mouse se mexe. Com o cursor parado, a rolagem
// passa cartões e botões por baixo dele e o hover acenderia sozinho. A classe .is-scrolling entra no <html> com a
// rolagem e sai no primeiro movimento de mouse depois de ela parar. Clique, foco e toque continuam valendo.
const html = document.documentElement;
const ouvintes = new Set();
let ligado = false, parado = true, relogio = 0, px = NaN, py = NaN;

function poe(v) {
  if (v === ligado) return;
  ligado = v;
  html.classList.toggle('is-scrolling', v);
  ouvintes.forEach((f) => f(v));
}

addEventListener('scroll', () => {
  poe(true);
  parado = false;
  clearTimeout(relogio);
  relogio = setTimeout(() => { parado = true; }, 160);
}, { passive: true });

// o mouse mexeu de verdade: a posição na tela mudou (o Safari deixa movementX/Y em zero)
addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  const mexeu = e.clientX !== px || e.clientY !== py;
  px = e.clientX; py = e.clientY;
  if (ligado && parado && mexeu) poe(false);
}, { passive: true });

export const rolando = {
  get ligado() { return ligado; },
  ouve(f) { ouvintes.add(f); },
};
