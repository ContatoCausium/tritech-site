// Rolagem suave: o Lenis no relógio do GSAP, com o ScrollTrigger lendo a mesma posição. Sem Lenis com movimento
// reduzido. Teto na roda: o alvo nunca fica mais que FOLGA telas à frente de onde a página está (uns dois ecrãs por
// segundo), para um gesto forte não atravessar a cena da pilha de uma vez. A página nunca para sozinha nem recusa o
// gesto. No toque a rolagem é a nativa: o filtro devolve true (cancelar o touchend mataria o clique dos botões).
import Lenis from 'lenis';
import { gsap, ScrollTrigger, REDUZIDO } from './base.js';

const FOLGA = 0.34;
let lenis = null;

export function criarRolagem() {
  ScrollTrigger.config({ ignoreMobileResize: true });
  if (REDUZIDO) return null;
  lenis = new Lenis({ lerp: 0.115, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);

  lenis.options.virtualScroll = (data) => {
    const { deltaY, event } = data;
    if (event.type.includes('touch') || event.ctrlKey || !deltaY) return true;
    const alvo = lenis.targetScroll;
    const dir = Math.sign(deltaY);
    const lim = lenis.animatedScroll + dir * FOLGA * innerHeight;
    const novo = dir > 0 ? Math.max(alvo, Math.min(alvo + deltaY, lim)) : Math.min(alvo, Math.max(alvo + deltaY, lim));
    data.deltaY = novo - alvo;
    if (Math.abs(data.deltaY) < 0.5) {
      if (event.cancelable) event.preventDefault();
      return false;
    }
    return true;
  };
  return lenis;
}

export const rolagem = () => lenis;
export const posicao = () => (lenis ? lenis.scroll : scrollY);
export function trava() { lenis?.stop(); document.documentElement.classList.add('travado'); }
export function solta() { lenis?.start(); document.documentElement.classList.remove('travado'); }
