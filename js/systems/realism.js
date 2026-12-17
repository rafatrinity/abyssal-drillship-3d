import * as THREE from 'three';
import { M, box, cyl, sphere } from '../builders.js?v=5.10.0';
import { registerPart, registry } from '../catalog.js?v=5.10.0';
import { DECK_Y } from '../ship.js?v=5.10.0';

// REALISMO FASE 2 — marcações reais de convés/helideck, faixa de flutuação, espuma
export function buildRealism(scene) {
  const g = new THREE.Group(); scene.add(g);
  const Y = DECK_Y;
  const paint = (color, rough = .85) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: .05 });

  // faixa boot-top preta na linha d'água + linha de carga pintada
  for (const s of [-1, 1]) {
    g.add(box(196, 2.2, .18, paint(0x10151a), -4, 1.1, s * 21.05));
    g.add(box(196, .35, .2, paint(0xf5f5f5), -4, 2.45, s * 21.05));
  }

  // passarelas amarelas de circulação no convés (rotas de fuga)
  const walk = paint(0xf2b705);
  for (const s of [-1, 1]) {
    g.add(box(150, .07, 1.6, walk, -10, Y + .06, s * 17.6));
    g.add(box(150, .07, .28, paint(0x222222), -10, Y + .07, s * 16.72));
    g.add(box(150, .07, .28, paint(0x222222), -10, Y + .07, s * 18.48));
  }
  for (const x of [-70, -30, 20, 60]) g.add(box(1.6, .07, 35, walk, x, Y + .06, 0));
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
  // anodos de proteção catódica + bilge keels (detalhe naval)
  const zinc = new THREE.MeshStandardMaterial({ color: 0xb8c4cc, roughness: .6, metalness: .7 });
  for (const sd of [-1, 1]) {
    for (let i = 0; i < 14; i++) g.add(box(2.2, .5, .35, zinc, -88 + i * 13.5, -3.4, sd * 20.9));
    const keel = box(120, 1.1, .22, M.hullRed, -8, -8.6, sd * 18.4);
    keel.rotation.x = sd * .7; g.add(keel);
  }
  // pórtico de risers sobre o estoque (gantry crane amarelo, 2 talhas)
  const gantry = new THREE.Group();
  for (const sd of [-1, 1]) {
    gantry.add(box(.7, 8.5, .7, M.yellow, -66, Y + 4.25, 13 + sd * 8.5));
    gantry.add(box(34, .35, .5, M.steelDark, -66, Y + .18, 13 + sd * 8.5));
  }
  gantry.add(box(1.1, 1.3, 18.4, M.yellow, -66, Y + 8.8, 13));
  for (const dz of [-4, 4]) {
    gantry.add(box(1.8, 1.2, 1.8, M.steelDark, -66, Y + 7.9, 13 + dz));
    gantry.add(box(.12, 3.4, .12, M.rubber, -66, Y + 5.8, 13 + dz));
  }
  registerPart(gantry, { id: 'riser-gantry', system: 'drilling', name: 'Pórtico de risers (gantry crane)',
    brief: 'Pórtico sobre trilhos que movimenta juntas de riser de 27,4 m entre o estoque e o catwalk.',
    detail: '<p>Duas talhas de ~27,5 t içam a junta com flutuadores (Ø 1,37 m) sobre as pilhas de 3–4 camadas. Cerca de 112–131 juntas a bordo para lâminas ultraprofundas.</p>',
    material: 'Aço pintado amarelo segurança', dimensions: 'Vão ~17 m · altura livre ~8,5 m (hipótese)', standard: 'ABS/DNV Lifting' });
  g.add(gantry);
  return g;
}
