import * as THREE from 'three';
import { M, box, cyl, sphere, pipeBetween, lattice, railing, label, person, fish, plateTexture, glowSprite } from './builders.js?v=5.25.0';
import { registerPart, registry } from './catalog.js?v=5.25.0';
import { buildCrewMember } from './crew.js?v=5.25.0';
import { DECK_HATCHES, deckTieDownPoints } from './nav-zones.js?v=5.25.0';

// NS Abissal — dimensões de referência (classe Samsung 12000 / 7ª geração):
// LOA 228 m · boca 42 m · pontal 19 m · calado de operação ~12 m
// Torre 78 m · moonpool 26 × 12,5 m · BOP 18¾" 15.000 psi · DP3, 6 azimutais
export const DECK_Y = 20;          // convés principal acima da linha d'água
export const BOW_X = 114, STERN_X = -114, HALF_BEAM = 21;
export const BOOT_TOP_Y = 2.2, BOOT_BOT_Y = -0.2;
export const MOONPOOL = { cx: 8, lenX: 26, widZ: 12.5 };

// Loft de seções: [x, meia-boca no convés, meia-boca no fundo, y do fundo]
// Inclui estações x=-5 e x=21 (bordas do moonpool) sem alterar o perfil externo.
export const HULL_SECTIONS = [
  [-114, 17.5, 13, -6], [-108, 20.4, 17, -11], [-92, 21, 19.5, -12],
  [-50, 21, 20.2, -12], [-5, 21, 20.2, -12], [21, 21, 20.2, -12],
  [50, 21, 20.2, -12], [82, 20.6, 18.5, -11.6], [98, 18.5, 13.5, -9.5],
  [108, 13.5, 6.5, -5], [114, 4.5, 1.2, 2], [115.5, .4, .2, 9],
];

export function hullSectionAt(x) {
  const secs = HULL_SECTIONS;
  if (x <= secs[0][0]) return secs[0];
  if (x >= secs[secs.length - 1][0]) return secs[secs.length - 1];
  for (let i = 0; i < secs.length - 1; i++) {
    const a = secs[i], b = secs[i + 1];
    if (x >= a[0] && x <= b[0]) {
      const t = (x - a[0]) / (b[0] - a[0]);
      return [x, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t];
    }
  }
  return secs[secs.length - 1];
}

export function hullProfileZ(s, y) {
  const [, hb, hbb, yb] = s;
  if (y >= 8) return hb;
  if (y >= -2) return hb * (1 - 0.01 * ((8 - y) / 10));
  const yChine = yb + 2.5;
  if (y >= yChine) {
    const t = (-2 - y) / Math.max(0.001, -2 - yChine);
    return hb * 0.99 + (hbb - hb * 0.99) * t;
  }
  if (y > yb) {
    const t = (yChine - y) / 2.5;
    return hbb + (hbb * 0.55 - hbb) * t;
  }
  return hbb * 0.55;
}

export function hullHalfBeamAt(x, y) {
  return hullProfileZ(hullSectionAt(x), y);
}

function hullGeometry() {
  const sections = HULL_SECTIONS;
  const cTop = new THREE.Color(0x1b3a5c), cBoot = new THREE.Color(0x10151a), cBot = new THREE.Color(0x7a2418);
  const paintColor = (y, band) => (band === 'top' ? cTop : band === 'boot' ? cBoot : band === 'bot' ? cBot : (y > BOOT_TOP_Y ? cTop : (y >= BOOT_BOT_Y ? cBoot : cBot)));
  // Anéis extras nas cotas de boot-top/linha d'água (fronteiras secas de pintura)
  const sidePt = (s, y, side, band) => {
    const yc = Math.max(y, s[3]);
    return [s[0], yc, side * hullProfileZ(s, yc), band];
  };
  const sideRingLevels = [
    [DECK_Y, 'top'], [8, 'top'], [BOOT_TOP_Y + 0.04, 'top'], [BOOT_TOP_Y, 'boot'],
    [BOOT_BOT_Y + 0.04, 'boot'], [BOOT_BOT_Y, 'bot'], [-2, 'bot'],
  ];
  const ring = (s) => {
    const [x, , hbb, yb] = s;
    const pts = [];
    for (const [y, band] of sideRingLevels) pts.push(sidePt(s, y, -1, band));
    pts.push([x, yb + 2.5, -hbb, 'bot']);
    pts.push([x, yb, -hbb * .55, 'bot']);
    pts.push([x, yb, hbb * .55, 'bot']);
    pts.push([x, yb + 2.5, hbb, 'bot']);
    for (let k = sideRingLevels.length - 1; k >= 0; k--) {
      const [y, band] = sideRingLevels[k];
      pts.push(sidePt(s, y, 1, band));
    }
    return pts;
  };
  const rings = sections.map(ring);
  const pos = [], col = [], uv = [], idx = [];
  rings.forEach((r) => r.forEach(([x, y, z, band]) => {
    pos.push(x, y, z);
    uv.push(x / 40, y / 10);   // UV em metros: fiada (strake) de 2,5 m, chapa ~10 m (issue #80)
    const c = paintColor(y, band);
    col.push(c.r, c.g, c.b);
  }));
  const n = rings[0].length;
  const botLeftIdx = sideRingLevels.length + 1;   // j do canto esquerdo do fundo plano
  for (let i = 0; i < rings.length - 1; i++)
    for (let j = 0; j < n - 1; j++) {
      if (j === botLeftIdx) continue;   // fundo plano gerado abaixo com recorte do moonpool
      const a = i * n + j, b = a + n;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }

  const mpMinX = MOONPOOL.cx - MOONPOOL.lenX / 2;
  const mpMaxX = MOONPOOL.cx + MOONPOOL.lenX / 2;
  const mpHalfZ = MOONPOOL.widZ / 2;
  const addQuad = (p00, p01, p10, p11, color, flip = false) => {
    const base = pos.length / 3;
    for (const [x, y, z] of [p00, p01, p10, p11]) {
      pos.push(x, y, z);
      uv.push(x / 40, z / 10);
      col.push(color[0], color[1], color[2]);
    }
    if (flip) idx.push(base, base + 2, base + 1, base + 2, base + 3, base + 1);
    else idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
  };

  // Tampa do convés (normal +Y) com recorte real do moonpool x=[-5,21], z=[-6.25,6.25]
  const deckCol = [.13, .27, .19];
  for (let i = 0; i < sections.length - 1; i++) {
    const [x0, hb0] = sections[i], [x1, hb1] = sections[i + 1];
    const inMoon = x0 >= mpMinX - 1e-4 && x1 <= mpMaxX + 1e-4;
    if (inMoon) {
      addQuad([x0, DECK_Y, -hb0], [x0, DECK_Y, -mpHalfZ], [x1, DECK_Y, -hb1], [x1, DECK_Y, -mpHalfZ], deckCol);
      addQuad([x0, DECK_Y, mpHalfZ], [x0, DECK_Y, hb0], [x1, DECK_Y, mpHalfZ], [x1, DECK_Y, hb1], deckCol);
    } else {
      addQuad([x0, DECK_Y, -hb0], [x0, DECK_Y, hb0], [x1, DECK_Y, -hb1], [x1, DECK_Y, hb1], deckCol);
    }
  }
  // Fundo plano (normal -Y) com recorte real do moonpool
  const botCol = [cBot.r, cBot.g, cBot.b];
  for (let i = 0; i < sections.length - 1; i++) {
    const [x0, , hbb0, yb0] = sections[i], [x1, , hbb1, yb1] = sections[i + 1];
    const z0 = hbb0 * .55, z1 = hbb1 * .55;
    const inMoon = x0 >= mpMinX - 1e-4 && x1 <= mpMaxX + 1e-4;
    if (inMoon) {
      addQuad([x0, yb0, -z0], [x0, yb0, -mpHalfZ], [x1, yb1, -z1], [x1, yb1, -mpHalfZ], botCol, true);
      addQuad([x0, yb0, mpHalfZ], [x0, yb0, z0], [x1, yb1, mpHalfZ], [x1, yb1, z1], botCol, true);
    } else {
      addQuad([x0, yb0, -z0], [x0, yb0, z0], [x1, yb1, -z1], [x1, yb1, z1], botCol, true);
    }
  }

  // Tampas das extremidades (popa transom + proa): leque do anel com fronteiras secas
  for (const ri of [0, rings.length - 1]) {
    const ringPts = rings[ri], cx = ringPts[0][0];
    const ci = pos.length / 3;
    pos.push(cx, 4, 0); uv.push(0, 4 / 10);   // tampa no plano YZ: u=z/10, v=y/10 (fiada 2,5 m) col.push(cTop.r, cTop.g, cTop.b);
    ringPts.forEach(([x, y, z, band]) => {
      pos.push(x, y, z); uv.push(z / 10, y / 10);
      const c = paintColor(y, band); col.push(c.r, c.g, c.b);
    });
    // Winding p/ fora (QA v5.19.0: transom invisível de ré — normal
    // apontava p/ dentro e o FrontSide culava a tampa; idem na proa).
    for (let j = 0; j < ringPts.length - 1; j++)
      ri === 0 ? idx.push(ci, ci + 1 + j, ci + 1 + j + 1) : idx.push(ci, ci + 1 + j + 1, ci + 1 + j);
    ri === 0 ? idx.push(ci, ci + ringPts.length, ci + 1) : idx.push(ci, ci + 1, ci + ringPts.length);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  return geo;
}

function windowTexture(cols, rows, lit = .55, emissiveOnly = false) {
  const c = document.createElement('canvas'); c.width = cols * 26; c.height = rows * 26;
  const ctx = c.getContext('2d');
  ctx.fillStyle = emissiveOnly ? '#000000' : '#eef2f5'; ctx.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    ctx.fillStyle = Math.random() < lit ? '#ffd27a' : (emissiveOnly ? '#000000' : '#16324a');
    ctx.fillRect(i * 26 + 6, j * 26 + 6, 14, 13);
  }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}


// prisma vertical a partir de planta (x,z): cantos chanfrados/curvos, sem caixa
function prism(points, height, mat, x=0, y=0, z=0) {
  const shape = new THREE.Shape();
  points.forEach(([px,pz],i)=> i?shape.lineTo(px,-pz):shape.moveTo(px,-pz));
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape,{depth:height,bevelEnabled:false});
  geo.rotateX(-Math.PI/2);
  const m = new THREE.Mesh(geo,mat); m.position.set(x,y,z);
  m.castShadow=true; m.receiveShadow=true; return m;
}
const chamfer=(lx,lz,c)=>[[-lx/2+c,-lz/2],[lx/2-c,-lz/2],[lx/2,-lz/2+c],[lx/2,lz/2-c],[lx/2-c,lz/2],[-lx/2+c,lz/2],[-lx/2,lz/2-c],[-lx/2,-lz/2+c]];

