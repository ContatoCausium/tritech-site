// Fecho: as quatro placas da pilha desenhadas em linha num canvas 2D. Chegam afastadas e vão se juntando com a
// rolagem até virar uma peça só; quando encaixam, o ponto do canto acende ("no ar"). O conjunto balança devagar
// por tempo. Desenha só com a seção na tela.
import { gsap, rampa, REDUZIDO } from './base.js';

const LARG = 0.8, ALT = 0.5; // meia largura e meia altura da placa
const suave = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// ---------- formas, em coordenadas da placa ----------
function retangulo(x, y, l, a, r, n = 5) {
  const pts = [];
  const canto = (cx, cy, a0) => { for (let i = 0; i <= n; i++) { const t = a0 + (i / n) * (Math.PI / 2); pts.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]); } };
  canto(x + l - r, y + a - r, 0);
  canto(x + r, y + a - r, Math.PI / 2);
  canto(x + r, y + r, Math.PI);
  canto(x + l - r, y + r, Math.PI * 1.5);
  pts.push(pts[0]);
  return pts;
}
const linha = (x1, y1, x2, y2) => [[x1, y1], [x2, y2]];
function curva(p0, c1, c2, p1, n = 22) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, u = 1 - t;
    return [u * u * u * p0[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p1[0], u * u * u * p0[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p1[1]];
  });
}
function circulo(x, y, r, n = 20) { return Array.from({ length: n + 1 }, (_, i) => [x + Math.cos((i / n) * 6.2832) * r, y + Math.sin((i / n) * 6.2832) * r]); }
// mancha fechada: um círculo com o raio ondulando (os contornos do mapa)
function mancha(x, y, r, a, b, fase, n = 40) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = (i / n) * 6.2832;
    const k = r * (1 + a * Math.sin(2 * t + fase) + b * Math.sin(3 * t + fase * 1.7));
    return [x + Math.cos(t) * k * 1.25, y + Math.sin(t) * k];
  });
}

const MOLDURA = retangulo(-LARG, -ALT, LARG * 2, ALT * 2, 0.085, 6);
const PLACAS = [
  // interface
  [linha(-LARG, 0.33, LARG, 0.33), linha(-0.5, -ALT, -0.5, 0.33), retangulo(-0.4, 0.0, 0.52, 0.24, 0.035, 3), retangulo(0.18, 0.0, 0.52, 0.24, 0.035, 3),
    linha(-0.4, -0.14, 0.7, -0.14), linha(-0.4, -0.25, 0.7, -0.25), linha(-0.4, -0.36, 0.34, -0.36), retangulo(0.5, 0.375, 0.2, 0.075, 0.03, 3),
    linha(-0.72, 0.2, -0.58, 0.2), linha(-0.72, 0.1, -0.58, 0.1), linha(-0.72, 0.0, -0.62, 0.0)],
  // mapa
  [mancha(-0.34, 0.1, 0.2, 0.2, 0.12, 0.4), mancha(-0.34, 0.1, 0.11, 0.16, 0.1, 1.1), mancha(0.3, -0.12, 0.23, 0.16, 0.14, 2.2), mancha(0.3, -0.12, 0.13, 0.2, 0.1, 2.9),
    mancha(0.36, 0.27, 0.09, 0.14, 0.1, 4.0), mancha(-0.1, -0.3, 0.08, 0.18, 0.08, 5.1)],
  // fluxo
  [circulo(-0.58, 0.26, 0.05), circulo(-0.58, 0, 0.05), circulo(-0.58, -0.26, 0.05), retangulo(-0.07, -0.07, 0.14, 0.14, 0.03, 3), circulo(0.58, 0.18, 0.05), circulo(0.58, -0.18, 0.05),
    curva([-0.53, 0.26], [-0.25, 0.26], [-0.35, 0.02], [-0.07, 0.02]), linha(-0.53, 0, -0.07, 0), curva([-0.53, -0.26], [-0.25, -0.26], [-0.35, -0.02], [-0.07, -0.02]),
    curva([0.07, 0.02], [0.3, 0.02], [0.28, 0.18], [0.53, 0.18]), curva([0.07, -0.02], [0.3, -0.02], [0.28, -0.18], [0.53, -0.18])],
  // dados
  [linha(-LARG, 0.3, LARG, 0.3), linha(-LARG, 0.1, LARG, 0.1), linha(-LARG, -0.1, LARG, -0.1), linha(-LARG, -0.3, LARG, -0.3), linha(-0.38, -ALT, -0.38, ALT), linha(0.14, -ALT, 0.14, ALT),
    retangulo(0.24, 0.16, 0.34, 0.08, 0.025, 2), retangulo(0.24, -0.04, 0.2, 0.08, 0.025, 2), retangulo(0.24, -0.24, 0.44, 0.08, 0.025, 2), retangulo(0.24, -0.44, 0.28, 0.08, 0.025, 2)],
];
const LIGAS = [[-0.62, 0.38], [0.66, 0.36], [-0.66, -0.38], [0.6, -0.4], [0.04, 0.04]];
const PONTO = [0.67, 0.415];

