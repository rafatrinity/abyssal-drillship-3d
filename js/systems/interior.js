import * as THREE from 'three';
import { M, box, cyl, sphere, pipeBetween, valve, label } from '../builders.js?v=5.12.1';
import { registerPart } from '../catalog.js?v=5.12.1';

// INTERIOR DO CASCO — anteparas, conveses internos e praças, para o corte
// lateral e o raio-X revelarem estrutura de verdade (auditoria 2026-12-16).
// Fatia #62: praças de máquinas de popa detalhadas (geradores individuais
// com skid/alternador/turbo, exaustão isolada com coletor, praça de bombas
// com manifolds, passarelas/escadas e luminárias por nível). Registro
// consolidado por conjunto — montante/degrau/luminária não são peças.
// Posições conferidas contra anteparas (x=-92/-68/-44) e tween decks
// (y=2/10): nada atravessa estrutura sem colar de passagem modelado.
export function buildInterior(scene) {
  const g = new THREE.Group(); scene.add(g);
  const add = (o, m) => { g.add(o); if (m) registerPart(o, m); return o; };
  const bulkMat = new THREE.MeshStandardMaterial({ color: 0x8ea0ad, roughness: .8, metalness: .3, emissive: 0x2d4252, emissiveIntensity: .7, side: THREE.DoubleSide });
  // materiais locais c/ emissivo suave p/ legibilidade no corte/raio-X (interior fica oculto no realista)
  const deckIntMat = new THREE.MeshStandardMaterial({ color: 0x5c6e7c, roughness: .75, metalness: .35, emissive: 0x1e2d3a, emissiveIntensity: .55 });
  const engMat = new THREE.MeshStandardMaterial({ color: 0x3b76a8, roughness: .5, metalness: .35, emissive: 0x10283d, emissiveIntensity: .45 });
  const altMat = new THREE.MeshStandardMaterial({ color: 0x2e5d86, roughness: .45, metalness: .4, emissive: 0x0d2233, emissiveIntensity: .45 });
  const insulMat = new THREE.MeshStandardMaterial({ color: 0xb9c2c9, roughness: .85, metalness: .15, emissive: 0x232a30, emissiveIntensity: .5 });
  const stripMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe8f4ff, emissiveIntensity: 1.3, roughness: .3 });
  const meta = (id, name, brief, detail, material, dimensions, standard = 'SOLAS II-1 · IMO MODU Code') =>
    ({ id, system: 'power', name, brief, detail, material, dimensions, standard });

  // anteparas transversais estanques (com reforços verticais)
  const bulkheads = new THREE.Group();
  for (const x of [-92, -68, -44, -20, 28, 52, 76, 96]) {
    if (x > -8 && x < 24) continue; // região do moonpool
    bulkheads.add(box(.5, 30, 38, bulkMat, x, 4, 0));
    for (let z = -16; z <= 16; z += 4) bulkheads.add(box(.9, 30, .7, M.steelDark, x, 4, z));
    bulkheads.add(box(.7, 3.4, 2, M.pipeRed, x, 2.5, 6)); // porta estanque
  }
  add(bulkheads, meta('bulkheads', 'Anteparas estanques',
    'Divisões transversais que compartimentam o casco e limitam alagamento.',
    '<p>Compartimentação conforme SOLAS/MODU: mesmo com um compartimento alagado, o navio mantém flutuabilidade e estabilidade. Portas estanques vermelhas fecham em emergência (ESD).</p><p>As anteparas de x=-92, -68 e -44 delimitam as duas praças de máquinas de popa e a praça de bombas detalhadas nesta fatia — nenhum equipamento as atravessa; a exaustão sobe dentro do próprio compartimento.</p>',
    'Aço naval com reforços verticais', '8 anteparas · espaçamento ~24 m (hipótese)'));

  // conveses internos (tween decks) com vigas
  const decks = new THREE.Group();
  for (const y of [2, 10]) for (const [cx, len] of [[-70, 76], [62, 76]]) {
    decks.add(box(len, .45, 37, deckIntMat, cx, y, 0));
    for (let x = cx - len / 2 + 4; x < cx + len / 2; x += 8)
      decks.add(box(.6, 1.1, 37, bulkMat, x, y - .8, 0));
  }
  add(decks, meta('tween-decks', 'Conveses internos',
    'Dois níveis internos de máquinas, tanques e oficinas sob o convés principal.',
    '<p>Entre o fundo duplo e o convés principal ficam praças de máquinas, tanques de lama/combustível, oficinas e almoxarifados, servidos por escadas e elevador de carga.</p><p>Os risers de exaustão atravessam os dois níveis com colares de passagem flangeados modelados (y=2 e y=10) — a penetração é estanque e isolada, não um furo livre na chapa.</p>',
    'Chapa de aço com vigas transversais', 'Níveis em y=2 m e y=10 m (hipótese)', 'DNV MODU (referência)'));

  // fundo duplo + quilha
  const bottom = new THREE.Group();
  bottom.add(box(196, .5, 36, bulkMat, 0, -9.5, 0));
  bottom.add(box(200, 1.6, 1.2, deckIntMat, 0, -11.2, 0));
  for (let x = -96; x <= 96; x += 12) bottom.add(box(.8, 2.2, 36, bulkMat, x, -10.6, 0));
  add(bottom, meta('double-bottom', 'Fundo duplo e quilha',
    'Estrutura de fundo com tanques de lastro/combustível e proteção contra encalhe.',
    '<p>O fundo duplo separa o mar dos compartimentos internos por ~2 m de estrutura e tanques, exigência de proteção ambiental e sobrevivência.</p><p>O topo do fundo duplo (y=-9,25) é o piso das praças: skids de geradores e bombas apoiam nele, sem flutuar.</p>',
    'Aço naval', 'Altura ~2,2 m (típico)', 'MARPOL · SOLAS'));

  // ---- Praças de máquinas de popa (fatia #62) ----
  // Duas praças redundantes DP3 entre anteparas: A x∈[-92,-68], B x∈[-68,-44].
  // 3 geradores por praça (z=-9/0/9), longitudinais, sobre o fundo duplo.
  // É a representação INTERNA da geração; quadros/cabos/VFDs ficam em
  // power-dp.js (ids próprios, sem duplicar 'generators').
  const FLOOR = -9.25;
  const genSet = (gx, gz) => {
    const gen = new THREE.Group(); gen.position.set(gx, FLOOR, gz);
    gen.add(box(12, .6, 4.8, M.steelDark, 0, .3, 0));                       // skid/base
    for (const mx of [-5, -2.5, 0, 2.5, 5]) for (const mz of [-1.9, 1.9])
      gen.add(box(.7, .35, .7, M.rubber, mx, .75, mz));                     // coxins antivibração
    gen.add(box(6.4, 3.6, 3.4, engMat, -2.2, 2.7, 0));                     // bloco do motor
    gen.add(box(6.6, .5, 3.0, M.steelDark, -2.2, 4.75, 0));                // tampa de cabeçotes
    for (let i = 0; i < 6; i++) gen.add(box(.75, .55, 2.2, altMat, -4.9 + i * 1.08, 5.25, 0)); // cabeçotes
    gen.add(box(6.4, .8, 3.6, M.steelDark, -2.2, 1.15, 0));                // cárter/base do bloco
    const alt = cyl(1.55, 1.55, 3.6, altMat, 3.4, 2.6, 0, 22); alt.rotation.z = Math.PI / 2; gen.add(alt); // alternador
    const altEnd = cyl(1.25, 1.25, .5, M.steelDark, 5.35, 2.6, 0, 18); altEnd.rotation.z = Math.PI / 2; gen.add(altEnd);
    gen.add(box(2.6, 1.1, 2.4, M.steelDark, 3.4, 1.1, 0));                 // pedestal do alternador
    gen.add(box(1.1, 1.7, 1.9, M.yellow, 1.15, 2.2, 0));                   // guarda do acoplamento
    const turbo = cyl(.85, .85, 1.5, M.steel, -4.9, 5.6, 1.35, 18); turbo.rotation.x = Math.PI / 2; gen.add(turbo); // turbocompressor
    gen.add(sphere(.78, M.steelDark, -4.9, 5.6, .55));                     // caracol do turbo
    gen.add(pipeBetween([-4.9, 5.9, .4], [-4.9, 6.2, 0], .4, insulMat));   // saída p/ riser de exaustão
    gen.add(cyl(.32, .32, 1.6, M.pipeYellow, -5.4, 2.2, -1.7, 12));        // filtro de combustível
    gen.add(box(.45, 1.9, 1.3, M.steelDark, 5.5, 1.55, 1.7));              // painel local de controle
    gen.add(box(.1, .8, .9, M.glass, 5.75, 1.9, 1.7));                     // tela do painel
    return gen;
  };
  const praças = [['a', -80, 'A (popa, x −92…−68)'], ['b', -56, 'B (x −68…−44)']];
  for (const [tag, gx, nome] of praças) for (let i = 0; i < 3; i++) {
    const gz = -9 + i * 9;
    add(genSet(gx, gz), meta(`interior-gen-${tag}${i + 1}`,
      `Gerador diesel ${tag.toUpperCase()}${i + 1} — praça ${nome}`,
      'Conjunto motor-alternador sobre skid, com turbocompressor e painel local.',
      `<p>Um dos três conjuntos da praça ${nome}: motor diesel marítimo sobre skid com coxins antivibração, alternador acoplado com guarda, turbocompressor na extremidade de popa do bloco e painel local de controle/partida.</p><p>As duas praças são redundantes (filosofia DP3): perder uma praça inteira não apaga o navio. Esta é a representação interna da geração — quadros principais, VFDs e cabos de potência estão no sistema Energia (power-dp).</p><p>HIPÓTESE DE ARRANJO: posição e envelope são modelagem visual; potência de referência documentada no Aquila (6 × 7.650 kW), sem alegar a mesma planta no NS Abissal.</p>`,
      'Motor diesel marítimo, alternador síncrono, skid de aço',
      'Skid 12 × 4,8 m · altura ~6,2 m (hipótese)', 'SOLAS II-1 · DNV DP3 (referência)'));
  }
  g.add(label('Praça de máquinas', [-68, 14, 0], '#8be04e', .9));

  // Exaustão isolada por praça: riser por gerador + coletor + uptake.
  // Colares flangeados nas penetrações dos tween decks (y=2/10) e do
  // convés principal (y≈20, interface com a casing acima).
  for (const [tag, gx, nome] of praças) {
    const exh = new THREE.Group();
    const rx = gx - 4.9;
    for (const gz of [-9, 0, 9]) {
      exh.add(cyl(.55, .55, 17.3, insulMat, rx, 5.55, gz, 16));            // riser isolado -3,1..14,2
      for (const cy of [2, 10]) {                                           // colar de passagem no tween deck
        exh.add(cyl(.88, .88, .55, M.steelDark, rx, cy, gz, 18));
        exh.add(cyl(.72, .72, .3, M.steel, rx, cy + .42, gz, 18));
      }
      exh.add(cyl(.68, .68, .9, M.steel, rx, 6.2, gz, 16));                 // junta de expansão (foles)
      exh.add(cyl(.62, .62, .35, M.steelDark, rx, -2.6, gz, 16));           // flange na saída do turbo
    }
    exh.add(pipeBetween([rx, 14.2, -9], [rx, 14.2, 9], .62, insulMat, 16)); // coletor transversal
    exh.add(cyl(.72, .72, 5.6, insulMat, rx, 17.0, 0, 18));                // uptake 14,2..19,8
    exh.add(cyl(1.0, 1.0, .6, M.steelDark, rx, 19.55, 0, 20));             // colar no convés principal
    exh.add(cyl(.5, .78, .7, M.steelDark, rx, 20.0, 0, 18));               // transição p/ casing/chaminé
    add(exh, meta(`interior-exhaust-${tag}`, `Exaustão isolada — praça ${nome}`,
      'Risers isolados dos três geradores, coletor comum e uptake até o convés.',
      `<p>Cada gerador descarrega num riser vertical com isolamento térmico (proteção de pessoal e do compartimento), junta de expansão para dilatação e colares flangeados estanques onde atravessa os conveses internos y=2 e y=10.</p><p>Os três risers unem-se num coletor transversal a y=14,2 e sobem por um único uptake até o colar do convés principal, onde conecta à casing/chaminé acima — afastado da torre e do helideck para não contaminar tomadas de ar.</p><p>HIPÓTESE: diâmetros e rota são modelagem visual, sem cálculo de contrapressão ou silenciador dimensionado.</p>`,
      'Aço com isolamento térmico e revestimento metálico',
      'Risers Ø 1,1 m · coletor Ø 1,24 m · uptake Ø 1,44 m (hipótese)'));
  }

  // Praça de bombas: 4 conjuntos + manifolds de sucção/descarga com válvulas.
  // Na extremidade de ré da praça B (x=-64), sem invadir os skids (x≥-62).
  const pumps = new THREE.Group();
  for (const pz of [-12, -4, 4, 12]) {
    pumps.add(box(3.2, .4, 2.3, M.steelDark, -64, FLOOR + .2, pz));         // base
    pumps.add(sphere(.88, M.pipeRed, -64.8, FLOOR + 1.25, pz));             // voluta
    const pm = cyl(.66, .66, 1.9, altMat, -63.1, FLOOR + 1.25, pz, 18); pm.rotation.z = Math.PI / 2; pumps.add(pm); // motor
    pumps.add(box(.7, 1.0, 1.1, M.yellow, -64.0, FLOOR + 1.1, pz));         // guarda do acoplamento
    pumps.add(pipeBetween([-64.8, FLOOR + 2.0, pz], [-64.8, -6.2, pz], .24, M.pipeRed)); // ramal descarga
    pumps.add(pipeBetween([-64.8, FLOOR + .7, pz], [-65.6, -6.9, pz], .26, M.pipe));     // ramal sucção
    const pv = valve(.27, M.pipeRed); pv.position.set(-64.8, -6.75, pz); pumps.add(pv);  // válvula de descarga
  }
  pumps.add(pipeBetween([-64.8, -6.2, -14], [-64.8, -6.2, 14], .36, M.pipeRed, 14)); // manifold de descarga
  pumps.add(pipeBetween([-65.6, -6.9, -14], [-65.6, -6.9, 14], .38, M.pipe, 14));    // manifold de sucção
  for (const sz of [-14, -7, 0, 7, 14]) {
    pumps.add(box(.3, 2.6, .3, M.steelDark, -65.2, FLOOR + 1.3, sz));       // suportes dos manifolds
  }
  add(pumps, meta('interior-pump-room', 'Praça de bombas (incêndio/lastro)',
    'Quatro conjuntos moto-bomba com manifolds de sucção e descarga valvulados.',
    '<p>Conjuntos centrífugos (voluta, motor elétrico e guarda de acoplamento sobre base comum) ligados a manifolds longitudinais de sucção e descarga, cada ramal com válvula de bloqueio para manutenção sem parar o sistema.</p><p>Atendem rede de incêndio, lastro e serviços gerais; a redundância permite isolar uma bomba mantendo as demais em operação. Fica na extremidade de ré da praça B, separada da praça A pela antepara estanque de x=-68.</p><p>HIPÓTESE DE ARRANJO: capacidades e pressões não são alegadas.</p>',
    'Bombas centrífugas, motores elétricos, tubulação de aço',
    '4 conjuntos · manifolds Ø ~0,75 m (hipótese)', 'SOLAS II-2 · NFPA 20 (referência)'));

  // Passarelas elevadas por bordo (consolidado: piso, guarda-corpo, suportes).
  // Segmentadas por praça: A x[-90,-68.7] e B x[-67.3,-46] — nenhum piso,
  // rodapé ou corrimão atravessa a antepara estanque de x=-68 (face ±0,45
  // com reforços); extremidades junto à antepara fechadas com travessa.
  for (const [tag, sz, bordo] of [['port', -1, 'bombordo'], ['stbd', 1, 'boreste']]) {
    const walk = new THREE.Group();
    const wz = sz * 15;
    const segs = [[-90, -68.7], [-67.3, -46]];
    const landings = [[-75.8, -74.2], [-51.8, -50.2]]; // aberturas desembarque (guarda interno)
    for (const [xa, xb] of segs) {
      const cx = (xa + xb) / 2, len = xb - xa;
      walk.add(box(len, .25, 2.2, deckIntMat, cx, -2.5, wz));              // piso do segmento
      for (const [ka, kb] of landings.reduce((sp, [la, lb]) =>
        sp.flatMap(([a, b]) => (lb <= a || la >= b) ? [[a, b]] : [[a, la], [lb, b]]), [[xa, xb]]))
        if (kb - ka > .3) walk.add(box(kb - ka, .3, .12, M.yellow, (ka + kb) / 2, -2.25, wz - sz * 1.04)); // rodapé interno c/ abertura
      walk.add(box(len, .3, .12, M.yellow, cx, -2.25, wz + sz * 1.04));    // rodapé externo
      // corrimão externo contínuo; interno com abertura no desembarque da escada
      for (const [rz, inner] of [[wz + sz * 1.0, false], [wz - sz * 1.0, true]]) {
        let spans = [[xa, xb]];
        if (inner) for (const [la, lb] of landings) {
          spans = spans.flatMap(([a, b]) => (lb <= a || la >= b) ? [[a, b]] : [[a, la], [lb, b]]);
        }
        for (const [a, b] of spans) {
          if (b - a < .3) continue;
          walk.add(pipeBetween([a, -1.35, rz], [b, -1.35, rz], .055, M.yellow));
          walk.add(pipeBetween([a, -1.95, rz], [b, -1.95, rz], .045, M.yellow));
          for (let x = a; x <= b + .01; x += 4)
            walk.add(pipeBetween([Math.min(x, b), -2.4, rz], [Math.min(x, b), -1.35, rz], .045, M.yellow));
        }
      }
    }
    for (const ex of [-68.7, -67.3]) {                                      // fechamento junto à antepara
      walk.add(pipeBetween([ex, -1.35, wz - 1.0], [ex, -1.35, wz + 1.0], .055, M.yellow));
      walk.add(pipeBetween([ex, -1.95, wz - 1.0], [ex, -1.95, wz + 1.0], .045, M.yellow));
    }
    for (const x of [-88, -72, -64, -48])                                   // suportes fora dos lances/desembarques
      walk.add(box(.35, 6.6, .35, M.steelDark, x, -5.95, wz));
    add(walk, meta(`interior-walkway-${tag}`, `Passarela da praça de máquinas — ${bordo}`,
      'Passarelas elevadas de inspeção, uma por praça, com guarda-corpo.',
      `<p>Passarela a ${bordo} em y=-2,5, acima dos skids e abaixo do tween deck, para inspeção dos geradores, turbo e exaustões sem descer ao piso da praça. Guarda-corpo com corrimão, travessa intermediária e rodapé nos dois lados; suportes descem ao fundo duplo entre os conjuntos, fora dos lances de escada.</p><p>Segmentada pela antepara estanque de x=-68: um trecho em cada praça, sem atravessá-la — a passagem entre praças é pela porta estanque, não pela passarela. O guarda-corpo interno abre no desembarque de cada escada.</p>`,
      'Chapa xadrez/galvanizada, guarda-corpo tubular pintado',
      '2 trechos (21,3 + 21,3 m) × 2,2 m · nível y=-2,5 m (hipótese)', 'SOLAS II-1 · NR-12 (referência de acesso)'));

    // Escadas por bordo: lance ao lado interno da passarela (centro z=±12,7),
    // desembarque lateral por patamar nivelado com o piso da passarela e
    // abertura no guarda-corpo interno — nada desemboca sob o piso.
    const stairs = new THREE.Group();
    const szc = wz - sz * 2.3;
    for (const x0 of [-82, -58]) {
      for (let i = 0; i < 14; i++)
        stairs.add(box(.55, .12, 1.8, M.steelDark, x0 + i * .5, FLOOR + .35 + i * .495, szc)); // degraus; topo ≈ piso passarela
      stairs.add(box(.5, .25, 1.3, deckIntMat, x0 + 7.05, -2.5, wz - sz * 1.75)); // patamar à frente do degrau topo
      for (const rz of [szc - .85, szc + .85]) {
        stairs.add(pipeBetween([x0 - .3, FLOOR + .2, rz], [x0 + 6.8, -2.75, rz], .09, M.steelDark)); // longarina
        stairs.add(pipeBetween([x0 - .3, FLOOR + 1.25, rz], [x0 + 6.8, -1.55, rz], .05, M.yellow)); // corrimão
        for (let i = 0; i <= 3; i++)
          stairs.add(pipeBetween([x0 + i * 2.2, FLOOR + .35 + i * 2.18, rz], [x0 + i * 2.2, FLOOR + 1.4 + i * 2.18, rz], .04, M.yellow));
      }
    }
    add(stairs, meta(`interior-stairs-${tag}`, `Escadas de acesso — ${bordo}`,
      'Lances do piso das praças à passarela elevada, um por praça.',
      `<p>Dois lances a ${bordo} (praças A e B) ligando o piso sobre o fundo duplo à passarela de inspeção, com longarinas, degraus antiderrapantes e corrimão nos dois lados.</p><p>Cada lance corre pelo lado interno da passarela, fora do envelope dos skids e dos suportes dela, e desemboca de lado num patamar nivelado com o piso da passarela, através de abertura no guarda-corpo interno. Não cruzam anteparas — cada praça tem o seu acesso.</p>`,
      'Aço galvanizado, corrimão tubular',
      '2 lances · desnível ~6,75 m (hipótese)', 'SOLAS II-1 · NR-12 (referência de acesso)'));
  }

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

  // Luminárias lineares por nível (consolidado por nível: carcaça, tubo
  // emissivo, tirantes e bandeja de cabos; sem PointLights por custo mobile).
  // Bandejas segmentadas por compartimento (anteparas x=-92/-68/-44/-20/
  // 28/52/76/96), pulando a região do moonpool (x=-5..21); conjunto
  // abaixado para ficar abaixo das vigas dos tween decks (fundo da viga
  // em teto-1,35): bandeja topo = ly+0,45 < teto-1,35.
  const compartments = [[-92, -68], [-68, -44], [-44, -20], [28, 52], [52, 76], [76, 96]];
  const lightLevels = [
    ['lower', .15, 2, [-86, -74, -62, -50, -34, 38, 64], 'nível inferior (sob o tween deck y=2, abaixo das vigas)'],
    ['upper', 8.15, 10, [-86, -74, -62, -50, -34, 38, 64], 'nível superior (sob o tween deck y=10, abaixo das vigas)'],
    ['deck', 19.35, 20, [-80, -56, 40, 64], 'sob o convés principal (y=20)'],
  ];
  for (const [tag, ly, ceilY, xs, nome] of lightLevels) {
    const lights = new THREE.Group();
    for (const z of [-7, 7]) {
      for (const [ca, cb] of compartments) {                                 // bandeja só onde há luminária
        const inComp = xs.filter(x => x > ca && x < cb);
        if (!inComp.length) continue;
        const xa = Math.max(ca + .6, Math.min(...inComp) - 3.5);
        const xb = Math.min(cb - .6, Math.max(...inComp) + 3.5);
        lights.add(box(xb - xa, .14, .55, M.steelDark, (xa + xb) / 2, ly + .38, z));
      }
      for (const x of xs) {
        lights.add(box(6.5, .22, .72, M.steelDark, x, ly + .12, z));        // carcaça
        lights.add(box(6.2, .14, .45, stripMat, x, ly, z));                 // tubo/difusor emissivo
        const top = ceilY - .225, bot = ly + .23;                           // tirante carcaça -> fundo da laje
        for (const hx of [x - 2.6, x + 2.6])
          lights.add(cyl(.035, .035, top - bot, M.steel, hx, (top + bot) / 2, z, 6));
      }
    }
    add(lights, meta(`interior-lighting-${tag}`, `Iluminação interna — ${nome}`,
      'Luminárias lineares de teto com carcaça, tirantes e bandeja de cabos.',
      `<p>Fileiras de luminárias lineares no ${nome}, sobre praças de máquinas, bombas e tanques, penduradas por tirantes com bandeja de cabos segmentada por compartimento — sem atravessar anteparas nem a região do moonpool, e abaixo das vigas dos conveses internos.</p><p>Representação emissiva sem luzes pontuais reais (custo mobile): a leitura no corte/raio-X vem do material emissivo, não de iluminação calculada por luminária. Em praça de máquinas real seriam luminárias estanques/à prova de explosão conforme classificação de área.</p>`,
      'Carcaça metálica, difusor translúcido (emissivo)',
      `${xs.length * 2} luminárias de 6,5 m (hipótese)`, 'SOLAS II-1 · IEC 60092 (referência)'));
  }
  return g;
}
