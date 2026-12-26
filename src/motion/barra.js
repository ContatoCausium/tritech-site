// A barra do topo: some ao rolar para baixo e volta ao rolar para cima; a cor acompanha a seção que passa por trás
// (data-fundo); os menus grandes abrem no hover, no clique e pelo teclado; no celular, a folha de links.
import { arquivo } from './base.js';
import { trava, solta, posicao } from './rolagem.js';

// seção → [fundo da barra, tom do texto]
const FUNDOS = {
  tinta: ['var(--tinta)', 'escuro'],
  nevoa: ['var(--nevoa)', 'claro'],
  papel: ['var(--papel)', 'claro'],
  fecho: ['var(--fecho)', 'claro'],
};

export function barra() {
  const el = document.querySelector('[data-barra]');
  if (!el) return null;
  const areas = [...document.querySelectorAll('[data-fundo]')];
  let cenaEscura = false;

  // ---------- cor ----------
  let fundoAtual = '';
  function pinta() {
    const y = el.offsetHeight / 2;
    let vez = null;
    // a última seção que cobre o meio da barra manda (as de baixo sobem por cima das de cima)
    for (const a of areas) {
      const r = a.getBoundingClientRect();
      if (r.top <= y && r.bottom > y) vez = a;
    }
    const nome = vez?.dataset.fundo ?? 'cena';
    const [fundo, tom] = nome === 'cena' ? ['transparent', cenaEscura ? 'escuro' : 'claro'] : FUNDOS[nome] ?? FUNDOS.papel;
    const chave = `${fundo}|${tom}`;
    if (chave === fundoAtual) return;
    fundoAtual = chave;
    el.style.setProperty('--barra-fundo', fundo);
    el.dataset.tom = tom;
  }

  // ---------- some e volta ----------
  let antes = posicao();
  let abertoEm = 0;
  function rola() {
    const y = posicao();
    const d = y - antes;
    antes = y;
    pinta();
    if (aberto && Math.abs(y - abertoEm) > 48) fecha();
    if (el.classList.contains('is-folha') || aberto || el.contains(document.activeElement)) return;
    if (y < 70) el.classList.remove('is-fora');
    else if (d > 3) el.classList.add('is-fora');
    else if (d < -3) el.classList.remove('is-fora');
  }
  addEventListener('scroll', rola, { passive: true });
  addEventListener('resize', pinta);
  // pelo teclado, a barra volta
  el.addEventListener('focusin', () => el.classList.remove('is-fora'));

  // ---------- menus grandes ----------
  const gatilhos = [...el.querySelectorAll('[data-menu]')];
  const paineis = Object.fromEntries([...el.querySelectorAll('[data-menu-painel]')].map((p) => [p.dataset.menuPainel, p]));
  let aberto = null;
  let relogio = 0;
  for (const p of Object.values(paineis)) {
    p.inert = true;
    const itens = [...p.querySelectorAll('.menu__item')];
    const moldura = p.querySelector('.menu__foto');
    itens.forEach((it, i) => it.style.setProperty('--i', i));
    const fotos = new Map();
    const mostra = (it) => {
      const nome = it.dataset.foto;
      if (!fotos.has(nome)) {
        const img = new Image();
        img.alt = '';
        img.decoding = 'async';
        img.src = arquivo(`img/menu/${nome}.webp`);
        moldura.append(img);
        fotos.set(nome, img);
        void img.offsetWidth;
      }
      for (const [n, img] of fotos) img.classList.toggle('is-vez', n === nome);
      itens.forEach((o) => o.classList.toggle('is-vez', o === it));
    };
    p._prepara = () => { if (!fotos.size) mostra(itens[0]); itens.forEach((o) => o.classList.remove('is-vez')); };
    for (const it of itens) {
      it.addEventListener('pointerenter', (ev) => { if (ev.pointerType === 'mouse') mostra(it); });
      it.addEventListener('focus', () => mostra(it));
      it.addEventListener('click', () => fecha());
    }
    p.addEventListener('pointerleave', (ev) => { if (ev.pointerType === 'mouse') itens.forEach((o) => o.classList.remove('is-vez')); });
  }
  function abre(id) {
    clearTimeout(relogio);
    if (aberto === id) return;
    if (aberto) fecha(true);
    const p = paineis[id];
    if (!p) return;
    aberto = id;
    abertoEm = posicao();
    p.hidden = false;
    p.inert = false;
    p._prepara();
    p.classList.add('is-aberto');
    el.classList.add('is-aberta');
    el.classList.remove('is-fora');
    gatilhos.forEach((g) => g.setAttribute('aria-expanded', String(g.dataset.menu === id)));
  }
  function fecha(troca = false) {
    clearTimeout(relogio);
    if (!aberto) return;
    const p = paineis[aberto];
    p.classList.remove('is-aberto');
    p.inert = true;
    aberto = null;
    gatilhos.forEach((g) => g.setAttribute('aria-expanded', 'false'));
    if (!troca) el.classList.remove('is-aberta');
  }
  const agenda = () => { clearTimeout(relogio); relogio = setTimeout(() => fecha(), 170); };
  for (const g of gatilhos) {
    g.addEventListener('pointerenter', (ev) => { if (ev.pointerType === 'mouse') abre(g.dataset.menu); });
    g.addEventListener('pointerleave', (ev) => { if (ev.pointerType === 'mouse') agenda(); });
    g.addEventListener('click', () => (aberto === g.dataset.menu ? fecha() : abre(g.dataset.menu)));
  }
  for (const p of Object.values(paineis)) {
    p.addEventListener('pointerenter', () => clearTimeout(relogio));
    p.addEventListener('pointerleave', (ev) => { if (ev.pointerType === 'mouse') agenda(); });
  }
  // os outros links da barra fecham o menu quando o cursor passa por eles
  el.querySelectorAll('.barra__nav a.barra__link, .barra__acoes a').forEach((a) => a.addEventListener('pointerenter', (ev) => { if (ev.pointerType === 'mouse' && aberto) agenda(); }));
  addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape') return;
    if (aberto) {
      const g = gatilhos.find((x) => x.dataset.menu === aberto);
      fecha();
      g?.focus();
    }
    if (el.classList.contains('is-folha')) folha(false);
  });
  document.addEventListener('pointerdown', (ev) => { if (aberto && !el.contains(ev.target)) fecha(); });
  el.addEventListener('focusout', (ev) => { if (aberto && !el.contains(ev.relatedTarget)) fecha(); });

  // ---------- celular: a folha ----------
  const hamb = el.querySelector('.barra__hamb');
  const papel = document.querySelector('.folha');
  if (papel) {
    papel.inert = true;
    [...papel.querySelectorAll('.folha__link')].forEach((a, i) => a.style.setProperty('--i', i));
  }
  function folha(abrir) {
    if (!papel) return;
    papel.hidden = false;
    papel.inert = !abrir;
    papel.classList.toggle('is-aberta', abrir);
    el.classList.toggle('is-folha', abrir);
    hamb.setAttribute('aria-expanded', String(abrir));
    hamb.setAttribute('aria-label', abrir ? 'Fechar o menu' : 'Abrir o menu');
    if (abrir) { trava(); el.classList.remove('is-fora'); } else solta();
  }
  hamb?.addEventListener('click', () => folha(!el.classList.contains('is-folha')));
  addEventListener('resize', () => { if (innerWidth > 900 && el.classList.contains('is-folha')) folha(false); });

  pinta();
  return {
    escurece(v) { cenaEscura = v; fundoAtual = ''; pinta(); },
    fechaTudo() { fecha(); if (el.classList.contains('is-folha')) folha(false); },
  };
}
