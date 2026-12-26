// Sombreadores da pilha. Cada placa é um retângulo de cantos redondos desenhado por distância (nítido em qualquer
// tamanho); o que muda de uma placa para outra é o que ela carrega: o vídeo, o mapa de contornos, a interface em
// fio, o fluxo ou os dados.

export const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

export const VERT_TELA = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const COMUM = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform vec2 uTam;   // tamanho da placa em px de tela (no plano dela)
uniform float uRaio; // raio do canto, em px
uniform float uOpac;

// distância até um retângulo de cantos redondos (negativa dentro)
float caixa(vec2 p, vec2 meio, float r) {
  vec2 q = abs(p) - meio + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
// fio de espessura e (px) em volta da distância d, com a borda suavizada pela derivada
float fio(float d, float e) {
  float aa = max(fwidth(d), 1e-4);
  return 1.0 - smoothstep(e * 0.5 - aa * 0.5, e * 0.5 + aa * 0.5, abs(d) / 1.0);
}
// object-fit: cover
vec2 cobre(vec2 uv, float propPlano, float propMidia) {
  vec2 s = propPlano > propMidia ? vec2(1.0, propMidia / propPlano) : vec2(propPlano / propMidia, 1.0);
  return (uv - 0.5) * s + 0.5;
}
`;

// ---------- a camada do meio: o vídeo ----------
export const FRAG_VIDEO = COMUM + /* glsl */ `
uniform sampler2D tVideo;
uniform float uPropVideo;
uniform float uVeu;   // véu escuro (o título do hero fica por cima)
uniform float uBorda; // fio claro na borda, quando vira placa
void main() {
  vec2 p = (vUv - 0.5) * uTam;
  float d = caixa(p, uTam * 0.5, uRaio);
  float aa = max(fwidth(d), 1e-4);
  float dentro = 1.0 - smoothstep(-aa, 0.0, d);
  vec3 cor = texture2D(tVideo, cobre(vUv, uTam.x / uTam.y, uPropVideo)).rgb;
  cor *= 1.0 - uVeu;
  cor += fio(d + 1.0, 1.2) * uBorda * 0.22;
  gl_FragColor = vec4(cor, dentro * uOpac);
}`;

// ---------- o campo de onde saem os contornos: o vídeo reduzido, borrado e acumulado no tempo ----------
export const FRAG_REDUZ = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tVideo;
uniform float uPropPlano;
uniform float uPropVideo;
uniform vec2 uPasso; // tamanho de um ponto do alvo, em uv
vec2 cobre(vec2 uv, float propPlano, float propMidia) {
  vec2 s = propPlano > propMidia ? vec2(1.0, propMidia / propPlano) : vec2(propPlano / propMidia, 1.0);
  return (uv - 0.5) * s + 0.5;
}
void main() {
  // média de 16 amostras dentro do ponto: o vídeo tem dez vezes mais pontos que o alvo
  vec3 soma = vec3(0.0);
  for (int j = 0; j < 4; j++) {
    for (int i = 0; i < 4; i++) {
      vec2 o = (vec2(float(i), float(j)) + 0.5) / 4.0 - 0.5;
      soma += texture2D(tVideo, cobre(vUv + o * uPasso, uPropPlano, uPropVideo)).rgb;
    }
  }
  float luz = dot(soma / 16.0, vec3(0.299, 0.587, 0.114));
  gl_FragColor = vec4(luz, luz, luz, 1.0);
}`;

export const FRAG_BORRA = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tFonte;
uniform sampler2D tAntes;
uniform vec2 uDir;    // passo de um ponto na direção do borrão, em uv
uniform float uTaxa;  // quanto do quadro novo entra no acumulado (1 = só o novo)
void main() {
  // gaussiana de 9 amostras
  float s = texture2D(tFonte, vUv).r * 0.2270270270;
  s += (texture2D(tFonte, vUv + uDir * 1.3846153846).r + texture2D(tFonte, vUv - uDir * 1.3846153846).r) * 0.3162162162;
  s += (texture2D(tFonte, vUv + uDir * 3.2307692308).r + texture2D(tFonte, vUv - uDir * 3.2307692308).r) * 0.0702702703;
  float antes = texture2D(tAntes, vUv).r;
  float v = mix(antes, s, uTaxa);
  gl_FragColor = vec4(v, v, v, 1.0);
}`;

// ---------- placa do mapa: contornos do que aparece no vídeo ----------
export const FRAG_MAPA = COMUM + /* glsl */ `
uniform sampler2D tCampo;
uniform vec2 uCampoTam;
uniform float uNiveis;
uniform float uFase;
uniform float uLinha;   // espessura do contorno, em px do aparelho
uniform float uTempo;
uniform vec3 uMarcas[12]; // x, y (de -0.5 a 0.5) e vida (0 a 1) de cada marca

// amostra bicúbica (B-spline) com quatro leituras bilineares: o campo é pequeno e o contorno precisa sair liso
vec4 cubica(float v) {
  vec4 n = vec4(1.0, 2.0, 3.0, 4.0) - v;
  vec4 s = n * n * n;
  float x = s.x;
  float y = s.y - 4.0 * s.x;
  float z = s.z - 4.0 * s.y + 6.0 * s.x;
  float w = 6.0 - x - y - z;
  return vec4(x, y, z, w) / 6.0;
}
float campo(vec2 uv) {
  vec2 inv = 1.0 / uCampoTam;
  uv = uv * uCampoTam - 0.5;
  vec2 f = fract(uv);
  uv -= f;
  vec4 xc = cubica(f.x);
  vec4 yc = cubica(f.y);
  vec4 c = uv.xxyy + vec2(-0.5, 1.5).xyxy;
  vec4 s = vec4(xc.xz + xc.yw, yc.xz + yc.yw);
  vec4 o = (c + vec4(xc.yw, yc.yw) / s) * inv.xxyy;
  float a = texture2D(tCampo, o.xz).r;
  float b = texture2D(tCampo, o.yz).r;
  float cc = texture2D(tCampo, o.xw).r;
  float dd = texture2D(tCampo, o.yw).r;
  float sx = s.x / (s.x + s.y);
  float sy = s.z / (s.z + s.w);
  return mix(mix(dd, cc, sx), mix(b, a, sx), sy);
}
void main() {
  vec2 p = (vUv - 0.5) * uTam;
  float d = caixa(p, uTam * 0.5, uRaio);
  float aa = max(fwidth(d), 1e-4);
  float dentro = 1.0 - smoothstep(-aa, 0.0, d);

  // curvas de nível do campo: a distância até o nível inteiro mais próximo, medida em px pela derivada
  float v = campo(vUv) * uNiveis + uFase;
  float g = 0.5 - abs(fract(v) - 0.5);
  float w = max(fwidth(v), 1e-4);
  float curva = 1.0 - smoothstep(uLinha * 0.5 - 0.5, uLinha * 0.5 + 0.5, g / w);
  // perto da borda o contorno apaga, para não colar na moldura
  curva *= smoothstep(0.0, 14.0, -d);

  // marcas: quadradinhos de fio nos pontos de onde saem os pontilhados
  float marcas = 0.0;
  for (int i = 0; i < 12; i++) {
    vec2 q = p - uMarcas[i].xy * uTam;
    float m = caixa(q, vec2(4.0), 1.0);
    marcas = max(marcas, fio(m, 1.1) * uMarcas[i].z);
  }

  float moldura = fio(d + 0.8, 1.15);
  float a = max(max(curva * 0.92, marcas), moldura * 0.62) * dentro;
  a = max(a, dentro * 0.018); // um nada de vidro
  gl_FragColor = vec4(vec3(1.0), a * uOpac);
}`;

// ---------- placa da interface: a tela em fio, com uma peça selecionada ----------
export const FRAG_INTERFACE = COMUM + /* glsl */ `
uniform vec4 uCaixas[9];   // centro (x, y) e tamanho (l, a), em fração da placa
uniform float uVez;        // índice da caixa selecionada (pode ser fracionário na troca)
uniform vec3 uAcento;
uniform vec2 uCursor;      // posição do cursor de quem desenha, em fração da placa
void main() {
  vec2 p = (vUv - 0.5) * uTam;
  float d = caixa(p, uTam * 0.5, uRaio);
  float aa = max(fwidth(d), 1e-4);
  float dentro = 1.0 - smoothstep(-aa, 0.0, d);

  float fios = 0.0;
  float sel = 0.0;
  float alcas = 0.0;
  for (int i = 0; i < 9; i++) {
    vec2 c = uCaixas[i].xy * uTam;
    vec2 meio = uCaixas[i].zw * uTam * 0.5;
    float b = caixa(p - c, meio, 5.0);
    fios = max(fios, fio(b, 1.0));
    float vez = 1.0 - clamp(abs(uVez - float(i)), 0.0, 1.0);
    sel = max(sel, fio(b + 3.0, 1.3) * vez);
    // alças nos quatro cantos da caixa selecionada
    vec2 canto = abs(p - c) - meio - 3.0;
    float al = max(abs(canto.x), abs(canto.y)) - 3.0;
    alcas = max(alcas, (1.0 - smoothstep(0.0, 1.0, al)) * vez);
  }

  // o cursor de quem desenha: um triângulo pequeno com a ponta em cima, à esquerda
  vec2 q = p - uCursor * uTam;
  float seta = max(-q.x, max(dot(q - vec2(0.0, -15.0), vec2(0.3714, -0.9285)), dot(q, vec2(0.7071, 0.7071))));
  float cursor = 1.0 - smoothstep(-0.6, 0.6, seta);

  float moldura = fio(d + 0.8, 1.15);
  vec3 cor = mix(vec3(1.0), uAcento, max(sel, alcas));
  float a = max(max(fios * 0.3, moldura * 0.62), max(max(sel, alcas), cursor)) * dentro;
  a = max(a, dentro * 0.018);
  gl_FragColor = vec4(cor, a * uOpac);
}`;

// ---------- placa do fluxo: os nós de onde saem e aonde chegam as regras (as curvas são linhas à parte) ----------
export const FRAG_FLUXO = COMUM + /* glsl */ `
uniform vec3 uNos[16]; // x, y (fração da placa) e raio em px
void main() {
  vec2 p = (vUv - 0.5) * uTam;
  float d = caixa(p, uTam * 0.5, uRaio);
  float aa = max(fwidth(d), 1e-4);
  float dentro = 1.0 - smoothstep(-aa, 0.0, d);
  float nos = 0.0;
  for (int i = 0; i < 16; i++) {
    float r = length(p - uNos[i].xy * uTam) - uNos[i].z;
    nos = max(nos, max(fio(r, 1.1), (1.0 - smoothstep(-1.0, 0.0, r + uNos[i].z * 0.55)) * 0.9));
  }
  float moldura = fio(d + 0.8, 1.15);
  float a = max(nos, moldura * 0.62) * dentro;
  a = max(a, dentro * 0.018);
  gl_FragColor = vec4(vec3(1.0), a * uOpac);
}`;

// ---------- placa dos dados: rótulos em mono (textura desenhada num canvas) ----------
export const FRAG_DADOS = COMUM + /* glsl */ `
uniform sampler2D tRotulos;
void main() {
  vec2 p = (vUv - 0.5) * uTam;
  float d = caixa(p, uTam * 0.5, uRaio);
  float aa = max(fwidth(d), 1e-4);
  float dentro = 1.0 - smoothstep(-aa, 0.0, d);
  float tinta = texture2D(tRotulos, vUv).a;
  float moldura = fio(d + 0.8, 1.15);
  float a = max(tinta * 0.85, moldura * 0.62) * dentro;
  a = max(a, dentro * 0.018);
  gl_FragColor = vec4(vec3(1.0), a * uOpac);
}`;
