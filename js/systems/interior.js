import * as THREE from 'three';
import { M, box, cyl, pipeBetween, label } from '../builders.js?v=5.11.1';
import { registerPart } from '../catalog.js?v=5.11.1';

// INTERIOR DO CASCO — anteparas, conveses internos e praças, para o corte
// lateral e o raio-X revelarem estrutura de verdade (auditoria 2026-12-16).
export function buildInterior(scene) {
  const g = new THREE.Group(); scene.add(g);
  const add = (o, m) => { g.add(o); if (m) registerPart(o, m); return o; };
  const bulkMat = new THREE.MeshStandardMaterial({ color: 0x8ea0ad, roughness: .8, metalness: .3, emissive: 0x2d4252, emissiveIntensity: .7, side: THREE.DoubleSide });
  // materiais locais c/ emissivo suave p/ legibilidade no corte/raio-X (interior fica oculto no realista)
  const deckIntMat = new THREE.MeshStandardMaterial({ color: 0x5c6e7c, roughness: .75, metalness: .35, emissive: 0x1e2d3a, emissiveIntensity: .55 });
  const engMat = new THREE.MeshStandardMaterial({ color: 0x3b76a8, roughness: .5, metalness: .35, emissive: 0x10283d, emissiveIntensity: .45 });
  const stripMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe8f4ff, emissiveIntensity: 1.3, roughness: .3 });

  // anteparas transversais estanques (com reforços verticais)
  const bulkheads = new THREE.Group();
  for (const x of [-92, -68, -44, -20, 28, 52, 76, 96]) {
    if (x > -8 && x < 24) continue; // região do moonpool
    bulkheads.add(box(.5, 30, 38, bulkMat, x, 4, 0));
    for (let z = -16; z <= 16; z += 4) bulkheads.add(box(.9, 30, .7, M.steelDark, x, 4, z));
    bulkheads.add(box(.7, 3.4, 2, M.pipeRed, x, 2.5, 6)); // porta estanque
  }
  add(bulkheads, { id: 'bulkheads', system: 'power', name: 'Anteparas estanques',
    brief: 'Divisões transversais que compartimentam o casco e limitam alagamento.',
    detail: '<p>Compartimentação conforme SOLAS/MODU: mesmo com um compartimento alagado, o navio mantém flutuabilidade e estabilidade. Portas estanques vermelhas fecham em emergência (ESD).</p>',
    material: 'Aço naval com reforços verticais', dimensions: '8 anteparas · espaçamento ~24 m (hipótese)',
    standard: 'SOLAS II-1 · IMO MODU Code' });

  // conveses internos (tween decks) com vigas
  const decks = new THREE.Group();
  for (const y of [2, 10]) for (const [cx, len] of [[-70, 76], [62, 76]]) {
    decks.add(box(len, .45, 37, deckIntMat, cx, y, 0));
    for (let x = cx - len / 2 + 4; x < cx + len / 2; x += 8)
      decks.add(box(.6, 1.1, 37, bulkMat, x, y - .8, 0));
  }
  add(decks, { id: 'tween-decks', system: 'power', name: 'Conveses internos',
    brief: 'Dois níveis internos de máquinas, tanques e oficinas sob o convés principal.',
    detail: '<p>Entre o fundo duplo e o convés principal ficam praças de máquinas, tanques de lama/combustível, oficinas e almoxarifados, servidos por escadas e elevador de carga.</p>',
    material: 'Chapa de aço com vigas transversais', dimensions: 'Níveis em y=2 m e y=10 m (hipótese)',
    standard: 'DNV MODU (referência)' });

  // fundo duplo + quilha
  const bottom = new THREE.Group();
  bottom.add(box(196, .5, 36, bulkMat, 0, -9.5, 0));
  bottom.add(box(200, 1.6, 1.2, deckIntMat, 0, -11.2, 0));
  for (let x = -96; x <= 96; x += 12) bottom.add(box(.8, 2.2, 36, bulkMat, x, -10.6, 0));
  add(bottom, { id: 'double-bottom', system: 'power', name: 'Fundo duplo e quilha',
    brief: 'Estrutura de fundo com tanques de lastro/combustível e proteção contra encalhe.',
    detail: '<p>O fundo duplo separa o mar dos compartimentos internos por ~2 m de estrutura e tanques, exigência de proteção ambiental e sobrevivência.</p>',
    material: 'Aço naval', dimensions: 'Altura ~2,2 m (típico)', standard: 'MARPOL · SOLAS' });

  // praça de máquinas de popa: motores, eixos de exaustão, bombas
  const engine = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const x = -84 + i * 14;
    engine.add(box(9, 4.6, 4.2, engMat, x, -4.5, -8));
    engine.add(box(9, 4.6, 4.2, engMat, x, -4.5, 8));
    engine.add(cyl(.8, .8, 16, M.steelDark, x, 5, -8, 10));
    engine.add(cyl(.8, .8, 16, M.steelDark, x, 5, 8, 10));
  }
  for (let i = 0; i < 4; i++) engine.add(cyl(1.1, 1.3, 3.4, M.pipeRed, -90 + i * 7, -5, 0, 12));
  engine.add(label('Praça de máquinas', [-70, 14, 0], '#8be04e', .9));
  add(engine, { id: 'engine-room', system: 'power', name: 'Praça de máquinas (popa)',
    brief: 'Motores diesel-geradores e bombas de incêndio/lastro sob o convés de popa.',
    detail: '<p>Seis geradores em duas praças redundantes alimentam DP, perfuração e hotelaria. Exaustões sobem até as chaminés afastadas da torre e do helideck.</p>',
    material: 'Motores diesel marítimos', dimensions: '6 × 7.650 kW (documentado no Aquila)',
    standard: 'SOLAS II-1 · DNV DP3' });

  // tanques de combustível e lama internos com tubulação
  const tanksIn = new THREE.Group();
  for (const [x, z, c] of [[-34, -11, 0x8a6d1f], [-34, 11, 0x8a6d1f], [40, -11, 0x5e35b1], [40, 11, 0x5e35b1], [64, 0, 0x37474f]]) {
    const mat = new THREE.MeshStandardMaterial({ color: c, roughness: .65, metalness: .3, emissive: c, emissiveIntensity: .22 });
    tanksIn.add(box(18, 9, 13, mat, x, -4.5, z));
    tanksIn.add(pipeBetween([x, .5, z], [x, 12, z], .32, M.pipe));
  }
  add(tanksIn, { id: 'internal-tanks', system: 'mud', name: 'Tanques internos (combustível/lama)',
    brief: 'Armazenamento interno de diesel, lama e água sob o convés principal.',
    detail: '<p>Capacidade total de lama e consumíveis sustenta semanas de operação sem reabastecimento; o PSV repõe diesel, barita, cimento e químicos.</p>',
    material: 'Aço com revestimento interno', dimensions: 'Blocos ~18 × 13 × 9 m (hipótese)',
    standard: 'MARPOL · DNV (referência)' });
  // luminárias lineares baratas nos tetos internos (sem PointLights)
  const strips = new THREE.Group();
  for (const y of [1.65, 9.65]) for (const x of [-82, -56, 38, 66]) for (const z of [-7, 7])
    strips.add(box(6.5, .18, .55, stripMat, x, y, z));
  g.add(strips);
  return g;
}
