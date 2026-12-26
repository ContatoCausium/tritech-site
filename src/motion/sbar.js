// Barra de rolagem própria: a nativa fica escondida (base.css). Esta flutua por cima, sem trilho: um fio que aparece
// ao rolar e some parado; no mouse, engrossa ao passar e dá para arrastar.
export function sbar(lenis) {
  const html = document.documentElement;
  const barra = document.createElement('div');
  barra.className = 'sbar';
  barra.setAttribute('aria-hidden', 'true');
  barra.innerHTML = '<div class="sbar__thumb"></div>';
  document.body.append(barra);
  const pega = barra.firstChild;

  let descanso, h = 0;
  const limite = () => Math.max(0, html.scrollHeight - innerHeight);
  const pos = () => (lenis ? lenis.scroll : scrollY);

  function desenha() {
    const max = limite();
    barra.classList.toggle('is-none', max < 2);
    if (max < 2) return;
    const trilho = barra.clientHeight;
    h = Math.max(36, trilho * (innerHeight / (max + innerHeight)));
    pega.style.height = `${h}px`;
    pega.style.transform = `translateY(${(trilho - h) * Math.min(1, Math.max(0, pos() / max))}px)`;
  }
  function acorda() {
    desenha();
    barra.classList.add('is-on');
    clearTimeout(descanso);
    descanso = setTimeout(() => { if (!barra.classList.contains('is-drag')) barra.classList.remove('is-on'); }, 900);
  }

  if (lenis) lenis.on('scroll', acorda); else addEventListener('scroll', acorda, { passive: true });
  addEventListener('resize', desenha);
  new ResizeObserver(desenha).observe(document.body);
  desenha();

  let y0 = 0, s0 = 0;
  pega.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    pega.setPointerCapture(e.pointerId);
    y0 = e.clientY; s0 = pos();
    barra.classList.add('is-drag', 'is-on');
  });
  pega.addEventListener('pointermove', (e) => {
    if (!barra.classList.contains('is-drag')) return;
    const y = s0 + ((e.clientY - y0) / (barra.clientHeight - h)) * limite();
    if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else scrollTo(0, y);
  });
  const larga = () => { barra.classList.remove('is-drag'); acorda(); };
  pega.addEventListener('pointerup', larga);
  pega.addEventListener('pointercancel', larga);
}
