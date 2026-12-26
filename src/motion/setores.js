// Setores: o disco de miniaturas. As fotos moram na borda de um disco com o centro abaixo da tela; só o arco de
// cima aparece. A cada troca o disco gira um passo e a foto do alto (maior) é o setor da palavra do título.
// Dá para arrastar o disco de lado (com embalo) e clicar numa foto para trazê-la ao alto. O giro nunca para: nem com
// o cursor em cima, nem depois de um clique (só espera o dedo soltar, e a troca seguinte vem no tempo de sempre).
import { gsap, rampa, arquivo, REDUZIDO } from './base.js';
import { SETORES } from '../config.js';

const VOLTAS = 3; // quantas vezes a lista de setores se repete em volta do disco
const PASSO = 360 / (SETORES.length * VOLTAS); // graus entre duas fotos
const ESPERA = 2.5; // segundos entre uma troca e a seguinte
const FAIXA = 14; // graus em que a foto apaga antes de sumir (ela some antes de o pé da seção cortá-la)

export function setores() {
  const secao = document.querySelector('.setores');
  const disco = secao?.querySelector('[data-disco]');
  if (!disco) return;
  const roda = disco.querySelector('.disco__roda');
  const troca = secao.querySelector('.troca');
  const n = SETORES.length * VOLTAS;

  const itens = Array.from({ length: n }, (_, i) => {
    const s = SETORES[i % SETORES.length];
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'disco__item';
    b.tabIndex = -1;
    b.innerHTML = `<img src="${arquivo(`img/setores/${s.id}.webp`)}" width="400" height="400" alt="" loading="lazy" decoding="async" draggable="false">`;
    roda.append(b);
    return b;
  });

  // ---------- a palavra do título ----------
  let palavra = troca.querySelector('.troca__palavra');
  let indice = 0;
  const largura = (el) => el.getBoundingClientRect().width;
  const ajusta = () => { troca.style.width = `${Math.ceil(largura(palavra)) + 2}px`; };
  function poePalavra(i) {
    if (i === indice) return;
    indice = i;
    const nova = document.createElement('span');
    nova.className = 'troca__palavra';
    nova.textContent = SETORES[i].nome;
    troca.append(nova);
    const velha = palavra;
    palavra = nova;
    void nova.offsetWidth;
    velha.classList.remove('is-vez');
    velha.classList.add('is-saiu');
    nova.classList.add('is-vez');
    ajusta();
    setTimeout(() => velha.remove(), 650);
  }
  document.fonts.ready.then(ajusta);
  ajusta();

  // ---------- o disco ----------
  const estado = { giro: 0, entra: REDUZIDO ? 1 : 0 };
  let raio = 800;
  // o raio em px é a distância do alto do arco ao centro do disco (o CSS resolve o clamp). ARCO é o ângulo em que a
  // foto encostaria no pé da seção: ela termina de apagar ali, e nenhuma aparece cortada
  let ARCO = 50;
  let SOME = ARCO - FAIXA;
  const copia = secao.querySelector('.setores__topo');
  const medeRaio = () => {
    // o arco fica a um vão fixo da cópia da seção, qualquer que seja a altura da tela e o tamanho do título
    if (copia) secao.style.setProperty('--copia', `${copia.offsetHeight - parseFloat(getComputedStyle(copia).paddingTop)}px`);
    raio = roda.offsetTop || raio;
    const lado = itens[0].offsetWidth || 100;
    const folga = secao.offsetHeight - disco.offsetTop - lado * 0.5;
    ARCO = Math.min(58, (Math.acos(Math.min(1, Math.max(-1, 1 - folga / raio))) * 180) / Math.PI);
    SOME = ARCO - FAIXA;
    desenha();
  };
  function desenha() {
    for (let i = 0; i < n; i++) {
      let t = (i * PASSO + estado.giro) % 360;
      if (t > 180) t -= 360;
      if (t < -180) t += 360;
      const el = itens[i];
      if (Math.abs(t) > ARCO) { if (el.style.visibility !== 'hidden') el.style.visibility = 'hidden'; continue; }
      const perto = Math.exp(-((t / 6.6) ** 2)); // 1 no alto do arco
      const escala = 1 + 0.62 * perto;
      // na entrada, as fotos sobem de baixo, as de fora mais atrasadas
      const desce = (1 - estado.entra) * (70 + Math.abs(t) * 5);
      el.style.visibility = '';
      el.style.opacity = (1 - Math.min(1, Math.max(0, (Math.abs(t) - SOME) / (ARCO - SOME))) ** 1.5).toFixed(3);
      el.style.zIndex = String(Math.round(100 - Math.abs(t)));
      el.style.transform = `rotate(${t.toFixed(3)}deg) translateY(${(-raio + desce).toFixed(1)}px) rotate(${(-t * 0.42).toFixed(3)}deg) scale(${escala.toFixed(4)})`;
    }
    const noAlto = ((Math.round(-estado.giro / PASSO) % SETORES.length) + SETORES.length) % SETORES.length;
    poePalavra(noAlto);
  }

  let alvo = 0;
  function vaiPara(g, dur = 0.95, curva = 'power3.inOut') {
    alvo = g;
    gsap.to(estado, { giro: g, duration: dur, ease: curva, overwrite: 'auto', onUpdate: desenha });
  }
  const proximo = () => vaiPara(Math.round(alvo / PASSO) * PASSO - PASSO);

  // gira sozinho enquanto a seção está na tela; só espera enquanto o ponteiro está apertado no disco
  let naTela = false;
  let relogio = 0;
  let pega = null;
  new IntersectionObserver(([e]) => { naTela = e.isIntersecting; }, { threshold: 0.35 }).observe(secao);
  gsap.ticker.add((_, d) => {
    const dt = Math.min(0.05, d / 1000);
    if (!REDUZIDO) {
      // a entrada das fotos acompanha a subida do painel (presa à rolagem)
      const e = rampa(secao.getBoundingClientRect().top, innerHeight * 0.82, innerHeight * 0.16);
      if (e !== estado.entra) { estado.entra = e; desenha(); }
    }
    if (!naTela || REDUZIDO || document.hidden || pega) return;
    relogio += dt;
    if (relogio >= ESPERA) { relogio = 0; proximo(); }
  });

  // ---------- arrastar e clicar ----------
  disco.addEventListener('pointerdown', (ev) => {
    if (ev.button !== undefined && ev.button !== 0) return;
    const item = ev.target.closest('.disco__item');
    pega = { x: ev.clientX, y: ev.clientY, giro: estado.giro, andou: 0, v: 0, t: performance.now(), ux: ev.clientX, item, id: ev.pointerId, preso: false };
    gsap.killTweensOf(estado);
  });
  addEventListener('pointermove', (ev) => {
    if (!pega || ev.pointerId !== pega.id) return;
    const dx = ev.clientX - pega.x;
    const dy = ev.clientY - pega.y;
    if (!pega.preso) {
      // só vira arrasto quando o gesto é mais de lado que de pé (no toque, o de pé rola a página)
      if (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(dy)) return;
      pega.preso = true;
      disco.classList.add('is-pega');
      try { disco.setPointerCapture(ev.pointerId); } catch {}
    }
    const agora = performance.now();
    const dt = Math.max(1, agora - pega.t);
    pega.v = (ev.clientX - pega.ux) / dt; // px por ms
    pega.ux = ev.clientX;
    pega.t = agora;
    pega.andou = dx;
    // a foto anda junto com o dedo: o arco percorrido é o deslocamento
    estado.giro = pega.giro + (dx / raio) * (180 / Math.PI);
    desenha();
  }, { passive: true });
  const solta = (ev) => {
    if (!pega || (ev.pointerId !== undefined && ev.pointerId !== pega.id)) return;
    const p = pega;
    pega = null;
    disco.classList.remove('is-pega');
    relogio = 0;
    if (!p.preso) {
      // clique: a foto vem para o alto do arco pelo caminho mais curto
      if (p.item && ev.type === 'pointerup') {
        let t = (itens.indexOf(p.item) * PASSO + estado.giro) % 360;
        if (t > 180) t -= 360;
        if (t < -180) t += 360;
        vaiPara(estado.giro - t, 0.9);
      } else vaiPara(Math.round(estado.giro / PASSO) * PASSO, 0.5, 'power2.out');
      return;
    }
    // embalo: segue na velocidade do gesto e assenta na foto mais próxima
    const embalo = ((p.v * 260) / raio) * (180 / Math.PI);
    const destino = Math.round((estado.giro + embalo) / PASSO) * PASSO;
    vaiPara(destino, Math.min(1.5, 0.55 + Math.abs(destino - estado.giro) / 60), 'power3.out');
  };
  addEventListener('pointerup', solta);
  addEventListener('pointercancel', solta);
  // se o ponteiro some sem soltar (a janela perdeu o foco no meio do gesto), o disco volta a girar
  addEventListener('blur', () => { if (pega) solta({ type: 'pointercancel' }); });

  addEventListener('resize', medeRaio);
  document.fonts.ready.then(medeRaio);
  medeRaio();
}
