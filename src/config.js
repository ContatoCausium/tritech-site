// O que o JS precisa saber da marca. Os textos das seções moram no HTML de cada uma (src/sections/).
// Setores do disco: `id` é o nome da miniatura em public/img/setores/<id>.webp; `nome` entra no título
// ("Software de verdade para <nome>"). A ordem é a ordem do giro.
export const SETORES = [
  { id: 'saude', nome: 'clínicas' },
  { id: 'varejo', nome: 'o comércio' },
  { id: 'educacao', nome: 'escolas' },
  { id: 'financas', nome: 'escritórios' },
  { id: 'logistica', nome: 'entregas' },
  { id: 'industria', nome: 'indústrias' },
];

// Onde fica a tela do aparelho em cada foto da prova (x, y, largura e altura, em % da foto): a alça de seleção
// desliza de uma para a outra. Trocou a foto, ajuste a caixa.
export const ALCAS = [
  { x: 27, y: 15, l: 42, a: 31 },
  { x: 34, y: 31, l: 52, a: 37 },
  { x: 45, y: 15, l: 42, a: 55 },
];
