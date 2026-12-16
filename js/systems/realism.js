import * as THREE from 'three';
import { M, box, cyl, sphere } from '../builders.js?v=3.3.0';
import { registerPart, registry } from '../catalog.js?v=3.3.0';
import { DECK_Y } from '../ship.js?v=3.3.0';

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

  // helideck CAP 437: círculo TDPC branco, H amarelo, luzes de perímetro verdes
  const heliY = Y + 16.05;
  const tdpc = new THREE.Mesh(new THREE.TorusGeometry(6.2, .5, 6, 48), paint(0xf2b705));
  tdpc.rotation.x = Math.PI / 2; tdpc.position.set(104, heliY, 0); g.add(tdpc);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const lamp = sphere(.22, new THREE.MeshStandardMaterial({ color: 0x1d5c2e, emissive: 0x2eff7a, emissiveIntensity: .7 }),
      104 + Math.cos(a) * 12.3, heliY + .15, Math.sin(a) * 12.3, 10);
    g.add(lamp);
  }
  registerPart(tdpc, { id: 'helideck-markings', system: 'safety', name: 'Marcações do helideck (CAP 437)',
    brief: 'Círculo de toque TDPC amarelo, H branco (4×3 m) e luzes verdes de perímetro conforme CAP 437.',
    detail: '<p>O TDPC (Touchdown/Positioning Circle) orienta o pouso; o H indica helideck e a direção preferencial. Luzes de perímetro verdes e floodlighting permitem operação noturna.</p>',
    material: 'Tinta antiderrapante, luminárias LED', dimensions: 'TDPC Ø ~12,4 m (0,5D)', standard: 'CAP 437' });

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
