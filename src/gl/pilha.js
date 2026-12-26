// A pilha: o vídeo do hero como camada do meio de cinco placas em 3D. Na frente, o mapa (contornos do que aparece
// no vídeo, tirados a cada quadro) e a interface em fio; atrás, o fluxo das regras e os dados. Pontilhados ligam as
// placas. Este módulo só desenha: quem decide a posição e o que acende é o cena.js, pelo objeto `estado`.
//
// Unidade do mundo: 1 = 1 px de tela no plano z = 0. Assim a placa do vídeo, de frente, cobre exatamente a moldura
// do hero, e a passagem do hero para a pilha é uma mistura entre as duas poses.
import {
  WebGLRenderer, Scene, PerspectiveCamera, OrthographicCamera, Group, Mesh, PlaneGeometry, ShaderMaterial,
  VideoTexture, WebGLRenderTarget, CanvasTexture, Vector2, Vector3, Vector4, Color, LinearFilter, HalfFloatType,
  UnsignedByteType, NoColorSpace, LinearSRGBColorSpace, MathUtils,
} from 'three';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import * as S from './sombras.js';
import { criarRotulos } from './rotulos.js';

const FOV = 26;
const PROP = 1.58; // largura / altura da placa na pilha
const CAMPO = [104, 66]; // pontos do campo de onde saem os contornos
const RAIO_HERO = 18;
const RAIO_PLACA = 14;
const JUNTO = 0.34;

// As três posições da pilha. x e y: centro, em frações da largura e da altura do palco (y para cima).
// alt: altura da placa em frações da altura do palco (no celular, larg: largura em frações da largura).
// yaw e pitch em radianos; sep: distância do vídeo até a primeira placa de cada lado, em alturas de placa.
const POSES = {
  largo: {
    centro: { x: 0, y: 0.078, alt: 0.455, yaw: -0.52, pitch: 0.03, sep: 0.44 },
    produto: { x: 0.156, y: -0.004, alt: 0.48, yaw: -0.73, pitch: 0.21, sep: 0.37 },
    engenharia: { x: -0.156, y: -0.004, alt: 0.48, yaw: 0.73, pitch: 0.21, sep: 0.37 },
  },
  estreito: {
    centro: { x: 0, y: 0.12, larg: 0.74, yaw: -0.44, pitch: 0.05, sep: 0.4 },
    produto: { x: 0.045, y: 0.215, larg: 0.66, yaw: -0.62, pitch: 0.17, sep: 0.36 },
    engenharia: { x: -0.045, y: 0.215, larg: 0.66, yaw: 0.62, pitch: 0.17, sep: 0.36 },
  },
};

