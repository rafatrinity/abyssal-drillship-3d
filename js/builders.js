import * as THREE from 'three';
import { registry } from './catalog.js?v=5.10.1';

// ---------- texturas procedurais (canvas, sem assets externos) ----------
// HIPÓTESE visual: variação sutil de chapa/pintura. O mapa é quase-branco e
// multiplica a cor do material, então o mesmo material serve a peças de
// tamanhos muito diferentes sem a escala da textura ficar absurda: em peça
// pequena vira ruído fino (antiderrapante), em peça grande vira placa.
function seededRand(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
export function plateTexture({ seed = 7, plates = 4, contrast = .10, seam = .35,
  speckle = 2600, streaks = 26, repeat = [1, 1], srgb = true } = {}) {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S;
  const ctx = c.getContext('2d'), rnd = seededRand(seed);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, S, S);
  const cell = S / plates;
  for (let i = 0; i < plates; i++) for (let j = 0; j < plates; j++) {
    const v = 255 - Math.round(rnd() * contrast * 255);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(i * cell, j * cell, cell, cell);
  }
  // manchas/escorrimentos verticais leves (sal, ferrugem diluída, fuligem)
  for (let k = 0; k < streaks; k++) {
    const x = rnd() * S, w = 2 + rnd() * 14, y = rnd() * S * .7, h = 40 + rnd() * 220;
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, `rgba(70,60,50,${.05 + rnd() * .10})`); g.addColorStop(1, 'rgba(70,60,50,0)');
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  }
  // ruído fino
  for (let k = 0; k < speckle; k++) {
    const v = 200 + Math.round(rnd() * 55);
    ctx.fillStyle = `rgba(${v},${v},${v},.5)`;
    ctx.fillRect(rnd() * S, rnd() * S, 1.6, 1.6);
  }
  // costuras de solda entre placas + pontos de solda
  ctx.strokeStyle = `rgba(30,34,38,${seam})`; ctx.lineWidth = 2;
  for (let i = 0; i <= plates; i++) {
    ctx.beginPath(); ctx.moveTo(i * cell, 0); ctx.lineTo(i * cell, S); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i * cell); ctx.lineTo(S, i * cell); ctx.stroke();
  }
  ctx.fillStyle = `rgba(30,34,38,${seam * .8})`;
  for (let i = 0; i < plates; i++) for (let j = 0; j < plates; j++)
    for (const [dx, dy] of [[6, 6], [cell - 6, 6], [6, cell - 6], [cell - 6, cell - 6]]) {
      ctx.beginPath(); ctx.arc(i * cell + dx, j * cell + dy, 2.2, 0, 7); ctx.fill();
    }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;   // roughnessMap fica linear
  return t;
}
const deckMap = plateTexture({ seed: 11, plates: 4, contrast: .16, seam: .45, speckle: 5200, repeat: [16, 16] });
const deckRough = plateTexture({ seed: 12, plates: 4, contrast: .35, seam: .2, speckle: 5200, streaks: 8, repeat: [16, 16], srgb: false });
const hullMap = plateTexture({ seed: 21, plates: 4, contrast: .22, seam: .55, repeat: [10, 3] });
const whiteMap = plateTexture({ seed: 31, plates: 3, contrast: .07, seam: .22, speckle: 1400, streaks: 14, repeat: [5, 5] });
const steelRough = plateTexture({ seed: 41, plates: 6, contrast: .4, seam: .12, speckle: 3600, streaks: 4, repeat: [6, 6], srgb: false });
const paintMap = plateTexture({ seed: 51, plates: 3, contrast: .09, seam: .18, speckle: 1600, repeat: [4, 4] });
// textura real CC0 (Poly Haven, rusty_metal_04) p/ casco submerso
const _tl = new THREE.TextureLoader();
const _ph = (name, srgb) => { const t = _tl.load(`assets/textures/rusty_metal_04_${name}_1k.jpg`);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(14, 3); t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
const rustMap = _ph('diff', true), rustNor = _ph('nor_gl'), rustRough = _ph('rough');

// ---------- materiais base (PBR) ----------
export const M = {
  hull:      new THREE.MeshStandardMaterial({ color: 0x16324f, map: hullMap, roughness: .55, metalness: .35 }),
  hullRed:   new THREE.MeshStandardMaterial({ color: 0x9a5a44, map: rustMap, normalMap: rustNor, roughnessMap: rustRough, roughness: .9, metalness: .25 }),
  deck:      new THREE.MeshStandardMaterial({ color: 0x3d5c4b, map: deckMap, roughnessMap: deckRough, roughness: .95, metalness: .15 }),
  white:     new THREE.MeshStandardMaterial({ color: 0xf2f5f7, map: whiteMap, roughness: .5, metalness: .1 }),
  steel:     new THREE.MeshStandardMaterial({ color: 0x9fb2c1, roughnessMap: steelRough, roughness: .42, metalness: .85 }),
  steelDark: new THREE.MeshStandardMaterial({ color: 0x46545f, roughnessMap: steelRough, roughness: .55, metalness: .7 }),
  pipe:      new THREE.MeshStandardMaterial({ color: 0xc7d3dd, roughness: .3, metalness: .9 }),
  pipeYellow:new THREE.MeshStandardMaterial({ color: 0xc99a12, roughness: .45, metalness: .4 }),
  pipeRed:   new THREE.MeshStandardMaterial({ color: 0xb3271e, roughness: .45, metalness: .4 }),
  orange:    new THREE.MeshStandardMaterial({ color: 0xd95d14, map: paintMap, roughness: .5, metalness: .2 }),
  yellow:    new THREE.MeshStandardMaterial({ color: 0xd9a514, map: paintMap, roughness: .5, metalness: .25 }),
  blue:      new THREE.MeshStandardMaterial({ color: 0x2c5f8a, map: paintMap, roughness: .5, metalness: .3 }),
  glass:     new THREE.MeshPhysicalMaterial({ color: 0x0b1d2a, roughness: .08, metalness: .1, envMapIntensity: 1.6, polygonOffset: true, polygonOffsetFactor: -1 }),
  rubber:    new THREE.MeshStandardMaterial({ color: 0x1b1f23, roughness: .95, metalness: 0 }),
  inconel:   new THREE.MeshStandardMaterial({ color: 0x8a6d4f, roughness: .38, metalness: .95 }),
  copper:    new THREE.MeshStandardMaterial({ color: 0xb87333, roughness: .35, metalness: .95 }),
  hivis:     new THREE.MeshStandardMaterial({ color: 0xd8ff3d, roughness: .8 }),
  skin:      new THREE.MeshStandardMaterial({ color: 0xc98d64, roughness: .8 }),
};

/** KTX2 UASTC opt-in (issue #14, desenho do Copilot): só tenta carregar os
 *  .ktx2 com ?textures=ktx2 na URL; sem a flag é no-op e o site segue nos
 *  JPG atuais. Fallback por mapa: se um .ktx2 não existir, o transcoder
 *  falhar ou o navegador não suportar, aquele mapa continua no JPG — nunca
 *  quebra a tela. ORM honesto: os assets são diff/normal/rough; não há AO
 *  nem metalness, então rough sozinho NÃO é ORM completo. Conversão em
 *  scripts/convert-textures.mjs + docs/texture-pipeline.md. */
export async function initRustTextures(renderer) {
  if (typeof location === 'undefined') return false;
  if (new URLSearchParams(location.search).get('textures') !== 'ktx2') return false;
  let loader = null, loaded = 0;
  try {
    const { KTX2Loader } = await import('three/addons/loaders/KTX2Loader.js?v=5.10.1');
    loader = new KTX2Loader()
      .setTranscoderPath('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/basis/')
      .detectSupport(renderer);
    const maps = [
      ['diff', 'map', true],            // sRGB
      ['nor_gl', 'normalMap', false],   // linear
      ['rough', 'roughnessMap', false], // linear
    ];
    for (const [name, prop, srgb] of maps) {
      try {
        const t = await loader.loadAsync(`assets/textures/rusty_metal_04_${name}_1k.ktx2`);
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.repeat.set(14, 3);
        t.anisotropy = 8;
        // Explícito por mapa: o KTX2Loader lê o DFD do arquivo; mapa
        // linear marcado sRGB sofreria decodificação indevida.
        t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        const prev = M.hullRed[prop];
        M.hullRed[prop] = t;
        prev?.dispose();
        M.hullRed.needsUpdate = true;
        loaded++;
      } catch (e) {
        console.warn(`[ktx2] ${name}: fallback para JPG`, e);
      }
    }
  } catch (e) {
    console.warn('[ktx2] loader indisponível; seguindo nos JPG', e);
  } finally {
    loader?.dispose();
  }
  return loaded > 0;
}

// Cache de geometrias por dimensões exatas (v5.0.3, roadmap #1): box/cyl/
// sphere em loops (degraus, juntas do riser, contêineres...) criavam uma
// BufferGeometry nova por mesh — centenas de uploads de GPU idênticos.
// Compartilhar a geometria não muda visual, picking, sombra nem culling
// (bounding local é a mesma; a matriz de mundo é por mesh). Regra: geometria
// cacheada NUNCA sofre dispose() individual (revisão Gemini v5.0.3) — nenhum
// código do projeto chama dispose em geometria de peça.
const _geoCache = new Map();
function cachedGeo(key, make) {
  let g = _geoCache.get(key);
  if (!g) { g = make(); _geoCache.set(key, g); }
  return g;
}
export function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(cachedGeo(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)), mat);
  m.userData.batchKind = 'primitive';
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}
export function cyl(rt, rb, h, mat, x = 0, y = 0, z = 0, seg = 20) {
  const m = new THREE.Mesh(cachedGeo(`c${rt},${rb},${h},${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg)), mat);
  m.userData.batchKind = 'primitive';
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}
export function sphere(r, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(cachedGeo(`s${r}`, () => new THREE.SphereGeometry(r, 20, 14)), mat);
  m.userData.batchKind = 'primitive';
  m.position.set(x, y, z); m.castShadow = true;
  return m;
}

const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);

/** Tubo/viga cilíndrica entre dois pontos. v5.0.3 (roadmap #1): geometria
 *  unitária compartilhada por nº de segmentos, escala (r, len, r) — mesmo
 *  padrão da treliça v4.3.0. UV idêntica à de antes (V já era 0..1 sobre o
 *  comprimento todo, independente de len) e normais corretas via matriz
 *  normal inversa. ATENÇÃO: scale.y É o comprimento — quem animar o tubo
 *  deve multiplicar a fração por userData.len (drillLines em ship.js). */
export function pipeBetween(a, b, r, mat = M.pipe, seg = 12) {
  const va = V(a), vb = V(b);
  const dir = vb.clone().sub(va); const len = dir.length();
  const geo = cachedGeo(`u${seg}`, () => new THREE.CylinderGeometry(1, 1, 1, seg));
  const m = new THREE.Mesh(geo, mat);
  m.userData.batchKind = 'pipe';
  m.scale.set(r, len, r);
  m.userData.len = len;
  m.position.copy(va).add(vb).multiplyScalar(.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

/** Tubulação com curvas suaves (TubeGeometry) a partir de pontos de rota. */
export function tubePath(points, r, mat = M.pipe, seg = 64) {
  const curve = new THREE.CatmullRomCurve3(points.map(V), false, 'catmullrom', .08);
  const m = new THREE.Mesh(new THREE.TubeGeometry(curve, seg, r, 12, false), mat);
  m.castShadow = true; m.receiveShadow = true;
  m.userData.curve = curve;
  return m;
}

/** Flange: disco curto + parafusos ao redor. Eixo Y por padrão.
 *  v5.0.3 (roadmap #1): parafusos em UM InstancedMesh por flange — as 15
 *  flanges em runtime (13 do riser + 2 do flare) somavam ~183 meshes de
 *  parafuso, agora são 15 draw calls. Parafuso nunca foi peça clicável
 *  individual: o picking resolve para a peça dona da flange, e a troca de
 *  material do raio-X vale para todas as instâncias de uma vez. */
const _boltGeo = new THREE.CylinderGeometry(1, 1, 1, 6);
export function flange(r, mat = M.steelDark) {
  const g = new THREE.Group();
  g.add(cyl(r, r, r * .55, mat, 0, 0, 0, 24));
  const n = Math.max(6, Math.round(r * 14));
  const bolts = new THREE.InstancedMesh(_boltGeo, M.steel, n);
  bolts.castShadow = true; bolts.receiveShadow = true;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  const pos = new THREE.Vector3(), scl = new THREE.Vector3(r * .09, r * .8, r * .09);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    pos.set(Math.cos(a) * r * .82, 0, Math.sin(a) * r * .82);
    bolts.setMatrixAt(i, m4.compose(pos, q, scl));
  }
  bolts.instanceMatrix.needsUpdate = true;
  bolts.computeBoundingBox(); bolts.computeBoundingSphere();
  g.add(bolts);
  return g;
}

/** Válvula gaveta/esfera com volante. */
export function valve(r = .35, mat = M.pipeRed) {
  const g = new THREE.Group();
  const body = sphere(r * 1.25, mat); body.userData.batchKind = 'valve'; g.add(body);
  const stem = cyl(r * .45, r * .45, r * 1.6, M.steelDark, 0, r * 1.2, 0); stem.userData.batchKind = 'valve'; g.add(stem);
  const wheel = new THREE.Mesh(cachedGeo(`vt${r}`, () => new THREE.TorusGeometry(r * 1.15, r * .16, 8, 24)), mat);
  wheel.userData.batchKind = 'valve';
  wheel.rotation.x = Math.PI / 2; wheel.position.y = r * 2.1; wheel.castShadow = true;
  g.add(wheel);
  for (let i = 0; i < 3; i++) {
    const spoke = box(r * 2.2, r * .14, r * .14, mat, 0, r * 2.1, 0);
    spoke.userData.batchKind = 'valve';
    spoke.rotation.y = (i / 3) * Math.PI; g.add(spoke);
  }
  return g;
}

/** Atuador pneumático/hidráulico de válvula ESD (cilindro + garrafa). */
export function actuator(r = .5) {
  const g = new THREE.Group();
  g.add(cyl(r, r, r * 2.6, M.yellow, 0, r * 1.6, 0));
  g.add(cyl(r * .55, r * .55, r * 2.2, M.steel, r * 1.5, r * 1.4, 0));
  g.add(box(r * 1.2, r * .8, r * .8, M.steelDark, 0, r * .3, 0));
  return g;
}

/** Vaso de pressão horizontal com tampos elipsoidais, bocais e selas. */
export function horizontalVessel(len, r, mat = M.white) {
  const g = new THREE.Group();
  const body = cyl(r, r, len, mat, 0, 0, 0, 28); body.rotation.z = Math.PI / 2; g.add(body);
  for (const s of [-1, 1]) {
    const cap = sphere(r, mat, s * len / 2, 0, 0); cap.scale.x = .45; g.add(cap);
    const saddle = box(r * .7, r * 1.15, r * 1.7, M.steelDark, s * len * .32, -r * 1.35, 0); g.add(saddle);
  }
  g.add(cyl(r * .22, r * .22, r * .9, M.pipe, -len * .28, r * 1.05, 0));       // bocal entrada
  g.add(cyl(r * .18, r * .18, r * .9, M.pipe, len * .3, r * 1.05, 0));        // bocal gás
  const manway = cyl(r * .42, r * .42, r * .3, M.steelDark, len / 2 + r * .42, 0, 0, 20);
  manway.rotation.z = Math.PI / 2; g.add(manway);
  return g;
}

/** Vaso vertical (scrubber/KO drum) com saia, tampos e bocais. */
export function verticalVessel(h, r, mat = M.white) {
  const g = new THREE.Group();
  g.add(cyl(r, r, h, mat, 0, h / 2, 0, 28));
  const top = sphere(r, mat, 0, h, 0); top.scale.y = .5; g.add(top);
  g.add(cyl(r * 1.02, r * 1.05, h * .22, M.steelDark, 0, h * .11, 0, 28));    // saia
  g.add(cyl(r * .3, r * .3, r * 1.4, M.pipe, 0, h + r * .8, 0));              // saída gás topo
  const inlet = cyl(r * .28, r * .28, r * 1.6, M.pipe, r * 1.1, h * .78, 0);
  inlet.rotation.z = Math.PI / 2; g.add(inlet);
  const manway = cyl(r * .4, r * .4, r * .3, M.steelDark, 0, h * .3, r * 1.02, 20);
  manway.rotation.x = Math.PI / 2; g.add(manway);
  // escada + plataforma
  for (let i = 0; i < Math.floor(h / .55); i++)
    g.add(box(.55, .06, .22, M.steelDark, -r - .35, .4 + i * .55, 0));
  g.add(box(1.4, .1, 1.4, M.steelDark, -r - .4, h * .82, 0));
  return g;
}

/** Treliça (lattice) entre dois pontos — torre, boom do flare, lança de
 *  guindaste. v4.3.0: membros em UM InstancedMesh por treliça (cilindro
 *  unitário compartilhado, escala (r, comprimento, r) por instância) —
 *  as 15 treliças do navio somavam ~1.100 meshes/draw calls, agora são 15.
 *  Código do Gemini 3.8 Flash arbitrado pelo Muse (docs/research/
 *  gemini-lattice-instanced-v43.md): escala não-uniforme mantém normais
 *  corretas (matriz normal inversa no shader) e o raycast do InstancedMesh
 *  inverte a matriz da instância. computeBoundingBox/Sphere após preencher
 *  as instâncias: sem isso o frustum culling e o Box3 do foco de câmera
 *  enxergariam só a geometria unitária (raio 1 na origem). */
const _unitCylGeo = new THREE.CylinderGeometry(1, 1, 1, 8);
const _barPos = new THREE.Vector3(), _barDir = new THREE.Vector3();
const _barScale = new THREE.Vector3(), _barQuat = new THREE.Quaternion();
const _barMat4 = new THREE.Matrix4(), _yAxis = new THREE.Vector3(0, 1, 0);
export function lattice(a, b, w0, w1, mat = M.steel, bays = 8) {
  const g = new THREE.Group();
  const va = V(a), vb = V(b);
  const axis = vb.clone().sub(va).normalize();
  const up = Math.abs(axis.y) > .9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const side = new THREE.Vector3().crossVectors(axis, up).normalize();
  const upv = new THREE.Vector3().crossVectors(side, axis).normalize();
  const corner = (t, sx, sy) => {
    const w = (w0 + (w1 - w0) * t) / 2;
    return va.clone().lerp(vb, t).addScaledVector(side, sx * w).addScaledVector(upv, sy * w);
  };
  const signs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const im = new THREE.InstancedMesh(_unitCylGeo, mat, 4 + (bays + 1) * 4 + bays * 4);
  im.castShadow = true; im.receiveShadow = true;
  let idx = 0;
  const setBar = (p1, p2, r) => {
    _barPos.copy(p1).add(p2).multiplyScalar(.5);
    _barDir.subVectors(p2, p1);
    const len = _barDir.length();
    if (len > 1e-6) _barQuat.setFromUnitVectors(_yAxis, _barDir.multiplyScalar(1 / len));
    else _barQuat.identity();
    _barScale.set(r, len, r);
    im.setMatrixAt(idx++, _barMat4.compose(_barPos, _barQuat, _barScale));
  };
  for (const [sx, sy] of signs)                       // montantes principais
    setBar(corner(0, sx, sy), corner(1, sx, sy), .14);
  for (let i = 0; i <= bays; i++) {
    const t = i / bays;
    for (let k = 0; k < 4; k++) {
      const [sx, sy] = signs[k], [tx, ty] = signs[(k + 1) % 4];
      setBar(corner(t, sx, sy), corner(t, tx, ty), .07);          // travessa
      if (i < bays)
        setBar(corner(t, sx, sy), corner((i + 1) / bays, tx, ty), .055);  // diagonal
    }
  }
  im.instanceMatrix.needsUpdate = true;
  im.computeBoundingBox(); im.computeBoundingSphere();
  g.add(im);
  return g;
}

/** Guarda-corpo ao longo de um segmento reto (v3.0: montantes em
 *  InstancedMesh — o convés principal tinha ~170 meshes só de montantes;
 *  agora é 1 draw call por segmento. Toe plate de 150 mm, montantes a ≤1,5 m e três trilhos:
 *  DOCUMENTADO (regras IMO/LR de guarda-corpos, imorules.com).) */
const _postGeo = new THREE.CylinderGeometry(.035, .035, 1.1, 6);
export function railing(a, b, mat = M.yellow) {
  const g = new THREE.Group();
  const va = V(a), vb = V(b); const len = va.distanceTo(vb);
  const n = Math.max(2, Math.ceil(len / 1.5));
  const posts = new THREE.InstancedMesh(_postGeo, mat, n + 1);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i <= n; i++) {
    const p = va.clone().lerp(vb, i / n);
    m4.makeTranslation(p.x, p.y + .55, p.z);
    posts.setMatrixAt(i, m4);
  }
  posts.instanceMatrix.needsUpdate = true;
  posts.castShadow = true; posts.receiveShadow = true;
  posts.frustumCulled = false;   // boundingSphere da geometria unitária não cobre as instâncias
  g.add(posts);
  for (const h of [1.1, .72, .36])
    g.add(pipeBetween([va.x, va.y + h, va.z], [vb.x, vb.y + h, vb.z], .04, mat, 6));
  // toe plate (rodapé) de 150 mm ao longo da base
  const toe = box(len, .15, .03, mat);
  toe.position.copy(va).add(vb).multiplyScalar(.5); toe.position.y += .075;
  toe.rotation.y = -Math.atan2(vb.z - va.z, vb.x - va.x);
  g.add(toe);
  return g;
}

/** Rótulo flutuante (sprite) com o nome da peça. */
export function label(text, pos, color = '#ffffff', scale = 1) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(4,18,32,.78)';
  const w = Math.min(500, 30 + text.length * 21);
  ctx.beginPath(); ctx.roundRect((512 - w) / 2, 14, w, 66, 16); ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 48);
  const tex = new THREE.CanvasTexture(c); tex.anisotropy = 8;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true }));
  sp.position.set(pos[0], pos[1], pos[2]);
  sp.scale.set(16.5 * scale, 3.1 * scale, 1);
  sp.renderOrder = 40;
  registry.labels.push(sp);
  return sp;
}

/** Halo aditivo (glow) barato no lugar de bloom seletivo — visível à noite. */
let glowTex = null;
export function glowSprite(color = 0xffe9b0, scale = 9) {
  if (!glowTex) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(.35, 'rgba(255,255,255,.45)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
    glowTex = new THREE.CanvasTexture(c); glowTex.anisotropy = 8;
  }
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  sp.scale.setScalar(scale);
  sp.renderOrder = 35;
  registry.glowSprites.push(sp);
  return sp;
}

/** Tripulante low-poly com macacão hi-vis e capacete. */
export function person(x, y, z, rotY = 0, suit = 0xd95d14) {
  const g = new THREE.Group();
  const suitMat = new THREE.MeshStandardMaterial({ color: suit, roughness: .85 });
  g.add(box(.34, .78, .2, suitMat, 0, .95, 0));                 // tronco
  g.add(box(.15, .62, .17, suitMat, -.11, .31, 0));             // pernas
  g.add(box(.15, .62, .17, suitMat, .11, .31, 0));
  g.add(box(.11, .58, .13, suitMat, -.27, 1.0, 0));             // braços
  g.add(box(.11, .58, .13, suitMat, .27, 1.0, 0));
  g.add(box(.36, .1, .22, M.hivis, 0, 1.08, 0));                // faixa refletiva
  g.add(sphere(.14, M.skin, 0, 1.52, 0));                       // cabeça
  const helmet = sphere(.165, M.white, 0, 1.58, 0); helmet.scale.y = .72; g.add(helmet);
  g.position.set(x, y, z); g.rotation.y = rotY;
  return g;
}

/** Peixe simples (corpo + cauda) para a vida marinha. */
export function fish(scale = 1) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x7fb6c9, roughness: .4, metalness: .5, transparent: true, opacity: .85 });
  const body = sphere(.5, mat); body.scale.set(1.9, .62, .34); g.add(body);
  const tail = box(.5, .62, .06, mat, -1.05, 0, 0); tail.rotation.z = .0; g.add(tail);
  const fin = box(.5, .34, .05, mat, -.05, .34, 0); fin.rotation.z = -.4; g.add(fin);
  g.scale.setScalar(scale);
  return g;
}


// ---------- batching de tubulações e válvulas (v5.1.0) ----------
/**
 * Consolida tubos em InstancedMesh e componentes de válvulas em BatchedMesh.
 * Cada lote fica na raiz direta do sistema/navio, preservando suas animações.
 * O mapa por instância mantém o picking e o catálogo por peça.
 */
export function finalizeRenderBatches(scene) {
  const candidates = [];
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!o.isMesh || !o.userData.batchKind || !o.parent || !o.material || Array.isArray(o.material)) return;
    if (o.userData.noBatch || o.material.transparent || o.material.opacity < 1) return;
    let ancestor = o.parent, protectedTree = false;
    while (ancestor && ancestor !== scene) {
      if (ancestor.userData?.noBatchSubtree) { protectedTree = true; break; }
      ancestor = ancestor.parent;
    }
    if (!protectedTree) candidates.push(o);
  });
  if (!candidates.length) return { pipes: 0, primitives: 0, valveParts: 0, batches: 0 };

  const groups = new Map();
  const rootOf = (obj) => {
    let root = obj;
    while (root.parent && root.parent !== scene) root = root.parent;
    return root.parent === scene ? root : scene;
  };
  for (const mesh of candidates) {
    const root = rootOf(mesh), kind = mesh.userData.batchKind;
    const system = mesh.userData.system || '';
    const geometryKey = kind === 'valve' ? '' : mesh.geometry.uuid;
    const key = [root.uuid, kind, system, mesh.material.uuid, geometryKey,
      mesh.userData.partId ? 'pickable' : 'static', mesh.renderOrder,
      mesh.castShadow ? 1 : 0, mesh.receiveShadow ? 1 : 0, mesh.layers.mask].join('|');
    if (!groups.has(key)) groups.set(key, { root, kind, material: mesh.material, system, pickable: false, meshes: [] });
    const group = groups.get(key);
    group.pickable ||= !!mesh.userData.partId;
    group.meshes.push(mesh);
  }

  const removed = new Set(), replacements = [];
  let pipeCount = 0, primitiveCount = 0, valvePartCount = 0, batchCount = 0;
  const relative = new THREE.Matrix4(), inverseRoot = new THREE.Matrix4();
  for (const group of groups.values()) {
    const { root, kind, material, system, meshes } = group;
    if (meshes.length < 2) continue;
    root.updateWorldMatrix(true, false);
    inverseRoot.copy(root.matrixWorld).invert();

    if (kind === 'pipe' || kind === 'primitive') {
      const instanced = new THREE.InstancedMesh(meshes[0].geometry, material, meshes.length);
      instanced.name = kind === 'pipe' ? 'NSAbissal:InstancedPipes' : 'NSAbissal:InstancedPrimitives';
      instanced.userData.isRenderBatch = true;
      instanced.userData.batchPickable = group.pickable;
      instanced.userData.batchKind = kind;
      instanced.userData.system = system || undefined;
      instanced.userData.origMaterial = material;
      instanced.userData.instancePartIds = [];
      instanced.renderOrder = meshes[0].renderOrder;
      instanced.layers.mask = meshes[0].layers.mask;
      instanced.castShadow = meshes.some(m => m.castShadow);
      instanced.receiveShadow = meshes.some(m => m.receiveShadow);
      for (let i = 0; i < meshes.length; i++) {
        const source = meshes[i];
        source.updateWorldMatrix(true, false);
        relative.multiplyMatrices(inverseRoot, source.matrixWorld);
        instanced.setMatrixAt(i, relative);
        const partId = source.userData.partId || null;
        instanced.userData.instancePartIds[i] = partId;
        if (partId) {
          if (!registry.batchBounds) registry.batchBounds = new Map();
          if (!registry.batchBounds.has(partId)) registry.batchBounds.set(partId, []);
          registry.batchBounds.get(partId).push(new THREE.Box3().setFromObject(source));
        }
        removed.add(source);
      }
      instanced.instanceMatrix.needsUpdate = true;
      instanced.computeBoundingBox();
      instanced.computeBoundingSphere();
      root.add(instanced);
      if (group.pickable) replacements.push(instanced);
      if (kind === 'pipe') pipeCount += meshes.length;
      else primitiveCount += meshes.length;
      batchCount++;
      continue;
    }

    const unique = new Map();
    let maxVertices = 0, maxIndices = 0;
    for (const source of meshes) if (!unique.has(source.geometry.uuid)) {
      unique.set(source.geometry.uuid, source.geometry);
      maxVertices += source.geometry.getAttribute('position').count;
      maxIndices += source.geometry.index ? source.geometry.index.count : source.geometry.getAttribute('position').count;
    }
    const batched = new THREE.BatchedMesh(meshes.length, maxVertices, maxIndices, material);
    batched.name = 'NSAbissal:BatchedValves';
    batched.userData.isRenderBatch = true;
    batched.userData.batchPickable = group.pickable;
    batched.userData.batchKind = 'valve';
    batched.userData.system = system || undefined;
    batched.userData.origMaterial = material;
    batched.userData.batchPartIds = [];
    batched.renderOrder = meshes[0].renderOrder;
    batched.layers.mask = meshes[0].layers.mask;
    batched.castShadow = meshes.some(m => m.castShadow);
    batched.receiveShadow = meshes.some(m => m.receiveShadow);
    const geometryIds = new Map();
    for (const [uuid, geometry] of unique) geometryIds.set(uuid, batched.addGeometry(geometry));
    for (const source of meshes) {
      source.updateWorldMatrix(true, false);
      relative.multiplyMatrices(inverseRoot, source.matrixWorld);
      const batchId = batched.addInstance(geometryIds.get(source.geometry.uuid));
      batched.setMatrixAt(batchId, relative);
      const partId = source.userData.partId || null;
      batched.userData.batchPartIds[batchId] = partId;
      if (partId) {
        if (!registry.batchBounds) registry.batchBounds = new Map();
        if (!registry.batchBounds.has(partId)) registry.batchBounds.set(partId, []);
        registry.batchBounds.get(partId).push(new THREE.Box3().setFromObject(source));
      }
      removed.add(source);
    }
    batched.computeBoundingBox();
    batched.computeBoundingSphere();
    root.add(batched);
    if (group.pickable) replacements.push(batched);
    valvePartCount += meshes.length;
    batchCount++;
  }
  if (removed.size) {
    registry.pickables = registry.pickables.filter(mesh => !removed.has(mesh));
    registry.pickables.push(...replacements);
    for (const mesh of removed) mesh.parent?.remove(mesh);
  }
  return { pipes: pipeCount, primitives: primitiveCount, valveParts: valvePartCount, batches: batchCount };
}

export function getGeometryCacheStats() {
  return { geometries: _geoCache.size };
}
