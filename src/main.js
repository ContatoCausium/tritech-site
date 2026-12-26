// Bilda: monta a rolagem, a cena do hero e as seções.
import { ScrollTrigger } from './motion/base.js';
import { criarRolagem } from './motion/rolagem.js';
import { sbar } from './motion/sbar.js';
import { barra } from './motion/barra.js';
import { cena } from './motion/cena.js';
import { paineis } from './motion/paineis.js';
import { revela } from './motion/revela.js';
import { prova } from './motion/prova.js';
import { setores } from './motion/setores.js';
import { casos } from './motion/casos.js';
import { portfolio } from './motion/portfolio.js';
import { camadas } from './motion/camadas.js';
import { fecho } from './motion/fecho.js';
import { ancoras } from './motion/ancoras.js';
import { toque } from './motion/toque.js';
import './motion/rolando.js';

const html = document.documentElement;
window.__bildaViva = true;

// --vh: a altura da janela em px, fixa enquanto a barra do navegador do celular sobe e desce
let altura = 0, largura = 0;
function medeTela() {
  if (innerWidth === largura && Math.abs(innerHeight - altura) < 120 && altura) return;
  altura = innerHeight;
  largura = innerWidth;
  html.style.setProperty('--vh', `${altura}px`);
}
medeTela();
addEventListener('resize', () => {
  medeTela();
  clearTimeout(medeTela.t);
  medeTela.t = setTimeout(() => ScrollTrigger.refresh(true), 80);
});

// sem transição no primeiro quadro (a trava sai depois de dois quadros)
requestAnimationFrame(() => requestAnimationFrame(() => html.classList.add('assentou')));

const lenis = criarRolagem();
sbar(lenis);
const topo = barra();
const palco = cena({ aoEscurecer: (v) => topo?.escurece(v) });
paineis();
prova();
setores();
casos();
portfolio();
camadas();
fecho();
revela();
toque();
ancoras(lenis, () => topo?.fechaTudo());

// o título do hero entra com a fonte certa na tela, e só depois de a trava do primeiro quadro sair (senão ele
// apareceria pronto, sem subir)
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const assentou = new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 60))));
Promise.all([Promise.race([document.fonts.ready, espera(1800)]), assentou]).then(() => palco?.soltaTitulo());
