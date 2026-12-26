// No toque não existe hover: o botão e o cartão tocados mostram o mesmo estado por um instante (classe .is-toque).
export function toque() {
  if (!matchMedia('(hover: none)').matches) return;
  document.addEventListener('pointerdown', (ev) => {
    const el = ev.target.closest('.btn, .nota, .seta');
    if (!el) return;
    el.classList.add('is-toque');
    const tira = () => { setTimeout(() => el.classList.remove('is-toque'), 320); removeEventListener('pointerup', tira); removeEventListener('pointercancel', tira); };
    addEventListener('pointerup', tira);
    addEventListener('pointercancel', tira);
  }, { passive: true });
}
