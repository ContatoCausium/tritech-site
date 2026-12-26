// Portfólio: as filas de artes e de pranchas andam pelas setas (e pela rolagem nativa de lado), e o clique numa
// arte abre a versão grande, com anterior/próxima dentro da mesma fila.
import { REDUZIDO } from './base.js';

export function portfolio() {
  const filas = [...document.querySelectorAll('[data-galeria]')];
  if (!filas.length) return;

  for (const fila of filas) {
    const trilho = fila.querySelector('[data-trilho-pf]');
    const setas = [...fila.querySelectorAll('[data-anda]')];
    if (!trilho) continue;
    const passo = () => (trilho.firstElementChild?.getBoundingClientRect().width ?? 280) + 14;
    const pontas = () => {
      const x = trilho.scrollLeft, max = trilho.scrollWidth - trilho.clientWidth;
      setas.forEach((s) => { s.disabled = +s.dataset.anda < 0 ? x < 4 : x > max - 4; });
    };
    const anda = (d) => trilho.scrollBy({ left: d * passo() * 2, behavior: REDUZIDO ? 'auto' : 'smooth' });
    setas.forEach((s) => s.addEventListener('click', () => anda(+s.dataset.anda)));
    trilho.addEventListener('scroll', pontas, { passive: true });
    trilho.addEventListener('keydown', (ev) => {
      if (ev.key !== 'ArrowRight' && ev.key !== 'ArrowLeft') return;
      ev.preventDefault();
      anda(ev.key === 'ArrowRight' ? 0.5 : -0.5);
    });
    addEventListener('resize', pontas);
    pontas();
  }

  // ---------- arte ampliada ----------
  const caixa = document.createElement('div');
  caixa.className = 'amplia';
  caixa.setAttribute('role', 'dialog');
  caixa.setAttribute('aria-modal', 'true');
  caixa.setAttribute('aria-label', 'Arte ampliada');
  caixa.setAttribute('data-lenis-prevent', '');
  caixa.innerHTML = `<p class="amplia__legenda"></p>
    <button class="amplia__fecha" type="button" aria-label="Fechar">×</button>
    <button class="amplia__passo" type="button" data-passo="-1" aria-label="Anterior"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M8 2L4 6l4 4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
    <button class="amplia__passo" type="button" data-passo="1" aria-label="Próxima"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M4 2l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
    <img class="amplia__img" alt="">`;
  document.body.appendChild(caixa);
  const img = caixa.querySelector('.amplia__img');
  const legenda = caixa.querySelector('.amplia__legenda');
  let lista = [], vez = 0, voltaPara = null;

  function mostra() {
    const alvo = lista[vez].querySelector('img');
    img.src = alvo.currentSrc || alvo.src;
    img.alt = alvo.alt;
    legenda.textContent = `${vez + 1} / ${lista.length} · ${alvo.alt}`;
  }
  function abre(botao) {
    lista = [...botao.closest('[data-galeria]').querySelectorAll('[data-amplia]')];
    vez = lista.indexOf(botao);
    voltaPara = botao;
    mostra();
    caixa.classList.add('is-aberta');
    caixa.querySelector('.amplia__fecha').focus({ preventScroll: true });
  }
  function fecha() {
    if (!caixa.classList.contains('is-aberta')) return;
    caixa.classList.remove('is-aberta');
    voltaPara?.focus({ preventScroll: true });
  }
  function passo(d) { vez = (vez + d + lista.length) % lista.length; mostra(); }

  document.addEventListener('click', (ev) => {
    const botao = ev.target.closest('[data-amplia]');
    if (botao) { abre(botao); return; }
    if (!caixa.classList.contains('is-aberta')) return;
    const p = ev.target.closest('[data-passo]');
    if (p) passo(+p.dataset.passo);
    else if (ev.target !== img) fecha();
  });
  addEventListener('keydown', (ev) => {
    if (!caixa.classList.contains('is-aberta')) return;
    if (ev.key === 'Escape') fecha();
    else if (ev.key === 'ArrowRight') passo(1);
    else if (ev.key === 'ArrowLeft') passo(-1);
  });
}
