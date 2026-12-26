// O que todo módulo de movimento usa: o GSAP com o ScrollTrigger, as curvas da casa e as medidas da tela.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export const REDUZIDO = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const TOQUE = matchMedia('(hover: none)').matches;
export const prende = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const rampa = (v, a, b) => prende((v - a) / (b - a));
export const degrau = (v, a, b) => { const t = rampa(v, a, b); return t * t * (3 - 2 * t); };
// caminho de um arquivo do public/ (o site abre em qualquer pasta da hospedagem)
export const arquivo = (caminho) => `${import.meta.env.BASE_URL}${caminho}`;

export { gsap, ScrollTrigger };