// sorteio com semente: as marcas e as curvas saem sempre nos mesmos lugares
function sorteio(semente) {
  let s = semente >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

const mistura = (a, b, t) => a + (b - a) * t;
const suave = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// caixas da interface em fio: centro (x, y) e tamanho (l, a), em fração da placa. Uma barra, um menu lateral, dois
// cartões, uma tabela com três linhas e um botão.
const CAIXAS = [
  [0, 0.4, 0.9, 0.09], [-0.37, -0.065, 0.16, 0.76], [-0.085, 0.2, 0.34, 0.27], [0.28, 0.2, 0.34, 0.27],
  [0.0975, -0.2, 0.705, 0.47], [0.36, 0.4, 0.13, 0.05], [0.0975, -0.09, 0.65, 0.075], [0.0975, -0.2, 0.65, 0.075],
  [0.0975, -0.31, 0.65, 0.075],
];
export const SELECIONAVEIS = [2, 6, 3, 5, 7];

export function criarPilha({ canvas, video, palco, moldura }) {
  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
  if (!renderer.capabilities.isWebGL2) {
    renderer.dispose();
    return null;
  }
  renderer.setClearColor(0x000000, 0);

  const cena = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 10, 10000);
  const grupo = new Group();
  grupo.rotation.order = 'YXZ';
  cena.add(grupo);

  // ---------- o vídeo ----------
  const texVideo = new VideoTexture(video);
  texVideo.colorSpace = NoColorSpace; // os números do vídeo vão direto para a tela: a cor bate com a do pôster
  texVideo.minFilter = LinearFilter;
  texVideo.magFilter = LinearFilter;

  const plano = new PlaneGeometry(1, 1);
  const tam = new Vector2(1, 1);
  const raio = { value: RAIO_HERO };
  const comum = () => ({ uTam: { value: tam }, uRaio: raio, uOpac: { value: 1 } });
  const material = (frag, uniforms) =>
    new ShaderMaterial({ vertexShader: S.VERT, fragmentShader: frag, uniforms: { ...comum(), ...uniforms }, transparent: true, depthTest: false, depthWrite: false });

  const propVideo = { value: 16 / 9 };
  const matVideo = material(S.FRAG_VIDEO, { tVideo: { value: texVideo }, uPropVideo: propVideo, uVeu: { value: 0.36 }, uBorda: { value: 0 } });
  const placaVideo = new Mesh(plano, matVideo);
  placaVideo.renderOrder = 0;

  // ---------- o campo dos contornos ----------
  const meioFloat = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
  const alvo = (l, a) => new WebGLRenderTarget(l, a, { type: meioFloat ? HalfFloatType : UnsignedByteType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false });
  const rtReduz = alvo(CAMPO[0] * 2, CAMPO[1] * 2);
  const rtH = alvo(CAMPO[0], CAMPO[1]);
  const acumulado = [alvo(CAMPO[0], CAMPO[1]), alvo(CAMPO[0], CAMPO[1])];
  let vez = 0;
  let campoVazio = true;
  const cenaTela = new Scene();
  const camTela = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quadro = new Mesh(new PlaneGeometry(2, 2));
  quadro.frustumCulled = false;
  cenaTela.add(quadro);
  const matReduz = new ShaderMaterial({
    vertexShader: S.VERT_TELA, fragmentShader: S.FRAG_REDUZ, depthTest: false, depthWrite: false,
    uniforms: { tVideo: { value: texVideo }, uPropPlano: { value: PROP }, uPropVideo: propVideo, uPasso: { value: new Vector2(1 / (CAMPO[0] * 2), 1 / (CAMPO[1] * 2)) } },
  });
  const matBorra = new ShaderMaterial({
    vertexShader: S.VERT_TELA, fragmentShader: S.FRAG_BORRA, depthTest: false, depthWrite: false,
    uniforms: { tFonte: { value: null }, tAntes: { value: null }, uDir: { value: new Vector2() }, uTaxa: { value: 1 } },
  });
  function passo(mat, destino) {
    quadro.material = mat;
    renderer.setRenderTarget(destino);
    renderer.render(cenaTela, camTela);
  }
  function atualizaCampo(dt) {
    matReduz.uniforms.uPropPlano.value = tam.x / tam.y;
    passo(matReduz, rtReduz);
    matBorra.uniforms.tFonte.value = rtReduz.texture;
    matBorra.uniforms.tAntes.value = rtReduz.texture;
    matBorra.uniforms.uDir.value.set(1.5 / (CAMPO[0] * 2), 0);
    matBorra.uniforms.uTaxa.value = 1;
    passo(matBorra, rtH);
    // o quadro novo entra aos poucos no acumulado: nos cortes do vídeo, os contornos escorrem de um desenho ao outro
    matBorra.uniforms.tFonte.value = rtH.texture;
    matBorra.uniforms.tAntes.value = acumulado[vez].texture;
    matBorra.uniforms.uDir.value.set(0, 0.75 / CAMPO[1]);
    matBorra.uniforms.uTaxa.value = campoVazio ? 1 : 1 - Math.exp(-dt * 7.5);
    passo(matBorra, acumulado[1 - vez]);
    vez = 1 - vez;
    campoVazio = false;
    renderer.setRenderTarget(null);
    matMapa.uniforms.tCampo.value = acumulado[vez].texture;
  }

  // ---------- as marcas e os pontilhados ----------
  const acaso = sorteio(20261116);
  const pontos = (n, mx, my) => Array.from({ length: n }, () => [(acaso() * 2 - 1) * mx, (acaso() * 2 - 1) * my]);
  const marcasFrente = pontos(7, 0.4, 0.34);
  // os rótulos dos dados: quatro junto da borda direita (a faixa que aparece atrás do vídeo) e três no miolo
  const marcasTras = [[0.385, 0.33], [0.4, 0.1], [0.39, -0.13], [0.4, -0.34], [-0.3, 0.26], [-0.12, -0.05], [-0.32, -0.3]];
  const marcas = Array.from({ length: 12 }, (_, i) => new Vector3(...(marcasFrente[i] ?? [9, 9]), i < marcasFrente.length ? 1 : 0));

  const res = new Vector2(1, 1);
  function ligas(lista) {
    const pos = [];
    for (const [x, y] of lista) pos.push(x, y, 0, x, y, 1);
    const geo = new LineSegmentsGeometry();
    geo.setPositions(pos);
    const mat = new LineMaterial({ color: 0xffffff, linewidth: 1.1, dashed: true, dashSize: 0.016, gapSize: 0.03, transparent: true, opacity: 0.8, depthTest: false, depthWrite: false });
    mat.resolution = res;
    const seg = new LineSegments2(geo, mat);
    seg.computeLineDistances();
    seg.frustumCulled = false;
    return seg;
  }
  const ligasFrente = ligas(marcasFrente);
  const ligasTras = ligas(marcasTras);

  // ---------- as curvas do fluxo ----------
  const nos = [];
  const saidas = [];
  const posCurvas = [];
  const N = 7;
  const ordemSaida = [3, 0, 5, 1, 6, 2, 4];
  for (let i = 0; i < N; i++) {
    const y0 = mistura(0.34, -0.34, i / (N - 1)) + (acaso() - 0.5) * 0.05;
    const y1 = mistura(0.36, -0.36, ordemSaida[i] / (N - 1));
    const x0 = (acaso() - 0.5) * 0.7;
    const x1 = x0 + (acaso() - 0.5) * 0.24;
    nos.push(new Vector3(x1, y1, 4.2));
    saidas.push(new Vector3(x0, y0, 1));
    // uma curva em S com uma barriga própria: dois pontos de controle sorteados
    const c1 = [x0 + (acaso() - 0.5) * 0.16, y0 + (acaso() - 0.5) * 0.44];
    const c2 = [x1 + (acaso() - 0.5) * 0.16, y1 + (acaso() - 0.5) * 0.44];
    let antes = null;
    for (let s = 0; s <= 44; s++) {
      const t = s / 44;
      const u = 1 - t;
      const x = u * u * u * x0 + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * x1;
      const y = u * u * u * y0 + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * y1;
      // do plano do vídeo (z = 0) ao da placa do fluxo (z = 1), saindo e chegando de frente para as placas
      const z = t * t * (3 - 2 * t);
      if (antes) posCurvas.push(antes[0], antes[1], antes[2], x, y, z);
      antes = [x, y, z];
    }
  }
  while (nos.length < 16) nos.push(new Vector3(9, 9, 1));
  const geoCurvas = new LineSegmentsGeometry();
  geoCurvas.setPositions(posCurvas);
  const matCurvas = new LineMaterial({ color: 0xffffff, linewidth: 1.15, transparent: true, opacity: 0, depthTest: false, depthWrite: false });
  matCurvas.resolution = res;
  const curvas = new LineSegments2(geoCurvas, matCurvas);
  curvas.frustumCulled = false;

  // ---------- as placas ----------
  const matMapa = material(S.FRAG_MAPA, {
    tCampo: { value: acumulado[0].texture }, uCampoTam: { value: new Vector2(CAMPO[0], CAMPO[1]) }, uNiveis: { value: 4.4 }, uFase: { value: 0 },
    uLinha: { value: 1.3 }, uTempo: { value: 0 }, uMarcas: { value: marcas },
  });
  const placaMapa = new Mesh(plano, matMapa);

  const matInterface = material(S.FRAG_INTERFACE, {
    uCaixas: { value: CAIXAS.map((c) => new Vector4(...c)) }, uVez: { value: SELECIONAVEIS[0] }, uAcento: { value: new Color().setStyle('#ff5a12', LinearSRGBColorSpace) }, uCursor: { value: new Vector2(0.1, 0.1) },
  });
  const placaInterface = new Mesh(plano, matInterface);

  const matFluxo = material(S.FRAG_FLUXO, { uNos: { value: nos } });
  const placaFluxo = new Mesh(plano, matFluxo);

  const rotulos = criarRotulos(marcasTras);
  const texRotulos = new CanvasTexture(rotulos.canvas);
  texRotulos.colorSpace = NoColorSpace;
  texRotulos.minFilter = LinearFilter;
  texRotulos.generateMipmaps = false;
  const matDados = material(S.FRAG_DADOS, { tRotulos: { value: texRotulos } });
  const placaDados = new Mesh(plano, matDados);

  grupo.add(placaDados, ligasTras, placaFluxo, curvas, placaVideo, placaMapa, ligasFrente, placaInterface);

  // ---------- estado (o cena.js escreve aqui) ----------
  const estado = {
    abre: 0, // 0 = a moldura do hero; 1 = a pilha aberta (preso à rolagem)
    lado: 0, // 0 = centro; 1 = à direita, com o texto do produto (por tempo)
    vira: 0, // 1 = à esquerda, virada para o outro lado, com o texto da engenharia (por tempo)
    deriva: 0, // giro lento preso à rolagem
    some: 1, // apaga no fim da cena
    olhar: { x: 0, y: 0 }, // a pilha acompanha o cursor (radianos)
    op: { mapa: 1, interface: 0, fluxo: 0, dados: 0.9, frente: 0.85, tras: 0.75, veu: 0.05 },
    vez: SELECIONAVEIS[0],
    cursor: { x: 0.1, y: 0.1 },
  };

  // ---------- medidas ----------
  let L = 0, A = 0, dpr = 0, estreito = false;
  const heroi = { x: 0, y: 0, l: 1, a: 1 };
  function mede() {
    const l = palco.clientWidth;
    const a = palco.clientHeight;
    const d = Math.min(devicePixelRatio || 1, l <= 900 ? 1.5 : 1.75);
    // mexer no tamanho do canvas apaga o desenho: só quando a medida mudou de verdade
    if (l !== L || a !== A || d !== dpr) {
      L = l;
      A = a;
      dpr = d;
      estreito = L <= 900;
      renderer.setPixelRatio(dpr);
      renderer.setSize(L, A, false);
    }
    res.set(L * dpr, A * dpr);
    camera.aspect = L / A;
    const dist = A / 2 / Math.tan(MathUtils.degToRad(FOV / 2));
    camera.position.set(0, 0, dist);
    camera.near = dist * 0.2;
    camera.far = dist * 3;
    camera.updateProjectionMatrix();
    const linha = 1.05 * dpr;
    ligasFrente.material.linewidth = linha;
    ligasTras.material.linewidth = linha;
    matCurvas.linewidth = linha * 0.9;
    matMapa.uniforms.uLinha.value = 0.95 * dpr;
    const p = palco.getBoundingClientRect();
    const m = moldura.getBoundingClientRect();
    heroi.l = m.width;
    heroi.a = m.height;
    heroi.x = m.left - p.left + m.width / 2 - L / 2;
    heroi.y = -(m.top - p.top + m.height / 2 - A / 2);
  }

  const alvoPose = { x: 0, y: 0, l: 1, a: 1, yaw: 0, pitch: 0, sep: 0 };
  function pose() {
    const P = POSES[estreito ? 'estreito' : 'largo'];
    const px = (q) => {
      const a = q.alt ? q.alt * A : (q.larg * L) / PROP;
      return { x: q.x * L, y: q.y * A, a, l: a * PROP, yaw: q.yaw, pitch: q.pitch, sep: q.sep * a };
    };
    const c = px(P.centro), d = px(P.produto), e = px(P.engenharia);
    const { lado, vira } = estado;
    for (const k of ['x', 'y', 'l', 'a', 'yaw', 'pitch', 'sep']) alvoPose[k] = mistura(mistura(c[k], d[k], lado), e[k], vira);
    // o giro lento vai sempre para o lado em que a pilha já está virada (o sinal acompanha a virada, sem degrau)
    alvoPose.yaw += estado.deriva * mistura(-1, 1, vira);
    return alvoPose;
  }

  function desenha(dt, tempo) {
    const P = pose();
    const k = suave(MathUtils.clamp(estado.abre, 0, 1));
    const abreK = MathUtils.smoothstep(estado.abre, 0.28, 1);
    const l = mistura(heroi.l, P.l, k);
    const a = mistura(heroi.a, P.a, k);
    tam.set(l, a);
    raio.value = mistura(RAIO_HERO, RAIO_PLACA, k);
    grupo.position.set(mistura(heroi.x, P.x, k), mistura(heroi.y, P.y, k), 0);
    grupo.rotation.set((P.pitch + estado.olhar.y) * k, (P.yaw + estado.olhar.x) * k, 0);

    // De cada lado do vídeo, as placas andam juntas: a segunda fica um terço de passo atrás da primeira. Na virada
    // (vira de 0 a 1) a pilha se fecha no plano do vídeo e reabre do outro lado com os grupos trocados: quem estava
    // atrás (fluxo e dados) passa para a frente. A troca acontece com tudo no mesmo plano, então não se vê.
    const s = 1 - 2 * estado.vira;
    const sep = P.sep * abreK * Math.abs(s);
    const lado = s >= 0 ? 1 : -1;
    const zMapa = lado * sep;
    const zInterface = lado * (1 + JUNTO * estado.lado) * sep;
    const zFluxo = -lado * sep;
    const zDados = -lado * (1 + JUNTO * estado.lado) * sep;
    for (const m of [placaVideo, placaMapa, placaInterface, placaFluxo, placaDados]) m.scale.set(l, a, 1);
    placaMapa.position.z = zMapa;
    placaInterface.position.z = zInterface;
    placaFluxo.position.z = zFluxo;
    placaDados.position.z = zDados;
    const naoZero = (z) => (Math.abs(z) < 0.001 ? 0.001 : z);
    curvas.scale.set(l, a, naoZero(zFluxo));
    ligasFrente.scale.set(l, a, naoZero(zInterface));
    ligasTras.scale.set(l, a, naoZero(zDados));
    // ordem de desenho: de trás para a frente pelo z de cada peça (o vídeo é o zero); no empate, o vídeo fica embaixo
    placaMapa.renderOrder = zMapa + 0.004;
    placaInterface.renderOrder = zInterface + 0.006;
    ligasFrente.renderOrder = zInterface * 0.5 + 0.005;
    placaFluxo.renderOrder = zFluxo + 0.002;
    curvas.renderOrder = zFluxo * 0.5 + 0.003;
    placaDados.renderOrder = zDados + 0.001;
    ligasTras.renderOrder = zDados * 0.5 + 0.0015;

    const { op, some } = estado;
    const vivo = abreK * some;
    matVideo.uniforms.uVeu.value = mistura(0.36, op.veu, k);
    matVideo.uniforms.uBorda.value = k;
    matVideo.uniforms.uOpac.value = mistura(1, some, k);
    matMapa.uniforms.uOpac.value = op.mapa * vivo;
    matInterface.uniforms.uOpac.value = op.interface * vivo;
    matFluxo.uniforms.uOpac.value = op.fluxo * vivo;
    matDados.uniforms.uOpac.value = op.dados * vivo;
    matCurvas.opacity = op.fluxo * vivo * 0.9;
    ligasFrente.material.opacity = op.frente * vivo;
    ligasTras.material.opacity = op.tras * vivo;
    for (const m of [placaMapa, placaInterface, placaFluxo, placaDados, curvas, ligasFrente, ligasTras]) m.visible = vivo > 0.003;
    placaInterface.visible &&= op.interface > 0.003;
    placaFluxo.visible &&= op.fluxo > 0.003;
    curvas.visible &&= op.fluxo > 0.003;

    matMapa.uniforms.uTempo.value = tempo;
    matMapa.uniforms.uFase.value = tempo * 0.035;
    matInterface.uniforms.uVez.value = estado.vez;
    matInterface.uniforms.uCursor.value.set(estado.cursor.x, estado.cursor.y);

    if (video.readyState >= 2) {
      if (video.videoWidth) propVideo.value = video.videoWidth / video.videoHeight;
      if (vivo > 0.003 && op.mapa > 0.003) atualizaCampo(dt);
    }
    renderer.setRenderTarget(null);
    renderer.render(cena, camera);
  }

  let troca = 0;
  function rotula(dt) {
    troca += dt;
    if (troca < 1.4) return;
    troca = 0;
    rotulos.troca();
    texRotulos.needsUpdate = true;
  }

  mede();
  return {
    estado,
    mede,
    desenha(dt, tempo) {
      rotula(dt);
      desenha(dt, tempo);
    },
    // a cor vai para a tela com os números do CSS (sem conversão de espaço de cor)
    acento(cor) {
      if (cor) matInterface.uniforms.uAcento.value.setStyle(cor, LinearSRGBColorSpace);
    },
    caixa: (i) => CAIXAS[i],
    async fontes() {
      await rotulos.pronto();
      texRotulos.needsUpdate = true;
    },
    get estreito() { return estreito; },
  };
}
