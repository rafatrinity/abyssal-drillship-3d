import * as THREE from 'three';
import { M, box, cyl, sphere, pipeBetween, glowSprite } from '../builders.js?v=5.15.0';
import { registerPart, registry } from '../catalog.js?v=5.15.0';
import { BOOT_BOT_Y, BOOT_TOP_Y, DECK_Y, HULL_SECTIONS, hullHalfBeamAt, hullProfileZ } from '../ship.js?v=5.15.0';
import { ESCAPE_ROUTES, ESCAPE_ARROWS, ESCAPE_PINCHES } from '../nav-zones.js?v=5.15.0';

// REALISMO FASE 2 — marcações reais de convés/helideck, faixa de flutuação, espuma
export function buildRealism(scene) {
  const g = new THREE.Group(); scene.add(g);
  const Y = DECK_Y;
  const paint = (color, rough = .85) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: .05 });

  // faixa boot-top e linha de carga seguindo exatamente o loft do casco (sem flutuar na proa/popa)
  const hullBandGeometry = (yLow, yHigh, offset = .06) => {
    const pts = [];
    for (let i = 0; i < HULL_SECTIONS.length; i++) {
      const s = HULL_SECTIONS[i];
      if (s[3] <= yLow + 0.25) {
        pts.push(s);
      } else if (i > 0 && HULL_SECTIONS[i - 1][3] < yLow + 0.25) {
        const a = HULL_SECTIONS[i - 1];
        const tt = (yLow + 0.25 - a[3]) / (s[3] - a[3]);
        pts.push([a[0] + (s[0] - a[0]) * tt, a[1] + (s[1] - a[1]) * tt, a[2] + (s[2] - a[2]) * tt, yLow + 0.25]);
        break;
      }
    }
    const pos = [], idx = [];
    const addQuad = (p00, p01, p10, p11) => {
      const b = pos.length / 3;
      pos.push(...p00, ...p01, ...p10, ...p11);
      idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    };
    // Borda inferior limitada à superfície efetiva do casco: perto da proa o
    // fundo local (s[3]) sobe acima de yLow e a faixa acompanha o fundo, sem
    // extrapolar abaixo dele (a seção interpolada tem fundo em yLow + 0,25).
    const lowAt = (s) => Math.max(yLow, s[3]);
    for (const side of [-1, 1]) {
      for (let i = 0; i < pts.length - 1; i++) {
        const s0 = pts[i], s1 = pts[i + 1];
        const y0l = lowAt(s0), y1l = lowAt(s1);
        const z0l = side * (hullProfileZ(s0, y0l) + offset);
        const z0h = side * (hullProfileZ(s0, yHigh) + offset);
        const z1l = side * (hullProfileZ(s1, y1l) + offset);
        const z1h = side * (hullProfileZ(s1, yHigh) + offset);
        if (side > 0) addQuad([s0[0], y0l, z0l], [s0[0], yHigh, z0h], [s1[0], y1l, z1l], [s1[0], yHigh, z1h]);
        else addQuad([s1[0], y1l, z1l], [s1[0], yHigh, z1h], [s0[0], y0l, z0l], [s0[0], yHigh, z0h]);
      }
    }
    // fechamento no espelho de popa e na roda de proa
    const sStern = pts[0], xS = sStern[0] - offset, ySl = lowAt(sStern);
    const zSl = hullProfileZ(sStern, ySl) + offset, zSh = hullProfileZ(sStern, yHigh) + offset;
    addQuad([xS, ySl, -zSl], [xS, yHigh, -zSh], [xS, ySl, zSl], [xS, yHigh, zSh]);
    const sBow = pts[pts.length - 1], xB = sBow[0] + offset, yBl = lowAt(sBow);
    const zBl = hullProfileZ(sBow, yBl) + offset, zBh = hullProfileZ(sBow, yHigh) + offset;
    addQuad([xB, yBl, zBl], [xB, yHigh, zBh], [xB, yBl, -zBl], [xB, yHigh, -zBh]);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  };
  const bootBand = new THREE.Mesh(hullBandGeometry(BOOT_BOT_Y, BOOT_TOP_Y, .06), paint(0x10151a, .78));
  bootBand.receiveShadow = true;
  g.add(bootBand);
  const loadStripe = new THREE.Mesh(hullBandGeometry(BOOT_TOP_Y, BOOT_TOP_Y + .34, .075), paint(0xf2f5f7, .65));
  loadStripe.receiveShadow = true;
  g.add(loadStripe);

  // marca de linha de carga completa (disco de Plimsoll + grade TF/F/T/S/W) a meia-nau
  const plimsollTex = () => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.strokeStyle = '#f5f7fa'; ctx.fillStyle = '#f5f7fa';
    ctx.lineWidth = 11;
    const cx = 140, cy = 128, r = 74;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 105, cy); ctx.lineTo(cx + 105, cy); ctx.stroke();
    const gx = 325;
    ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(gx, 46); ctx.lineTo(gx, 210); ctx.stroke();
    const marks = [['TF', 62, -1], ['F', 95, -1], ['T', 100, 1], ['S', 132, 1], ['W', 168, 1]];
    ctx.font = '700 28px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    for (const [lbl, my, dir] of marks) {
      ctx.beginPath(); ctx.moveTo(gx, my); ctx.lineTo(gx + dir * 48, my); ctx.stroke();
      ctx.textAlign = dir < 0 ? 'right' : 'left';
      ctx.fillText(lbl, gx + dir * 56, my);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  const plimMat = new THREE.MeshStandardMaterial({
    map: plimsollTex(), roughness: .75, metalness: .05, transparent: true, alphaTest: .35,
  });
  for (const s of [-1, 1]) {
    const pm = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.7), plimMat);
    const pz = hullHalfBeamAt(0, BOOT_TOP_Y + 0.9) + .11;
    pm.position.set(0, BOOT_TOP_Y + 1.05, s * pz);
    if (s < 0) pm.rotation.y = Math.PI;
    g.add(pm);
  }

  // Passarelas amarelas/rotas de fuga (issue #78): rede segmentada medida
  // contra os footprints (ESCAPE_ROUTES em nav-zones.js) — sem pintura sob
  // equipamento nem travessia sobre moonpool/estoque/pipe deck. Borda
  // fotoluminescente LLL de 0,10 m em um só lado (faixa <2 m; ISO 15370
  // como referência típica) e borda preta de contraste no outro.
  // Geometria instanciada: 1 draw call por material (faixa/borda/LLL).
  const walk = paint(0xf2b705, .6);
  const walkEdge = paint(0x222222);
  const lllMat = new THREE.MeshStandardMaterial({ color: 0x1d4d2a,
    emissive: 0x2aff66, emissiveIntensity: .5, roughness: .35, metalness: .05 });
  const segXforms = [], edgeXforms = [], lllXforms = [], padXforms = [];
  for (const route of ESCAPE_ROUTES) {
    for (let i = 0; i < route.points.length - 1; i++) {
      const [x1, z1] = route.points[i], [x2, z2] = route.points[i + 1];
      const len = Math.hypot(x2 - x1, z2 - z1);
      const dx = (x2 - x1) / len, dz = (z2 - z1) / len;
      const rotY = -Math.atan2(dz, dx);
      const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
      // normal esquerda do sentido × lllSide = lado da tira LLL
      const nx = -dz * route.lllSide, nz = dx * route.lllSide;
      const half = route.width / 2;
      segXforms.push({ x: mx, y: Y + .06, z: mz, rotY, sx: len, sy: .07, sz: route.width });
      lllXforms.push({ x: mx + nx * (half - .05), y: Y + .075, z: mz + nz * (half - .05),
        rotY, sx: len, sy: .09, sz: .1 });
      edgeXforms.push({ x: mx - nx * (half - .09), y: Y + .07, z: mz - nz * (half - .09),
        rotY, sx: len, sy: .07, sz: .18 });
      if (i > 0) padXforms.push({ x: x1, y: Y + .063, z: z1, rotY,
        sx: route.width, sy: .07, sz: route.width });
    }
  }
  const instancedBoxes = (xforms, mat) => {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, xforms.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(),
      e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    xforms.forEach((t, i) => {
      e.set(0, t.rotY, 0); q.setFromEuler(e);
      v.set(t.x, t.y, t.z); sc.set(t.sx, t.sy, t.sz);
      m4.compose(v, q, sc); mesh.setMatrixAt(i, m4);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.receiveShadow = true; mesh.castShadow = false;
    mesh.frustumCulled = false;
    return mesh;
  };
  const walkways = new THREE.Group();
  walkways.add(instancedBoxes(segXforms, walk));
  walkways.add(instancedBoxes(padXforms, walk));
  walkways.add(instancedBoxes(edgeXforms, walkEdge));
  walkways.add(instancedBoxes(lllXforms, lllMat));
  // Barras vermelhas transversais onde a pintura interrompe num
  // estrangulamento declarado (ESCAPE_PINCHES) ou no portão do trilho.
  const pinchBars = [
    { x: -41.5, z: 18.9, rotY: 0 }, { x: -35, z: 18.95, rotY: 0 },
    { x: 53.5, z: 17.6, rotY: 0 }, { x: -52.9, z: 17, rotY: 0 },
  ].map((b) => ({ ...b, y: Y + .1, sx: .35, sy: .08, sz: 1.4 }));
  walkways.add(instancedBoxes(pinchBars, paint(0xd23b2e)));
  g.add(walkways);
  registerPart(walkways, { id: 'escape-walkways', system: 'safety',
    name: 'Passarelas e rotas de fuga (rede medida)',
    brief: 'Rede amarela segmentada com borda fotoluminescente, só onde há vão livre medido ≥1,2 m.',
    detail: '<p>Rota primária contínua: bombordo de ré, desvio pelo centro do convés, transversal a ré do moonpool (x=-8), boreste interno de vante entre a subestrutura da torre e o pedestal do flare, contorno interno do guindaste AHC e corredor do muster. Ramais de boreste de ré interrompem com barra vermelha nos estrangulamentos declarados (pedestal do guindaste de ré × guarda-corpo da área de teste, vão de ~0,45 m; guincho de vante × quadro de emergência), sem pintura sob equipamento. A borda verde fotoluminescente (LLL, 0,10 m, um só lado em faixa &lt;2 m) marca a rota à noite e na chuva.</p><p><b>Classificação: HIPÓTESE DE PROJETO</b> (layout medido contra os footprints do modelo); sinalização LLL é <b>REFERÊNCIA TÍPICA</b> (SOLAS II-2/13 e ISO 15370, adaptados — sem afirmar obrigatoriedade para MODU). Não substitui plano aprovado de abandono.</p>',
    material: 'Tinta antiderrapante amarela, borda preta e tira fotoluminescente',
    dimensions: `${ESCAPE_ROUTES.length} trechos de 1,2–1,4 m · ${ESCAPE_PINCHES.length} estrangulamentos declarados`,
    standard: 'SOLAS II-2/13 · ISO 15370 · ISO 7010 (referências)' });
  // faixas de segurança ao redor do moonpool
  for (const [w, d, x, z] of [[30, 1, 8, 6.4], [30, 1, 8, -6.4], [1, 13.8, -7.4, 0], [1, 13.8, 23.4, 0]])
    g.add(box(w, .07, d, paint(0xd23b2e), x, Y + .06, z));

  // helideck CAP 437 — iluminação noturna (v4.1): perímetro verde ≤3 m,
  // TD/PM amarelo iluminado, H verde iluminado, status lights vermelhas.
  // DOCUMENTADO: CAP 437 cap. 4 (perímetro verde omnidirecional a ≤3 m,
  // altura ≤15 cm; lit TD/PM + lit H obrigatórios p/ voo noturno desde
  // 2018; floodlight desligado na aproximação por ofuscar o piloto;
  // status light vermelha piscante 120/min = NÃO POUSAR, apagada em
  // operação normal). Intensidade emissiva no modelo: HIPÓTESE visual.
  const heliY = Y + 16.05;
  const tdpc = new THREE.Group(); g.add(tdpc);
  const heliGreen = new THREE.MeshStandardMaterial({ color: 0x14532a, emissive: 0x00e65c, emissiveIntensity: .3 });
  const heliYellow = new THREE.MeshStandardMaterial({ color: 0x6b5200, emissive: 0xffaa00, emissiveIntensity: .3 });
  registry.heliLampMats.push(heliGreen, heliYellow);
  const m4 = new THREE.Matrix4(), quat = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
  // perímetro: 32 luzes ao longo das arestas do octógono (4 intervalos por
  // lado de ~9,6 m → espaçamento ~2,4 m ≤ 3 m), perfil baixo, 1 draw call
  const perim = new THREE.InstancedMesh(new THREE.SphereGeometry(.11, 8, 6), heliGreen, 32);
  let pi = 0;
  for (let side = 0; side < 8; side++) {
    const a0 = Math.PI / 8 + side * Math.PI / 4, a1 = a0 + Math.PI / 4;
    const v0 = [110 + Math.cos(a0) * 12.55, Math.sin(a0) * 12.55];
    const v1 = [110 + Math.cos(a1) * 12.55, Math.sin(a1) * 12.55];
    for (let i = 0; i < 4; i++) {
      const f = i / 4;
      m4.compose(new THREE.Vector3(v0[0] + (v1[0] - v0[0]) * f, heliY + .04, v0[1] + (v1[1] - v0[1]) * f), quat, one);
      perim.setMatrixAt(pi++, m4);
    }
  }
  perim.instanceMatrix.needsUpdate = true; perim.frustumCulled = false;
  perim.computeBoundingSphere(); perim.computeBoundingBox();
  tdpc.add(perim);
  // TD/PM iluminado: 16 segmentos amarelos embutidos no círculo pintado
  const tdpm = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5, .06, .34), heliYellow, 16);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    quat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a + Math.PI / 2);
    m4.compose(new THREE.Vector3(110 + Math.cos(a) * 6.2, heliY + .14, Math.sin(a) * 6.2), quat, one);
    tdpm.setMatrixAt(i, m4);
  }
  tdpm.instanceMatrix.needsUpdate = true; tdpm.frustumCulled = false;
  tdpm.computeBoundingSphere(); tdpm.computeBoundingBox();
  tdpc.add(tdpm);
  quat.identity();
  // H iluminado em verde: faixas embutidas sobre o H branco pintado
  for (const hx of [108.9, 111.1]) tdpc.add(box(.42, .06, 3.7, heliGreen, hx, heliY + .15, 0));
  tdpc.add(box(1.78, .06, .42, heliGreen, 110, heliY + .15, 0));
  // status lights: 2 luminárias vermelhas no bordo interno — apagadas em
  // operação normal; piscam a 120/min só em emergência (gás/movimento)
  const statusLens = new THREE.MeshStandardMaterial({ color: 0x5c1212, emissive: 0xff2222, emissiveIntensity: .12 });
  for (const sz of [-7.5, 7.5]) {
    tdpc.add(cyl(.09, .11, .5, M.steelDark, 100.5, heliY + .25, sz, 8));
    tdpc.add(sphere(.19, statusLens, 100.5, heliY + .62, sz));
  }
  registerPart(tdpc, { id: 'helideck-markings', system: 'safety', name: 'Iluminação do helideck (CAP 437)',
    brief: 'Perímetro verde a cada ~2,4 m, círculo TD/PM amarelo iluminado e H verde iluminado para pouso noturno.',
    detail: '<p>À noite (botão 🌙) o piloto se orienta pelas luzes de perímetro verdes, pelo círculo TD/PM amarelo iluminado e pelo H verde iluminado — sistema obrigatório para voo noturno offshore desde 2018, que substituiu o floodlighting (ofuscava o piloto e criava “buraco negro” no centro). As duas luminárias vermelhas no bordo interno são as <b>status lights</b>: apagadas em operação normal, piscam a 120/min para ordenar “não pousar” em emergência (gás, movimento excessivo do convés).</p><p><b>Classificação:</b> DOCUMENTADO (CAP 437 cap. 4: perímetro verde ≤3 m e ≤15 cm de altura, lit TD/PM/H, status light 120/min); intensidade no modelo é HIPÓTESE visual.</p>',
    material: 'Luminárias LED embutidas, lente vermelha das status lights', dimensions: 'TD/PM Ø 12,4 m (0,5D) · perímetro 32 luzes a ~2,4 m', standard: 'CAP 437 · ICAO Anexo 14 vol. II' });

  // espuma na linha d'água ao redor do casco (faixas translúcidas animadas)
  const foamMat = new THREE.MeshStandardMaterial({ color: 0xeaf6fb, transparent: true, opacity: .32, roughness: 1 });
  const foams = [];
  for (const s of [-1, 1]) {
    const f = box(205, .12, 3.2, foamMat, -2, .18, s * 22.6);
    f.castShadow = false; g.add(f); foams.push(f);
  }
  const bowFoam = box(14, .12, 30, foamMat, 108, .18, 0); bowFoam.castShadow = false; g.add(bowFoam); foams.push(bowFoam);
  registry.animated.push((t) => {
    foamMat.opacity = .24 + Math.sin(t * 1.3) * .09;
    foams.forEach((f, i) => { f.position.y = .18 + Math.sin(t * .9 + i * 1.7) * .07; });
  });
  // anodos de proteção catódica + bolinas (bilge keels) salientes na virada do bojo
  const zinc = new THREE.MeshStandardMaterial({ color: 0xb8c4cc, roughness: .6, metalness: .7 });
  const bilgeY = -9.5;   // cota da virada do bojo onde assentam as bolinas
  for (const sd of [-1, 1]) {
    for (let i = 0; i < 14; i++) g.add(box(2.2, .5, .35, zinc, -88 + i * 13.5, -3.4, sd * 20.9));
    // 5 segmentos com interrupções acompanhando o contorno real do bojo (salientes)
    for (const [x0, x1] of [[-62, -42], [-39.5, -19.5], [-17, 3], [5.5, 25.5], [28, 48]]) {
      const xm = (x0 + x1) / 2, len = x1 - x0;
      const z0 = hullHalfBeamAt(x0, bilgeY), z1 = hullHalfBeamAt(x1, bilgeY);
      const zm = (z0 + z1) / 2;
      const keel = box(len, .18, 1.1, M.hullRed, xm, bilgeY - .12, sd * (zm + .28));
      keel.rotation.x = sd * .58;
      keel.rotation.y = -Math.atan2(sd * (z1 - z0), len);
      g.add(keel);
    }
  }
  // Pórtico de risers (issue #79): pernas DENTRO do convés/guarda-corpo
  // (z=5,5 e 16,5; antes a de boreste ficava em z=21,5, fora do casco),
  // carros com rodas sobre trilhos, contraventamento, batentes e spreader
  // conectado por lingas à junta do topo da pilha (z=12) — nenhum cabo
  // termina no vazio. Estoque em deck-logistics.js (z=7,3..14,7).
  const gantry = new THREE.Group();
  const legZ = [5.5, 16.5], beamY = Y + 8.8;
  const brace = (a, b, r = .09) => gantry.add(pipeBetween(a, b, r, M.yellow, 8));
  for (const z of legZ) {
    // trilho longitudinal + dormentes + batentes de fim de curso
    gantry.add(box(34, .18, .26, M.steel, -66, Y + .22, z));
    gantry.add(box(34, .1, .8, M.steelDark, -66, Y + .05, z));
    for (let x = -82; x <= -50; x += 2) gantry.add(box(.5, .08, 1.1, M.steelDark, x, Y + .04, z));
    for (const ex of [-82.6, -49.4]) {
      gantry.add(box(.5, .9, .7, M.pipeRed, ex, Y + .55, z));
      gantry.add(box(.56, .3, .76, M.rubber, ex + (ex < -66 ? .45 : -.45), Y + .62, z));
    }
    // carro (end carriage) com 4 rodas sobre o trilho
    gantry.add(box(6.4, .55, .9, M.yellow, -66, Y + .78, z));
    for (const wx of [-68.6, -63.4]) for (const wz of [-.28, .28]) {
      const wheel = cyl(.34, .34, .16, M.steelDark, wx, Y + .34, z + wz, 14);
      wheel.rotation.x = Math.PI / 2; gantry.add(wheel);
    }
    // perna: 2 colunas + contraventamento em X no plano longitudinal
    for (const cx of [-68.5, -63.5]) gantry.add(box(.62, 7.6, .62, M.yellow, cx, Y + 4.85, z));
    brace([-68.5, Y + 1.2, z], [-63.5, Y + 8.4, z]);
    brace([-63.5, Y + 1.2, z], [-68.5, Y + 8.4, z]);
    brace([-68.5, Y + 4.8, z], [-63.5, Y + 4.8, z]);
    gantry.add(box(5.6, .5, .8, M.yellow, -66, Y + 8.55, z));
  }
  // viga caixão transversal + passarela de manutenção com guarda-corpo
  gantry.add(box(1.15, 1.3, 12.6, M.yellow, -66, beamY, 11));
  gantry.add(box(.9, .08, 12.6, M.steelDark, -66.95, beamY + .68, 11));
  for (let z = 5.2; z <= 16.9; z += 1.45)
    gantry.add(box(.05, 1.0, .05, M.steel, -67.35, beamY + 1.2, z));
  gantry.add(box(.05, .05, 12.6, M.steel, -67.35, beamY + 1.7, 11));
  // placa SWL nas faces externas das pernas
  const swlTex = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 160;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f2b705'; ctx.fillRect(0, 0, 512, 160);
    ctx.strokeStyle = '#1c1c1c'; ctx.lineWidth = 10; ctx.strokeRect(8, 8, 496, 144);
    ctx.fillStyle = '#1c1c1c'; ctx.font = '700 62px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('SWL 55 t', 256, 82);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  })();
  const swlMat = new THREE.MeshStandardMaterial({ map: swlTex, roughness: .6, metalness: .1 });
  for (const [z, ry] of [[5.5, Math.PI], [16.5, 0]]) {
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(2.6, .8), swlMat);
    plate.position.set(-66, Y + 6.4, z + (ry ? -.36 : .36)); plate.rotation.y = ry;
    plate.castShadow = true; gantry.add(plate);
  }
  // talha principal sobre a junta do topo (z=12): carro, tambor, bloco de
  // gancho, spreader longitudinal de 14 m e lingas até a junta apoiada
  const trolley = (z, hookY) => {
    const t = new THREE.Group();
    t.add(box(1.7, .8, 2.0, M.steelDark, -66, beamY - .95, z));
    const drum = cyl(.34, .34, 1.2, M.steel, -66, beamY - 1.55, z, 14);
    drum.rotation.x = Math.PI / 2; t.add(drum);
    for (const dx of [-.35, .35])
      t.add(pipeBetween([-66 + dx, beamY - 1.6, z], [-66 + dx, hookY + .45, z], .035, M.rubber, 6));
    t.add(box(.85, .9, .5, M.yellow, -66, hookY, z));
    return t;
  };
  gantry.add(trolley(12, Y + 6.6));
  gantry.add(trolley(7, Y + 7.4)); // segunda talha recolhida
  const spreaderY = Y + 5.1, spreaderZ = 12;
  gantry.add(box(14, .42, .42, M.pipeRed, -66, spreaderY, spreaderZ));
  for (const ex of [-72.6, -59.4]) {
    gantry.add(box(.5, .7, .5, M.steelDark, ex, spreaderY, spreaderZ));
    // linga superior: bloco de gancho -> extremidade do spreader
    gantry.add(pipeBetween([-66, Y + 6.35, spreaderZ], [ex, spreaderY + .3, spreaderZ], .04, M.rubber, 6));
    // linga inferior: spreader -> cinta sobre a junta do topo (topo y≈Y+3,62)
    gantry.add(pipeBetween([ex, spreaderY - .3, spreaderZ], [ex, Y + 3.75, spreaderZ], .045, M.rubber, 6));
    const sling = new THREE.Mesh(new THREE.TorusGeometry(.72, .05, 6, 24), M.pipeRed);
    sling.position.set(ex, Y + 3.62 - .685, spreaderZ); sling.rotation.y = Math.PI / 2;
    sling.castShadow = true; gantry.add(sling);
  }
  registerPart(gantry, { id: 'riser-gantry', system: 'drilling', name: 'Pórtico de risers (gantry crane)',
    brief: 'Pórtico sobre trilhos dentro do convés que movimenta as juntas de 27,4 m do estoque com spreader e lingas.',
    detail: '<p>O pórtico corre sobre trilhos longitudinais (x=−82…−50 m) com carros de rodas e batentes de fim de curso; as pernas contraventadas ficam em z=5,5 m e z=16,5 m, dentro do guarda-corpo, sem invadir o corredor de fuga. A talha principal, com <b>spreader</b> longitudinal de 14 m, está lingada à junta do topo da pilha — é assim que a junta sai do estoque rumo ao catwalk/drill floor sem girar. Placa SWL 55 t nas pernas.</p><p><b>Classificação:</b> TÍPICO (pórtico sobre estoque de risers com spreader); vão, altura e SWL são HIPÓTESE de projeto.</p>',
    material: 'Aço pintado amarelo segurança, spreader vermelho', dimensions: 'Vão 11 m · altura livre ~8,2 m · trilhos 34 m · SWL 55 t (hipótese)', standard: 'ABS/DNV Lifting' });
  g.add(gantry);

  // ===== Fase 3 (issue #9): escorridos, sinalização, luz noturna, gaivotas =====
  // Escorridos de ferrugem sob imbornais/bujonas: planos com gradiente alfa
  // colados ao costado entre o convés e bem acima do boot-top (y>=8), sem
  // cobrir boot-top, Plimsoll (x~0) nem o nome na proa (x>95 evitado).
  const streakTex = (() => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 256;
    const ctx = c.getContext('2d');
    const grd = ctx.createLinearGradient(0, 0, 0, 256);
    grd.addColorStop(0, 'rgba(122,66,32,.85)');
    grd.addColorStop(.55, 'rgba(110,58,30,.38)');
    grd.addColorStop(1, 'rgba(100,52,28,0)');
    ctx.fillStyle = grd;
    for (const [x0, w] of [[8, 14], [26, 9], [40, 16]]) ctx.fillRect(x0, 0, w, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  })();
  const streakMat = new THREE.MeshStandardMaterial({ map: streakTex, transparent: true,
    roughness: .95, metalness: .05, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
  const streaks = new THREE.Group();
  const streakXs = [-96, -78, -58, -38, -18, 14, 34, 54, 74, 88];
  streakXs.forEach((x, i) => {
    const h = 6 + (i % 3) * 1.6, w = .9 + (i % 4) * .35;
    for (const sd of [-1, 1]) {
      const yTop = Y - .4, yMid = yTop - h / 2;
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(w, h), streakMat);
      pl.position.set(x, yMid, sd * (hullHalfBeamAt(x, yMid) + .09));
      if (sd < 0) pl.rotation.y = Math.PI;
      pl.castShadow = false; pl.receiveShadow = true;
      streaks.add(pl);
    }
  });
  g.add(streaks);
  registerPart(streaks, { id: 'rust-streaks', system: 'hull', name: 'Escorridos de ferrugem do costado',
    brief: 'Manchas de óxido escorrendo dos imbornais e bujonas sobre a pintura do casco.',
    detail: '<p>Água de convés e de chuva escoa pelos imbornais carregando óxido de ferragens, deixando escorridos verticais típicos de navios em operação — mesmo com pintura em bom estado. No modelo são gradientes alfa colados ao costado, do convés até acima do boot-top, sem cobrir a marca de linha de carga nem o nome.</p><p><b>Classificação:</b> TÍPICO (fenômeno real); intensidade e posições são HIPÓTESE visual.</p>',
    material: 'Óxido de ferro sobre tinta de costado', dimensions: 'Escorridos de 6–9 m de altura sob imbornais', standard: 'Prática de manutenção de pintura (PSPC/IMO)' });

  // Sinalização de convés: zebrado amarelo/preto no perímetro do moonpool e
  // setas de rota de fuga sobre as passarelas — pintura rente ao piso
  // (y+0,11), sem volume: não bloqueia avatar nem altera nav-zones.
  const markings = new THREE.Group();
  // Zebrado de verdade: segmentos amarelos/pretos alternados lado a lado
  // (paralelogramos que ladrilham sem vão nem sobreposição), em planos sem
  // espessura coplanares ao piso com polygonOffset — pintura, não placa.
  const zebraMat = (color) => new THREE.MeshStandardMaterial({ color, roughness: .85, metalness: .05,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const zebraY = zebraMat(0xf2b705), zebraK = zebraMat(0x1c1c1c);
  const segShape = new THREE.Shape();
  segShape.moveTo(-.5, -.3); segShape.lineTo(.5, -.3);
  segShape.lineTo(.95, .3); segShape.lineTo(-.05, .3); segShape.closePath();
  const segGeo = new THREE.ShapeGeometry(segShape);
  segGeo.rotateX(-Math.PI / 2);   // deita o paralelogramo no plano do convés
  const zebraRun = (x0, z0, dx, dz, count, seg, rotY) => {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(segGeo, i % 2 ? zebraK : zebraY);
      m.scale.x = seg;
      m.rotation.y = rotY;
      m.position.set(x0 + dx * (i + .5) * seg, Y + .115, z0 + dz * (i + .5) * seg);
      m.castShadow = false; m.receiveShadow = true;
      markings.add(m);
    }
  };
  // lados longos cobrem os cantos; lados curtos só entre as faixas (sem
  // dupla pintura coplanar nos cantos)
  zebraRun(-8.35, 7.35, 1, 0, 50, .654, 0);
  zebraRun(-8.35, -7.35, 1, 0, 50, .654, Math.PI);
  zebraRun(-8.35, -7.05, 0, 1, 20, .705, Math.PI / 2);
  zebraRun(24.35, -7.05, 0, 1, 20, .705, -Math.PI / 2);
  const arrowShape = new THREE.Shape();
  arrowShape.moveTo(1.1, 0); arrowShape.lineTo(-.2, .75); arrowShape.lineTo(-.2, .3);
  arrowShape.lineTo(-1.3, .3); arrowShape.lineTo(-1.3, -.3); arrowShape.lineTo(-.2, -.3);
  arrowShape.lineTo(-.2, -.75); arrowShape.closePath();
  const arrowGeo = new THREE.ShapeGeometry(arrowShape);
  const arrowMat = paint(0xf5f7fa);
  arrowGeo.rotateX(-Math.PI / 2);   // deita a seta no plano do convés (+x = vante)
  for (const arrow of ESCAPE_ARROWS) {
    const ar = new THREE.Mesh(arrowGeo, arrowMat);
    ar.rotation.y = -arrow.angle;   // yaw -a mapeia +x p/ (cos a, sin a) em XZ
    ar.position.set(arrow.x, Y + .13, arrow.z);
    ar.receiveShadow = true;
    markings.add(ar);
  }
  g.add(markings);
  registerPart(markings, { id: 'deck-markings', system: 'safety', name: 'Sinalização de convés (zebrado e setas)',
    brief: 'Zebrado de advertência ao redor do moonpool e setas de rota de fuga nas passarelas.',
    detail: '<p>Áreas de risco — bordas de moonpool, aberturas e zonas de içamento — são demarcadas com zebrado amarelo/preto; rotas de fuga recebem setas direcionais apontando para os pontos de reunião. No modelo é pintura rente ao convés, sem volume.</p><p><b>Classificação:</b> TÍPICO (sinalização de segurança SOLAS/IMO); layout exato é HIPÓTESE de projeto.</p>',
    material: 'Tinta de convés antiderrapante', dimensions: `Zebrado no perímetro do moonpool (26 × 12,5 m) · ${ESCAPE_ARROWS.length} setas de fuga sobre trechos livres`, standard: 'SOLAS cap. II-2 · sinalização IMO' });

  // Iluminação noturna de rotas/moonpool/pórtico: luminárias embutidas rentes
  // ao piso (sem poste/volume — não bloqueiam a passagem do avatar) ligadas
  // ao mecanismo existente: registry.deckLampMats (main.js sobe a emissão à
  // noite) + glowSprite (halo só à noite, fora do Raio-X).
  const nightLights = new THREE.Group();
  const routeLampMat = new THREE.MeshStandardMaterial({ color: 0x6b5200, emissive: 0xffc266, emissiveIntensity: .55 });
  registry.deckLampMats.push(routeLampMat);
  const lampGeo = new THREE.CylinderGeometry(.14, .17, .12, 10);
  const lampPts = [];
  // Balizadores sobre a polilinha real das rotas (antes em z=±18,78 reto,
  // alguns dentro de pedestais de guindaste/flare — issue #78).
  for (const route of ESCAPE_ROUTES) {
    let carry = 7;
    for (let i = 0; i < route.points.length - 1; i++) {
      const [x1, z1] = route.points[i], [x2, z2] = route.points[i + 1];
      const len = Math.hypot(x2 - x1, z2 - z1);
      for (let d = carry; d < len; d += 14)
        lampPts.push([x1 + (x2 - x1) * d / len, z1 + (z2 - z1) * d / len]);
      carry += Math.ceil(Math.max(0, len - carry) / 14) * 14 - len;
    }
  }
  for (const [x, z] of [[-8.6, 7.6], [-8.6, -7.6], [24.6, 7.6], [24.6, -7.6], [8, 7.6], [8, -7.6]])
    lampPts.push([x, z]);
  const lamps = new THREE.InstancedMesh(lampGeo, routeLampMat, lampPts.length);
  lampPts.forEach(([x, z], i) => {
    m4.compose(new THREE.Vector3(x, Y + .08, z), quat, one);
    lamps.setMatrixAt(i, m4);
  });
  lamps.instanceMatrix.needsUpdate = true; lamps.frustumCulled = false;
  lamps.computeBoundingSphere(); lamps.computeBoundingBox();
  nightLights.add(lamps);
  for (const [x, z] of [[-70, -17.9], [-18, -2], [-8, 12], [12, 15.45], [49, 17.6], [8, -7.6]]) {
    const gl = glowSprite(0xffc266, 4.5); gl.position.set(x, Y + .7, z); nightLights.add(gl);
  }
  // floodlights do pórtico de risers (viga em x=-66, z=5,5..16,5, topo Y+8,8)
  for (const dz of [-5, 0, 5]) {
    nightLights.add(box(.5, .35, .5, M.steelDark, -66, Y + 8.05, 11 + dz));
    nightLights.add(box(.42, .28, .42, routeLampMat, -66, Y + 7.82, 11 + dz));
    const gl = glowSprite(0xffe2a8, 6); gl.position.set(-66, Y + 7.6, 11 + dz); nightLights.add(gl);
  }
  g.add(nightLights);
  registerPart(nightLights, { id: 'deck-night-lighting', system: 'safety', name: 'Iluminação noturna de rotas e moonpool',
    brief: 'Balizadores embutidos nas rotas de fuga, cantos do moonpool e floodlights do pórtico.',
    detail: '<p>À noite (botão 🌙) as rotas de circulação e fuga são balizadas por luminárias embutidas rentes ao convés, os cantos do moonpool ganham luz âmbar de advertência e o pórtico de risers é iluminado por floodlights para operação noturna de movimentação de juntas. Luminárias rentes ao piso não obstruem a circulação.</p><p><b>Classificação:</b> TÍPICO (iluminação de emergência/rotas SOLAS); posições e intensidade são HIPÓTESE visual.</p>',
    material: 'Luminárias LED embutidas e floodlights', dimensions: `${lampPts.length} balizadores + 3 floodlights do pórtico`, standard: 'SOLAS cap. II-1/II-2 · iluminação de emergência' });

  // Gaivotas: vida marinha — entram no registry.lifeGroup existente (toggle
  // "tripulação/vida marinha", desligado por padrão: realista abre limpo).
  const gulls = new THREE.Group();
  const gullWhite = paint(0xf4f6f8, .9), gullGrey = paint(0xb9c2ca, .9), gullBeak = paint(0xf28c1e, .8);
  const flock = [];
  for (let i = 0; i < 7; i++) {
    const bird = new THREE.Group();
    const body = sphere(.32, gullWhite, 0, 0, 0); body.scale.set(1.7, .8, .8); bird.add(body);
    bird.add(sphere(.2, gullWhite, .55, .14, 0));
    const beak = cyl(.01, .06, .42, gullBeak, .92, .1, 0, 6); beak.rotation.z = Math.PI / 2; bird.add(beak);
    const tail = box(.5, .05, .34, gullGrey, -.62, .05, 0); bird.add(tail);
    const wings = [];
    for (const sd of [-1, 1]) {
      const wing = new THREE.Group(); wing.position.set(0, .16, sd * .18);
      const wm = box(.85, .05, 1.5, gullGrey, -.05, 0, sd * .85); wing.add(wm);
      const tip = box(.6, .045, .8, gullWhite, -.1, 0, sd * 1.95); wing.add(tip);
      bird.add(wing); wings.push([wing, sd]);
    }
    bird.userData = { r: 55 + i * 14, h: 46 + (i % 3) * 9, sp: .045 + (i % 4) * .008, ph: i * 1.37, wings };
    bird.userData.noBatchSubtree = true;
    flock.push(bird); gulls.add(bird);
  }
  registry.animated.push((t) => flock.forEach((b) => {
    const u = b.userData, a = t * u.sp + u.ph;
    b.position.set(Math.cos(a) * u.r - 10, u.h + Math.sin(t * .6 + u.ph) * 2.4, Math.sin(a) * u.r);
    b.rotation.y = -a - Math.PI / 2;
    const flap = Math.sin(t * 6.5 + u.ph * 3) * .55;
    for (const [wing, sd] of u.wings) wing.rotation.x = sd * flap;
  }));
  if (registry.lifeGroup) registry.lifeGroup.add(gulls); else { gulls.visible = false; g.add(gulls); }
  registerPart(gulls, { id: 'seagulls', system: 'hull', name: 'Gaivotas',
    brief: 'Bando de gaivotas circulando o navio em busca de restos de comida da cozinha.',
    detail: '<p>Gaivotas acompanham embarcações offshore atraídas por restos de comida e pelo abrigo das estruturas; pousam em mastros, guindastes e no helideck — motivo de inspeção e limpeza antes de operações aéreas. Fazem parte do toggle de tripulação/vida marinha (desligado por padrão).</p><p><b>Classificação:</b> TÍPICO; espécie e bando são HIPÓTESE visual.</p>',
    material: 'Plumagem branca/cinza, bico laranja', dimensions: 'Envergadura ~2,3 m (modelo) · bando de 7', standard: '—' });
  return g;
}
