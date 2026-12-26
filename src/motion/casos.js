// Casos: a fila rola de lado (nativa no toque e no trackpad; com o mouse, dá para arrastar com embalo, e as setas
// andam um cartão). No hover, a cor entra no cartão a partir do ponto em que o cursor entrou e sai por onde ele saiu.
import { gsap, rampa, REDUZIDO } from './base.js';

export function casos() {
  const secao = document.querySelector('.casos');
  const janela = secao?.querySelector('[data-trilho]');
  if (!janela) return;
  const trilho = janela.querySelector('.casos__trilho');
  const cartoes = [...trilho.children];
  const setas = [...secao.querySelectorAll('[data-anda]')];
  cartoes.forEach((c, i) => c.style.setProperty('--n', i));

  // ---------- setas ----------
  const passo = () => cartoes[0].getBoundingClientRect().width + 10;
  const maximo = () => janela.scrollWidth - janela.clientWidth;
  function pontas() {
    const x = janela.scrollLeft;
    setas.forEach((s) => { s.disabled = +s.dataset.anda < 0 ? x < 4 : x > maximo() - 4; });
  }
  setas.forEach((s) => s.addEventListener('click', () => {
    janela.scrollBy({ left: +s.dataset.anda * passo(), behavior: REDUZIDO ? 'auto' : 'smooth' });
  }));
  janela.addEventListener('scroll', pontas, { passive: true });
  janela.addEventListener('keydown', (ev) => {
    if (ev.key !== 'ArrowRight' && ev.key !== 'ArrowLeft') return;
    ev.preventDefault();
    janela.scrollBy({ left: (ev.key === 'ArrowRight' ? 1 : -1) * passo(), behavior: REDUZIDO ? 'auto' : 'smooth' });
  });
  pontas();
  addEventListener('resize', pontas);

  // ---------- arrastar com o mouse ----------
  let pega = null;
  let arrastou = false;
  janela.addEventListener('pointerdown', (ev) => {
    if (ev.pointerType !== 'mouse' || ev.button !== 0) return;
    gsap.killTweensOf(janela);
    pega = { x: ev.clientX, rola: janela.scrollLeft, v: 0, ux: ev.clientX, t: performance.now(), id: ev.pointerId, preso: false };
    arrastou = false;
  });
  addEventListener('pointermove', (ev) => {
    if (!pega || ev.pointerId !== pega.id) return;
    const dx = ev.clientX - pega.x;
    if (!pega.preso) {
      if (Math.abs(dx) < 6) return;
      pega.preso = true;
      arrastou = true;
      janela.classList.add('is-pega');
      cartoes.forEach((c) => c.classList.remove('is-cheio'));
    }
    const agora = performance.now();
    pega.v = (ev.clientX - pega.ux) / Math.max(1, agora - pega.t);
    pega.ux = ev.clientX;
    pega.t = agora;
    janela.scrollLeft = pega.rola - dx;
  }, { passive: true });
  const solta = (ev) => {
    if (!pega || (ev.pointerId !== undefined && ev.pointerId !== pega.id)) return;
    const p = pega;
    pega = null;
    if (!p.preso) return;
    // embalo e assento no começo do cartão mais próximo
    const livre = prendeEntre(janela.scrollLeft - p.v * 320, 0, maximo());
    const destino = prendeEntre(Math.round(livre / passo()) * passo(), 0, maximo());
    gsap.to(janela, {
      scrollLeft: destino, duration: 0.8, ease: 'power3.out',
      onComplete: () => janela.classList.remove('is-pega'),
      onInterrupt: () => janela.classList.remove('is-pega'),
    });
  };
  addEventListener('pointerup', solta);
  addEventListener('pointercancel', solta);
  // um arrasto não vira clique
  janela.addEventListener('click', (ev) => { if (arrastou) { ev.preventDefault(); ev.stopPropagation(); arrastou = false; } }, true);
  janela.addEventListener('dragstart', (ev) => ev.preventDefault());

  // ---------- a cor que entra pelo ponto do cursor ----------
  const ponto = (c, ev) => {
    const r = c.getBoundingClientRect();
    c.style.setProperty('--x', `${(((ev.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
    c.style.setProperty('--y', `${(((ev.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
  };
  for (const c of cartoes) {
    c.addEventListener('pointerenter', (ev) => {
      if (ev.pointerType !== 'mouse' || pega?.preso || document.documentElement.classList.contains('is-scrolling')) return;
      ponto(c, ev);
      c.classList.add('is-cheio');
    });
    c.addEventListener('pointerleave', (ev) => {
      if (ev.pointerType !== 'mouse') return;
      ponto(c, ev);
      c.classList.remove('is-cheio');
    });
    // no toque: o cartão tocado enche (um por vez) e esvazia no toque seguinte
    c.addEventListener('pointerup', (ev) => {
      if (ev.pointerType === 'mouse') return;
      const cheio = c.classList.contains('is-cheio');
      cartoes.forEach((o) => o.classList.remove('is-cheio'));
      ponto(c, ev);
      if (!cheio) c.classList.add('is-cheio');
    });
  }

  // ---------- a chegada dos cartões, presa à rolagem ----------
  if (REDUZIDO) return;
  let ultimo = -1;
  gsap.ticker.add(() => {
    const topo = janela.getBoundingClientRect().top;
    const chega = +rampa(topo, innerHeight * 1.02, innerHeight * 0.5).toFixed(3);
    if (chega === ultimo) return;
    ultimo = chega;
    trilho.style.setProperty('--chega', chega);
  });
}

function prendeEntre(v, a, b) { return Math.min(b, Math.max(a, v)); }
