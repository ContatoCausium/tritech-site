// Prova: a frase acende linha a linha numa varredura contínua presa à rolagem; a foto em pé troca deslizando em
// três marcos (por tempo); a alça de seleção acompanha a tela do aparelho de cada foto.
import { gsap, prende, rampa, REDUZIDO } from './base.js';
import { ALCAS } from '../config.js';

const VARRE = [-0.16, 0.5]; // trecho da cena (em telas presas) em que a frase inteira acende
const MARCOS = [0.2, 0.56]; // onde a foto troca

export function prova() {
  const secao = document.querySelector('.prova');
  if (!secao || REDUZIDO) return;
  const palco = secao.querySelector('.prova__palco');
  const frase = secao.querySelector('[data-varre]');
  const janela = secao.querySelector('.prova__janela');
  const fotos = [...secao.querySelectorAll('.prova__fotos img')];
  const alca = secao.querySelector('.prova__alca');
  const texto = frase.textContent.trim();
  let linhas = [];

  // parte a frase nas linhas em que ela quebrou de verdade (cada linha vira um .vl com a própria varredura)
  function parte() {
    frase.innerHTML = texto.split(/\s+/).map((p) => `<span>${p}</span>`).join(' ');
    const grupos = [];
    let topo = null;
    for (const s of frase.children) {
      if (topo === null || Math.abs(s.offsetTop - topo) > 4) { grupos.push([]); topo = s.offsetTop; }
      grupos.at(-1).push(s.textContent);
    }
    frase.innerHTML = grupos.map((g) => `<span class="vl">${g.join(' ')}</span>`).join('');
    frase.setAttribute('aria-label', texto);
    linhas = [...frase.children];
    le(true);
  }

  let pin = 1.5;
  let foto = -1;
  function mostra(i) {
    if (i === foto) return;
    foto = i;
    fotos.forEach((img, k) => {
      img.classList.toggle('is-vez', k === i);
      img.classList.toggle('is-antes', k < i);
    });
    const c = ALCAS[i] ?? ALCAS[0];
    alca.style.setProperty('--x', `${c.x}%`);
    alca.style.setProperty('--y', `${c.y}%`);
    alca.style.setProperty('--l', `${c.l}%`);
    alca.style.setProperty('--a', `${c.a}%`);
  }

  let ultimo = NaN;
  function le(forca) {
    const r = secao.getBoundingClientRect();
    if (!forca && r.top === ultimo) return;
    ultimo = r.top;
    const A = palco.clientHeight;
    const q = -r.top / A; // telas roladas com o palco preso (negativo enquanto ele ainda sobe)
    const v = rampa(q, VARRE[0], VARRE[1]) * (linhas.length + 0.35);
    linhas.forEach((l, i) => l.style.setProperty('--v', prende(v - i).toFixed(3)));
    janela.style.setProperty('--atraso', (prende(-q) * 110).toFixed(1));
    mostra(q < MARCOS[0] ? 0 : q < MARCOS[1] ? 1 : 2);
  }

  const lePin = () => { pin = parseFloat(getComputedStyle(secao).getPropertyValue('--prova-pin')) || pin; };
  lePin();
  parte();
  document.fonts.ready.then(parte);
  let larg = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== larg) { larg = innerWidth; lePin(); parte(); } });
  gsap.ticker.add(() => le(false));
}
