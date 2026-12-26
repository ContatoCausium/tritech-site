// Rótulos da placa dos dados: nomes de tabela e valores em mono, desenhados num canvas que vira textura. Cada rótulo
// mora na ponta de um pontilhado; de tempos em tempos alguns valores trocam, como dado chegando.
const L = 1264;
const A = 800;

const CAMPOS = [
  ['pedidos', () => String(4000 + Math.floor(Math.random() * 900))],
  ['rota', () => `${String(10 + Math.floor(Math.random() * 80))}-${'ABCDEF'[Math.floor(Math.random() * 6)]}`],
  ['estoque', () => String(100 + Math.floor(Math.random() * 800))],
  ['status', () => ['200', '201', '204'][Math.floor(Math.random() * 3)]],
  ['fila', () => `0${1 + Math.floor(Math.random() * 8)}`],
  ['lote', () => `${1 + Math.floor(Math.random() * 9)}${'ABC'[Math.floor(Math.random() * 3)]}`],
  ['turno', () => ['A', 'B', 'C'][Math.floor(Math.random() * 3)]],
];

export function criarRotulos(pontos) {
  const canvas = document.createElement('canvas');
  canvas.width = L;
  canvas.height = A;
  const c = canvas.getContext('2d');
  const linhas = pontos.map(([x, y], i) => ({ x: (x + 0.5) * L, y: (0.5 - y) * A, nome: CAMPOS[i % CAMPOS.length][0], valor: CAMPOS[i % CAMPOS.length][1]() }));
  let fonte = 'ui-monospace, Menlo, monospace';

  function desenha() {
    c.clearRect(0, 0, L, A);
    c.fillStyle = '#fff';
    c.strokeStyle = '#fff';
    c.lineWidth = 2;
    c.textBaseline = 'middle';
    for (const r of linhas) {
      // o ponto de chegada do pontilhado
      c.beginPath();
      c.arc(r.x, r.y, 5, 0, Math.PI * 2);
      c.fill();
      c.textAlign = 'left';
      const x = r.x + 18;
      c.globalAlpha = 0.62;
      c.font = `400 21px ${fonte}`;
      c.fillText(r.nome.toUpperCase(), x, r.y - 14);
      c.globalAlpha = 1;
      c.font = `500 27px ${fonte}`;
      c.fillText(r.valor, x, r.y + 15);
    }
  }
  desenha();

  return {
    canvas,
    troca() {
      // dois valores novos por vez
      for (let n = 0; n < 2; n++) {
        const i = Math.floor(Math.random() * linhas.length);
        linhas[i].valor = CAMPOS[i % CAMPOS.length][1]();
      }
      desenha();
    },
    async pronto() {
      try {
        await document.fonts.load('500 27px "JetBrains Mono Variable"');
        fonte = '"JetBrains Mono Variable", ui-monospace, Menlo, monospace';
      } catch {}
      desenha();
    },
  };
}
