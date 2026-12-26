// O diretor da cena do hero. Lê quanto já se rolou com o palco preso (p, em telas) e decide:
//  - preso à rolagem: a moldura do vídeo vira pilha, a página escurece, a pilha gira devagar e apaga no fim;
//  - por tempo, em marcos: a pilha vai do centro para a direita e para a esquerda (e volta, rolando para cima),
//    as placas de cada momento acendem e o texto da vez entra.
// Um gesto forte que atravessa vários marcos só muda o alvo: os movimentos se emendam, nada pula.
// A pilha (Three.js) chega num arquivo à parte: até lá, e sem WebGL, quem aparece é a moldura com o vídeo.
import { gsap, REDUZIDO, prende, rampa, degrau } from './base.js';

const ABRE = 0.46; // telas até a moldura virar pilha
const ESCURECE = [0.05, 0.37]; // a página vai do branco ao preto
const TITULO = 0.045; // o título do hero sai aqui
// marcos em telas roladas; no celular os textos moram no pé da tela, então o último sai antes de o cartão da prova
// (que sobe pelo pé) chegar neles
const MARCOS = {
  largo: { centro: 0.42, produto: 1.36, engenharia: 2.64, fim: 3.66, some: [3.52, 4.18] },
  estreito: { centro: 0.42, produto: 1.22, engenharia: 2.16, fim: 3.02, some: [3.02, 3.72] },
};
const GIRO = 0.05; // radianos de giro lento por tela rolada

// o que acende em cada momento (veu: quanto o vídeo escurece para as linhas mandarem)
const LUZ = {
  centro: { mapa: 1, interface: 0, fluxo: 0, dados: 0.9, frente: 0.85, tras: 0.75, veu: 0.05 },
  produto: { mapa: 0.95, interface: 1, fluxo: 0.14, dados: 0.5, frente: 0.9, tras: 0.3, veu: 0.34 },
  engenharia: { mapa: 0.28, interface: 0.12, fluxo: 1, dados: 1, frente: 0.22, tras: 0.9, veu: 0.4 },
};