export function buildShip(scene) {
  const ship = new THREE.Group(); scene.add(ship);
  const add = (obj, meta) => { ship.add(obj); if (meta) registerPart(obj, meta); return obj; };

  // ---------- casco ----------
  const hullMat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: .52, metalness: .35,
    map: plateTexture({ seed: 61, plates: 4, contrast: .24, seam: .58, streaks: 34 }),
    roughnessMap: plateTexture({ seed: 62, plates: 4, contrast: .3, seam: .15, streaks: 6, srgb: false }),
  });
  const hull = new THREE.Mesh(hullGeometry(), hullMat);
  hull.castShadow = true; hull.receiveShadow = true;
  add(hull, {
    id: 'hull', system: 'estrutura', name: 'Casco — navio sonda DP3',
    brief: 'Casco de navio sonda de 7ª geração, 228 × 42 m, com moonpool central e posicionamento dinâmico DP3 para lâmina d’água ultraprofunda.',
    detail: '<p>Referência de classe adotada: Samsung 12000 (228 × 42 m, moonpool 25,6 × 12,48 m); Deepwater Aquila (238,4 × 42 m, moonpool 35 × 9,7 m) é referência comparativa, não a classe do NS Abissal. O casco em forma de navio permite navegar entre locações a ~12 nós e manter posição só com propulsores, sem âncoras, em águas de até ~3.600 m.</p><p>Abaixo da linha d’água, tinta anti-incrustante vermelha. As placas, costuras de solda e escorridos são textura procedural (fiadas de 2,5 m e chapas de ~10 m — REFERÊNCIA TÍPICA de construção naval; desenho da textura é HIPÓTESE visual); dimensões do casco são HIPÓTESE DE PROJETO da classe.</p>',
    material: 'Aço naval AH36/DH36 soldado, tinta epóxi + anti-incrustante',
    dimensions: 'LOA 228 m · boca 42 m · pontal 19 m · calado ~12 m',
    standard: 'ABS / DNV MODU · IMO MODU Code',
  });

  // bulbo de proa + nome no casco (placas)
  add(sphere(2.6, M.hullRed, 113, -6, 0)).scale.set(2.2, 1, .8);
  for (const s of [-1, 1]) {
    const plate = box(34, 3.4, .3, M.white, 84, 15.5, s * 20.9);
    add(plate);
  }

  // ---------- superestrutura / acomodações (proa) ----------
  const accom = new THREE.Group(); accom.position.x = -10;
  const winTex = windowTexture(22, 6);
  const winEmi = windowTexture(22, 6, .55, true);
  for (const t of [winTex, winEmi]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1/36, 1/21); }
  const winMat = new THREE.MeshStandardMaterial({ map: winTex, emissiveMap: winEmi,
    emissive: 0xffc978, emissiveIntensity: 0, roughness: .55, metalness: .1 });
  (registry.windowMats ??= []).push(winMat);
  accom.add(prism(chamfer(34,36,5), 21, winMat, 88, DECK_Y, 0));
  accom.add(prism(chamfer(36,38,5.5), 1.2, M.steelDark, 88, DECK_Y + 21, 0));
  // ponte de comando oca: parapeito, núcleo interno e faixa envidraçada
  // seguindo o perímetro chanfrado (face frontal x=106 |z|<=14; chanfros
  // x+|z|=120; ré x=93). Interior legível através do vidro translúcido.
  accom.add(prism(chamfer(13,40,6), 1.5, M.white, 99.5, DECK_Y + 22.1, 0)); // parapeito
  accom.add(prism(chamfer(12.8,39.8,5.9), .16, M.steelDark, 99.5, DECK_Y + 22.1, 0)); // piso/soleira interna
  accom.add(prism(chamfer(5,34,2), 4.6, M.steelDark, 95.5, DECK_Y + 22.1, 0)); // núcleo interno (ré)
  accom.add(prism(chamfer(14,41,6.5), .7, M.steelDark, 99.5, DECK_Y + 26.7, 0)); // teto
  const bridgeGlass = new THREE.MeshPhysicalMaterial({ color: 0x16384d, roughness: .08, metalness: .1,
    transparent: true, opacity: .5, envMapIntensity: 1.6, side: THREE.DoubleSide });
  const glassY = DECK_Y + 25.15; // faixa 23,6..26,7 (sobre o parapeito, sob o teto)
  for (let i = 0; i < 8; i++) { const gz = -12.25 + i * 3.5; // painéis frontais
    const pane = box(.18, 3.1, 3.4, bridgeGlass, 106.05, glassY, gz);
    pane.rotation.z = -.06; accom.add(pane); }
  for (let i = 0; i <= 8; i++) // montantes frontais apoiados no parapeito/teto
    accom.add(box(.24, 3.1, .22, M.steelDark, 106.05, glassY, -14 + i * 3.5));
  for (const s of [-1, 1]) { // painéis dos chanfros de vante e de ré + ré
    const fwd = box(.18, 3.1, 8.2, bridgeGlass, 103.06, glassY, s * 17.06);
    fwd.rotation.y = -s * Math.PI / 4; accom.add(fwd);
    const aft = box(.18, 3.1, 8.2, bridgeGlass, 96.06, glassY, s * 17.06);
    aft.rotation.y = s * Math.PI / 4; accom.add(aft);
    accom.add(box(.24, 3.1, .24, M.steelDark, 106, glassY, s * 14)); // canto vante
    accom.add(box(.24, 3.1, .24, M.steelDark, 100, glassY, s * 20)); // canto lateral
    accom.add(box(.24, 3.1, .24, M.steelDark, 93, glassY, s * 14)); } // canto ré
  accom.add(box(.18, 3.1, 27.6, bridgeGlass, 92.95, glassY, 0)); // painel de ré
  // consoles DP/navegação recuados dentro do perímetro envidraçado:
  // corpo x 103,1..104,1, telas até x~104,45 — atrás da face frontal
  // (x=106) e dos chanfros (x+|z|=120); cadeiras em x~102, visíveis.
  const consoles = new THREE.Group();
  const screenMat = new THREE.MeshStandardMaterial({ color: 0x0a2e3a, emissive: 0x1fb6d4,
    emissiveIntensity: .9, roughness: .3 });
  for (let i = 0; i < 6; i++) { const cz = -13.75 + i * 5.5;
    consoles.add(box(1.0, 1.15, 3.4, M.steelDark, 103.6, DECK_Y + 22.85, cz));
    const desk = box(1.2, .14, 3.6, M.steel, 103.6, DECK_Y + 23.5, cz);
    desk.rotation.z = -.22; consoles.add(desk);
    for (const dz of [-1.05, 0, 1.05]) {
      const scr = box(.1, .95, .95, screenMat, 104.25, DECK_Y + 24.15, cz + dz);
      scr.rotation.z = -.28; consoles.add(scr);
      consoles.add(box(.5, .08, .12, M.steelDark, 104.0, DECK_Y + 23.72, cz + dz)); } // braço da tela
    consoles.add(cyl(.3, .36, .85, M.steelDark, 102.2, DECK_Y + 22.7, cz, 10)); // pedestal cadeira
    consoles.add(box(.85, .16, .85, M.rubber, 102.2, DECK_Y + 23.2, cz)); // assento
    consoles.add(box(.16, 1.1, .8, M.rubber, 101.78, DECK_Y + 23.85, cz)); } // encosto
  for (const s of [-1, 1]) { // consoles das asas paralelos ao chanfro, dentro dele
    const wing = new THREE.Group();
    wing.position.set(101.8, 0, s * 17.2); wing.rotation.y = (2 - s) * Math.PI / 4; // +z local = normal externa do chanfro
    wing.add(box(3.2, 1.15, .9, M.steelDark, 0, DECK_Y + 22.85, 0));
    wing.add(box(3.3, .14, 1.05, M.steel, 0, DECK_Y + 23.5, 0));
    const scr = box(1.4, .9, .1, screenMat, 0, DECK_Y + 24.15, .52);
    scr.rotation.x = .25; wing.add(scr);
    wing.add(cyl(.3, .36, .85, M.steelDark, 0, DECK_Y + 22.7, -1.15, 10));
    wing.add(box(.85, .16, .85, M.rubber, 0, DECK_Y + 23.2, -1.15));
    wing.add(box(.8, 1.1, .16, M.rubber, 0, DECK_Y + 23.85, -1.57));
    consoles.add(wing); }
  accom.add(consoles);
  registerPart(consoles, {
    id: 'bridge-consoles', system: 'dp', name: 'Consoles do passadiço (DP/navegação)',
    brief: 'Fileira de consoles com telas de DP, ECDIS, radar e comunicações atrás dos vidros inclinados da ponte.',
    detail: '<p>Seis estações frontais e uma em cada asa de ponte, com telas inclinadas legíveis através do vidro. Arranjo típico de ponte DP3 com visão para o helideck à vante e para as asas sobre os costados (HIPÓTESE de arranjo; equipamentos reais variam por unidade).</p><p>De perto, as faces das telas são carregadas sob demanda (DP, ECDIS, radar, conning, CCTV e status): conteúdo REFERÊNCIA TÍPICA/HIPÓTESE visual; DP3 e os seis azimutais são características do projeto.</p>',
    material: 'Consoles de aço, telas LCD, cadeiras de operador',
    dimensions: '6 estações frontais + 2 de asa, recuadas atrás do envidraçado',
    standard: 'IMO MSC/Circ.645 (DP) · SOLAS V',
  });
  // mastro, yardarms, radares e antenas (grupo registrado antes do pai)
  const mast = new THREE.Group();
  mast.add(pipeBetween([94, DECK_Y + 22, 0], [94, DECK_Y + 40.25, 0], .28, M.steel));
  mast.add(cyl(.9, 1.15, 1.6, M.steelDark, 94, DECK_Y + 22.6, 0, 12)); // base/pedestal
  for (const [yy, len] of [[DECK_Y + 37.6, 11], [DECK_Y + 34.8, 8.5]]) {
    mast.add(pipeBetween([94, yy, -len / 2], [94, yy, len / 2], .09, M.steel)); // yardarm
    for (const s of [-1, 1])
      mast.add(pipeBetween([94, yy, s * (len / 2 - .3)], [94, yy + 2.6, s * (len / 2 - .3)], .035, M.steelDark)); // whips VHF
  }
  mast.add(box(3.4, .16, 3.4, M.steelDark, 94, DECK_Y + 32.2, 0)); // plataforma
  mast.add(railing([92.4, DECK_Y + 32.28, -1.6], [92.4, DECK_Y + 32.28, 1.6], M.yellow));
  mast.add(railing([95.6, DECK_Y + 32.28, -1.6], [95.6, DECK_Y + 32.28, 1.6], M.yellow));
  for (const s of [-1, 1]) // montantes da escada de gato, do teto à plataforma
    mast.add(pipeBetween([93.55, DECK_Y + 27.4, s * .31], [93.55, DECK_Y + 32.28, s * .31], .045, M.steelDark));
  for (let i = 0; i < 6; i++) // degraus entre os montantes
    mast.add(box(.08, .08, .62, M.steelDark, 93.55, DECK_Y + 28 + i * .8, 0));
  for (const yy of [28.2, 30.2, 32.1]) // afastadores escada->mastro
    mast.add(pipeBetween([93.55, DECK_Y + yy, 0], [94, DECK_Y + yy, 0], .04, M.steelDark));
  mast.add(cyl(.55, .7, .8, M.steelDark, 94, DECK_Y + 35.55, 0, 12)); // pedestal radar S
  mast.add(box(7, .35, 1.1, M.white, 94, DECK_Y + 36.1, 0));
  mast.add(cyl(.45, .62, .75, M.steelDark, 94, DECK_Y + 32.65, 0, 12)); // pedestal radar X sobre a plataforma
  mast.add(cyl(.34, .4, .35, M.steel, 94, DECK_Y + 33.15, 0, 12)); // mancal até a barra
  const radar = box(5.4, .3, .8, M.white, 94, DECK_Y + 33.45, 0); radar.userData.noBatch = true; mast.add(radar);
  registry.animated.push((t) => { radar.rotation.y = t * 1.4; });
  mast.add(sphere(.55, M.white, 91.8, DECK_Y + 23.1, 5.5)); // domo GPS
  mast.add(cyl(.3, .4, .9, M.steelDark, 91.8, DECK_Y + 22.55, 5.5, 10));
  mast.add(cyl(.14, .14, .3, M.steelDark, 94, DECK_Y + 39.1, 0, 10)); // cubo do anemômetro no mastro
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; // conchas com braços ao cubo
    mast.add(pipeBetween([94, DECK_Y + 39.1, 0],
      [94 + Math.cos(a) * .42, DECK_Y + 39.1, Math.sin(a) * .42], .035, M.steelDark));
    mast.add(sphere(.17, M.steelDark, 94 + Math.cos(a) * .42, DECK_Y + 39.1, Math.sin(a) * .42)); }
  mast.add(pipeBetween([94, DECK_Y + 30.6, 0], [95, DECK_Y + 30.6, 0], .07, M.steelDark)); // suporte buzina
  const horn = cyl(.16, .5, 1.3, M.white, 94.85, DECK_Y + 30.6, 0, 12); horn.rotation.z = Math.PI / 2; mast.add(horn);
  mast.add(pipeBetween([94, DECK_Y + 29.4, 0], [94.85, DECK_Y + 29.4, 0], .07, M.steelDark)); // braço holofote
  mast.add(box(.55, .55, .55, M.steelDark, 94.85, DECK_Y + 29.4, 0)); // holofote no braço
  const obstMat = new THREE.MeshStandardMaterial({ color: 0x550000, emissive: 0xff2222, emissiveIntensity: .8 });
  mast.add(sphere(.22, obstMat, 94, DECK_Y + 40.35, 0)); // luz de obstrução sobre o topo (40,25)
  accom.add(mast);
  registerPart(mast, {
    id: 'bridge-mast', system: 'dp', name: 'Mastro principal, radares e antenas',
    brief: 'Mastro sobre a ponte com radares de navegação X/S-band, yardarms com antenas VHF, GPS, anemômetro e luz de obstrução.',
    detail: '<p>Dois radares em pedestais (barra longa S-band fixa na modelagem e barra X-band girando), vergas com whips VHF, plataforma com guarda-corpo e escada de gato, domo GPS, anemômetro de conchas, buzina e holofote. Arranjo típico (HIPÓTESE); alturas garantem visada livre sobre a superestrutura.</p>',
    material: 'Aço pintado, antenas de fibra de vidro',
    dimensions: 'Mastro ~18 m sobre o teto da ponte · radares 7,0 e 5,4 m',
    standard: 'SOLAS V · IMO performance standards (radar/AIS)',
  });
  // radomes VSAT sobre pedestais apoiados no teto (topo local DECK_Y+22,2)
  const radomes = new THREE.Group();
  for (const [rz, rr, ry] of [[-12, 2.1, DECK_Y + 24.5], [12, 1.6, DECK_Y + 24]]) {
    radomes.add(cyl(rr * .62, rr * .78, 1.7, M.steelDark, 84, DECK_Y + 22.95, rz, 14));
    radomes.add(cyl(rr * .8, rr * .8, .22, M.steel, 84, DECK_Y + 23.85, rz, 14));
    radomes.add(sphere(rr, M.white, 84, ry, rz)); }
  accom.add(radomes);
  registerPart(radomes, {
    id: 'vsat-radomes', system: 'dp', name: 'Radomes VSAT',
    brief: 'Antenas satelitais estabilizadas sob radomes esféricos sobre pedestais no teto das acomodações.',
    detail: '<p>Comunicação de dados/voz com terra e redundância de referências DP via satélite. Pedestais apoiados no teto do bloco, sem flutuar na borda (HIPÓTESE de arranjo).</p>',
    material: 'Radome de fibra de vidro, pedestal de aço',
    dimensions: 'Ø 4,2 m e Ø 3,2 m',
    standard: 'SOLAS IV (GMDSS) · prática VSAT offshore',
  });
  // chaminés / exaustão dos geradores
  for (const z of [-9, -3, 3, 9]) {
    accom.add(cyl(1.15, 1.3, 9, M.steelDark, 73, DECK_Y + 25, z));
    accom.add(cyl(1.2, 1.2, 1.4, M.rubber, 73, DECK_Y + 29.6, z));
  }
  add(accom, {
    id: 'accommodation', system: 'safety', name: 'Acomodações e ponte de comando',
    brief: 'Bloco de acomodações para ~180 pessoas, ponte DP com visão de 360° e helideck na proa.',
    detail: '<p>Seis conveses de cabines, refeitório, hospital, sala de controle DP e ponte de navegação. Fica na proa, o mais longe possível da área de perfuração e dos queimadores do flare, conforme zoneamento de áreas classificadas.</p>',
    material: 'Aço com isolamento A-60, janelas de vidro temperado',
    dimensions: '34 × 36 m, 6 conveses (~21 m de altura)',
    standard: 'IMO MODU Code · SOLAS',
  });

  // helideck: octógono com rede, treliça, H correto e DIFFS
  const heli = new THREE.Group(); heli.userData.noBatchSubtree = true; heli.position.x = 6;
  const heliMat = new THREE.MeshStandardMaterial({ color: 0x1e6b3c, roughness: .92, metalness: .08,
    map: plateTexture({ seed: 91, plates: 6, contrast: .18, seam: .5, streaks: 8 }) });
  const heliDeck = cyl(13, 12.4, 1.1, heliMat, 104, DECK_Y + 15.5, 0, 8); heliDeck.rotation.y = Math.PI/8; heli.add(heliDeck);
  heli.add(cyl(13.4, 13.4, .35, M.steelDark, 104, DECK_Y + 14.85, 0, 8)).children;
  // CAP 437: D declarado único 22,2 m (S-92) · massa 12,8 t.
  // TD/PM amarelo: diâmetro interno 0,5D = 11,1 m, linha de 1 m.
  const ring = new THREE.Mesh(new THREE.TorusGeometry(6.05, .5, 4, 64), M.yellow);
  ring.rotation.x = Math.PI / 2; ring.scale.z = .18; ring.position.set(104, DECK_Y + 16.12, 0); heli.add(ring);
  // H branco 4,0 x 3,0 m, traço 0,75 (CAP 437)
  heli.add(box(.75, .14, 4, M.white, 102.9, DECK_Y + 16.12, 0));
  heli.add(box(.75, .14, 4, M.white, 105.1, DECK_Y + 16.12, 0));
  heli.add(box(2.2, .14, .75, M.white, 104, DECK_Y + 16.12, 0));
  // marcações pintadas CAP 437 (grupo registrado antes do pai helideck)
  const markings = new THREE.Group();
  const paintWhite = new THREE.MeshStandardMaterial({ color: 0xf5f7f8, roughness: .85 });
  const paintBlack = new THREE.MeshStandardMaterial({ color: 0x11151a, roughness: .85 });
  // linha de perímetro branca de 0,30 m seguindo as 8 faces (apótema do convés 12,0 m)
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2;
    const seg = box(.3, .1, 9.57, paintWhite, 104 + Math.cos(a) * 11.55, DECK_Y + 16.1, Math.sin(a) * 11.55);
    seg.rotation.y = -a; markings.add(seg); }
  // chevron preto na origem do OFS (setor livre à vante, +x), apontando ao centro
  for (const sgn of [-1, 1]) {
    const arm = box(2.6, .1, .62, paintBlack, 104 + 10.15, DECK_Y + 16.11, sgn * .92);
    arm.rotation.y = -sgn * Math.PI / 4; markings.add(arm); } // ápice interno, abre p/ vante
  // D-value, massa máxima e identificação pintados na faixa de ré, legíveis da aproximação
  const txt = document.createElement('canvas'); txt.width = 1024; txt.height = 256;
  const tc = txt.getContext('2d'); tc.clearRect(0, 0, 1024, 256);
  tc.fillStyle = '#f5f7f8'; tc.textAlign = 'center';
  tc.font = 'bold 118px Arial'; tc.fillText('22,2   12,8t', 512, 118);
  tc.font = 'bold 72px Arial'; tc.fillText('NS ABISSAL', 512, 222);
  const txtTex = new THREE.CanvasTexture(txt); txtTex.colorSpace = THREE.SRGBColorSpace; txtTex.anisotropy = 8;
  const txtPlane = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 2.35),
    new THREE.MeshStandardMaterial({ map: txtTex, transparent: true, roughness: .85, polygonOffset: true, polygonOffsetFactor: -2 }));
  txtPlane.rotation.x = -Math.PI / 2; txtPlane.rotation.z = Math.PI / 2;
  txtPlane.position.set(104 - 9.05, DECK_Y + 16.1, 0); txtPlane.receiveShadow = true;
  markings.add(txtPlane);
  // pontos de amarração (tie-downs) em dois anéis, fora do TD/PM
  for (const rr of [8.6, 10.6]) for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 + .26;
    const tx = 104 + Math.cos(a) * rr, tz = Math.sin(a) * rr;
    if (Math.abs(tx - 94.95) < 1.8 && Math.abs(tz) < 5.3) continue; // fora do texto de ré
    markings.add(cyl(.3, .3, .1, M.steelDark, tx, DECK_Y + 16.08, tz, 10)); }
  heli.add(markings);
  registerPart(markings, {
    id: 'helideck-paint-markings', system: 'safety', name: 'Marcações CAP 437 do helideck',
    brief: 'Linha de perímetro branca, chevron preto do OFS, D-value 22,2 m, massa 12,8 t e identificação NS ABISSAL pintados no convés.',
    detail: '<p>Assinatura visual que o piloto lê na aproximação: TD/PM amarelo com interno de 0,5D (11,1 m), H branco 4×3 m, perímetro branco de 0,30 m, chevron marcando a origem do setor livre de obstáculos (OFS 210°, à vante) e figuras de D/massa com identificação da instalação. D declarado único de 22,2 m (classe S-92, referência Samsung 12000) deriva TD/PM, texto e metadados.</p>',
    material: 'Tinta antiderrapante branca/amarela/preta',
    dimensions: 'D 22,2 m · 12,8 t · TD/PM interno 11,1 m',
    standard: 'CAP 437',
  });
  // rede de segurança flexível inclinada ~10°: borda interna no nível do convés
  // (topo local DECK_Y+16,05), borda externa 0,32 m ABAIXO do convés (CAP 437)
  const meshC = document.createElement('canvas'); meshC.width = meshC.height = 64;
  const mc = meshC.getContext('2d'); mc.clearRect(0, 0, 64, 64);
  mc.strokeStyle = '#c7d3da'; mc.lineWidth = 5;
  mc.beginPath(); mc.moveTo(0, 2); mc.lineTo(64, 2); mc.moveTo(2, 0); mc.lineTo(2, 64); mc.stroke();
  const meshTex = new THREE.CanvasTexture(meshC);
  meshTex.wrapS = meshTex.wrapT = THREE.RepeatWrapping; meshTex.repeat.set(72, 3);
  const netMat = new THREE.MeshStandardMaterial({ map: meshTex, transparent: true, alphaTest: .25,
    roughness: .7, metalness: .5, side: THREE.DoubleSide });
  const net = new THREE.Mesh(new THREE.CylinderGeometry(13.02, 14.85, .32, 8, 1, true), netMat);
  net.rotation.y = Math.PI/8; net.position.set(104, DECK_Y + 15.89, 0);
  net.castShadow = true; heli.add(net);
  // outriggers: raio interno acompanha a borda real do octógono por ângulo
  // (apótema do convés 12,01 m; da borda externa da rede 13,72 m), embutidos
  const edgeR = (a, apothem) => apothem / Math.cos(((a + Math.PI / 8) % (Math.PI / 4)) - Math.PI / 8);
  for (let i = 0; i < 16; i++) { const a = i/16*Math.PI*2;
    const rIn = edgeR(a, 12.01) - .25, rOut = edgeR(a, 13.72) - .1;
    heli.add(pipeBetween([104+Math.cos(a)*rIn, DECK_Y+16.05, Math.sin(a)*rIn],
      [104+Math.cos(a)*rOut, DECK_Y+15.73, Math.sin(a)*rOut], .06, M.steel)); }
  // treliça de suporte + escada de acesso
  for (let i = 0; i < 8; i++) { const a = (i/8)*Math.PI*2 + Math.PI/8;
    heli.add(pipeBetween([104+Math.cos(a)*12.2, DECK_Y+15, Math.sin(a)*12.2],
      [98+Math.cos(a)*5, DECK_Y+5.5, Math.sin(a)*8], .26, M.steelDark));
    heli.add(pipeBetween([104+Math.cos(a)*12.2, DECK_Y+15, Math.sin(a)*12.2],
      [104+Math.cos(a+.78)*12.2, DECK_Y+11.5, Math.sin(a+.78)*12.2], .14, M.steel)); }
  for (let i=0;i<7;i++) heli.add(box(2.2,.18,.9,M.yellow,93.5-i*.9,DECK_Y+14.6-i*1.35,7.5));
  // DIFFS: bicos flush em anel dentro do convés + monitores FORA da rede/área de pouso
  const diffs = new THREE.Group();
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2 + .2;
    diffs.add(cyl(.2, .26, .14, M.pipeRed, 104 + Math.cos(a) * 10.9, DECK_Y + 16.1, Math.sin(a) * 10.9, 10)); }
  for (const a of [2.5, 3.7, 4.9]) { const mx = 104 + Math.cos(a) * 15.6, mz = Math.sin(a) * 15.6;
    diffs.add(pipeBetween([104 + Math.cos(a) * 12.6, DECK_Y + 14.9, Math.sin(a) * 12.6],
      [mx, DECK_Y + 15.4, mz], .14, M.steelDark)); // suporte fora da rede
    diffs.add(cyl(.3, .38, 1.3, M.pipeRed, mx, DECK_Y + 16.05, mz, 10));
    diffs.add(pipeBetween([mx, DECK_Y + 16.7, mz],
      [mx - Math.cos(a) * 1.7, DECK_Y + 17.25, mz - Math.sin(a) * 1.7], .17, M.pipeRed)); }
  heli.add(diffs);
  registerPart(diffs, {
    id: 'helideck-diffs', system: 'safety', name: 'DIFFS — espuma do helideck',
    brief: 'Sistema de espuma com bicos embutidos (flush) em anel no convés e monitores fora da rede de segurança.',
    detail: '<p>Bicos DIFFS nivelados com o convés não viram obstáculos no setor de pouso; os monitores de espuma ficam fora da rede, sobre suportes, apontados ao centro. Arranjo conforme prática CAP 437 (HIPÓTESE de posições).</p>',
    material: 'Aço pintado de vermelho, bicos de bronze',
    dimensions: '16 bicos flush Ø 0,4 m · 3 monitores externos',
    standard: 'CAP 437 · IMO MODU Code',
  });
  add(heli, {
    id: 'helideck', system: 'safety', name: 'Helideck',
    brief: 'Heliponto octogonal para helicópteros pesados (S-92/AW139), com rede de segurança e combate a incêndio por espuma.',
    detail: '<p>D declarado 22,2 m (S-92), massa máxima 12,8 t, TD/PM interno 11,1 m (0,5D), marcações CAP 437 completas, rede inclinada com borda externa abaixo do convés e DIFFS flush com monitores externos.</p>',
    material: 'Aço/alumínio antiderrapante, rede de aço inoxidável',
    dimensions: 'Octógono D 22,2 m · 12,8 t · H 4×3 m · TD/PM 11,1 m',
    standard: 'CAP 437 · IMO MODU Code',
  });

  // baleeiras (2 por bordo) — pescantes em A, berço longitudinal e quedas redundantes p/ corte lateral coerente
  const boats = new THREE.Group();
  for (const s of [-1, 1]) {
    // passarela/viga longitudinal ligando os dois berços à lateral das acomodações.
    // Parede reta |z|=18 só até x=90; de x=90 a 95 o chanfro recua até |z|=13
    // (chamfer(34,36,5) em x=78) — apoios além de x=90 descem até o convés.
    const wallZ = (x) => x <= 90 ? 18 : 18 - (x - 90);
    boats.add(box(24, .45, 3.6, M.steelDark, 87, DECK_Y + 11.4, s * 19.6));
    boats.add(railing([75.2, DECK_Y + 11.62, s * 21.25], [98.8, DECK_Y + 11.62, s * 21.25], M.yellow));
    for (const gx of [76, 84, 92, 95]) {
      const baseY = gx <= 90 ? DECK_Y + 9.4 : DECK_Y;
      boats.add(pipeBetween([gx, baseY, s * 18.1], [gx, DECK_Y + 11.4, s * 18.1], .2, M.steelDark));
      boats.add(pipeBetween([gx, DECK_Y + 9.6, s * wallZ(gx)], [gx, DECK_Y + 11.4, s * 20.8], .16, M.steelDark));
    }
    // travamento diagonal da proa do berço de x=94 até o chanfro das acomodações
    boats.add(pipeBetween([94.6, DECK_Y + 9.2, s * wallZ(94.6)], [98.2, DECK_Y + 11.4, s * 18.6], .16, M.steelDark));
    for (const x of [80, 94]) {
      const boat = new THREE.Group();
      boat.add(prism([[-4.25,-.9],[-3.4,-1.6],[3.2,-1.6],[4.25,-.7],[4.25,.7],[3.2,1.6],[-3.4,1.6],[-4.25,.9]], 2.4, M.orange, 0, -1.2, 0));
      const keelB = box(7.4, .7, 1.7, M.orange, -.2, -1.55, 0); boat.add(keelB);
      boat.add(prism([[-3.8,-.8],[-3,-1.35],[2.9,-1.35],[3.8,-.6],[3.8,.6],[2.9,1.35],[-3,1.35],[-3.8,.8]], 1.5, M.orange, 0, 1.2, 0));
      boat.add(box(6.4, .75, 2.85, M.glass, -.1, 2.15, 0));
      boat.add(box(6.8, .22, 2.5, M.white, -.1, 2.85, 0));
      // detalhes da baleeira: verdugo, faixa superior, janelas de popa/proa e escotilhas de embarque
      boat.add(box(6.8, .22, 3.28, M.rubber, -.1, .35, 0));
      boat.add(box(5.6, .08, .62, M.white, -.1, 3.0, 0));
      boat.add(box(.24, .62, 1.7, M.glass, 3.35, 2.15, 0));
      boat.add(box(.24, .62, 1.7, M.glass, -3.55, 2.15, 0));
      for (const sd of [-1, 1]) {
        boat.add(box(1.15, 1.3, .14, M.white, -1.6, 1.1, sd * 1.48));
        boat.add(box(.75, .92, .16, M.steelDark, -1.6, 1.1, sd * 1.5));
      }
      boat.position.set(x, DECK_Y + 13.5, s * 20.6);
      boats.add(boat);
      // pescantes de gravidade (pórticos em A) com apoios em múltiplos z
      for (const dx of [x - 3.6, x + 3.6]) {
        // pescante além do trecho reto (dx>90, ex. 97,6) apoia em coluna até o convés
        const davitBaseY = dx <= 90 ? DECK_Y + 9.6 : DECK_Y;
        boats.add(pipeBetween([dx, davitBaseY, s * 18.2], [dx, DECK_Y + 17.7, s * 18.2], .2, M.yellow));
        if (dx > 90 && dx <= 95)
          boats.add(pipeBetween([dx, DECK_Y + 9.6, s * wallZ(dx)], [dx, DECK_Y + 11.4, s * 18.2], .14, M.steelDark));
        boats.add(pipeBetween([dx, DECK_Y + 17.5, s * 18.2], [dx, DECK_Y + 15.8, s * 20.6], .22, M.yellow));
        boats.add(pipeBetween([dx, DECK_Y + 14.5, s * 18.2], [dx, DECK_Y + 16.5, s * 19.6], .13, M.yellow));
        boats.add(pipeBetween([dx, DECK_Y + 9.8, s * 18.1], [dx, DECK_Y + 11.4, s * 20.8], .16, M.steelDark));
        boats.add(box(.45, .32, 3.0, M.steelDark, dx, DECK_Y + 11.8, s * 19.9));
        boats.add(pipeBetween([dx, DECK_Y + 11.4, s * 19.4], [dx, DECK_Y + 12.15, s * 19.4], .14, M.steelDark));
        boats.add(pipeBetween([dx, DECK_Y + 11.4, s * 20.6], [dx, DECK_Y + 12.15, s * 20.6], .14, M.steelDark));
        // quedas (cabos de içamento) externa e interna redundante
        boats.add(pipeBetween([dx, DECK_Y + 15.8, s * 20.6], [dx, DECK_Y + 14.7, s * 20.6], .055, M.steelDark));
        boats.add(pipeBetween([dx, DECK_Y + 16.6, s * 19.4], [dx, DECK_Y + 14.5, s * 19.4], .045, M.steelDark));
      }
    }
  }
  add(boats, {
    id: 'lifeboats', system: 'safety', name: 'Baleeiras de queda livre / pescantes',
    brief: 'Quatro baleeiras fechadas para evacuação total da tripulação, duas por bordo.',
    detail: '<p>Capacidade típica de 70–90 pessoas cada, casco de fibra reforçada, motor diesel próprio e sistema de borrifo contra fogo.</p>',
    material: 'Fibra de vidro reforçada (GRP), cor laranja internacional',
    dimensions: '8,5 × 3,2 m cada',
    standard: 'SOLAS LSA Code',
  });

  // ---------- torre de perfuração (derrick) ----------
  const derrick = new THREE.Group();
  const dx = 8, baseY = DECK_Y + 9, topY = DECK_Y + 78;
  // subestrutura aberta: colunas, vigas e contraventamento (não bloco sólido)
  for (const cx of [-11,-3.7,3.7,11]) for (const cz of [-13.5,13.5])
    derrick.add(box(1.6, 9, 1.6, M.steelDark, dx+cx, DECK_Y+4.5, cz));
  for (const cz of [-13.5,13.5]) for (const cy of [1.2,4.5,8.2])
    derrick.add(box(26, .9, .9, M.steel, dx, DECK_Y+cy, cz));
  for (const cx of [-11,11]) for (const cy of [1.2,8.2])
    derrick.add(box(.9, .9, 28, M.steel, dx+cx, DECK_Y+cy, 0));
  for (const cz of [-13.5,13.5]) for (const cx of [-7.3,0,7.3]) {
    derrick.add(pipeBetween([dx+cx-3.6,DECK_Y+.6,cz],[dx+cx+3.6,DECK_Y+8.4,cz],.22,M.steel));
    derrick.add(pipeBetween([dx+cx-3.6,DECK_Y+8.4,cz],[dx+cx+3.6,DECK_Y+.6,cz],.22,M.steel));
  }
  derrick.add(box(24, .7, 28, M.deck, dx, DECK_Y+8.75, 0));
  derrick.add(box(20, 1.4, 22, M.deck, dx, baseY + .7, 0));                 // drill floor
  derrick.add(lattice([dx - 7.5, baseY, -7.5], [dx - 3, topY, -3], 1.6, 1.2, M.steel, 10));
  derrick.add(lattice([dx + 7.5, baseY, -7.5], [dx + 3, topY, -3], 1.6, 1.2, M.steel, 10));
  derrick.add(lattice([dx - 7.5, baseY, 7.5], [dx - 3, topY, 3], 1.6, 1.2, M.steel, 10));
  derrick.add(lattice([dx + 7.5, baseY, 7.5], [dx + 3, topY, 3], 1.6, 1.2, M.steel, 10));
  for (let i = 0; i <= 6; i++) {
    const t = i / 6, y = baseY + (topY - baseY) * t, w = 7.5 - 4.5 * t;
    derrick.add(pipeBetween([dx - w, y, -w], [dx + w, y, -w], .12, M.steel));
    derrick.add(pipeBetween([dx - w, y, w], [dx + w, y, w], .12, M.steel));
    derrick.add(pipeBetween([dx - w, y, -w], [dx - w, y, w], .12, M.steel));
    derrick.add(pipeBetween([dx + w, y, -w], [dx + w, y, w], .12, M.steel));
    if (i < 6) {
      const y2 = baseY + (topY - baseY) * ((i + 1) / 6), w2 = 7.5 - 4.5 * ((i + 1) / 6);
      derrick.add(pipeBetween([dx - w, y, -w], [dx + w2, y2, -w2], .08, M.steel));
      derrick.add(pipeBetween([dx + w, y, w], [dx - w2, y2, w2], .08, M.steel));
      derrick.add(pipeBetween([dx - w, y, w], [dx - w2, y2, -w2], .08, M.steel));
      derrick.add(pipeBetween([dx + w, y, -w], [dx + w2, y2, w2], .08, M.steel));
    }
  }
  derrick.add(box(9, 4.5, 9, M.pipeRed, dx, topY + 2.2, 0));                   // crown block / topo
  // windwall: colar corta-vento do monkeyboard/fingerboard (bottle-neck)
  const wwY = baseY + 34, wwW = 5.6;
  for (const sd of [-1,1]) {
    derrick.add(box(wwW*2, 9, .35, M.white, dx, wwY, sd*wwW));
    derrick.add(box(.35, 9, wwW*2, M.white, dx+sd*wwW, wwY, 0));
  }
  derrick.add(box(wwW*2+.8, .6, wwW*2+.8, M.steelDark, dx, wwY+4.8, 0));
  for (const s of [-1, 1]) derrick.add(cyl(1.1, 1.1, 9, M.yellow, dx + s * 5.6, topY - 3, 0, 14)); // CMC
  const topDrive = box(3.4, 6.5, 3.4, M.yellow, dx, baseY + 34, 0); topDrive.userData.noBatch = true; derrick.add(topDrive);
  const travBlock = box(3, 5.5, 2.2, M.steelDark, dx, baseY + 41, 0); travBlock.userData.noBatch = true; derrick.add(travBlock);
  const drillLines = [];
  for (const dz of [-1.6, -.55, .55, 1.6]) {
    const line = pipeBetween([dx, topY, dz], [dx, baseY + 44, dz], .07, M.rubber);
    line.userData.noBatch = true;
    derrick.add(line); drillLines.push(line);
  }
  registry.animated.push((t) => {
    const y = baseY + 34 + Math.sin(t * .22) * 7 - Math.sin(t * .5) * .9; // compensação de heave
    topDrive.position.y = y; travBlock.position.y = y + 7;
    drillLines.forEach((l) => { l.scale.y = l.userData.len * (topY - (y + 9.5)) / (topY - (baseY + 44)); l.position.y = (topY + y + 9.5) / 2; });
  });
  derrick.add(pipeBetween([dx, topY, 0], [dx, baseY + 2, 0], .32, M.steelDark)); // coluna de perfuração
  // drawworks (cabine do sondador detalhada em drilling.js — integração v5.11.0)
  derrick.add(box(10, 5, 7, M.blue, dx - 15, baseY + 2.5, -6));
  add(derrick, {
    id: 'derrick', system: 'drilling', name: 'Torre de perfuração (derrick)',
    brief: 'Torre treliçada de 78 m sobre o moonpool, com top drive e capacidade para stands triplos de tubo.',
    detail: '<p>Altura de referência: 78,4 m (Deepwater Aquila). Sustenta o top drive, o bloco viajante e a coluna de perfuração/riser com compensação de movimentos (heave compensation).</p><p>Detalhamento completo (drawworks, iron roughneck, pipe handler, fingerboard) vem na iteração do sistema de perfuração.</p>',
    material: 'Aço estrutural de alta resistência, galvanizado/pintado',
    dimensions: '78 m de altura · base 15 × 15 m · gancho ~1.250 t',
    standard: 'API Spec 4F · ABS Drilling Systems',
  });
  ship.add(label('Torre de perfuração · 78 m', [dx, topY + 9, 0], '#00e5ff'));

  // moonpool (abertura passante do convés à quilha sob a torre)
  const moon = new THREE.Group();
  const mpL = MOONPOOL.lenX, mpW = MOONPOOL.widZ, mpWallT = .65, mpHeight = DECK_Y - (-12);
  // coaming vazado de 4 lados sobre a abertura recortada no convés
  for (const sz of [-1, 1]) {
    moon.add(box(mpL + 1.4, 1.0, mpWallT, M.steelDark, dx, DECK_Y + .5, sz * (mpW / 2 + mpWallT / 2)));
    moon.add(box(mpL, mpHeight, mpWallT, M.steelDark, dx, (DECK_Y - 12) / 2, sz * (mpW / 2 + mpWallT / 2)));
  }
  for (const sx of [-1, 1]) {
    moon.add(box(mpWallT, 1.0, mpW, M.steelDark, dx + sx * (mpL / 2 + mpWallT / 2), DECK_Y + .5, 0));
    moon.add(box(mpWallT, mpHeight, mpW, M.steelDark, dx + sx * (mpL / 2 + mpWallT / 2), (DECK_Y - 12) / 2, 0));
  }
  // anteparas amortecedoras internas (baffles) na faixa da linha d'água
  for (const by of [-3.5, 1.5]) for (const bx of [dx - 7.5, dx + 7.5]) {
    moon.add(box(.4, 1.1, mpW - .2, M.steel, bx, by, 0));
  }
  // lâmina d'água interna translúcida na cota do mar (y=0.1)
  const moonWater = box(mpL - .4, .25, mpW - .4, new THREE.MeshStandardMaterial({
    color: 0x0a4a66, roughness: .15, metalness: .4, transparent: true, opacity: .72, depthWrite: false,
  }), dx, .1, 0);
  moonWater.castShadow = false;
  moon.add(moonWater);
  add(moon, {
    id: 'moonpool', system: 'drilling', name: 'Moonpool',
    brief: 'Abertura passante no casco (convés à quilha) por onde descem riser, BOP e equipamentos submarinos — referência Samsung 12000.',
    detail: '<p>É o “poço” do navio: atravessa o casco do convés principal (y=20 m) até o fundo plano (y=−12 m), com coaming estrutural e anteparas amortecedoras (baffles) contra ressonância de ondas.</p><p><b>Referência de classe — Samsung 12000:</b> adotamos 26 × 12,5 m em coerência com o projeto Samsung 12000 (228 × 42 m, pontal 19 m, calado operacional 11,5–12 m, moonpool de 25,6 × 12,48 m conforme fichas Ocean Rig Mylos/Apollo/Athena e Stena Forth). Já o Deepwater Aquila (238,4 × 42 m) usa moonpool alongado de 35 × 9,7 m.</p>',
    material: 'Aço naval com revestimento, baffles internos e guias de riser',
    dimensions: '26 × 12,5 m (referência Samsung 12000: 25,6 × 12,48 m)',
    standard: 'ABS / DNV MODU',
  });

  // ---------- convés de popa: tubos, contêineres, silos ----------
  // Estoque de risers é ÚNICO, a boreste sob o pórtico (deck-logistics.js,
  // issue #79); o segundo estoque de bombordo que ficava aqui foi removido.
  const aft = new THREE.Group();
  for (let i = 0; i < 14; i++) {
    const pipe = cyl(.17, .17, 15, M.steelDark, -88, DECK_Y + .8 + Math.floor(i / 7) * .38, 6 + (i % 7) * .42, 10);
    pipe.rotation.z = Math.PI / 2; aft.add(pipe);
  }
  // Contêineres offshore DNV 2.7-1 / EN 12079 de 20 pés (issue #80):
  // 6,06 × 2,44 × 2,59 m — substituem as caixas lisas de 12,2 × 2,9 × 2,9 m
  // que invadiam guinchos/rotas. Classificação: dimensões e ferragens
  // REFERÊNCIA TÍPICA (DNV 2.7-1); arranjo no convés HIPÓTESE de projeto.
  // Posições medidas contra NAV_OBSTACLES: fora dos guinchos de popa,
  // do KO drum e das rotas de fuga (issue #78).
  const CONT = { L: 6.06, W: 2.44, H: 2.59 };
  const contColors = [0x1565c0, 0x2e7d32, 0xb3271e, 0xef6c00, 0x455a64, 0x6a1b9a, 0x00838f];
  const plateMat = (code, mgw) => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#e8ecef'; g.fillRect(0, 0, 256, 128);
    g.strokeStyle = '#263238'; g.lineWidth = 6; g.strokeRect(4, 4, 248, 120);
    g.fillStyle = '#10222e'; g.font = 'bold 34px monospace'; g.fillText(code, 16, 46);
    g.font = '22px monospace';
    g.fillText('DNV 2.7-1 · EN 12079', 16, 80);
    g.fillText(`MGW ${mgw} kg · TARE 2 240`, 16, 110);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return new THREE.MeshStandardMaterial({ map: t, roughness: .55, metalness: .2 });
  };
  // Demarcação de laydown + tie-downs flush ao redor da unidade.
  const laydown = (x, z, L, W) => {
    const paint = new THREE.MeshStandardMaterial({ color: 0xd9a514, roughness: .8 });
    const m = .45, y = DECK_Y + .02;
    aft.add(box(L + 2 * m, .04, .14, paint, x, y, z - W / 2 - m));
    aft.add(box(L + 2 * m, .04, .14, paint, x, y, z + W / 2 + m));
    aft.add(box(.14, .04, W + 2 * m, paint, x - L / 2 - m, y, z));
    aft.add(box(.14, .04, W + 2 * m, paint, x + L / 2 + m, y, z));
    for (const sx of [-1, 0, 1]) for (const sz of [-1, 1])
      aft.add(cyl(.14, .17, .07, M.steelDark, x + sx * (L / 2 - .3), DECK_Y + .035, z + sz * (W / 2 + .28), 10));
  };
  const offshoreContainer = (x, z, i, level = 0) => {
    const { L, W, H } = CONT, y0 = DECK_Y + level * (H + .12);
    const mat = new THREE.MeshStandardMaterial({ color: contColors[i % contColors.length], roughness: .58, metalness: .3 });
    const dark = new THREE.MeshStandardMaterial({ color: new THREE.Color(contColors[i % contColors.length]).multiplyScalar(.72), roughness: .62, metalness: .3 });
    const g = new THREE.Group();
    g.add(box(L, H, W, mat, 0, H / 2, 0));                       // corpo
    for (let k = 0; k < 13; k++) {                               // corrugação lateral
      const rx = -L / 2 + .45 + k * ((L - .9) / 12);
      g.add(box(.16, H - .34, .07, dark, rx, H / 2, W / 2 + .02));
      g.add(box(.16, H - .34, .07, dark, rx, H / 2, -W / 2 - .02));
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {        // corner castings + montantes
      g.add(box(.24, H, .24, dark, sx * (L / 2 - .1), H / 2, sz * (W / 2 - .1)));
      g.add(box(.3, .22, .3, M.steelDark, sx * (L / 2 - .12), .11, sz * (W / 2 - .12)));
      g.add(box(.3, .22, .3, M.steelDark, sx * (L / 2 - .12), H - .11, sz * (W / 2 - .12)));
      const lug = box(.1, .4, .3, M.steelDark, sx * (L / 2 - .35), H + .14, sz * (W / 2 - .3));
      lug.rotation.z = -sx * .6; lug.rotation.x = sz * .35;     // pad eye alinhado à tração do sling (45–60°)
      g.add(lug);
    }
    // Portas duplas na extremidade de vante (+x) com barras de travamento.
    for (const sz of [-1, 1]) {
      g.add(box(.08, H - .3, W / 2 - .14, dark, L / 2 + .03, H / 2, sz * W / 4));
      for (const bz of [.18, .82]) {
        const bar = cyl(.035, .035, H - .42, M.steel, L / 2 + .1, H / 2, sz * (W / 2) * bz, 8);
        g.add(bar);
        g.add(box(.07, .09, .34, M.steelDark, L / 2 + .13, 1.05, sz * (W / 2) * bz)); // alavanca
      }
    }
    g.add(box(L - .3, .18, .16, dark, 0, .16, W / 2 - .1));      // trilhos de base
    g.add(box(L - .3, .18, .16, dark, 0, .16, -W / 2 + .1));
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.5, .75),
      plateMat(`ABSU 2045${17 + i} ${i % 10}`, '12 000'));
    plate.position.set(-L / 2 + 1.35, H - .75, W / 2 + .065); g.add(plate);
    g.position.set(x, y0, z);
    aft.add(g);
    if (level === 0) {
      // plinto/skid de base: contato físico com o piso (sem plano de AO
      // falso flutuando — recusado na revisão Gemini da v5.19.0)
      aft.add(box(L + .34, .14, W + .34, M.steelDark, x, DECK_Y + .07, z));
      laydown(x, z, L, W);
    }
    else { // Empilhamento offshore SEM twistlock ISO (DNV 2.7-1 / IMO
      // MSC/Circ.860, contestação Gemini): stacking pads + bridge clamps
      // entre os castings e peação por correntes aos tie-downs do convés.
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        aft.add(box(.34, .12, .34, M.steelDark, x + sx * (L / 2 - .12), DECK_Y + H + .06, z + sz * (W / 2 - .12)));
        aft.add(box(.12, .5, .3, M.yellow, x + sx * (L / 2 + .04), DECK_Y + H + .12, z + sz * (W / 2 - .12)));
        aft.add(pipeBetween([x + sx * (L / 2 - .35), DECK_Y + 2 * H + .2, z + sz * (W / 2 - .3)],
          [x + sx * (L / 2 - .3), DECK_Y + .08, z + sz * (W / 2 + .28)], .028, M.steelDark, 6));
      }
    }
  };
  [[-90.5, -11.5], [-92, -5], [-80, -13], [-104, 8], [-90.5, 11.5], [-38.5, 12.2]]
    .forEach(([x, z], i) => offshoreContainer(x, z, i));
  offshoreContainer(-90.5, -11.5, 6, 1);                         // empilhado c/ twistlocks
  // Cestas offshore abertas (cargo basket) com carga tubular — distintas
  // dos contêineres fechados: laterais vazadas, sem teto (issue #80).
  const cargoBasket = (x, z, i) => {
    const L = 6.0, W = 2.4, H = 1.2;
    const mat = new THREE.MeshStandardMaterial({ color: i ? 0xef6c00 : 0x2e7d32, roughness: .6, metalness: .35 });
    const g = new THREE.Group();
    g.add(box(L, .14, W, M.steelDark, 0, .07, 0));               // fundo/skid
    for (const sz of [-1, 1]) {
      g.add(box(L, .12, .1, mat, 0, H, sz * (W / 2 - .05)));    // trilho superior
      g.add(box(L, .1, .08, mat, 0, H / 2, sz * (W / 2 - .04)));
      for (let k = 0; k <= 8; k++)
        g.add(box(.09, H, .09, mat, -L / 2 + .1 + k * ((L - .2) / 8), H / 2, sz * (W / 2 - .05)));
    }
    for (const sx of [-1, 1]) {
      g.add(box(.1, .12, W, mat, sx * (L / 2 - .05), H, 0));
      for (let k = 0; k <= 3; k++)
        g.add(box(.09, H, .09, mat, sx * (L / 2 - .05), H / 2, -W / 2 + .1 + k * ((W - .2) / 3)));
      for (const sz of [-1, 1])
        g.add(box(.1, .3, .26, M.steelDark, sx * (L / 2 - .3), H + .12, sz * (W / 2 - .25))); // olhais
    }
    // Carga: subs/pup-joints curtos e caixas de ferramenta — cesta de
    // 6 m NÃO leva drill pipe Range 2 (~9,5 m) (contestação Gemini).
    for (let k = 0; k < 4; k++) {
      const t = cyl(.16, .16, 2.6, k % 2 ? M.steel : M.pipeYellow,
        -1.5, .36 + Math.floor(k / 2) * .34, -.45 + (k % 2) * .9, 12);
      t.rotation.z = Math.PI / 2; g.add(t);
    }
    g.add(box(1.6, .8, 1.5, M.blue, 1.9, .55, 0));
    g.add(box(1.1, .55, 1.0, M.orange, 1.85, 1.22, .1));
    g.position.set(x, DECK_Y, z);
    aft.add(g);
    aft.add(box(L + .3, .12, W + .3, M.steelDark, x, DECK_Y + .06, z)); // plinto de contato
    laydown(x, z, L, W);
  };
  cargoBasket(-100, -8.5, 0);
  cargoBasket(-86, -1, 1);
  // tanques de lama / silos a ré da torre
  for (const z of [-13, -7, 13]) {
    aft.add(cyl(3.28, 3.38, .38, M.steelDark, -24, DECK_Y + .19, z, 24)); // saia/base do silo
    aft.add(cyl(3.1, 3.1, 11, M.white, -24, DECK_Y + 5.5, z, 24));
    aft.add(sphere(3.1, M.white, -24, DECK_Y + 11, z)).children;
  }
  for (let i = 0; i < 14; i++) {
    const capMat = i % 2 ? M.yellow : M.orange;
    aft.add(cyl(.2, .2, .5, capMat, -80.6, DECK_Y + .8 + Math.floor(i / 7) * .38, 6 + (i % 7) * .42, 10)).children;
    const cap = aft.children[aft.children.length - 1]; cap.rotation.z = Math.PI / 2;
  }
  add(aft, {
    id: 'pipe-deck', system: 'drilling', name: 'Área de carga de popa',
    brief: 'Contêineres offshore DNV 20 pés, cestas abertas, rack de drill pipe e silos de lama a ré da torre; o estoque de risers é único, a boreste sob o pórtico.',
    detail: '<p>Área de carga do convés de popa: contêineres offshore de 20 pés (corrugação, portas com barras de travamento, corner castings, placa de identificação com MGW, pad eyes de içamento) e cestas abertas com subs/pup-joints e caixas de ferramenta, movimentados pelos guindastes de pedestal entre o navio e embarcações de apoio (PSV). Laydown demarcado no piso com tie-downs; a unidade empilhada é peada com stacking pads, bridge clamps e correntes — twistlock ISO não é usado em convés aberto de unidade flutuante. Rack de tubos de perfuração com protetores de rosca e silos de lama completam a área; as juntas de riser ficam num estoque único a boreste, sob o pórtico (peça “Estoque de juntas de riser”).</p><p><b>Classificação:</b> dimensões/ferragens REFERÊNCIA TÍPICA (DNV 2.7-1 / EN 12079); arranjo HIPÓTESE de projeto.</p>',
    material: 'Aço carbono certificado, contêineres offshore DNV 2.7-1 de 20 pés',
    dimensions: 'Contêineres 6,06 × 2,44 × 2,59 m (MGW 12.000 kg) · cestas 6,0 × 2,4 × 1,2 m · silos Ø 6,2 m',
    standard: 'DNV 2.7-1 · EN 12079 · IMO MSC/Circ.860',
  });

  // Guindastes: conjunto único em systems/deck-logistics.js (issue #77);
  // os 2 amarelos duplicados que ficavam aqui foram removidos na v5.14.0.

  // ---------- propulsores azimutais DP (sob o casco) ----------
  const thrusters = new THREE.Group();
  const props = [];
  for (const x of [-88, 0, 88]) for (const s of [-1, 1]) { // 6 no total, simétricos
    const t = new THREE.Group();
    t.add(cyl(1.5, 1.9, 6, M.steelDark, 0, -3, 0, 16));
    const pod = sphere(2.5, M.blue, 0, -7.5, 0); pod.scale.set(1.7, .95, .95); t.add(pod);
    const prop = new THREE.Group(); prop.userData.noBatchSubtree = true;
    for (let i = 0; i < 4; i++) {
      const blade = box(.16, 4.6, 1.15, M.copper, 0, 0, 0);
      blade.rotation.x = (i / 4) * Math.PI; blade.rotation.y = .5;
      prop.add(blade);
    }
    prop.position.set(-4.4, -7.5, 0); t.add(prop); props.push(prop);
    t.position.set(x, -10, s * 13);
    thrusters.add(t);
  }
  registry.animated.push((time, dt) => props.forEach((p, i) => { p.rotation.x += dt * (2.2 + (i % 3) * .7); }));
  add(thrusters, {
    id: 'thrusters', system: 'dp', name: 'Propulsores azimutais DP3',
    brief: 'Seis propulsores azimutais retráteis/fixos que mantêm o navio sobre o poço sem âncoras, com redundância tripla.',
    detail: '<p>O sistema DP3 compara GPS/DGPS, sensores acústicos e giroscópios e comanda os propulsores para manter posição dentro de poucos metros, mesmo com uma falha completa de uma praça de máquinas.</p><p>Detalhamento (referências, sensores, lógica de controle) na iteração do sistema DP.</p>',
    material: 'Aço, hélices de bronze-níquel-alumínio',
    dimensions: '6 × 5.500 kW (documentado no Aquila) · hélice Ø ~4,6 m',
    standard: 'IMO MSC/Circ.645 · DNV DP3 (DYNPOS-AUTRO)',
  });
  ship.add(label('Propulsores DP3', [-88, -24, 13], '#ff2fd6'));

  // ancoragem/amarração detalhada em mooring-instruments.js (integração v5.11.0;
  // bloco simplificado removido — registry.mooringGroup segue nas catenárias)

  // Guarda-corpos do convés principal (issue #80, v5.19.0): fecha a popa
  // (antes o transom ficava aberto), portões rígidos de embarque nas
  // estações de balsa e corrente removível só no vão de trabalho da popa.
  // Portão de contrabordo p/ PSV foi recusado na revisão Gemini: com o PSV
  // em DP a ~47 m a transferência é por guindaste, não por passadiço.
  const rails = new THREE.Group();
  const railSegs = [];
  const addRail = (a, b) => { rails.add(railing(a, b)); railSegs.push([a, b]); };
  for (const s of [-1, 1]) {
    addRail([-108, DECK_Y, s * 20.4], [-89.6, DECK_Y, s * 20.4]);
    addRail([-88.4, DECK_Y, s * 20.4], [66, DECK_Y, s * 20.4]);   // vão do portão da balsa: -89,6..-88,4
    addRail([66, DECK_Y, s * 20.4], [104, DECK_Y, s * 14]);
    addRail([-108, DECK_Y, s * 20.4], [-112.6, DECK_Y, s * 17.8]); // segue a borda até o transom
  }
  addRail([-112.6, DECK_Y, -17.8], [-112.6, DECK_Y, -0.6]);
  addRail([-112.6, DECK_Y, 0.6], [-112.6, DECK_Y, 17.8]);          // vão central de trabalho: corrente
  // Portão rígido de embarque da balsa (1,2 m): quadro fechado com
  // dobradiças, trava rápida de uma mão e placa — corrente removível em
  // estação de abandono foi recusada na revisão (SOLAS III/LSA). Sem toe
  // plate no vão (embarque). Abertura para fora no uso real; modelado fechado.
  const gateSign = (s) => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 96;
    const g = c.getContext('2d');
    g.fillStyle = '#0b6e2f'; g.fillRect(0, 0, 256, 96);
    g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(5, 5, 246, 86);
    g.fillStyle = '#fff'; g.font = 'bold 34px system-ui, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('BALSA', 128, 30); g.font = 'bold 24px system-ui, sans-serif';
    g.fillText('LIFE RAFT', 128, 66);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(.95, .36),
      new THREE.MeshStandardMaterial({ map: t, roughness: .6, side: THREE.DoubleSide }));
    m.position.set(-89, DECK_Y + .92, s * 20.42);
    if (s < 0) m.rotation.y = Math.PI;
    return m;
  };
  for (const s of [-1, 1]) {
    const gate = new THREE.Group(), gz = s * 20.4;
    for (const h of [1.1, .72, .36])
      gate.add(pipeBetween([-89.6, DECK_Y + h, gz], [-88.4, DECK_Y + h, gz], .04, M.yellow, 6));
    gate.add(pipeBetween([-89.6, DECK_Y + .36, gz], [-88.4, DECK_Y + 1.1, gz], .032, M.yellow, 6)); // diagonal
    for (const gx of [-89.6, -88.4])
      gate.add(cyl(.045, .045, 1.1, M.yellow, gx, DECK_Y + .55, gz, 8));   // montantes do quadro
    for (const hy of [.35, .95])                                            // dobradiças (lado de ré)
      gate.add(box(.1, .16, .12, M.steelDark, -89.62, DECK_Y + hy, gz));
    gate.add(box(.07, .22, .1, M.steelDark, -88.42, DECK_Y + .85, gz));    // trava rápida
    gate.add(box(.34, .06, .06, M.pipeRed, -88.55, DECK_Y + .98, gz));      // alavanca
    gate.add(gateSign(s));
    rails.add(gate);
  }
  // Corrente removível do vão de trabalho da popa (1,2 m): duas catenárias
  // com ganchos — aqui é vão de manuseio de cabos, não rota de abandono.
  for (const [h, sag] of [[1.05, .16], [.62, .13]]) {
    const pts = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      pts.push([-112.6, DECK_Y + h - sag * 4 * t * (1 - t), -0.6 + 1.2 * t]);
    }
    for (let i = 0; i < 8; i++) rails.add(pipeBetween(pts[i], pts[i + 1], .026, M.steelDark, 6));
    for (const ez of [-0.62, 0.62]) rails.add(box(.09, .14, .09, M.steel, -112.6, DECK_Y + h, ez));
  }
  // Faixas retrorrefletivas no corrimão a cada ~6 m (leitura noturna):
  // emissivo mínimo (0,07) + baixa rugosidade — fita SOLAS reflete, não
  // emite; 0,35 viraria neon (revisão Gemini). Instanciadas: 1 draw call.
  {
    const bandMat = new THREE.MeshStandardMaterial({ color: 0xf5f7f8, roughness: .25,
      metalness: .35, emissive: 0xffffff, emissiveIntensity: .07 });
    const spots = [];
    for (const [a, b] of railSegs) {
      const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
      for (let d = 3; d < len; d += 6) spots.push([a, b, d / len]);
    }
    const bands = new THREE.InstancedMesh(new THREE.CylinderGeometry(.055, .055, .2, 8), bandMat, spots.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    spots.forEach(([a, b, t], i) => {
      const dir = new THREE.Vector3(b[0] - a[0], 0, b[2] - a[2]).normalize();
      q.setFromUnitVectors(up, dir);
      m4.compose(new THREE.Vector3(a[0] + (b[0] - a[0]) * t, DECK_Y + 1.1, a[2] + (b[2] - a[2]) * t),
        q, new THREE.Vector3(1, 1, 1));
      bands.setMatrixAt(i, m4);
    });
    bands.instanceMatrix.needsUpdate = true;
    bands.castShadow = true; bands.frustumCulled = false;
    rails.add(bands);
  }
  add(rails, {
    id: 'guardrails', system: 'safety', name: 'Guarda-corpos do convés principal',
    brief: 'Corrimão de 1,1 m com três trilhos e rodapé de 150 mm em todo o perímetro, portões rígidos de embarque nas balsas e corrente removível no vão de trabalho da popa.',
    detail: '<p>Proteção coletiva contra queda de pessoas e de objetos no mar: montantes a cada ≤1,5 m, três trilhos (aberturas ≤380 mm) e rodapé contínuo de 150 mm na base, que impede ferramentas e peças soltas de rolarem para fora do convés. O perímetro fecha na popa seguindo a borda até o transom. Nas estações de balsa (x≈-89) há portões rígidos de 1,2 m com trava rápida e placa de embarque — corrente removível não é aceita como fechamento de estação de abandono; a corrente com catenária fica só no vão central de trabalho da popa (manuseio de cabos). Faixas retrorrefletivas no corrimão a cada ~6 m melhoram a leitura noturna sem emitir luz própria.</p><p><b>Classificação:</b> DOCUMENTADO — regras de guarda-corpos (IMO/LR): altura ≥1,0 m, três trilhos com aberturas ≤380 mm, toe plate de 150 mm onde praticável, montantes ≤1,5 m; portões de embarque REFERÊNCIA TÍPICA (SOLAS III/LSA); posições dos vãos HIPÓTESE de projeto.</p>',
    material: 'Tubos de aço carbono pintados (amarelo de segurança), fita retrorrefletiva',
    dimensions: 'Altura 1,1 m · montantes a cada ≤1,5 m · rodapé 150 mm · portões de balsa 1,2 m',
    standard: 'Regras IMO/LR de guarda-corpos · IMO MODU Code · SOLAS III (embarque)',
  });

  // Escotilhas de acesso + grade de tie-downs do convés de carga (issue
  // #80, v5.19.0). Posições de fonte única em nav-zones.js (medidas contra
  // footprints e rotas de fuga; teste scripts/test-deck-fittings.mjs).
  const fittings = new THREE.Group();
  const hatchLabel = (text) => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = '#263238'; g.fillRect(0, 0, 256, 64);
    g.fillStyle = '#ffd54f'; g.font = 'bold 34px monospace';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 34);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return new THREE.MeshStandardMaterial({ map: t, roughness: .7 });
  };
  for (const h of DECK_HATCHES) {
    const g = new THREE.Group(); g.position.set(h.x, DECK_Y, h.z);
    // faixa amarela pintada ao redor (não é rota: é demarcação de abertura)
    for (const [w, d, ox, oz] of [[1.7, .12, 0, -.79], [1.7, .12, 0, .79], [.12, 1.7, -.79, 0], [.12, 1.7, .79, 0]])
      g.add(box(w, .035, d, M.yellow, ox, .018, oz));
    g.add(box(1.14, .15, 1.14, M.steelDark, 0, .075, 0));            // gola (coaming) 150 mm
    g.add(box(1.02, .07, 1.02, M.steel, 0, .185, 0));                // tampa com junta
    for (const ox of [-.32, .32]) g.add(box(.16, .1, .12, M.steelDark, ox, .2, -.56)); // dobradiças
    for (const [ox, oz] of [[-.48, .3], [.48, .3], [-.48, -.3], [.48, -.3], [0, .52]])
      g.add(box(.09, .16, .09, M.yellow, ox, .16, oz));              // dogs de aperto
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(.17, .028, 8, 20), M.pipeRed);
    wheel.rotation.x = Math.PI / 2; wheel.position.y = .3; wheel.castShadow = true; g.add(wheel);
    g.add(cyl(.04, .04, .12, M.steelDark, 0, .25, 0, 8));            // cubo do volante
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(.8, .2), hatchLabel(h.label));
    plate.rotation.x = -Math.PI / 2; plate.position.set(0, .225, .34); g.add(plate);
    fittings.add(g);
  }
  {
    // Soquetes flush Ø0,24 m + anel D deitado: 2 InstancedMesh no total.
    const pts = deckTieDownPoints();
    const sockets = new THREE.InstancedMesh(new THREE.CylinderGeometry(.12, .14, .05, 12), M.steelDark, pts.length);
    const rings = new THREE.InstancedMesh(new THREE.TorusGeometry(.085, .022, 6, 14), M.steel, pts.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion()
      .setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)), one = new THREE.Vector3(1, 1, 1);
    pts.forEach(([x, z], i) => {
      m4.compose(new THREE.Vector3(x, DECK_Y + .025, z), new THREE.Quaternion(), one);
      sockets.setMatrixAt(i, m4);
      m4.compose(new THREE.Vector3(x, DECK_Y + .045, z), q, one);
      rings.setMatrixAt(i, m4);
    });
    sockets.instanceMatrix.needsUpdate = true; rings.instanceMatrix.needsUpdate = true;
    sockets.receiveShadow = true; rings.castShadow = true;
    sockets.frustumCulled = false; rings.frustumCulled = false;
    fittings.add(sockets, rings);
  }
  add(fittings, {
    id: 'deck-fittings', system: 'estrutura', name: 'Escotilhas e pontos de amarração do convés',
    brief: 'Seis escotilhas de acesso 1,0 × 1,0 m com gola de 150 mm e grade de tie-downs flush 3,0 × 2,44 m no convés de carga de popa.',
    detail: '<p>As escotilhas dão acesso a voids, tanques de lastro e paióis sob o convés: gola (coaming) de 150 mm com junta, tampa com dobradiças, dogs de aperto e volante central — tampa nivelada ao piso não é usada em convés exposto, pois admitiria água e viraria tropeço. A grade de soquetes de amarração (tie-downs) segue o módulo do contêiner DNV de 20 pés (3,0 × 2,44 m) e é filtrada para não cair sob equipamento, dentro dos laydowns demarcados nem sobre as rotas de fuga; os anéis D ficam deitados no soquete para não tropeçar quem circula.</p><p><b>Classificação:</b> gola/dogs REFERÊNCIA TÍPICA (acessos estanques ao tempo); malha de amarração REFERÊNCIA TÍPICA (módulo DNV 2.7-1); posições HIPÓTESE de projeto medidas contra o layout.</p>',
    material: 'Aço carbono, junta de borracha, soquetes de aço forjado',
    dimensions: 'Escotilhas 1,0 × 1,0 m · gola 150 mm · tie-downs Ø 0,24 m em malha 3,0 × 2,44 m',
    standard: 'IMO MODU Code · DNV 2.7-1 (módulo de carga) · acessos estanques (ref. típica)',
  });


  // floodlights de convés + ventilação HVAC (goosenecks)
  const deckLights = new THREE.Group();
  for (const [x, y, z] of [[-60, DECK_Y + 14, 18], [-60, DECK_Y + 14, -18], [40, DECK_Y + 14, 18], [40, DECK_Y + 14, -18], [8, DECK_Y + 46, 9], [8, DECK_Y + 46, -9]]) {
    deckLights.add(pipeBetween([x, DECK_Y, z], [x, y, z], .12, M.steelDark));
    deckLights.add(box(1.6, .8, .7, M.steelDark, x, y + .4, z));
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xffedb5, emissiveIntensity: .55 });
    registry.deckLampMats.push(lampMat);
    registry.deckLampPos.push([x, y + .4, z]);
    deckLights.add(box(1.4, .6, .12, lampMat, x, y + .4, z + (z > 0 ? -.42 : .42)));
    const glow = glowSprite(0xffe2a8, 11);
    glow.position.set(x, y + .4, z + (z > 0 ? -.8 : .8));
    deckLights.add(glow);
  }
  // floodlights de popa (issue #81: popa/ancoragem era ponto cego à noite).
  // Entram depois dos postes/torre em deckLampPos; o main liga PointLight
  // real neles (índices 6-7) após o QA mostrar a popa ainda preta só com
  // emissivo+hemi.
  for (const [x, y, z] of [[-92, DECK_Y + 12, 19.2], [-92, DECK_Y + 12, -19.2]]) {
    deckLights.add(pipeBetween([x, DECK_Y, z], [x, y, z], .12, M.steelDark));
    deckLights.add(box(1.6, .8, .7, M.steelDark, x, y + .4, z));
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xffedb5, emissiveIntensity: .55 });
    registry.deckLampMats.push(lampMat);
    registry.deckLampPos.push([x, y + .4, z]);
    deckLights.add(box(1.4, .6, .12, lampMat, x, y + .4, z + (z > 0 ? -.42 : .42)));
    const glow = glowSprite(0xffe2a8, 11);
    glow.position.set(x, y + .4, z + (z > 0 ? -.8 : .8));
    deckLights.add(glow);
  }
  for (const [x, z] of [[80, -13], [84, 13], [92, -14], [96, 10]]) {
    deckLights.add(cyl(.85, .85, 3.4, M.steel, x, DECK_Y + 23.4, z, 14));
    const hood = sphere(.95, M.steel, x, DECK_Y + 25.2, z); hood.scale.y = .75; deckLights.add(hood);
    deckLights.add(cyl(.7, .7, 1.8, M.steelDark, x + 1.1, DECK_Y + 24.6, z, 12));
  }
  add(deckLights, {
    id: 'deck-lights-hvac', system: 'safety', name: 'Iluminação de convés e ventilação HVAC',
    brief: 'Floodlights LED nas áreas de trabalho e respiros tipo pescoço de ganso da ventilação das acomodações.',
    detail: '<p>Operação offshore é 24h: o convés inteiro é iluminado para trabalho noturno seguro (use o botão “Noite” na interface: os floodlights acendem de verdade). Os goosenecks ventilam praças e acomodações sem deixar entrar água do mar em mau tempo.</p><p><b>Classificação:</b> REFERÊNCIA TÍPICA (arranjo de iluminação de convés); intensidade no modelo é HIPÓTESE visual.</p>',
    material: 'LED marinho IP67, dutos de aço galvanizado',
    dimensions: 'Postes de 14 m (popa 12 m) · respiros Ø 1,7 m',
    standard: 'IMO MODU Code · NR-10/NR-37 (referência)',
  });

  // ---------- detalhes de realismo: nome, calado, luzes, biruta, helicóptero, PSV ----------
  const nameTex = (text, sub = '') => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 160;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f4f7fa'; ctx.fillRect(0, 0, 1024, 160);
    ctx.fillStyle = '#10263e'; ctx.font = '800 92px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, 512, sub ? 62 : 82);
    if (sub) { ctx.font = '600 44px system-ui, sans-serif'; ctx.fillText(sub, 512, 128); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return new THREE.MeshStandardMaterial({ map: t, roughness: .55, metalness: .15 });
  };
  for (const s of [-1, 1]) {
    const plate = box(36, 4.2, .35, nameTex('NS ABISSAL'), 80, 15.2, s * 20.85);
    if (s < 0) plate.rotation.y = Math.PI;
    ship.add(plate);
    // marcas de calado em ballast.js (projetadas sobre o costado real com numerais)
  }
  const sternPlate = box(.35, 5, 30, nameTex('NS ABISSAL', 'RIO DE JANEIRO'), -114.4, 14, 0);
  ship.add(sternPlate);

  // luzes de navegação e de mastro
  const navLights = new THREE.Group();
  const lamp = (color, x, y, z) => {
    const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.1 });
    registry.navLampMats.push(mat);
    navLights.add(sphere(.42, mat, x, y, z));
    const glow = glowSprite(color, 5.5);
    glow.position.set(x, y, z);
    navLights.add(glow);
  };
  lamp(0x00ff66, 100, DECK_Y + 26.5, 20.6);    // boreste verde
  lamp(0xff2233, 100, DECK_Y + 26.5, -20.6);   // bombordo vermelho
  lamp(0xffffff, 94, DECK_Y + 40.6, 0);        // mastro
  lamp(0xffaa00, 8, DECK_Y + 84.5, 0);         // topo da torre (obstrução aérea)
  lamp(0xffaa00, -110, DECK_Y + 9, 0);         // popa
  add(navLights, {
    id: 'nav-lights', system: 'safety', name: 'Luzes de navegação e sinalização',
    brief: 'Verde a boreste, vermelha a bombordo, brancas de mastro/popa e âmbar de obstrução aérea no topo da torre.',
    detail: '<p>Indicam rumo e presença do navio à noite e em baixa visibilidade. A luz âmbar no topo da torre (98 m sobre o mar) alerta helicópteros; o helideck tem iluminação própria de perímetro.</p>',
    material: 'LED marinho em caixa de alumínio IP67',
    dimensions: 'Alcance 3–6 milhas náuticas',
    standard: 'COLREGs · IMO MODU Code',
  });

  // biruta (indicador de vento) — decide o bordo de queima do flare
  const sock = new THREE.Group(); sock.userData.noBatchSubtree = true; sock.position.set(70, DECK_Y + 23, 14);
  sock.add(pipeBetween([0, 0, 0], [0, 6, 0], .09, M.steel));
  const cone = new THREE.Mesh(new THREE.ConeGeometry(.55, 3.4, 12, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xff6a00, roughness: .8, side: THREE.DoubleSide }));
  cone.rotation.z = Math.PI / 2.25; cone.position.set(1.7, 5.8, 0); sock.add(cone);
  registry.animated.push((t) => { sock.rotation.y = Math.sin(t * .18) * .5 - .4; cone.rotation.x = Math.sin(t * 2.2) * .14; });
  add(sock, {
    id: 'windsock', system: 'flare', name: 'Biruta — indicador de vento',
    brief: 'Mostra direção e intensidade do vento: o queimador do flare usado é sempre o de sotavento.',
    detail: '<p>Queimar a sotavento afasta chama, fumaça e radiação das acomodações e da área de trabalho. Use o botão “Queima: boreste/bombordo” na interface para trocar o bordo ativo, como a tripulação faria ao mudar o vento.</p>',
    material: 'Tecido sintético laranja/branco, aro de inox',
    dimensions: 'Cone de 3,4 m',
    standard: 'CAP 437 · práticas de well testing',
  });

  // helicóptero no helideck
  const heli2 = new THREE.Group(); heli2.position.set(113, DECK_Y + 16.2, 0); heli2.rotation.y = .12;
  const heliBody = sphere(2.6, M.white, 0, 1.6, 0); heliBody.scale.set(2.1, 1, 1); heli2.add(heliBody);
  heli2.add(box(3.4, 1.7, 4.4, M.glass, 3.4, 1.9, 0));
  heli2.add(pipeBetween([-4.6, 2.2, 0], [-11.5, 3.1, 0], .55, M.white));
  heli2.add(box(.35, 2.6, 1.4, M.orange, -11.6, 3.8, 0));
  const rotor = new THREE.Group(); rotor.userData.noBatchSubtree = true; rotor.position.set(0, 4.6, 0);
  for (let i = 0; i < 4; i++) { const b = box(8.5, .09, .5, M.rubber, 4.25, 0, 0); const holder=new THREE.Group(); holder.rotation.y=i*Math.PI/2; holder.add(b); rotor.add(holder); }
  heli2.add(rotor);
  heli2.add(cyl(.5, .7, 1.1, M.steelDark, 0, 4, 0));
  for (const sd of [-1,1]) for (let i=0;i<3;i++) heli2.add(box(1.15,.65,.08,M.glass,1.2-i*1.7,2.1,sd*2.45));
  const tailRotor = new THREE.Group(); tailRotor.userData.noBatchSubtree = true; tailRotor.position.set(-11.6,3.8,.8);
  for (let i=0;i<4;i++){ const b=box(.08,2.6,.28,M.rubber); b.rotation.z=i*Math.PI/2; tailRotor.add(b); }
  heli2.add(tailRotor);
  for (const s of [-1, 1]) {
    heli2.add(pipeBetween([3.4, .2, s * 1.7], [-3.4, .2, s * 1.7], .14, M.steelDark));
    heli2.add(pipeBetween([2.6, .2, s * 1.7], [2.2, 1.2, s * 1.1], .12, M.steelDark));
    heli2.add(pipeBetween([-2.6, .2, s * 1.7], [-2.2, 1.2, s * 1.1], .12, M.steelDark));
  }
  registry.animated.push((t, dt) => { rotor.rotation.y += dt * 2.2; tailRotor.rotation.z += dt * 9; });
  add(heli2, {
    id: 'helicopter', system: 'safety', name: 'Helicóptero de troca de turma',
    brief: 'Helicóptero pesado (classe S-92/AW139) para troca de tripulação e evacuação médica.',
    detail: '<p>Opera com limites de vento/visibilidade e equipe de helideck treinada (HLO/HDA), com sistema de espuma DIFFS pronto durante pouso e decolagem.</p>',
    material: 'Estrutura de alumínio/compósitos',
    dimensions: 'Rotor Ø ~17 m · até 19 passageiros',
    standard: 'CAP 437',
  });

  // PSV de apoio ao lado (logística)
  const psv = new THREE.Group(); psv.userData.noBatchSubtree = true; psv.position.set(-52, 0, 78); psv.rotation.y = .04;
  const psvPlan=[[-40,-7.5],[-42,-3],[-42,3],[-40,7.5],[-30,9.5],[18,9.5],[34,7],[42,0],[34,-7],[18,-9.5],[-30,-9.5]];
  const psvHullMat = new THREE.MeshStandardMaterial({
    color: 0x8c1d18, roughness: .58, metalness: .3,
    map: plateTexture({ seed: 71, plates: 4, contrast: .2, seam: .45, streaks: 18 }),
    roughnessMap: plateTexture({ seed: 72, plates: 4, contrast: .28, seam: .15, streaks: 6, srgb: false }),
  });
  psv.add(prism(psvPlan, 9, psvHullMat, 0, -3, 0));
  psv.add(prism(psvPlan, .8, M.deck, 0, 6, 0));
  // faixas de casco (boot-top e faixa de borda)
  for (const sd of [-1, 1]) {
    psv.add(box(48, 1.35, .22, M.steelDark, -6, .35, sd * 9.56));
    psv.add(box(48, .55, .24, M.white, -6, 5.2, sd * 9.58));
    psv.add(pipeBetween([18, 5.2, sd * 9.58], [34, 5.2, sd * 7.05], .22, M.white, 8));
  }
  psv.add(prism(chamfer(15,17,4), 11, M.white, 30, 6.8, 0));
  psv.add(prism(chamfer(16,18,4.5), 2.8, M.white, 30, 17.8, 0));
  // Ponte e cabines acesas à noite (issue #87): mesmo mecanismo do sonda
  // (registry.windowMats, emissive quente 2,2 à noite / 0 de dia — main.js).
  const psvWinMat = new THREE.MeshStandardMaterial({ color: 0x16384d,
    emissive: 0xffc978, emissiveIntensity: 0, roughness: .25, metalness: .15 });
  (registry.windowMats ??= []).push(psvWinMat);
  for (let i=0;i<5;i++){ const gz=-6.4+i*3.2;
    const pane=box(.3,2.2,2.9,psvWinMat,38.15-Math.abs(gz)*.06,19.2,gz);
    pane.rotation.z=-.22; pane.rotation.y=-gz*.02; psv.add(pane); }
  for (const sd of [-1,1]) {
    psv.add(box(13,2.2,.3,psvWinMat,30,19.2,sd*9.05));
    // janelas de cabines/mess nas laterais e na face de ré da superestrutura
    for (const wy of [9.6, 12.4, 15.2]) for (let k=0;k<5;k++)
      psv.add(box(.95,.75,.14,psvWinMat,25.6+k*2.2,wy,sd*8.56));
    for (const wy of [9.6, 12.4]) for (const wz of [-5,-2.5,2.5,5])
      psv.add(box(.14,.75,.95,psvWinMat,22.44,wy,wz));
    // floodlights de trabalho voltados ao convés de carga (sem PointLight
    // novo: lente emissiva em deckLampMats + halo noturno, como no sonda)
    const floodMat = new THREE.MeshStandardMaterial({ color: 0x6b5200,
      emissive: 0xffdfae, emissiveIntensity: .55, roughness: .4 });
    registry.deckLampMats.push(floodMat);
    const flood = box(.5,.7,1.1,M.steelDark,22.2,16.6,sd*5.2);
    flood.rotation.z = .5; psv.add(flood);
    const lens = box(.14,.55,.9,floodMat,21.95,16.45,sd*5.2);
    lens.rotation.z = .5; psv.add(lens);
    const halo = glowSprite(0xffdfae, 7);
    halo.position.set(21.6,16.3,sd*5.2); psv.add(halo);
    // asas do passadiço com suporte, para-brisa e guarda-corpo
    psv.add(box(4.8, .35, 3.0, M.white, 30, 17.95, sd * 9.9));
    psv.add(pipeBetween([30, 15.6, sd * 8.4], [30, 17.9, sd * 11.2], .14, M.steelDark));
    psv.add(box(.18, 1.4, 2.8, M.glass, 32.3, 18.85, sd * 9.9));
    psv.add(railing([27.7, 18.1, sd * 11.25], [32.3, 18.1, sd * 11.25], M.white));
  }
  // guarda-corpos do convés de carga e teto do passadiço
  for (const sd of [-1, 1]) {
    psv.add(railing([-30, 6.8, sd * 9.2], [22, 6.8, sd * 9.2]));
    psv.add(railing([-40, 6.8, sd * 7.3], [-30, 6.8, sd * 9.2]));
    psv.add(railing([22.8, 20.6, sd * 7.8], [37.2, 20.6, sd * 7.8], M.white));
  }
  psv.add(railing([-41.5, 6.8, -5.8], [-41.5, 6.8, 5.8]));
  // chaminés duplas / escapamentos
  for (const sd of [-1, 1]) {
    psv.add(cyl(1.3, 1.6, 7.6, M.steelDark, 24, 20, sd * 5));
    psv.add(cyl(1.35, 1.35, .65, M.pipeRed, 24, 22.8, sd * 5));
    psv.add(cyl(.45, .5, 1.8, M.rubber, 24, 24.4, sd * 5, 10));
  }
  // mastro, radar giratório, radome VSAT e antenas
  psv.add(pipeBetween([31, 20.6, 0], [31, 29.2, 0], .18, M.steel));
  psv.add(box(.25, .22, 4.4, M.white, 31, 26.8, 0));
  const psvRadar = box(3.2, .22, .45, M.white, 31, 25.4, 0);
  psv.add(psvRadar);
  psv.add(sphere(1.05, M.white, 27.5, 21.65, 3.6));
  psv.add(pipeBetween([27, 20.6, -5.8], [27, 26.4, -5.8], .05, M.steel));
  psv.add(pipeBetween([34.5, 20.6, 5.2], [34.5, 26.0, 5.2], .05, M.steel));
  // luzes de navegação do PSV (proa em +x: boreste +z verde, bombordo -z vermelha)
  const psvLamp = (color, x, y, z) => {
    const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.1 });
    registry.navLampMats.push(mat);
    psv.add(sphere(.28, mat, x, y, z));
    const glow = glowSprite(color, 3.6);
    glow.position.set(x, y, z);
    psv.add(glow);
  };
  psvLamp(0x00ff66, 30, 20.3, 11.35);   // boreste verde
  psvLamp(0xff2233, 30, 20.3, -11.35);  // bombordo vermelha
  psvLamp(0xffffff, 31, 29.5, 0);       // mastro branca
  psvLamp(0xffffff, -41.5, 8.2, 0);     // popa branca
  // guindaste auxiliar de convés
  psv.add(cyl(.95, 1.15, 5.0, M.yellow, 17.5, 9.3, -6.5, 14));
  psv.add(box(2.6, 2.2, 2.2, M.yellow, 17.5, 12.8, -6.5));
  psv.add(lattice([17.5, 13.5, -6.5], [7.5, 19.2, -8.5], 1.1, .55, M.yellow, 5));
  psv.add(pipeBetween([7.5, 19.2, -8.5], [7.5, 12.8, -8.5], .045, M.steelDark));
  psv.add(box(.65, .8, .65, M.steelDark, 7.5, 12.5, -8.5));
  // bote de resgate (FRC) com pescante no bordo bombordo da superestrutura
  psv.add(box(6.2, .3, 2.2, M.steelDark, 25.5, 11.4, -9.2));
  for (const bx of [23.2, 27.8])
    psv.add(pipeBetween([bx, 9.8, -8.3], [bx, 11.4, -10.1], .13, M.steelDark));
  psv.add(box(5.0, 1.1, 1.85, M.orange, 25.5, 12.2, -9.4));
  psv.add(box(2.6, .85, 1.4, M.white, 26.1, 12.95, -9.4));
  psv.add(box(5.1, .2, 1.95, M.rubber, 25.5, 12.1, -9.4));
  psv.add(pipeBetween([25.5, 11.5, -8.5], [25.5, 15.8, -8.5], .14, M.yellow));
  psv.add(pipeBetween([25.5, 15.7, -8.5], [25.5, 14.5, -9.6], .14, M.yellow));
  psv.add(pipeBetween([25.5, 14.5, -9.6], [25.5, 12.9, -9.6], .045, M.steelDark));
  // defensas no bordo voltado ao navio-sonda (-z)
  psv.add(box(46, .55, .3, M.rubber, -5, 4.6, -9.62));
  for (const fx of [-28, -18, -8, 2, 12, 20])
    psv.add(cyl(.42, .42, 3.8, M.rubber, fx, 3.4, -9.78, 12));
  // cabeços de amarração no convés de carga
  for (const bx of [-34, -20, -6, 8, 18]) for (const sd of [-1, 1]) {
    psv.add(cyl(.24, .28, .75, M.steelDark, bx, 7.18, sd * 8.7, 10));
    psv.add(cyl(.24, .28, .75, M.steelDark, bx + .85, 7.18, sd * 8.7, 10));
  }
  // guincho de âncora e âncoras de proa
  psv.add(box(1.5, 1.1, 3.2, M.steelDark, 39.2, 7.35, 0));
  for (const sd of [-1, 1]) {
    const drum = cyl(.48, .48, .9, M.blue, 39.2, 7.5, sd * 1.4, 12);
    drum.rotation.x = Math.PI / 2; psv.add(drum);
    psv.add(box(.45, 1.9, 1.2, M.rubber, 35.6, 3.4, sd * 6.95));
  }
  // Carga detalhada (issue #87): contêineres offshore DNV 2.7-1 de 20 pés
  // em 1 só altura (revisão Gemini: visibilidade de ré da ponte e peação
  // ágil no Brasil; 2 altos só pontual), tanques de convés horizontais
  // Ø2,4 × 6,0 m em berços (mud modules típicos de PSV classe UT 755) e
  // cesta aberta. Substituem as caixas lisas 12,2 m e cilindros Ø4,4 m.
  const PSV_DECK_Y = 6.8;
  const psvContainer = (x, z, i) => {
    const { L, W, H } = CONT;
    const mat = new THREE.MeshStandardMaterial({ color: contColors[i % contColors.length], roughness: .58, metalness: .3 });
    const dark = new THREE.MeshStandardMaterial({ color: new THREE.Color(contColors[i % contColors.length]).multiplyScalar(.72), roughness: .62, metalness: .3 });
    const g = new THREE.Group();
    g.add(box(L, H, W, mat, 0, H / 2, 0));
    for (let k = 0; k < 11; k++) {
      const rx = -L / 2 + .5 + k * ((L - 1) / 10);
      g.add(box(.16, H - .34, .07, dark, rx, H / 2, W / 2 + .02));
      g.add(box(.16, H - .34, .07, dark, rx, H / 2, -W / 2 - .02));
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      g.add(box(.24, H, .24, dark, sx * (L / 2 - .1), H / 2, sz * (W / 2 - .1)));
      g.add(box(.3, .22, .3, M.steelDark, sx * (L / 2 - .12), .11, sz * (W / 2 - .12)));
      g.add(box(.3, .22, .3, M.steelDark, sx * (L / 2 - .12), H - .11, sz * (W / 2 - .12)));
      const lug = box(.1, .4, .3, M.steelDark, sx * (L / 2 - .35), H + .14, sz * (W / 2 - .3));
      lug.rotation.z = -sx * .6; lug.rotation.x = sz * .35; g.add(lug);
      // peação: corrente do corner casting inferior ao tie-down do convés (~45°)
      g.add(pipeBetween([sx * (L / 2 - .12), .25, sz * (W / 2 - .12)],
        [sx * (L / 2 + .55), -.72, sz * (W / 2 + .55)], .03, M.steelDark, 6));
    }
    for (const sz of [-1, 1]) {                       // portas + barras (+x)
      g.add(box(.08, H - .3, W / 2 - .14, dark, L / 2 + .03, H / 2, sz * W / 4));
      for (const bz of [.18, .82])
        g.add(cyl(.035, .035, H - .42, M.steel, L / 2 + .1, H / 2, sz * (W / 2) * bz, 8));
    }
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.5, .75),
      plateMat(`PSVU 2077${10 + i} ${i % 10}`, '12 000'));
    plate.position.set(-L / 2 + 1.35, H - .75, -W / 2 - .065);
    plate.rotation.y = Math.PI; g.add(plate);         // placa p/ o bordo do sonda
    g.position.set(x, PSV_DECK_Y + .14, z);
    psv.add(g);
    psv.add(box(L + .34, .14, W + .34, M.steelDark, x, PSV_DECK_Y + .07, z)); // skid
  };
  [[-34, -5.7], [-27, -5.7], [-20, -5.7], [-13, -5.7], [-6, -5.7], [1, -5.7],
   [-30.5, -1.9], [-23.5, -1.9], [-16.5, -1.9], [-9.5, -1.9]]
    .forEach(([x, z], i) => psvContainer(x, z, i));
  // tanques de convés horizontais (lama/base oil/diesel) em berços
  const tankLabel = (txt) => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 96;
    const g2 = c.getContext('2d');
    g2.fillStyle = '#e8ecef'; g2.fillRect(0, 0, 256, 96);
    g2.fillStyle = '#10222e'; g2.font = 'bold 44px monospace';
    g2.textAlign = 'center'; g2.fillText(txt, 128, 62);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return new THREE.MeshStandardMaterial({ map: t, roughness: .55, metalness: .2 });
  };
  [['LAMA', -27], ['BASE OIL', -19], ['DIESEL', -11], ['LAMA', -3]].forEach(([txt, x]) => {
    const z = 2.6, cy = PSV_DECK_Y + 1.55;
    const tank = cyl(1.2, 1.2, 6.0, M.white, x, cy, z, 20);
    tank.rotation.z = Math.PI / 2; psv.add(tank);
    for (const sx of [-1, 1]) {                       // tampos + berços
      const cap = sphere(1.2, M.white, x + sx * 3.0, cy, z); cap.scale.x = .35; psv.add(cap);
      psv.add(box(.5, 1.0, 2.2, M.steelDark, x + sx * 2.1, PSV_DECK_Y + .5, z));
      psv.add(pipeBetween([x + sx * 2.1, PSV_DECK_Y + .15, z - 1.5],
        [x + sx * 2.1, cy - .4, z - .9], .035, M.steelDark, 6)); // peação
      psv.add(pipeBetween([x + sx * 2.1, PSV_DECK_Y + .15, z + 1.5],
        [x + sx * 2.1, cy - .4, z + .9], .035, M.steelDark, 6));
    }
    psv.add(cyl(.22, .22, .5, M.steelDark, x - 1.6, cy + 1.35, z, 10));  // boca de visita
    psv.add(cyl(.12, .12, .7, M.pipeRed, x + 1.8, cy + 1.25, z, 8));     // respiro/PSV
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(2.6, .95), tankLabel(txt));
    lab.position.set(x, cy, z - 1.23); lab.rotation.y = Math.PI; psv.add(lab);
  });
  // cesta aberta com subs no bordo de boreste, a ré
  {
    const L = 6.0, W = 2.4, H = 1.2, x = -31.5, z = 6.4;
    const g = new THREE.Group();
    g.add(box(L, .14, W, M.steelDark, 0, .07, 0));
    for (const sz of [-1, 1]) {
      g.add(box(L, .12, .1, M.orange, 0, H, sz * (W / 2 - .05)));
      for (let k = 0; k <= 8; k++)
        g.add(box(.09, H, .09, M.orange, -L / 2 + .1 + k * ((L - .2) / 8), H / 2, sz * (W / 2 - .05)));
    }
    for (let k = 0; k < 4; k++) {
      const t = cyl(.16, .16, 2.6, k % 2 ? M.steel : M.pipeYellow,
        -1.5, .36 + Math.floor(k / 2) * .34, -.45 + (k % 2) * .9, 12);
      t.rotation.z = Math.PI / 2; g.add(t);
    }
    g.add(box(1.6, .8, 1.5, M.blue, 1.9, .55, 0));
    g.position.set(x, PSV_DECK_Y, z); psv.add(g);
  }
  registry.animated.push((t) => {
    psv.position.y = Math.sin(t * .62 + 2) * .5;
    psv.rotation.z = Math.sin(t * .45) * .012;
    psvRadar.rotation.y = t * 1.9;
  });
  add(psv, {
    id: 'psv', system: 'estrutura', name: 'PSV — embarcação de apoio',
    brief: 'Platform Supply Vessel que traz tubos, lama, cimento, diesel e comida, e leva resíduos de volta.',
    detail: '<p>Opera em DP ao lado do navio sonda, com guindastes transferindo cargas pelo ar entre conveses. Sem PSV, a perfuração para em dias: é a linha de suprimento da operação.</p><p>Carga de convés: contêineres offshore DNV 2.7-1 de 20 pés em 1 só altura (visibilidade de ré da ponte e peação ágil), peados por correntes dos corner castings aos tie-downs; tanques de convés horizontais Ø2,4 × 6,0 m em berços (lama, base oil, diesel); cesta aberta com subs. À noite, ponte e cabines acesas, floodlights de trabalho sobre o convés de carga e luzes de navegação.</p><p><b>Classificação:</b> dimensões de contêiner/tanque e arranjo de 1 alto REFERÊNCIA TÍPICA (DNV 2.7-1; PSV classe UT 755); posições e quantidades HIPÓTESE de projeto.</p>',
    material: 'Aço naval, DP2 · contêineres DNV 2.7-1 · tanques de convés em aço',
    dimensions: 'LOA ~85 m · boca 19 m · contêineres 6,06 × 2,44 × 2,59 m · tanques Ø2,4 × 6,0 m',
    standard: 'IMO DP2 · NORMAM · DNV 2.7-1 / EN 12079',
  });
  ship.add(label('PSV de apoio', [-52, 30, 78], '#00e5ff', .9));
  // defensas pneumáticas e cabeços de costado: consolidados em
  // deck-logistics.js (defensas Yokohama) e mooring-instruments.js
  // (cabeços, família única com placa SWL) na v5.18.1, issue #82.

  // ---------- tripulação e vida marinha ----------
  const life = new THREE.Group(); life.name = 'life';
  // mesmos 10 pontos de sempre, agora com identidade/função (épico #22)
  const crewSpots = [
    { id: 'crew-01', name: 'Marina', role: 'Roustabout', profile: 'roustabout', x: 30, y: DECK_Y, z: 12, rotY: 1, zone: 'main-deck' },
    { id: 'crew-02', name: 'Carlos', role: 'Operador de guindaste', profile: 'crane-operator', x: 26, y: DECK_Y, z: -14, rotY: -1, zone: 'main-deck' },
    { id: 'crew-03', name: 'João', role: 'Roustabout', profile: 'roustabout', x: -46, y: DECK_Y, z: 8, rotY: 2.4, zone: 'main-deck' },
    { id: 'crew-04', name: 'Pedro', role: 'Roustabout', profile: 'roustabout', x: -70, y: DECK_Y, z: -6, rotY: .4, zone: 'main-deck' },
    { id: 'crew-05', name: 'Ana', role: 'Roustabout', profile: 'roustabout', x: 58, y: DECK_Y, z: 16, rotY: 3, zone: 'main-deck' },
    { id: 'crew-06', name: 'Roberto', role: 'Sondador (driller)', profile: 'driller', x: 8, y: DECK_Y + 10.4, z: 8, rotY: -.6, zone: 'drill-floor' },
    { id: 'crew-07', name: 'Felipe', role: 'Torrista (derrickman)', profile: 'derrickman', x: 14, y: DECK_Y + 10.4, z: -7, rotY: 1.8, zone: 'drill-floor' },
    { id: 'crew-08', name: 'Lucas', role: 'Roustabout', profile: 'roustabout', x: -20, y: DECK_Y, z: 16, rotY: 2.9, zone: 'main-deck' },
    { id: 'crew-09', name: 'Beatriz', role: 'Operadora de DP', profile: 'dp-operator', x: 96, y: DECK_Y + 22.2, z: 6, rotY: 0, zone: 'bridge' },
    { id: 'crew-10', name: 'Rafael', role: 'Roustabout', profile: 'roustabout', x: -100, y: DECK_Y, z: 0, rotY: 1.2, zone: 'main-deck' },
  ];
  registry.crewMembers = crewSpots.map((spot) => {
    const group = buildCrewMember(spot.profile, { id: spot.id, name: spot.name, role: spot.role });
    group.position.set(spot.x, spot.y, spot.z);
    group.rotation.y = spot.rotY;
    life.add(group);
    return { id: spot.id, group, profile: spot.profile, spot };
  });
  const fishes = [];
  for (let i = 0; i < 26; i++) {
    const f = fish(.7 + Math.random() * 1.1);
    f.userData = { r: 55 + Math.random() * 90, h: -6 - Math.random() * 26, sp: .02 + Math.random() * .035, ph: Math.random() * 9 };
    f.userData.noBatchSubtree = true;
    fishes.push(f); life.add(f);
  }
  registry.animated.push((t) => fishes.forEach((f) => {
    const u = f.userData, a = t * u.sp + u.ph;
    f.position.set(Math.cos(a) * u.r, u.h + Math.sin(t * .7 + u.ph) * 1.6, Math.sin(a) * u.r);
    f.rotation.y = -a; f.rotation.z = Math.sin(t * 3 + u.ph) * .12;
  }));
  ship.add(life);
  registry.lifeGroup = life;

  return ship;
}