export function fecho() {
  const secao = document.querySelector('.fecho');
  const tela = secao?.querySelector('.fecho__desenho');
  if (!tela) return;
  const c = tela.getContext('2d');
  let L = 0, A = 0, dpr = 1, tinta = '#0b0b0c';
  function mede() {
    const r = tela.getBoundingClientRect();
    dpr = Math.min(devicePixelRatio || 1, 2);
    L = r.width;
    A = r.height;
    tela.width = Math.max(1, Math.round(L * dpr));
    tela.height = Math.max(1, Math.round(A * dpr));
    tinta = getComputedStyle(secao).color || tinta;
    sujo = true;
  }

  let sujo = true;
  let naTela = false;
  let tempo = 0;
  let qAntes = -1;
  const P = { yaw: 0, pitch: 0, cy: 0, sy: 0, cp: 0, sp: 0, esc: 1, cx: 0, cyTela: 0 };
  function projeta(x, y, z) {
    const x1 = x * P.cy + z * P.sy;
    const z1 = -x * P.sy + z * P.cy;
    const y2 = y * P.cp - z1 * P.sp;
    const z2 = y * P.sp + z1 * P.cp;
    const s = 5 / (5 - z2);
    return [P.cx + x1 * s * P.esc, P.cyTela - y2 * s * P.esc];
  }
  function traca(pts, z) {
    c.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const [X, Y] = projeta(pts[i][0], pts[i][1], z);
      if (i) c.lineTo(X, Y); else c.moveTo(X, Y);
    }
  }

  function desenha(q) {
    const e = suave(q);
    const d = 0.66 * (1 - e) + 0.045; // distância entre placas vizinhas
    P.yaw = -0.66 + 0.2 * e + Math.sin(tempo * 0.45) * 0.07;
    P.pitch = 0.5 - 0.14 * e + Math.sin(tempo * 0.33 + 1) * 0.03;
    P.cy = Math.cos(P.yaw); P.sy = Math.sin(P.yaw); P.cp = Math.cos(P.pitch); P.sp = Math.sin(P.pitch);
    P.esc = Math.min(L / 2.3, A / 1.75);
    P.cx = L * 0.54;
    P.cyTela = A * 0.5;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, L, A);
    c.strokeStyle = tinta;
    c.fillStyle = tinta;
    c.lineJoin = 'round';
    c.lineCap = 'round';
    const zDe = (k) => (1.5 - k) * d;

    // pontilhados entre a placa do fundo e a da frente: somem quando a pilha fecha
    if (e < 0.97) {
      c.globalAlpha = 0.7 * (1 - e);
      c.lineWidth = 1.2;
      c.setLineDash([1.5, 5]);
      for (const [x, y] of LIGAS) {
        c.beginPath();
        c.moveTo(...projeta(x, y, zDe(3)));
        c.lineTo(...projeta(x, y, zDe(0)));
        c.stroke();
      }
      c.setLineDash([]);
    }
    // de trás para a frente; as de trás um pouco mais leves
    for (let k = 3; k >= 0; k--) {
      const z = zDe(k);
      c.globalAlpha = 1;
      c.lineWidth = 1.5;
      traca(MOLDURA, z);
      c.stroke();
      c.globalAlpha = 0.5 + 0.5 * (1 - k / 3) + 0.0;
      c.lineWidth = 1.2;
      for (const forma of PLACAS[k]) { traca(forma, z); c.stroke(); }
    }
    // o ponto do canto: aceso quando as placas encaixam, com um anel que respira
    const aceso = rampa(e, 0.86, 1);
    const z0 = zDe(0);
    const [px, py] = projeta(PONTO[0], PONTO[1], z0);
    c.globalAlpha = 1;
    c.lineWidth = 1.3;
    c.beginPath();
    c.arc(px, py, 5.5, 0, 6.2832);
    c.stroke();
    if (aceso > 0) {
      c.globalAlpha = aceso;
      c.beginPath();
      c.arc(px, py, 3.2, 0, 6.2832);
      c.fill();
      const pulso = (tempo * 0.7) % 1;
      c.globalAlpha = aceso * (1 - pulso) * 0.7;
      c.beginPath();
      c.arc(px, py, 5.5 + pulso * 13, 0, 6.2832);
      c.stroke();
    }
    c.globalAlpha = 1;
  }

  new IntersectionObserver(([en]) => { naTela = en.isIntersecting; }).observe(secao);
  new ResizeObserver(mede).observe(tela);
  mede();
  gsap.ticker.add((_, dms) => {
    if (!naTela || document.hidden) return;
    const q = REDUZIDO ? 1 : rampa(secao.getBoundingClientRect().top, innerHeight * 0.92, innerHeight * 0.1);
    if (!REDUZIDO) tempo += Math.min(0.05, dms / 1000);
    else if (!sujo && q === qAntes) return;
    qAntes = q;
    sujo = false;
    desenha(q);
  });
}