export function cena({ aoEscurecer } = {}) {
  const html = document.documentElement;
  const secao = document.querySelector('.cena');
  if (!secao) return null;
  const palco = secao.querySelector('.cena__palco');
  const titulo = secao.querySelector('.hero__titulo');
  const video = secao.querySelector('.hero__video');
  const textos = Object.fromEntries([...secao.querySelectorAll('.cena__texto')].map((el) => [el.dataset.fase, el]));

  // ---------- o vídeo: toca quando a cena está na tela ----------
  // só dá o play com o vídeo pronto para tocar: antes disso o navegador tira o pôster e não tem quadro para pôr
  let naTela = true;
  const toca = () => {
    if (video.readyState < 3) return;
    if (naTela && !document.hidden) video.play().catch(() => {}); else video.pause();
  };
  video.addEventListener('canplay', toca);
  new IntersectionObserver(([e]) => { naTela = e.isIntersecting; toca(); }).observe(secao);
  document.addEventListener('visibilitychange', toca);
  // no celular o navegador pode segurar o autoplay até o primeiro toque
  addEventListener('pointerdown', toca, { once: true, passive: true });
  toca();

  let fontes = false;
  let pilha = null;
  const api = {
    // o título do hero entra quando a fonte certa já está na tela
    soltaTitulo() { fontes = true; if (!pilha) titulo.classList.add('is-vez'); },
    tema() { pilha?.acento(getComputedStyle(html).getPropertyValue('--acento').trim()); },
  };

  const estatica = () => {
    html.classList.add('estatica');
    titulo.classList.add('is-vez');
  };
  if (REDUZIDO) { estatica(); return api; }

  import('../gl/pilha.js')
    .then(({ criarPilha, SELECIONAVEIS }) => {
      pilha = criarPilha({ canvas: secao.querySelector('.cena__gl'), video, palco, moldura: secao.querySelector('.hero__moldura') });
      if (!pilha) return estatica();
      monta(SELECIONAVEIS);
    })
    .catch(estatica);

  function monta(SELECIONAVEIS) {
    const { estado } = pilha;
    api.tema();
    pilha.fontes();

    // ---------- p: telas roladas com o palco preso ----------
    let pin = 4.3;
    const lePin = () => { pin = parseFloat(getComputedStyle(secao).getPropertyValue('--cena-pin')) || 4.3; };
    lePin();
    const progresso = () => prende(-secao.getBoundingClientRect().top / palco.clientHeight, 0, pin + 1);

    let fase = 'hero';
    let escuro = false;
    function entra(nova) {
      if (nova === fase) return;
      fase = nova;
      const lado = nova === 'produto' || nova === 'engenharia' ? 1 : 0;
      const vira = nova === 'engenharia' ? 1 : 0;
      gsap.to(estado, { lado, duration: 1.1, ease: 'power3.inOut', overwrite: 'auto' });
      gsap.to(estado, { vira, duration: 1.3, ease: 'power3.inOut', overwrite: 'auto' });
      gsap.to(estado.op, { ...(LUZ[nova] ?? LUZ.centro), duration: 0.9, ease: 'power2.out', overwrite: true });
      for (const [id, el] of Object.entries(textos)) el.classList.toggle('is-vez', id === nova);
    }

    function le() {
      const p = progresso();
      const M = MARCOS[pilha.estreito ? 'estreito' : 'largo'];
      estado.abre = rampa(p, 0, ABRE);
      estado.some = 1 - degrau(p, M.some[0], M.some[1]);
      estado.deriva = Math.max(0, p - ABRE) * GIRO;
      const e = degrau(p, ESCURECE[0], ESCURECE[1]);
      palco.style.setProperty('--escuro', e.toFixed(3));
      if (e > 0.5 !== escuro) { escuro = e > 0.5; aoEscurecer?.(escuro); }
      titulo.classList.toggle('is-vez', p < TITULO && fontes);
      entra(p < M.centro ? 'hero' : p < M.produto ? 'centro' : p < M.engenharia ? 'produto' : p < M.fim ? 'engenharia' : 'fim');
      return p;
    }

    // ---------- a pilha acompanha o cursor: mola com um nada de sobra ----------
    const olhar = { x: 0, y: 0, vx: 0, vy: 0, ax: 0, ay: 0 };
    if (matchMedia('(hover: hover)').matches) {
      addEventListener('pointermove', (ev) => {
        if (ev.pointerType !== 'mouse') return;
        olhar.ax = (ev.clientX / innerWidth - 0.5) * 0.11;
        olhar.ay = (ev.clientY / innerHeight - 0.5) * 0.07;
      }, { passive: true });
    }
    function mola(dt) {
      const k = 38, c = 9.5;
      olhar.vx += ((olhar.ax - olhar.x) * k - olhar.vx * c) * dt;
      olhar.vy += ((olhar.ay - olhar.y) * k - olhar.vy * c) * dt;
      olhar.x += olhar.vx * dt;
      olhar.y += olhar.vy * dt;
      estado.olhar.x = olhar.x;
      estado.olhar.y = olhar.y;
    }

    // ---------- quem desenha a interface: o cursor vai até uma peça e a seleciona ----------
    let iSel = 0;
    function seleciona() {
      iSel = (iSel + 1) % SELECIONAVEIS.length;
      const alvo = SELECIONAVEIS[iSel];
      const [x, y, l, a] = pilha.caixa(alvo);
      gsap.to(estado.cursor, {
        x: x + l * 0.5 - 0.03, y: y - a * 0.5 + 0.035, duration: 0.85, ease: 'power2.inOut',
        onComplete: () => { estado.vez = alvo; },
      });
    }
    let relogioSel = 0;

    // ---------- o laço ----------
    let noAr = false;
    let tempo = 0;
    // quadros do vídeo já apresentados: a pilha só troca de lugar com a moldura quando a textura tem imagem
    let quadros = 0;
    if (video.requestVideoFrameCallback) {
      const conta = () => { if (++quadros < 3) video.requestVideoFrameCallback(conta); };
      video.requestVideoFrameCallback(conta);
    } else {
      video.addEventListener('timeupdate', () => { quadros++; });
    }
    function quadro(_, deltaMs) {
      const dt = Math.min(0.05, deltaMs / 1000);
      tempo += dt;
      const p = le();
      if (!naTela || p > pin + 0.6 || document.hidden) return;
      mola(dt);
      if (fase === 'produto') {
        relogioSel += dt;
        if (relogioSel > 1.75) { relogioSel = 0; seleciona(); }
      }
      if (video.readyState < 2) return;
      pilha.desenha(dt, tempo);
      if (!noAr && quadros >= 2) { noAr = true; html.classList.add('gl-no-ar'); }
    }
    gsap.ticker.add(quadro);

    addEventListener('resize', () => { lePin(); pilha.mede(); });
    new ResizeObserver(() => pilha.mede()).observe(palco);
  }

  return api;
}
