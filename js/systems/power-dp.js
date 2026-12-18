import * as THREE from 'three';
import { M, box, cyl, sphere, pipeBetween, tubePath, valve, label } from '../builders.js?v=5.13.0';
import { registerPart, registry } from '../catalog.js?v=5.13.0';
import { DECK_Y } from '../ship.js?v=5.13.0';

// =====================================================================
// ENERGIA + POSICIONAMENTO DINÂMICO (DP3)
// Geradores e quadros dentro do casco (visíveis no raio-X), sensores de
// referência DP e fluxo de potência até os propulsores.
// =====================================================================
const Y = DECK_Y;

export function buildPowerDp(scene) {
  const g = new THREE.Group(); scene.add(g);
  const add = (obj, m) => { g.add(obj); if (m) registerPart(obj, m); return obj; };

  // ---------- praça de geradores (dentro do casco) ----------
  const gens = new THREE.Group();
  const genPos = [];
  for (let i = 0; i < 6; i++) {
    const x = 38 + (i % 3) * 17, z = i < 3 ? -10.5 : 10.5;
    genPos.push([x, z]);
    const gen = new THREE.Group(); gen.position.set(x, 1.5, z);
    gen.add(box(11, 4.6, 4.6, M.blue, 0, 2.3, 0));                                  // motor diesel
    const alternator = cyl(1.9, 1.9, 4.4, M.steelDark, 7.6, 2.5, 0, 18);          // alternador
    alternator.rotation.z = Math.PI / 2; gen.add(alternator);
    gen.add(box(2.6, 3.4, 3.8, M.steelDark, -6.8, 1.7, 0));                        // radiador/turbo
    gen.add(pipeBetween([-3, 4.6, 0], [-3, 16.5, z > 0 ? 2.5 : -2.5], .42, M.steelDark)); // exaustão
    for (let k = 0; k < 5; k++) gen.add(box(.28, 3.6, 4.75, M.steelDark, -4 + k * 2, 2.3, 0)); // aletas
    gens.add(gen);
  }
  gens.add(box(58, .8, 30, M.steelDark, 55, .6, 0));                               // piso da praça
  add(gens, {
    id: 'generators', system: 'power', name: 'Geradores principais (6×)',
    brief: 'Seis geradores diesel-elétricos em duas praças redundantes alimentam propulsores, torre e todo o navio.',
    detail: '<p>Arquitetura diesel-elétrica: os motores não giram hélice direto; geram eletricidade em 11 kV que alimenta propulsores, drawworks, bombas e hotelaria. Duas praças separadas garantem que uma falha não apague o navio (DP3).</p><p><b>DOCUMENTADO:</b> no Deepwater Aquila são 6 motores STX-MAN 16V32/40 acionando geradores de 7.650 kW × 11 kV.</p>',
    material: 'Motor diesel marítimo, alternador síncrono 11 kV',
    dimensions: '6 × 7.650 kW × 11 kV (Aquila) · conjunto ~15 × 4,6 m',
    standard: 'ABS/DNV Machinery · IMO Tier III (emissões)',
  });
  g.add(label('Geradores 11 kV', [55, 12, 0], '#7cfc00'));

  // ---------- distribuição elétrica detalhada (issue #5) ----------
  // Inventário prévio (não duplicado): geradores acima; emergência,
  // combustível, caldeira e ventilação abaixo. Esta fatia desmembra o
  // antigo bloco agregado "quadros + VFDs + cabos" em peças clicáveis:
  // quadros 11 kV por bordo, ponte de barramento/tie-breakers,
  // transformadores 440/690 V, VFDs de propulsores e do drawworks e
  // bandejas segregadas. Tudo dentro do casco (y<10), sem tocar o
  // convés do avatar (y=20) nem a passagem centro->vante.
  // Arbitragem geométrica:
  // - Ponte tie transversal em x=46,5/y≈9: livre das exaustões dos
  //   geradores (x=35/52/69), acima dos coletores de combustível
  //   (y=8,45/z=0, folga ~0,3 m), abaixo das bombas de alimentação da
  //   caldeira (base y=10,26 em x=45,9/z=3,65) e a vante do desaerador
  //   (x<=45,75/z=-4,2). Liga os dois quadros sem cruzar gerador algum.
  // - Bandejas elevadas (revisão Gemini PR #66): potência z=±13,4/y=7,6
  //   e controle z=±14,6/y=8,3, acima dos geradores (topo y=6,1,
  //   z=±8,2..12,8), dos VFDs (topo y=5,9+exaustor 6,17, z=±12,9..15,1)
  //   e do tween-deck y=2 (laje 1,78..2,23) — a rota original y=2,25/3,1
  //   atravessava geradores (controle), VFDs (potência) e a laje.
  //   Segmentadas com vãos nas anteparas reais de interior.js
  //   (x=-92,-68,-44,-20,28,52,76,96), penetração vedada tipo MCT em
  //   cada antepara cruzada; suportes pendurados do tween-deck y=10
  //   (laje inferior 9,78) onde ele existe (x<=-32, x>=24) e consolos
  //   laterais no vão central do moonpool. Fora do moonpool (z=±6,9).
  // - Colisões pré-existentes documentadas, fora do escopo das bandejas:
  //   quadro x=44..66 atravessa a antepara x=52; VFDs x=11,5..28,5
  //   tocam a antepara x=28; geradores/VFDs nascem em y=1,5 e cruzam a
  //   laje do tween-deck y=2. Corrigir exige remanejar praças/quadros.
  // - Transformadores x=34 (440 V) e x=2 (690 V), z=±16,8: livres dos
  //   geradores (z=±8,2..12,8), dos VFDs (x=11,5..28,5/z=±12,9..15,1)
  //   e dos dutos de ventilação (y=16,2). M.copper/M.orange existem em
  //   builders.js (barramentos de cobre, faixas de advertência).
  const meta5 = (id, name, brief, detail, material, dimensions, standard) =>
    ({ id, system: 'power', name, brief, detail, material, dimensions, standard });
  const sideName = (s) => s < 0 ? 'bombordo' : 'boreste';
  const boards = new THREE.Group(); g.add(boards);
  const addChild = (parent, obj, m) => { parent.add(obj); registerPart(obj, m); return obj; };

  for (const s of [-1, 1]) {
    const board = new THREE.Group();
    board.add(box(22, 5.4, 1.6, M.steelDark, 55, 4.2, s * 16.5));                 // invólucro do quadro
    for (let i = 0; i < 8; i++) {
      board.add(box(2.2, 4.6, .25, i % 2 ? M.blue : M.yellow, 45.5 + i * 2.7, 4.2, s * 15.6)); // cubículos
      board.add(box(1.7, .5, .1, M.rubber, 45.5 + i * 2.7, 5.9, s * 15.42));      // visor/relé de proteção
      board.add(sphere(.11, M.orange, 45.5 + i * 2.7, 3.1, s * 15.42));           // indicador de tensão
    }
    for (let k = 0; k < 3; k++)
      board.add(box(21, .18, .3, M.copper, 55, 7.15 + k * .32, s * (16.1 + k * .4))); // barramento trifásico de cobre
    board.add(box(2.6, 5.9, 2.1, M.orange, 46.5, 4.45, s * 16.5));                // cubículo do tie-breaker
    board.add(box(2.0, 1.1, .16, M.rubber, 46.5, 6.2, s * 15.38));                // painel do disjuntor de interligação
    addChild(boards, board, meta5(`switchboard-${s < 0 ? 'port' : 'stbd'}`,
      `Quadro principal 11 kV — ${sideName(s)}`,
      `Barramento de 11 kV de ${sideName(s)}: recebe 3 geradores e alimenta VFDs, transformadores e cargas essenciais do bordo.`,
      `<p>Oito cubículos (entradas dos geradores, saídas para VFDs/transformadores e o tie-breaker laranja em x=46,5) sob um barramento trifásico de cobre. Em falha de uma praça, o tie-breaker fecha e o quadro sadio assume as cargas essenciais — operação que o DP3 exige sem apagar o navio.</p><p><b>DOCUMENTADO:</b> geração 11 kV no Aquila (6×7.650 kW). <b>REFERÊNCIA TÍPICA:</b> quadros redundantes por bordo com interligação. <b>HIPÓTESE DE PROJETO:</b> posição x=44..66/z=${s < 0 ? '−' : '+'}16,5 e arranjo dos cubículos. <b>PENDENTE:</b> estudo de curto-circuito e seletividade.</p>`,
      'Invólucro de aço com arco interno testado, barramento de cobre, disjuntores a vácuo',
      'Quadro ~22 × 5,4 × 1,6 m · 11 kV (hipótese de arranjo)',
      'IEC 61439 · IEC 62271 · ABS/DNV Electrical'));
  }
  // ponte de barramento transversal entre os quadros (tie)
  const busTie = new THREE.Group();
  busTie.add(box(1.2, .22, 33, M.steelDark, 46.5, 8.86, 0));                      // bandeja da ponte
  for (let k = 0; k < 3; k++)
    busTie.add(box(.3, .16, 33, M.copper, 46.15 + k * .35, 9.08, 0));             // barras de cobre da interligação
  for (const s of [-1, 1]) {
    busTie.add(box(.35, 1.6, .35, M.steelDark, 46.5, 8.1, s * 15.2));             // apoios sobre os quadros
    busTie.add(tubePath([[46.5, 9.0, s * 15.6], [46.5, 7.6, s * 16.2], [46.5, 6.6, s * 16.5]], .16, M.rubber, 16)); // descida ao tie-breaker
  }
  addChild(boards, busTie, meta5('bus-tie-bridge', 'Ponte de barramento (bus tie)',
    'Interligação transversal entre os quadros de bombordo e boreste, com tie-breakers nos dois extremos.',
    '<p>Normalmente aberta em operação DP3 (barramentos segregados, para uma falha não se propagar); fecha na perda de uma praça para o bordo sadio alimentar as cargas essenciais. A ponte corre em x=46,5/y≈9, acima dos coletores de combustível e livre das exaustões dos geradores.</p><p><b>REFERÊNCIA TÍPICA:</b> bus tie com disjuntores nos dois extremos e intertravamento. <b>HIPÓTESE DE PROJETO:</b> rota transversal desenhada. <b>PENDENTE:</b> lógica de fechamento automático e sincronização.</p>',
    'Barras de cobre sobre bandeja de aço, cabos XLPE nas descidas',
    'Ponte ~33 m entre quadros · 11 kV (hipótese)',
    'IEC 61439 · IEC 62271 · DNV DYNPOS-AUTRO (referência)'));
  // transformadores 440 V (hotelaria/auxiliares) e 690 V (perfuração)
  const makeTransformer = (x, s, kv) => {
    const t = new THREE.Group();
    t.add(box(4.2, .35, 3.2, M.steelDark, x, 1.68, s * 16.8));                    // base
    t.add(box(3.6, 3.9, 2.6, M.blue, x, 3.8, s * 16.8));                          // tanque
    for (let i = 0; i < 6; i++)
      t.add(box(.16, 3.2, 3.1, M.steelDark, x - 1.5 + i * .6, 3.8, s * 16.8));     // aletas de resfriamento
    const conservator = cyl(.55, .55, 3.2, M.steel, x, 6.25, s * 16.8, 14);       // conservador de óleo
    conservator.rotation.z = Math.PI / 2; t.add(conservator);
    for (let k = -1; k <= 1; k++)
      t.add(cyl(.14, .22, 1.1, M.orange, x + k * 1.1, 6.15, s * 15.9, 10));        // buchas de alta tensão
    t.add(box(3.7, .5, .12, M.orange, x, 2.3, s * 15.42));                        // faixa de advertência
    return t;
  };
  for (const s of [-1, 1]) {
    addChild(boards, makeTransformer(34, s, 440), meta5(`transformer-440-${s < 0 ? 'port' : 'stbd'}`,
      `Transformador 11 kV/440 V — ${sideName(s)}`,
      'Rebaixa os 11 kV para 440 V de hotelaria, bombas auxiliares, HVAC e serviços do bordo.',
      `<p>Um por bordo, alimentado pelo quadro principal de ${sideName(s)}; em falha, o barramento essencial é transferido para o outro lado. Aletas e conservador representam um transformador a óleo (ou seco encapsulado, conforme especificação final).</p><p><b>REFERÊNCIA TÍPICA:</b> distribuição 440 V redundante em drillships. <b>HIPÓTESE DE PROJETO:</b> posição x=34/z=${s < 0 ? '−' : '+'}16,8. <b>PENDENTE:</b> potência (MVA) e tipo de isolamento — dependem da lista de cargas.</p>`,
      'Tanque de aço, enrolamentos de cobre, buchas poliméricas',
      '~4,2 × 3,2 × 5,1 m · 11 kV/440 V (potência pendente)',
      'IEC 60076 · ABS/DNV Electrical'));
    addChild(boards, makeTransformer(2, s, 690), meta5(`transformer-690-${s < 0 ? 'port' : 'stbd'}`,
      `Transformador 11 kV/690 V — ${sideName(s)}`,
      'Rebaixa os 11 kV para 690 V dos acionamentos de perfuração: drawworks, top drive e bombas de lama.',
      `<p>Acionamentos de perfuração trabalham tipicamente em 690 V para reduzir corrente nos cabos até a torre. Este transformador alimenta o VFD do drawworks e os auxiliares de perfuração de ${sideName(s)}.</p><p><b>REFERÊNCIA TÍPICA:</b> barramento de perfuração 690 V. <b>HIPÓTESE DE PROJETO:</b> posição x=2/z=${s < 0 ? '−' : '+'}16,8, fora do moonpool (z=±6,25). <b>PENDENTE:</b> potência e harmônicos dos conversores.</p>`,
      'Tanque de aço, enrolamentos de cobre, buchas poliméricas',
      '~4,2 × 3,2 × 5,1 m · 11 kV/690 V (potência pendente)',
      'IEC 60076 · IEC 61800 · ABS/DNV Electrical'));
  }
  // VFDs dos propulsores: 3 armários por bordo (proa/meio/popa)
  for (const s of [-1, 1]) {
    const vfd = new THREE.Group();
    for (const [i, cx] of [14, 20, 26].entries()) {
      vfd.add(box(5, 4.4, 2.2, M.blue, cx, 3.7, s * 14));                         // armário do conversor
      vfd.add(box(4.4, .6, .12, M.orange, cx, 5.35, s * 12.84));                  // faixa do grupo
      for (let k = 0; k < 3; k++)
        vfd.add(box(1.15, 2.6, .1, M.steelDark, cx - 1.45 + k * 1.45, 3.5, s * 12.86)); // portas
      const fan = cyl(.62, .62, .25, M.steelDark, cx, 6.05, s * 14, 16); vfd.add(fan); // exaustor do armário
    }
    addChild(boards, vfd, meta5(`vfd-thrusters-${s < 0 ? 'port' : 'stbd'}`,
      `VFDs dos propulsores — ${sideName(s)}`,
      'Três conversores de frequência (proa, meio e popa) controlam rotação e empuxo dos propulsores de ' + sideName(s) + '.',
      `<p>Cada armário recebe 11 kV do quadro de ${sideName(s)} e entrega tensão/frequência variáveis ao motor do propulsor correspondente, sob comando do computador DP. Perder um armário tira um propulsor, não o posicionamento.</p><p><b>DOCUMENTADO:</b> propulsores de 5.500 kW no Aquila. <b>REFERÊNCIA TÍPICA:</b> VFD dedicado por propulsor. <b>HIPÓTESE DE PROJETO:</b> armários x=11,5..28,5/z=${s < 0 ? '−' : '+'}14. <b>PENDENTE:</b> topologia do conversor e refrigeração.</p>`,
      'Eletrônica de potência em armários de aço, refrigeração forçada',
      '3 armários ~5 × 4,4 × 2,2 m · MW por propulsor (hipótese)',
      'IEC 61800 · DNV DYNPOS-AUTRO (referência)'));
  }
  // VFD do drawworks (bombordo, sob a torre)
  const dwVfd = new THREE.Group();
  dwVfd.add(box(6, 4.4, 2.4, M.blue, -7, 3.7, -16.8));
  dwVfd.add(box(5.4, .6, .12, M.orange, -7, 5.35, -15.54));
  for (let k = 0; k < 3; k++) dwVfd.add(box(1.5, 2.6, .1, M.steelDark, -8.8 + k * 1.8, 3.5, -15.56));
  dwVfd.add(tubePath([[2, 5.6, -15.9], [-2, 5.2, -16.4], [-4.2, 4.8, -16.8]], .17, M.rubber, 20)); // 690 V -> VFD
  dwVfd.add(tubePath([[-7, 5.9, -16.8], [-4, 14, -13.8], [-4, 29.5, -8]], .19, M.rubber, 32));   // VFD -> motor do drawworks (x=-7,z=-6,y=30,4)
  addChild(boards, dwVfd, meta5('vfd-drawworks', 'VFD do drawworks',
    'Conversor de 690 V que aciona o guincho principal (drawworks) com controle fino de torque e velocidade.',
    '<p>Recebe 690 V do transformador de perfuração de bombordo e sobe pelo interior da subestrutura da torre (x=-4/z=-13,8, dentro do footprint já bloqueado ao avatar) até o motor do drawworks no piso de perfuração. É o acionamento que iça e desce a coluna.</p><p><b>REFERÊNCIA TÍPICA:</b> drawworks elétrico com VFD regenerativo. <b>HIPÓTESE DE PROJETO:</b> armário x=-7/z=-16,8 sob a torre. <b>PENDENTE:</b> potência do motor e frenagem regenerativa.</p>',
    'Eletrônica de potência em armário de aço, cabos XLPE',
    'Armário ~6 × 4,4 × 2,4 m · 690 V (hipótese)',
    'IEC 61800 · API Spec 7K (referência)'));
  registerPart(boards, meta5('switchboards', 'Quadros principais e VFDs',
    'Quadros de 11 kV por bordo, ponte de interligação, transformadores 440/690 V e VFDs de propulsores e drawworks.',
    '<p>Barramentos separados por bordo com tie-breakers: em falha, o barramento sadio assume as cargas essenciais e o DP redistribui o empuxo. Clique nas peças para ver cada quadro, transformador e conversor.</p>',
    'Quadros metálicos com arco interno testado, eletrônica de potência',
    '11 kV · 440/690 V · VFDs de MW por propulsor',
    'IEC 61439 · ABS/DNV Electrical'));

  // cabos e bandejas segregadas geradores -> quadros -> cargas
  const cables = new THREE.Group(); g.add(cables);
  for (const [x, z] of genPos)
    cables.add(tubePath([[x + 8, 5, z], [55, 6.4, z > 0 ? 15 : -15]], .17, M.rubber));
  for (const s of [-1, 1]) {
    cables.add(tubePath([[44, 6.2, s * 16.2], [38, 5.8, s * 16.6], [35.5, 5.9, s * 16.2]], .16, M.rubber, 20)); // quadro -> trafo 440
    cables.add(tubePath([[44, 6.2, s * 16.2], [30, 6.6, s * 16.9], [10, 6.4, s * 16.9], [3.5, 5.9, s * 16.2]], .16, M.rubber, 36)); // quadro -> trafo 690
    cables.add(tubePath([[44, 5.6, s * 15.6], [34, 5.2, s * 14.8], [28.5, 4.9, s * 14]], .18, M.rubber, 24)); // quadro -> VFDs
    for (const x of [-88, 0, 88])
      cables.add(tubePath([[20, 4.5, s * 14], [x * .55, 2.5, s * 13.4], [x, -4, s * 13]], .2, M.rubber, 40)); // VFD -> propulsor
  }
  const BULKHEADS = [-92, -68, -44, -20, 28, 52, 76, 96]; // interior.js
  for (const s of [-1, 1]) {
    const trays = new THREE.Group();
    const crossed = BULKHEADS.filter((bx) => bx > -84 && bx < 84);
    const bounds = [-84, ...crossed.flatMap((bx) => [bx - .6, bx + .6]), 84];
    for (let i = 0; i < bounds.length; i += 2) {                                  // segmentos entre anteparas
      const [x0, x1] = [bounds[i], bounds[i + 1]];
      trays.add(box(x1 - x0, .16, 1.1, M.steelDark, (x0 + x1) / 2, 7.6, s * 13.4));  // bandeja de potência
      trays.add(box(x1 - x0, .12, .7, M.orange, (x0 + x1) / 2, 8.3, s * 14.6));      // bandeja de controle segregada
      for (let px = x0 + 3; px < x1; px += 8) {
        if (px <= -32 || px >= 24) {                                              // pendural do tween-deck y=10
          trays.add(box(.14, 2.1, .14, M.steelDark, px, 8.72, s * 13.4));
          trays.add(box(.14, 1.4, .14, M.steelDark, px, 9.05, s * 14.6));
        } else {                                                                  // consolo lateral (vão do moonpool)
          trays.add(box(.18, .18, 4.6, M.steelDark, px, 7.42, s * 15.7));
          trays.add(box(.14, .85, .14, M.steelDark, px, 7.85, s * 14.6));
        }
      }
    }
    for (const bx of crossed) {                                                   // penetração MCT vedada
      trays.add(box(1.0, .62, 1.34, M.rubber, bx, 7.6, s * 13.4));
      trays.add(box(1.0, .5, .94, M.rubber, bx, 8.3, s * 14.6));
      trays.add(box(1.06, .2, 1.4, M.orange, bx, 7.6, s * 13.4));                  // aro de vedação
    }
    addChild(cables, trays, meta5(`cable-trays-${s < 0 ? 'port' : 'stbd'}`,
      `Bandejas de cabos — ${sideName(s)}`,
      'Bandejas elevadas e segmentadas de potência e controle segregadas ao longo do casco de ' + sideName(s) + ', fora do moonpool.',
      `<p>Potência (z=${s < 0 ? '−' : '+'}13,4/y=7,6) e controle (laranja, z=${s < 0 ? '−' : '+'}14,6/y=8,3) correm separados e acima de geradores e VFDs para um curto/incêndio num circuito não derrubar o outro. Os segmentos têm vãos nas anteparas reais (x=-68,-44,-20,28,52,76) com penetração vedada tipo MCT em cada uma, suportes pendurados do convés interno y=10 e o trecho central passa fora da parede do moonpool (z=±6,9), sem atravessar a abertura.</p><p><b>REFERÊNCIA TÍPICA:</b> segregação física de rotas redundantes e penetrações MCT em anteparas estanques. <b>HIPÓTESE DE PROJETO:</b> cotas desenhadas. <b>PENDENTE:</b> dimensionamento e queda de tensão.</p>`,
      'Bandejas de aço galvanizado, cabos XLPE retardantes de chama, blocos de vedação MCT',
      'Segmentos x=-84..84 m · 11 kV e controle (hipótese)',
      'IEC 60092 · ABS/DNV Electrical'));
  }
  registerPart(cables, meta5('power-cables', 'Cabos de potência',
    'Rotas de 11 kV dos geradores aos quadros e dos VFDs aos propulsores, com bandejas segregadas por bordo.',
    '<p>Rotas redundantes separadas fisicamente por bordo: um incêndio ou alagamento de um lado não corta a energia do outro.</p>',
    'Cobre com isolamento XLPE, armadura de aço, retardante de chama',
    '11 kV · bandejas ao longo do casco',
    'IEC 60092 · ABS/DNV'));

  // ---------- auxiliares de Energia (issue #5) ----------
  // Arranjo HIPÓTESE DE PROJETO, escolhido para não colidir com o que já
  // existe: geradores x=38..72/z=±10,5, quadros x=55/z=±16,5, VFDs
  // x=20/z=±14, tanques internos e lastro nos níveis inferiores.
  // Emergência fica no convés principal (x≈50, z≈13,8, a ré das
  // acomodações); combustível e caldeira ocupam o convés interno y=10 na
  // linha de centro, acima dos geradores; ventilação corre em dutos
  // laterais y≈16, acima dos quadros. Capacidades/autonomias NÃO são
  // afirmadas: dependem de lista de cargas e balanço térmico (pendente).
  const addFlow = (points, speed = .8) => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', .06);
    registry.flowPaths.push({ curve, system: 'power', speed });
  };
  const cylX = (group, r, len, mat, x, y, z, seg = 20) => {
    const m = cyl(r, r, len, mat, x, y, z, seg); m.rotation.z = Math.PI / 2; group.add(m); return m;
  };
  const cylZ = (group, r, len, mat, x, y, z, seg = 20) => {
    const m = cyl(r, r, len, mat, x, y, z, seg); m.rotation.x = Math.PI / 2; group.add(m); return m;
  };

  // gerador de emergência em abrigo ventilado sobre o convés principal
  const emergency = new THREE.Group();
  emergency.add(box(10.6, .45, 5.9, M.steelDark, 50, Y + .22, 13.8));              // skid/base
  for (const px of [45.1, 54.9]) for (const pz of [11.1, 16.5])
    emergency.add(box(.32, 5, .32, M.steelDark, px, Y + 2.7, pz));                 // montantes
  emergency.add(box(10.9, .35, 6.2, M.white, 50, Y + 5.35, 13.8));                 // cobertura
  for (const pz of [11.05, 16.55]) for (let i = 0; i < 5; i++) {                  // venezianas laterais
    const slat = box(9.4, .16, .1, M.steel, 50, Y + 1.15 + i * .82, pz);
    slat.rotation.x = pz > 13.8 ? .55 : -.55; emergency.add(slat);
  }
  emergency.add(box(.18, 3.4, 5.2, M.steelDark, 55.05, Y + 2.15, 13.8));           // painel de vante do abrigo
  emergency.add(box(5.8, 2.5, 2.7, M.orange, 48.7, Y + 1.85, 13.8));               // motor diesel de emergência
  for (let k = 0; k < 4; k++) emergency.add(box(.24, 2.15, 2.82, M.steelDark, 46.8 + k * 1.25, Y + 1.85, 13.8));
  cylX(emergency, 1.22, 2.6, M.steelDark, 52.7, Y + 1.95, 13.8, 18);               // alternador
  emergency.add(box(.75, 3.3, 4.3, M.steelDark, 45.55, Y + 2.15, 13.8));           // radiador
  cylX(emergency, 1.28, .2, M.rubber, 45.05, Y + 2.15, 13.8, 24);                  // ventilador do radiador
  cylX(emergency, .48, 1.7, M.steel, 48.2, Y + 3.55, 12.55, 14);                   // filtro de ar
  cylX(emergency, .48, 1.7, M.steel, 48.2, Y + 3.55, 15.05, 14);
  emergency.add(cyl(.78, .78, 2.7, M.pipeYellow, 54.15, Y + 1.8, 11.75, 18));      // tanque diário local
  emergency.add(tubePath([[54.15, Y + 1.15, 11.75], [52.2, Y + .85, 12.3], [50.2, Y + 1.45, 12.75]], .11, M.pipeYellow, 24));
  const emergencyFuelValve = valve(.2, M.pipeYellow); emergencyFuelValve.position.set(54.15, Y + 1.05, 11.75); emergency.add(emergencyFuelValve);
  emergency.add(box(1.7, 1.25, 1.15, M.blue, 54.1, Y + 1.05, 15.85));              // baterias de partida
  emergency.add(tubePath([[47.2, Y + 3.15, 14.7], [46.2, Y + 4.4, 15.9], [46.2, Y + 5.6, 16.1]], .3, M.steelDark, 24));
  emergency.add(cyl(.56, .56, 2.3, M.steelDark, 46.2, Y + 6.75, 16.1, 16));        // silenciador
  emergency.add(cyl(.3, .3, 2.1, M.steelDark, 46.2, Y + 8.85, 16.1, 12));          // chaminé própria
  emergency.add(cyl(.06, .68, .75, M.steelDark, 46.2, Y + 10.25, 16.1, 16));       // chapéu de chuva
  add(emergency, {
    id: 'emergency-generator', system: 'power', name: 'Gerador de emergência',
    brief: 'Fonte de emergência independente, em abrigo ventilado no convés principal, com tanque diário, baterias de partida e exaustão própria.',
    detail: '<p>Se a geração principal cair, este conjunto parte automaticamente e alimenta cargas essenciais (iluminação de emergência, comunicações, bombas e controles definidos na lista de cargas), sem depender das praças principais.</p><p><b>REFERÊNCIA TÍPICA:</b> fonte de emergência separada da praça principal, com partida automática, tanque local e exaustão independente. <b>HIPÓTESE DE PROJETO:</b> posição no convés de boreste a ré das acomodações e envelope do abrigo. <b>PENDENTE DE VALIDAÇÃO:</b> potência, autonomia do tanque e tempo de partida — dependem da lista de cargas essenciais do NS Abissal.</p>',
    material: 'Motor diesel, alternador síncrono, abrigo de aço com venezianas, silenciador de exaustão',
    dimensions: 'Abrigo ~10,9 × 6,2 × 5,5 m (hipótese) · potência pendente de validação',
    standard: 'IMO MODU Code · SOLAS II-1 (fonte de emergência, referência) · ABS/DNV Electrical',
  });
  g.add(label('Gerador de emergência', [50, Y + 9.2, 13.8], '#7cfc00', .82));

  // quadro de emergência, transferência automática e UPS/baterias
  const emergencyBoard = new THREE.Group();
  emergencyBoard.add(box(2.4, 3.6, 4.8, M.steelDark, 57.2, Y + 1.8, 13.2));        // quadro de emergência
  for (let i = 0; i < 3; i++)
    emergencyBoard.add(box(.68, 3.15, .16, i === 1 ? M.yellow : M.blue, 56.48 + i * .72, Y + 1.8, 15.68));
  const lampMat = new THREE.MeshStandardMaterial({ color: 0x123d16, emissive: 0x22cc55, emissiveIntensity: 1.4 });
  for (let i = 0; i < 4; i++) emergencyBoard.add(sphere(.13, lampMat, 56.55 + i * .44, Y + 3.05, 15.82));
  const ats = new THREE.Group();                                                    // ATS desmembrado (issue #5)
  ats.add(box(1.5, .85, .35, M.rubber, 57.2, Y + 2.25, 15.78));                     // chave de transferência
  ats.add(box(1.1, .5, .18, M.orange, 57.2, Y + 1.55, 15.78));                      // intertravamento mecânico
  emergencyBoard.add(ats); registerPart(ats, {
    id: 'emergency-ats', system: 'power', name: 'Chave de transferência automática (ATS)',
    brief: 'Transfere o barramento essencial entre a alimentação normal (quadro principal) e o gerador de emergência.',
    detail: '<p>Monitora a tensão normal: na perda, isola a falha, comanda a partida do gerador de emergência e só transfere com tensão/frequência estáveis; no retorno, retransfere e resfria o gerador antes de parar. O intertravamento impede paralelismo indevido.</p><p><b>REFERÊNCIA TÍPICA:</b> transferência automática com intertravamento em fonte de emergência. <b>HIPÓTESE DE PROJETO:</b> unidade no quadro de emergência x=57,2. <b>PENDENTE:</b> tempos de transferência e lógica de retransmissão.</p>',
    material: 'Chave motorizada em invólucro de aço, intertravamento mecânico/elétrico',
    dimensions: '~1,5 × 0,85 m no quadro (hipótese) · corrente pendente',
    standard: 'IEC 60947-6-1 · IMO MODU Code (referência)',
  });
  const ups = new THREE.Group();                                                    // UPS desmembrado (issue #5)
  ups.add(box(2.2, 2.55, 2.1, M.blue, 57.2, Y + 1.28, 9.55));                       // UPS/banco de baterias
  for (let i = 0; i < 3; i++) ups.add(box(1.85, .18, .08, M.steelDark, 57.2, Y + .75 + i * .62, 10.63));
  ups.add(box(1.6, .45, .1, M.orange, 57.2, Y + 2.35, 10.63));                      // painel do UPS
  emergencyBoard.add(ups); registerPart(ups, {
    id: 'emergency-ups', system: 'power', name: 'UPS e baterias essenciais',
    brief: 'Alimentação ininterrupta de controles, comunicações e DP durante a transferência para o gerador de emergência.',
    detail: '<p>Cobre o intervalo entre a perda da geração principal e a estabilização do gerador de emergência, sem piscar controles nem referências DP. Alimentado pelo quadro de emergência e recarregado em operação normal.</p><p><b>REFERÊNCIA TÍPICA:</b> UPS online para cargas críticas. <b>HIPÓTESE DE PROJETO:</b> unidade x=57,2/z=9,55 ao lado do quadro. <b>PENDENTE:</b> potência e autonomia das baterias.</p>',
    material: 'UPS dupla conversão, baterias seladas em armário de aço',
    dimensions: '~2,2 × 2,1 × 2,6 m (hipótese) · autonomia pendente',
    standard: 'IEC 62040 · IEC 60092 (referência)',
  });
  emergencyBoard.add(tubePath([[54, Y + 2.1, 13.8], [55.2, Y + 2.1, 13.8], [56.1, Y + 2.3, 13.4], [56.05, Y + 1.9, 13.2]], .17, M.rubber, 24)); // alternador -> quadro
  emergencyBoard.add(tubePath([[57.2, Y + .45, 14.7], [56.2, 14, 15.2], [55, 7, 15]], .16, M.rubber, 32)); // alimentação normal do quadro principal
  emergencyBoard.add(tubePath([[57.2, Y + 1.8, 12.2], [57.2, Y + 1.55, 11.35], [57.2, Y + 1.35, 10.6]], .13, M.rubber, 20)); // quadro -> UPS/baterias
  emergencyBoard.add(tubePath([[57.6, Y + 3.25, 12], [63, Y + 3.45, 11.6], [68, Y + 2.2, 8.5]], .15, M.rubber, 32)); // cargas essenciais/acomodações
  add(emergencyBoard, {
    id: 'emergency-switchboard', system: 'power', name: 'Quadro de emergência e transferência',
    brief: 'Quadro que recebe o gerador de emergência, transfere as cargas essenciais e mantém UPS/baterias para controles e comunicações.',
    detail: '<p>Em operação normal o barramento essencial é alimentado pela geração principal. Na perda de tensão, a transferência isola a falha, o gerador de emergência assume as cargas essenciais e o UPS cobre o intervalo sem piscar controles, DP de emergência e comunicações.</p><p><b>REFERÊNCIA TÍPICA:</b> transferência automática e alimentação ininterrupta das cargas críticas. <b>HIPÓTESE DE PROJETO:</b> posição ao lado do abrigo e rota de cabos até o quadro principal de boreste. <b>PENDENTE DE VALIDAÇÃO:</b> tensão do barramento essencial, seletividade e autonomia do UPS.</p>',
    material: 'Quadro metálico, chave de transferência motorizada, UPS e baterias seladas',
    dimensions: 'Quadro ~2,4 × 4,8 × 3,6 m · UPS ~2,2 × 2,1 × 2,6 m (hipótese)',
    standard: 'IMO MODU Code · IEC 60092 · IEC 61439 (referência)',
  });

  // tratamento de combustível: purificadores/centrífugas, bombas e filtros
  const fuelTreatment = new THREE.Group();
  fuelTreatment.add(box(17.5, .18, 11.2, M.steelDark, 64.5, 10.12, 0));            // bandeja de contenção
  for (const s of [-1, 1]) {
    const z = s * 3.6;
    fuelTreatment.add(box(3.2, .35, 3.1, M.steelDark, 70.5, 10.35, z));             // skid do purificador
    fuelTreatment.add(cyl(.38, .98, 1.05, M.steelDark, 70.5, 11.05, z, 20));        // cone de descarga
    fuelTreatment.add(cyl(.98, .98, 1.55, M.steel, 70.5, 12.35, z, 22));           // tambor centrífugo
    fuelTreatment.add(cyl(.58, .58, 1.35, M.blue, 70.5, 13.8, z, 16));             // motor do purificador
    const heater = cyl(.56, .56, 2.7, M.steel, 68, 11.85, s * 1.65, 18);           // aquecedor/filtro
    fuelTreatment.add(heater);
    fuelTreatment.add(cyl(.68, .68, .28, M.steelDark, 68, 13.32, s * 1.65, 18));
    const pumpSkid = new THREE.Group(); pumpSkid.position.set(55.8, 10.25, s * 3.35);
    pumpSkid.add(box(3.4, .32, 1.9, M.steelDark, 0, .16, 0));
    cylZ(pumpSkid, .62, .75, M.blue, -.75, .95, 0, 18);                            // bomba de transferência
    cylX(pumpSkid, .55, 1.65, M.steelDark, .75, .95, 0, 16);                       // motor elétrico
    fuelTreatment.add(pumpSkid);
    // Circuito completo, sem atalhos: riser do tanque interno -> sucção da
    // bomba (face externa) -> descarga (face interna) -> aquecedor/filtro
    // -> purificador -> tanque de serviço. A borra sai pela base do tambor.
    fuelTreatment.add(tubePath([[64, 11.2, 0], [61.5, 11.15, s * 1.5], [58.2, 11.15, s * 4.25], [55.05, 11.2, s * 4.25], [55.05, 11.2, s * 3.78]], .16, M.pipeYellow, 36)); // sucção da bomba
    fuelTreatment.add(tubePath([[55.05, 11.2, s * 2.92], [57, 11.35, s * 2.65], [64, 11.55, s * 2.15], [67.35, 11.65, s * 1.8], [68, 11.85, s * 1.65]], .14, M.pipeYellow, 36)); // descarga -> aquecedor/filtro
    fuelTreatment.add(tubePath([[68, 13.05, s * 1.65], [69.2, 12.8, s * 2.6], [69.85, 12.45, s * 3.35]], .14, M.pipeYellow, 24)); // aquecedor/filtro -> purificador
    fuelTreatment.add(tubePath([[70.5, 13.15, z], [67.8, 13.9, s * 4.35], [64.6, 14.25, s * 4.4]], .15, M.pipeYellow, 28)); // diesel limpo p/ serviço
    fuelTreatment.add(tubePath([[70.5, 10.65, z], [71.8, 10.65, s * 1.5], [73, 10.8, s * .7]], .13, M.pipeRed, 24)); // borra p/ tanque de resíduos
    const v = valve(.24, M.pipeYellow); v.position.set(64, 11.75, s * 2.15); fuelTreatment.add(v);
  }
  cylZ(fuelTreatment, 1.08, 5.2, M.steelDark, 73, 11.25, 0, 20);                    // tanque de borra/resíduos
  fuelTreatment.add(box(1.5, .9, 4.4, M.steelDark, 73, 10.45, 0));
  add(fuelTreatment, {
    id: 'fuel-treatment', system: 'power', name: 'Purificadores e bombas de combustível',
    brief: 'Dois purificadores centrífugos, aquecedores/filtros e bombas de transferência preparam o diesel antes dos tanques de serviço.',
    detail: '<p>O diesel sobe pelo riser do tanque interno em x=64, é aspirado pelas bombas de transferência, passa pelos aquecedores/filtros aquecidos a vapor e só então entra nos purificadores centrífugos, que removem água e sólidos antes dos tanques de serviço; a borra vai para um tanque de resíduos. Tudo fica sobre bandeja de contenção para vazamentos.</p><p><b>REFERÊNCIA TÍPICA:</b> purificação centrífuga e transferência redundante em praça de combustível. <b>HIPÓTESE DE PROJETO:</b> skid no convés interno y=10, x≈56–73, com circuito riser → bomba → aquecedor/filtro → purificador → serviço desenhado e animado. <b>PENDENTE DE VALIDAÇÃO:</b> vazão, qualidade do combustível e capacidade de borra.</p>',
    material: 'Centrífugas de aço inoxidável, bombas centrífugas/de engrenagem, filtros e aquecedores',
    dimensions: '2 purificadores ~Ø2,0 × 4,2 m · 2 skids de bomba ~3,4 × 1,9 m (hipótese)',
    standard: 'ISO 8217 (qualidade do combustível, referência) · MARPOL Anexo I · ABS/DNV Machinery',
  });

  // tanques de serviço/diário + coletores de alimentação e retorno
  const fuelService = new THREE.Group();
  for (const s of [-1, 1]) {
    const z = s * 4.4;
    cylX(fuelService, 1.65, 9, M.pipeYellow, 62.5, 12.45, z, 26);                   // tanque de serviço/diário
    for (const px of [59.3, 65.7]) fuelService.add(box(1.1, 1.55, 2.7, M.steelDark, px, 10.75, z)); // selas
    // Respiro roteado para área aberta a ré das acomodações (x=61..95):
    // sobe do tanque, corre para ré em y=17,6, aproxima-se da linha de
    // centro (z=±2, fora do pipe deck z=-6..-2,4 e do abrigo do gerador
    // de emergência z=11..16,7), atravessa o convés em x=58,5 e termina
    // em pescoço de ganso com corta-chamas acima de y=20,5.
    fuelService.add(tubePath([[66.9, 13.9, z], [66.9, 17.6, z], [58.5, 17.6, z], [58.5, 17.6, s * 2], [58.5, 21.35, s * 2]], .16, M.pipe, 40));
    fuelService.add(tubePath([[58.5, 21.35, s * 2], [58.5, 21.85, s * 1.65], [58.5, 21.5, s * 1.25], [58.5, 20.95, s * 1.25]], .16, M.pipe, 24)); // pescoço de ganso
    fuelService.add(cyl(.34, .34, .5, M.steelDark, 58.5, 20.8, s * 1.25, 14));      // corta-chamas
    fuelService.add(cyl(.3, .3, .35, M.steelDark, 58.5, Y + .15, s * 2, 12));        // flange de penetração do convés
    fuelService.add(pipeBetween([58.35, 11.15, z + s * 1.35], [58.35, 13.75, z + s * 1.35], .09, M.pipe, 8)); // visor de nível
    fuelService.add(tubePath([[60, 10.95, z], [60, 9.25, s * 2.1], [60, 8.45, 0]], .17, M.pipeYellow, 28)); // saída p/ coletor
    fuelService.add(tubePath([[65, 13.9, z], [65, 10.4, s * 1.2], [65, 8.1, .75]], .12, M.pipe, 28));       // retorno/excesso
    const v = valve(.26, M.pipeYellow); v.position.set(60, 9.65, s * 2.55); fuelService.add(v);
  }
  fuelService.add(pipeBetween([34, 8.45, 0], [74, 8.45, 0], .21, M.pipeYellow, 12)); // coletor de alimentação
  // Coletor de retorno em y=8,1: abaixo das vigas do convés interno
  // (y=8,65..9,75) e afastado do coletor de suprimento (y=8,45/z=0).
  fuelService.add(pipeBetween([34, 8.1, .75], [74, 8.1, .75], .13, M.pipe, 10));     // coletor de retorno
  for (const [x, z] of genPos) {
    fuelService.add(tubePath([[x, 8.45, 0], [x, 7.15, z * .58], [x - 1.2, 4.9, z]], .13, M.pipeYellow, 28)); // suprimento
    fuelService.add(tubePath([[x + .8, 4.9, z], [x + .8, 7, z * .58], [x + .8, 8.1, .75]], .11, M.pipe, 28)); // retorno do gerador
    const v = valve(.2, M.pipeYellow); v.position.set(x, 7.35, z * .5); fuelService.add(v);
    const vr = valve(.18, M.pipe); vr.position.set(x + .8, 7.2, z * .5); fuelService.add(vr);
  }
  add(fuelService, {
    id: 'fuel-service-tanks', system: 'power', name: 'Tanques de serviço e alimentação dos geradores',
    brief: 'Dois tanques de serviço/diário elevados alimentam, por coletores de ida e retorno, os seis geradores principais.',
    detail: '<p>Depois de purificado, o diesel fica nos tanques de serviço e desce por gravidade/pressão para o coletor central; cada gerador tem ramal de suprimento e de retorno com válvulas de isolamento, e o excesso volta pelo coletor de retorno em y=8,1 (sob as vigas do convés interno) até os tanques. Os respiros correm para ré e saem no convés aberto em x=58,5, z=±2, com pescoço de ganso e corta-chamas, longe das acomodações e do abrigo do gerador de emergência.</p><p><b>REFERÊNCIA TÍPICA:</b> tanque de serviço/diário elevado com coletores de alimentação/retorno e respiro para área aberta com corta-chamas. <b>HIPÓTESE DE PROJETO:</b> tanques horizontais em x≈58–67, z=±4,4, y≈12,45, coletor de suprimento em y=8,45 e retorno em y=8,1. <b>PENDENTE DE VALIDAÇÃO:</b> volume útil, autonomia e consumo dos geradores.</p>',
    material: 'Aço carbono revestido, tubulação de aço, válvulas de isolamento e visores de nível',
    dimensions: '2 tanques horizontais ~9,0 × Ø3,3 m · coletor x=34–74 m (hipótese)',
    standard: 'SOLAS II-2 (arranjos de combustível, referência) · MARPOL Anexo I · ABS/DNV Machinery',
  });
  g.add(label('Combustível tratado', [63, 17.6, 0], '#7cfc00', .82));

  // caldeira auxiliar + economizador e rede térmica
  const boiler = new THREE.Group();
  cylX(boiler, 2.05, 8.5, M.steel, 37, 13.1, 0, 28);                                // corpo da caldeira
  for (const px of [34.2, 39.8]) boiler.add(box(1.15, 1.55, 3.1, M.steelDark, px, 10.8, 0)); // selas
  cylX(boiler, 1.05, 1.25, M.pipeRed, 32.25, 13.1, 0, 20);                          // queimador frontal
  boiler.add(box(1.7, 1.15, 1.5, M.blue, 31.15, 11.15, 2.55));                      // skid de combustível do queimador
  boiler.add(tubePath([[34, 8.45, 0], [32.6, 9.4, 1.2], [31.5, 10.7, 2.2], [31.15, 11.15, 2.55]], .12, M.pipeYellow, 24)); // coletor -> skid do queimador
  boiler.add(tubePath([[31.8, 11.7, 2.1], [32.15, 12.55, .8], [32.25, 13.1, 0]], .12, M.pipeYellow, 20)); // skid -> queimador
  boiler.add(box(2.45, 2.25, 2.45, M.steelDark, 34.5, 16.65, 0));                   // economizador de gases
  boiler.add(cyl(.55, .55, 10.6, M.steelDark, 34.5, 22.35, 0, 16));                 // chaminé da caldeira
  boiler.add(cyl(.78, .78, 2.2, M.steelDark, 34.5, 20.9, 0, 16));                   // silenciador
  boiler.add(cyl(.06, .82, .8, M.steelDark, 34.5, 28.05, 0, 16));
  boiler.add(cyl(.34, .34, 1.7, M.pipe, 39.6, 15.75, 0, 12));                       // saída de vapor
  for (const sz of [-.55, .55]) boiler.add(cyl(.14, .14, 1.15, M.pipeRed, 40.65, 16.15, sz, 10)); // válvulas de segurança
  boiler.add(tubePath([[39.6, 16.55, 0], [44, 15.95, -1.6], [58, 15.95, -1.6], [68, 13.65, -1.65]], .2, M.pipe, 40)); // vapor p/ aquecedor de bombordo
  boiler.add(tubePath([[62, 15.95, -1.6], [64, 15.7, 0], [66.5, 14.6, 1.2], [68, 13.65, 1.65]], .14, M.pipe, 28));      // ramal de vapor p/ aquecedor de boreste
  boiler.add(tubePath([[68, 11.25, -1.65], [56, 15.15, -2.35], [45.6, 14.35, -3.5]], .13, M.copper, 36)); // condensado de bombordo
  boiler.add(tubePath([[68, 11.25, 1.65], [64, 13.8, 2.35], [58, 15.15, 1.2], [52, 15, -1.2], [45.6, 14.35, -3.5]], .13, M.copper, 40)); // condensado de boreste
  boiler.add(tubePath([[58, 15.95, -1.6], [66, 17.2, -5.2], [72, 17.4, -7]], .15, M.pipe, 28)); // ramal hotelaria/HVAC
  boiler.add(cyl(1.25, 1.25, 4.6, M.white, 44.5, 12.3, -4.2, 22));                  // desaerador/tanque de alimentação
  const deaeratorDome = sphere(1.25, M.white, 44.5, 14.6, -4.2);
  deaeratorDome.scale.y = .48; boiler.add(deaeratorDome);
  for (const px of [43.2, 45.9]) {                                                  // bombas de alimentação redundantes
    boiler.add(box(2.25, .32, 1.55, M.steelDark, px, 10.42, 3.65));
    cylZ(boiler, .52, .65, M.blue, px - .55, 11.12, 3.65, 16);
    cylX(boiler, .46, 1.35, M.steelDark, px + .55, 11.12, 3.65, 14);
  }
  // Água de alimentação sem atalho: desaerador -> coletor de sucção ->
  // cada bomba (sucção/descarga nas faces do corpo) -> coletor de descarga ->
  // bocal da caldeira. Nenhuma linha liga o desaerador direto à caldeira.
  boiler.add(tubePath([[44.5, 10.2, -4.2], [44.5, 10.55, -1], [44.5, 10.75, 2.2]], .16, M.pipe, 28)); // desaerador -> coletor de sucção
  for (const px of [43.2, 45.9]) {
    boiler.add(tubePath([[44.5, 10.75, 2.2], [px - .55, 10.9, 2.75], [px - .55, 11.12, 3.3]], .13, M.pipe, 20));  // sucção da bomba
    boiler.add(tubePath([[px - .55, 11.12, 4], [px - .55, 11.55, 5]], .13, M.pipe, 16));                          // descarga da bomba
  }
  boiler.add(tubePath([[45.35, 11.55, 5], [42.65, 11.55, 5], [40.8, 11.45, 3.4], [39.8, 11.35, -.8]], .16, M.pipe, 32)); // coletor de descarga -> caldeira
  const steamValve = valve(.3, M.pipeRed); steamValve.position.set(44, 16.15, -1.6); boiler.add(steamValve);
  add(boiler, {
    id: 'auxiliary-boiler', system: 'power', name: 'Caldeira auxiliar e rede térmica',
    brief: 'Caldeira auxiliar a diesel com economizador, desaerador e bombas de alimentação fornece vapor/água quente para combustível e hotelaria.',
    detail: '<p>O vapor alimenta os dois aquecedores de combustível (bombordo e boreste), apoia HVAC/água quente das acomodações e mantém serviços térmicos quando a geração principal está reduzida; o condensado dos dois aquecedores retorna ao desaerador. A água de alimentação segue desaerador → bombas redundantes → caldeira, sem atalho direto, e o queimador recebe diesel do coletor pelo skid local. O economizador na saída de gases representa recuperação térmica e válvulas de segurança protegem o vaso.</p><p><b>REFERÊNCIA TÍPICA:</b> caldeira auxiliar com queimador, alimentação redundante e rede de vapor/condensado. <b>HIPÓTESE DE PROJETO:</b> pacote na linha de centro em x≈32–46, y=10–16, com chaminé própria em x=34,5/z=0. <b>PENDENTE DE VALIDAÇÃO:</b> capacidade térmica, pressão de vapor e balanço de consumidores.</p>',
    material: 'Vaso de pressão de aço, queimador a diesel, tubulação de vapor isolada e retorno de condensado',
    dimensions: 'Corpo ~8,5 × Ø4,1 m · chaminé até y≈28 m (hipótese) · capacidade pendente',
    standard: 'SOLAS II-1 (caldeiras/alimentação, referência) · ASME BPVC · ABS/DNV Machinery',
  });
  g.add(label('Caldeira auxiliar', [37, 18.7, 0], '#7cfc00', .8));

  // ventilação das praças de máquinas e combustível
  const ventilation = new THREE.Group();
  for (const s of [-1, 1]) {
    const z = s * 16.2;
    cylZ(ventilation, 1.35, 1.8, M.steel, 30, 14.15, z, 22);                        // ventilador de insuflamento
    cylZ(ventilation, .62, 2.15, M.blue, 30, 14.15, z, 16);                         // motor do ventilador
    ventilation.add(cyl(.86, .86, 7.6, M.steel, 30, 20.7, z, 18));                  // tomada de ar até o convés
    ventilation.add(box(2.15, 1.25, 2.15, M.steelDark, 30, 24.75, z));              // caixa de venezianas
    for (let i = 0; i < 4; i++) {
      const slat = box(1.9, .13, .08, M.steel, 30, 24.32 + i * .3, z + s * 1.1);
      slat.rotation.x = s * .55; ventilation.add(slat);
    }
    ventilation.add(box(44, 1.35, 1.55, M.steel, 52, 16.2, z));                     // duto principal x=30–74
    ventilation.add(box(.55, 1.75, 1.95, M.pipeRed, 52, 16.2, z));                  // damper corta-fogo na antepara x=52
    for (const px of [42, 58, 70]) {
      ventilation.add(box(1.25, 6.9, 1.35, M.steel, px, 12.55, z));                 // ramais descendentes
      ventilation.add(box(1.65, .55, 1.7, M.pipeRed, px, 9.35, z));                 // damper corta-fogo
    }
  }
  add(ventilation, {
    id: 'power-ventilation', system: 'power', name: 'Ventilação das praças de máquinas',
    brief: 'Ventiladores e dutos laterais insuflam ar nas praças de geradores/combustível, com dampers corta-fogo nos ramais.',
    detail: '<p>Motores diesel precisam de grande vazão de ar de combustão e remoção de calor. As tomadas ficam no convés, longe das exaustões, e os dutos correm acima dos quadros principais com ramais em x=42/58/70; dampers corta-fogo nos ramais e na penetração da antepara x=52 fecham em incêndio/ESD para não alimentar o fogo nem espalhar fumaça.</p><p><b>REFERÊNCIA TÍPICA:</b> ventilação mecânica redundante e dampers corta-fogo em praças de máquinas e penetrações de antepara. <b>HIPÓTESE DE PROJETO:</b> dutos em z=±16,2/y=16,2, x=30–74, com tomadas em x=30. <b>PENDENTE DE VALIDAÇÃO:</b> vazões, perdas de carga e lógica de fechamento por zona.</p>',
    material: 'Dutos de aço galvanizado, ventiladores axiais/centrífugos, dampers corta-fogo',
    dimensions: '2 dutos ~44 × 1,35 × 1,55 m · tomadas Ø1,72 m (hipótese)',
    standard: 'SOLAS II-2 · IMO MODU Code · ABS/DNV Machinery (referência)',
  });

  // Fluxos auxiliares — auditoria linha desenhada × fluxo: toda linha de
  // processo desenhada acima tem addFlow system='power' no sentido físico.
  // Rotas contínuas são um único caminho (riser→bomba→aquecedor→
  // purificador→serviço; retorno do gerador→coletor→tanque; desaerador→
  // bomba→caldeira) para não multiplicar partículas sem necessidade.
  for (const s of [-1, 1]) {
    const z = s * 4.4;
    addFlow([[64, 11.2, 0], [61.5, 11.15, s * 1.5], [58.2, 11.15, s * 4.25], [55.05, 11.2, s * 3.78], [55.05, 11.2, s * 2.92], [57, 11.35, s * 2.65], [64, 11.55, s * 2.15], [68, 11.85, s * 1.65], [68, 13.05, s * 1.65], [69.85, 12.45, s * 3.35], [70.5, 13.15, s * 3.6], [67.8, 13.9, s * 4.35], [64.6, 14.25, z]], .55); // tratamento completo
    addFlow([[70.5, 10.65, s * 3.6], [71.8, 10.65, s * 1.5], [73, 10.8, s * .7]], .4); // borra -> tanque de resíduos
    addFlow([[60, 10.95, z], [60, 9.25, s * 2.1], [60, 8.45, 0]], .65);               // tanque de serviço -> coletor
    addFlow([[66.9, 13.9, z], [66.9, 17.6, z], [58.5, 17.6, z], [58.5, 17.6, s * 2], [58.5, 21.35, s * 2], [58.5, 21.85, s * 1.65], [58.5, 20.95, s * 1.25]], .35); // respiro -> pescoço de ganso
    addFlow([[30, 24.4, s * 16.2], [30, 16.2, s * 16.2]], .75);                        // tomada de ar -> ventilador/duto
    for (const px of [42, 58, 70])
      addFlow([[30, 16.2, s * 16.2], [px, 16.2, s * 16.2], [px, 10.2, s * 16.2]], .75); // duto principal -> ramais
  }
  for (const [x, z] of genPos) {
    const s = z > 0 ? 1 : -1;
    addFlow([[60, 8.45, 0], [x, 8.45, 0], [x, 7.15, z * .58], [x - 1.2, 4.9, z]], .7);  // suprimento do gerador
    addFlow([[x + .8, 4.9, z], [x + .8, 7, z * .58], [x + .8, 8.1, .75], [65, 8.1, .75], [65, 10.4, s * 1.2], [65, 13.9, s * 4.4]], .55); // retorno -> coletor -> tanque
    addFlow([[x + 8, 5, z], [55, 6.4, s * 15]], 1);                                    // alternador -> quadro principal
    addFlow([[x - 3, 6.1, z], [x - 3, 18, z + s * 2.5]], .8);                          // exaustão do gerador
  }
  addFlow([[34, 8.1, .75], [65, 8.1, .75]], .45);                                       // coletor de retorno (trecho de ré)
  addFlow([[74, 8.1, .75], [65, 8.1, .75]], .45);                                       // coletor de retorno (trecho de vante)
  // Emergência: em operação normal o quadro principal alimenta o quadro de
  // emergência; o gerador de emergência só alimenta quadro -> cargas
  // essenciais. Nunca há fluxo do gerador de emergência para o principal.
  addFlow([[54.15, Y + 1.15, 11.75], [52.2, Y + .85, 12.3], [50.2, Y + 1.45, 12.75]], .5); // tanque diário -> motor
  addFlow([[47.2, Y + 3.15, 14.7], [46.2, Y + 4.4, 15.9], [46.2, Y + 9.9, 16.1]], .8);     // exaustão de emergência
  addFlow([[55, 7, 15], [56.2, 14, 15.2], [57.2, Y + .45, 14.7], [57.2, Y + 2.1, 13.2]], 1); // alimentação normal
  addFlow([[52.7, Y + 2, 13.8], [54, Y + 2.1, 13.8], [56.05, Y + 1.9, 13.2], [57.2, Y + 2.1, 13.2]], 1.1); // gerador -> quadro
  addFlow([[57.2, Y + 2.1, 13.2], [57.6, Y + 3.25, 12], [63, Y + 3.45, 11.6], [68, Y + 2.2, 8.5]], 1);       // quadro -> cargas essenciais
  addFlow([[57.2, Y + 1.8, 12.2], [57.2, Y + 1.55, 11.35], [57.2, Y + 1.35, 10.6]], .6);   // quadro -> UPS
  // Caldeira: combustível do queimador, vapor, condensado, alimentação e gases.
  addFlow([[60, 8.45, 0], [34, 8.45, 0], [32.6, 9.4, 1.2], [31.15, 11.15, 2.55], [31.8, 11.7, 2.1], [32.25, 13.1, 0]], .6); // coletor -> skid -> queimador
  addFlow([[39.6, 16.55, 0], [44, 15.95, -1.6], [58, 15.95, -1.6], [68, 13.65, -1.65]], .85); // vapor -> aquecedor de bombordo
  addFlow([[62, 15.95, -1.6], [64, 15.7, 0], [66.5, 14.6, 1.2], [68, 13.65, 1.65]], .8);       // vapor -> aquecedor de boreste
  addFlow([[68, 11.25, -1.65], [56, 15.15, -2.35], [45.6, 14.35, -3.5]], .6);                  // condensado de bombordo
  addFlow([[68, 11.25, 1.65], [64, 13.8, 2.35], [58, 15.15, 1.2], [52, 15, -1.2], [45.6, 14.35, -3.5]], .6); // condensado de boreste
  addFlow([[58, 15.95, -1.6], [66, 17.2, -5.2], [72, 17.4, -7]], .7);                          // vapor hotelaria/HVAC
  for (const px of [43.2, 45.9])
    addFlow([[44.5, 10.2, -4.2], [44.5, 10.75, 2.2], [px - .55, 10.9, 2.75], [px - .55, 11.12, 3.65], [px - .55, 11.55, 5], [42.65, 11.55, 5], [40.8, 11.45, 3.4], [39.8, 11.35, -.8]], .65); // desaerador -> bomba -> caldeira
  addFlow([[37, 15.2, 0], [34.5, 17.8, 0], [34.5, 27.6, 0]], .8);                              // gases -> economizador -> chaminé

  // ---------- sensores e referências DP ----------
  const sensors = new THREE.Group();
  for (const [x, z] of [[94, -6], [94, 6], [70, 0]]) {                            // antenas DGPS
    sensors.add(pipeBetween([x, Y + 22, z], [x, Y + 27, z], .09, M.steel));
    sensors.add(sphere(.55, M.white, x, Y + 27.6, z));
  }
  sensors.add(box(1.6, 1, 1.6, M.yellow, 8, 2, 0));                                // MRU (centro de movimento)
  for (const s of [-1, 1]) {                                                       // anemômetros
    sensors.add(pipeBetween([88, Y + 27, s * 17], [88, Y + 30.5, s * 17], .07, M.steel));
    for (let i = 0; i < 3; i++) {
      const cup = sphere(.3, M.white, 88 + Math.cos(i * 2.1) * .55, Y + 30.7, s * 17 + Math.sin(i * 2.1) * .55);
      sensors.add(cup);
    }
  }
  // transdutores acústicos no fundo do casco + alvos no leito
  for (const [x, z] of [[-30, -8], [30, 8], [0, -12]]) {
    sensors.add(cyl(.7, .9, 1.6, M.steelDark, x, -12.6, z, 12));
  }
  for (const [x, z] of [[-46, -34], [52, 30], [8, -58]]) {
    sensors.add(cyl(1.1, 1.4, 2.6, M.orange, x, -173.4, z, 10));                   // transponder no fundo
    sensors.add(sphere(.5, new THREE.MeshStandardMaterial({ color: 0xffaa00, emissive: 0xcc7700, emissiveIntensity: 1.6 }), x, -171.6, z));
  }
  add(sensors, {
    id: 'dp-sensors', system: 'dp', name: 'Sensores e referências DP',
    brief: 'DGPS, transdutores acústicos, MRU e anemômetros dizem ao DP onde o navio está e para onde o ambiente empurra.',
    detail: '<p>Redundância de referências independentes: satélite (DGPS), acústica submarina (transponders no fundo), inercial/giroscópios e sensores de vento. O computador DP funde tudo e comanda os propulsores.</p>',
    material: 'Eletrônica marinha, transdutores piezoelétricos',
    dimensions: 'Precisão de posição de poucos metros em 3.600 m',
    standard: 'IMO MSC/Circ.645 · DNV DYNPOS-AUTRO (DP3)',
  });
  g.add(label('Sensores DP', [88, Y + 34, 0], '#ff2fd6', .9));

  // footprint de posição no fundo do mar
  const footprint = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.RingGeometry(16, 17.2, 64),
    new THREE.MeshBasicMaterial({ color: 0xff2fd6, transparent: true, opacity: .5, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(8, -174.4, 0); footprint.add(ring);
  const ring2 = ring.clone(); ring2.scale.setScalar(1.9); ring2.material = ring.material.clone();
  ring2.material.opacity = .22; footprint.add(ring2);
  registry.animated.push((t) => { ring.material.opacity = .38 + Math.sin(t * 1.6) * .16; });
  add(footprint, {
    id: 'dp-footprint', system: 'dp', name: 'Footprint de posição DP',
    brief: 'Círculos de tolerância sobre o poço: o DP mantém o navio dentro deles, mesmo com vento, onda e corrente.',
    detail: '<p>Se o navio sair do círculo interno, alarmes sobem de nível e a operação de perfuração pode ser suspensa com desconexão de emergência do LMRP.</p>',
    material: '— (visualização)',
    dimensions: 'Raio operacional típico de poucos metros (modelo ampliado)',
    standard: 'IMO MSC/Circ.645',
  });

  // fluxo de potência e sinais
  const flow = (points, system, speed = 1) => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', .06);
    registry.flowPaths.push({ curve, system, speed });
  };
  for (const x of [-88, 0, 88]) for (const s of [-1, 1])
    flow([[55, 6, s * 15], [20, 4.5, s * 14], [x * .55, 2.5, s * 13.4], [x, -6, s * 13]], 'power', 1.2);
  flow([[46.5, 6.6, -16.5], [46.5, 9.0, -8], [46.5, 9.0, 8], [46.5, 6.6, 16.5]], 'power', .7); // bus tie (didático)
  for (const s of [-1, 1]) {
    flow([[44, 6.2, s * 16.2], [38, 5.8, s * 16.6], [35.5, 5.9, s * 16.2]], 'power', .9);      // quadro -> 440 V
    flow([[44, 6.2, s * 16.2], [30, 6.6, s * 16.9], [10, 6.4, s * 16.9], [3.5, 5.9, s * 16.2]], 'power', .9); // quadro -> 690 V
    flow([[44, 5.6, s * 15.6], [34, 5.2, s * 14.8], [28.5, 4.9, s * 14]], 'power', 1);          // quadro -> VFDs
  }
  flow([[2, 5.6, -15.9], [-2, 5.2, -16.4], [-4.2, 4.8, -16.8]], 'power', .9);                   // 690 V -> VFD drawworks
  flow([[-7, 5.9, -16.8], [-4, 14, -13.8], [-4, 29.5, -8]], 'power', 1);                        // VFD -> drawworks
  flow([[94, Y + 28, 6], [94, Y + 24, 0], [88, Y + 24, -10]], 'dp', .7);
  flow([[0, -13, -12], [4, -80, -30], [8, -171, -58]], 'dp', .8);
  flow([[30, -13, 8], [44, -90, 22], [52, -171, 30]], 'dp', .8);

  const wash = new THREE.Group();
  for (const x of [-88, 0, 88]) for (const sd of [-1, 1]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(3.2, 16, 18, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x66d9ff, transparent: true, opacity: .3, depthWrite: false }));
    cone.position.set(x - 9, -13.5, sd * 13); cone.rotation.z = Math.PI / 2.25;
    wash.add(cone);
    registry.animated.push((t) => { cone.material.opacity = .2 + Math.abs(Math.sin(t * .8 + x)) * .18; });
  }
  add(wash, {
    id: 'thruster-wash', system: 'dp', name: 'Vetores de empuxo DP3',
    brief: 'Jatos dos seis propulsores azimutais reagindo a vento, onda e corrente para manter posição.',
    detail: '<p>O computador DP distribui empuxo e direção entre os propulsores. É assim — sem âncoras — que um drillship ultraprofundo fica parado sobre o poço e pode girar a proa para o vento.</p>',
    material: '— (visualização do jato)',
    dimensions: '6 × 5.500 kW (Aquila, documentado)',
    standard: 'IMO MSC/Circ.645 · DNV DYNPOS-AUTRO',
  });

  // ---------- DP3 detalhado (issue #3) ----------
  // Inventário prévio (não duplicado): propulsores em ship.js; DGPS,
  // acústico, MRU e anemômetros em dp-sensors; footprint e vetores de
  // empuxo acima. Esta fatia adiciona sala de controle, UPS, giroscópios,
  // taut-wire, referência a laser, sensor de corrente e a visualização
  // dos grupos de redundância A/B/C com cenário de falha.
  // Coordenadas reais: acomodações x=61..95/y=20..41/z=±18; ponte
  // x=83..96/y=42,1..46,7/z=±20; chaminés x=63/z=±3,±9; moonpool
  // x=-5..21/z=±6,25; propulsores x=-88,0,88/z=±13. Arranjo interno é
  // HIPÓTESE DE PROJETO; capacidades/autonomias não são afirmadas.
  const groupMat = {
    A: new THREE.MeshStandardMaterial({ color: 0x00b8cc, emissive: 0x00e5ff, emissiveIntensity: .55, roughness: .4 }),
    B: new THREE.MeshStandardMaterial({ color: 0xccb800, emissive: 0xffe600, emissiveIntensity: .5, roughness: .4 }),
    C: new THREE.MeshStandardMaterial({ color: 0x4da600, emissive: 0x7cfc00, emissiveIntensity: .5, roughness: .4, transparent: true }),
  };
  const screenMat = new THREE.MeshStandardMaterial({ color: 0x06121c, emissive: 0x1e9ec9, emissiveIntensity: 1.1, roughness: .25 });

  // sala de controle DP na ponte: 3 consoles + computadores A/B/C
  const dpRoom = new THREE.Group();
  for (const [i, z] of [-8, 0, 8].entries()) {
    dpRoom.add(box(1.7, 1.1, 4.6, M.steelDark, 91.5, 42.75, z));                 // mesa do console
    const panel = box(.18, 1.6, 4.3, M.rubber, 92.25, 44.05, z); panel.rotation.z = -.32; dpRoom.add(panel);
    for (let k = -1; k <= 1; k++) {
      const scr = box(.08, 1.15, 1.25, screenMat, 92.12, 44.12, z + k * 1.42); scr.rotation.z = -.32; dpRoom.add(scr);
    }
    dpRoom.add(cyl(.32, .4, .75, M.steelDark, 89.7, 42.6, z, 12));               // pedestal da cadeira
    dpRoom.add(box(.95, .18, .95, M.blue, 89.7, 43.05, z));                      // assento
    dpRoom.add(box(.16, 1.05, .9, M.blue, 89.25, 43.65, z));                     // encosto
    const key = ['A', 'B', 'C'][i];
    dpRoom.add(box(1.4, 2.6, 3, M.steelDark, 86.4, 43.5, z * 1.25));               // armário do computador DP
    dpRoom.add(box(.12, 2.2, .5, groupMat[key], 87.15, 43.5, z * 1.25));         // faixa do grupo
    for (let k = 0; k < 3; k++) dpRoom.add(sphere(.09, screenMat, 87.18, 44.35 - k * .45, z * 1.25 + .8));
  }
  add(dpRoom, {
    id: 'dp-control-room', system: 'dp', name: 'Sala de controle DP',
    brief: 'Três consoles de operador e três computadores DP redundantes (A/B/C) na ponte, com votação entre eles.',
    detail: '<p>Os computadores DP recebem as referências de posição e os sensores, votam entre si (um resultado divergente é descartado) e comandam os VFDs dos propulsores. O operador supervisiona footprint, alarmes e o cenário de pior falha simples.</p><p><b>REFERÊNCIA TÍPICA:</b> consoles DP redundantes na ponte com computadores em votação. <b>HIPÓTESE DE PROJETO:</b> consoles em x≈91,5/z=-8,0,8 e armários A/B/C em x=86,4 dentro da ponte existente. <b>PENDENTE DE VALIDAÇÃO:</b> fornecedor, lógica de votação e arranjo real da ponte.</p>',
    material: 'Consoles de aço com telas LCD, computadores industriais redundantes',
    dimensions: '3 consoles ~4,6 m · 3 armários ~1,4 × 3,0 × 2,6 m (hipótese)',
    standard: 'IMO MSC/Circ.645 · DNV DYNPOS-AUTRO (DP3) · IMCA M103 (referência)',
  });
  g.add(label('Sala de controle DP', [89, 50.5, 0], '#ff2fd6', .85));

  // UPS do DP: 3 unidades, alimentadas pelo quadro principal e pelo de emergência
  const dpUps = new THREE.Group();
  for (const [i, z] of [-6, 0, 6].entries()) {
    const key = ['A', 'B', 'C'][i];
    dpUps.add(box(1.2, 2.5, 2.4, M.blue, 84.9, 43.45, z));                       // UPS (x=84,3..85,5: livre do mastro x=84±0,28 e do armário x>=85,7)
    dpUps.add(box(.1, 2.1, .45, groupMat[key], 85.55, 43.45, z));                // faixa do grupo
    dpUps.add(box(1.1, .9, 2.2, M.steelDark, 84.9, 42.65, z));                   // banco de baterias (base)
    const cabZ = z === 0 ? 0 : Math.sign(z) * 10;                                // armários A/C em z=∓10, B em z=0
    dpUps.add(tubePath([[85.5, 44.5, z], [86, 44.5, cabZ], [85.9, 44.2, cabZ]], .07, M.rubber, 16)); // UPS -> computador
  }
  dpUps.add(box(7.5, .18, .5, M.steelDark, 88.7, 45.65, 0));                     // bandeja de cabos sobre os consoles
  for (const z of [-8, 0, 8])
    dpUps.add(tubePath([[86.4, 45.65, z * 1.25], [88.7, 45.65, z], [91.2, 44.6, z]], .06, M.rubber, 20)); // bandeja -> console
  // Alimentações desenhadas: quadro de emergência (x=57,2) e quadro
  // principal de boreste (x=55/z=15) sobem pela face de ré das
  // acomodações (x≈60, z=6 e 4,8 — livres das chaminés x=63/z=±3,±9 e
  // dos respiros x=58,5/z=±2) e correm sobre o teto das acomodações
  // (y≈43, acima da laje y=41..42,2) até os UPS na ponte.
  dpUps.add(tubePath([[57.2, 23.6, 12], [59.5, 24, 6], [60.4, 30, 6], [60.4, 43.2, 6], [84.9, 43.2, 6]], .12, M.rubber, 48));
  dpUps.add(tubePath([[55, 7, 15], [57, 12, 8], [59, 18, 4.8], [59.6, 30, 4.8], [59.6, 42.6, 4.8], [83.8, 42.6, 4.8]], .12, M.rubber, 48));
  // Derivações para os três UPS: bandejas de distribuição sobre as
  // unidades (y=45,05 emergência / y=45,35 principal, acima do topo
  // y=44,7 e livres do mastro x=84±0,28) com descidas ao topo de cada
  // UPS — antes os alimentadores só chegavam ao UPS C (z=6).
  dpUps.add(tubePath([[84.9, 44.7, 6], [84.9, 45.05, 6], [84.9, 45.05, -6]], .07, M.rubber, 24)); // emergência: bandeja
  dpUps.add(tubePath([[83.8, 42.6, 4.8], [83.8, 45.35, 4.8], [85.15, 45.35, 4.8], [85.15, 45.35, -6]], .07, M.rubber, 32)); // principal: sobe e distribui
  for (const z of [-6, 0, 6]) {
    dpUps.add(tubePath([[84.9, 45.05, z], [84.9, 44.7, z]], .06, M.rubber, 8));   // descida emergência -> UPS
    dpUps.add(tubePath([[85.15, 45.35, z], [85.15, 44.7, z]], .06, M.rubber, 8)); // descida principal -> UPS
  }
  add(dpUps, {
    id: 'dp-ups', system: 'dp', name: 'UPS do sistema DP',
    brief: 'Três UPS independentes mantêm computadores, consoles e sensores DP vivos durante transferências e falhas de geração.',
    detail: '<p>Cada grupo de redundância tem seu UPS, alimentado por rotas separadas: uma do quadro principal e outra do quadro de emergência, subindo pela face de ré das acomodações. Assim, nem a perda de uma praça nem a transferência para o gerador de emergência apaga o DP.</p><p><b>REFERÊNCIA TÍPICA:</b> UPS redundante por grupo em DP3. <b>HIPÓTESE DE PROJETO:</b> unidades em x=84,9/z=-6,0,6 (deslocadas do mastro da ponte em x=84) na ponte e rotas de cabo desenhadas. <b>PENDENTE DE VALIDAÇÃO:</b> potência, autonomia das baterias e seletividade.</p>',
    material: 'UPS online dupla conversão, baterias seladas, cabos retardantes de chama',
    dimensions: '3 unidades ~1,2 × 2,4 × 2,5 m (hipótese) · autonomia pendente',
    standard: 'IMO MSC/Circ.645 · IEC 60092 · DNV DYNPOS-AUTRO (referência)',
  });

  // giroscópios (rumo) redundantes dentro das acomodações
  const gyros = new THREE.Group();
  for (const [i, z] of [-8, 0, 8].entries()) {
    const key = ['A', 'B', 'C'][i];
    gyros.add(box(1.3, 1.1, 1.3, M.steelDark, 72, 25.6, z));                     // pedestal
    gyros.add(sphere(.62, M.white, 72, 26.75, z));                               // esfera do girocompasso
    gyros.add(cyl(.68, .68, .22, groupMat[key], 72, 26.15, z, 18));              // anel do grupo
  }
  add(gyros, {
    id: 'dp-gyrocompasses', system: 'dp', name: 'Giroscópios de rumo (3×)',
    brief: 'Três girocompassos independentes dão o rumo ao DP; a votação descarta o que divergir.',
    detail: '<p>Sem rumo confiável o DP não sabe para onde empurrar. Três giros em grupos separados alimentam os computadores A/B/C, junto com o MRU já modelado no centro de movimento.</p><p><b>REFERÊNCIA TÍPICA:</b> giros triplos em DP3. <b>HIPÓTESE DE PROJETO:</b> posição em x=72/z=-8,0,8 dentro das acomodações. <b>PENDENTE DE VALIDAÇÃO:</b> tipo (mecânico/fibra óptica) e precisão.</p>',
    material: 'Girocompasso marinho em pedestal amortecido',
    dimensions: '3 unidades ~Ø1,3 m (hipótese)',
    standard: 'IMO MSC/Circ.645 · DNV DYNPOS-AUTRO (referência)',
  });

  // taut-wire: guincho interno + fio tensionado até peso no fundo
  const taut = new THREE.Group();
  taut.add(box(3.2, 2.2, 2.6, M.steelDark, 30.2, -8.6, -14));                      // guincho/sensor de ângulo
  const drum = cyl(.85, .85, 1.7, M.yellow, 30.2, -7.2, -14, 18); drum.rotation.x = Math.PI / 2; taut.add(drum);
  taut.add(cyl(.55, .75, 2.4, M.steelDark, 30.2, -12.4, -14, 12));                 // tubo-guia no fundo do casco
  taut.add(pipeBetween([30.2, -13.4, -14], [31, -170, -17], .05, M.pipe, 6));      // fio tensionado
  taut.add(cyl(1.3, 1.7, 3, M.orange, 31, -173, -17, 12));                       // peso/âncora no fundo
  add(taut, {
    id: 'dp-taut-wire', system: 'dp', name: 'Referência taut-wire',
    brief: 'Fio tensionado até um peso no fundo mede ângulos e distância — peça didática: inoperante como referência em ~3.600 m (limite típico ~300–400 m).',
    detail: '<p>O guincho mantém o fio esticado e os sensores de ângulo no tubo-guia dizem quanto o navio se deslocou do peso no fundo. É uma referência de princípio diferente do DGPS e da acústica — diversidade é o que protege o DP3.</p><p><b>REFERÊNCIA TÍPICA:</b> taut-wire como referência DP. <b>HIPÓTESE DE PROJETO:</b> guincho em x=30,2/z=-14 (fora do moonpool x=-5..21 e da antepara x=28) e peso em x=31/z=-17. <b>Correção (pesquisa Gemini, docs/research/gemini-dp3-v55.txt):</b> taut-wire industrial tem limite típico de ~300–400 m; em ~3.600 m a deflexão por corrente e a fadiga inviabilizam uso como referência primária/secundária — aqui é peça auxiliar/didática de diversidade de princípio, e as referências que mandam são DGPS + acústica.</p>',
    material: 'Guincho com sensor de ângulo, fio de aço, peso de concreto/aço',
    dimensions: 'Guincho ~3,2 × 2,6 m · fio até o fundo (hipótese)',
    standard: 'IMO MSC/Circ.645 · IMCA M103 (referência)',
  });
  g.add(label('Taut-wire', [30.2, -20, -14], '#ff2fd6', .8));

  // referência a laser (tipo Fanbeam) na asa da ponte -> refletor no PSV
  const laser = new THREE.Group();
  laser.add(cyl(.3, .38, 1.1, M.steelDark, 92, 46.9, 20.3, 12));                 // pedestal na asa da ponte
  laser.add(box(.85, .7, .85, M.white, 92, 47.8, 20.3));                        // cabeça do sensor
  laser.add(sphere(.3, screenMat, 91.6, 47.8, 20.55));                           // janela óptica
  const reflector = new THREE.Group();                                           // acompanha a arfagem do PSV
  reflector.add(cyl(.09, .09, 2.6, M.steel, -22, 21.9, 78, 8));                  // mastro do refletor no PSV
  for (let i = 0; i < 3; i++) reflector.add(sphere(.34, M.yellow, -22, 22.6 + i * .55, 78));
  reflector.traverse((o) => { o.userData.noBatch = true; });                      // animado: fora do batching
  laser.add(reflector);
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xff2fd6, transparent: true, opacity: .3, depthWrite: false });
  const beam = pipeBetween([91.6, 47.8, 20.55], [-22, 23.1, 78], .045, beamMat, 6); // feixe (didático, só raio-X)
  beam.userData.noBatch = true;
  laser.add(beam);
  const beamA = new THREE.Vector3(91.6, 47.8, 20.55), beamB = new THREE.Vector3(), beamDir = new THREE.Vector3();
  registry.animated.push((t, dt, app) => {                                       // mesma arfagem do PSV (ship.js)
    const dy = Math.sin(t * .62 + 2) * .5;
    reflector.position.y = dy;
    beamB.set(-22, 23.1 + dy, 78);
    beamDir.subVectors(beamB, beamA);
    beam.position.copy(beamA).add(beamB).multiplyScalar(.5);
    beam.scale.y = beamDir.length();
    beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), beamDir.normalize());
    beam.visible = !app || (app.mode === 'xray' && app.activeSystems.has('dp')); // laser real é invisível: feixe só no raio-X DP
  });
  add(laser, {
    id: 'dp-laser-reference', system: 'dp', name: 'Referência a laser (Fanbeam)',
    brief: 'Sensor a laser na asa da ponte mede distância e rumo até refletores no PSV ao lado: referência relativa para operações lado a lado.',
    detail: '<p>Quando um PSV está ao lado transferindo carga, o DP pode usar a posição relativa ao refletor da embarcação de apoio, além das referências absolutas. O feixe desenhado é didático, aparece só no raio-X do DP e acompanha a arfagem do PSV (laser real é invisível).</p><p><b>REFERÊNCIA TÍPICA:</b> sistemas laser tipo Fanbeam em DP. <b>HIPÓTESE DE PROJETO:</b> cabeça em x=92/z=20,3 na asa da ponte e refletores no PSV em x=-22/z=78. <b>PENDENTE DE VALIDAÇÃO:</b> alcance, precisão e alvo real de operação.</p>',
    material: 'Sensor laser rotativo, refletores prismáticos',
    dimensions: 'Cabeça ~0,85 m · refletores no PSV (hipótese)',
    standard: 'IMO MSC/Circ.645 · IMCA M103 (referência)',
  });

  // sensor de corrente (ADCP) + perfil de corrente submerso
  const current = new THREE.Group();
  current.add(cyl(.8, 1, 1.5, M.steelDark, 52, -12.7, 14, 14));                  // transdutor ADCP no fundo do casco
  const arrowMat = new THREE.MeshBasicMaterial({ color: 0x33ccff, transparent: true, opacity: .55, depthWrite: false });
  const profile = [[-25, 13, .1], [-50, 10, -.25], [-80, 7, .35], [-115, 5, -.15], [-150, 3.5, .2]];
  for (const [depth, len, tilt] of profile) {
    const a = [52, depth, 36], b = [52 + len * Math.cos(tilt), depth + len * Math.sin(tilt) * .4, 36 + len * Math.sin(tilt)];
    current.add(pipeBetween(a, b, .22, arrowMat, 8));
    const head = new THREE.Mesh(new THREE.ConeGeometry(.85, 2.6, 12), arrowMat);
    head.position.set(...b); head.rotation.z = -Math.PI / 2 + tilt * .4; current.add(head);
  }
  add(current, {
    id: 'dp-current-sensor', system: 'dp', name: 'Sensor de corrente (ADCP)',
    brief: 'ADCP no fundo do casco mede o perfil de corrente por profundidade; as setas mostram a força que o DP precisa vencer.',
    detail: '<p>A corrente muda com a profundidade e empurra casco e riser de formas diferentes. O perfil medido alimenta o modelo do DP e a análise de janela operacional.</p><p><b>REFERÊNCIA TÍPICA:</b> ADCP de casco em drillships DP. <b>HIPÓTESE DE PROJETO:</b> transdutor em x=52/z=14 e setas didáticas em z=36, profundidades -25..-150 m. <b>PENDENTE DE VALIDAÇÃO:</b> frequência, alcance e perfil real da locação.</p>',
    material: 'Transdutor acústico Doppler',
    dimensions: 'Transdutor ~Ø1,6 m · perfil até ~150 m no modelo (hipótese)',
    standard: 'IMO MSC/Circ.645 (sensores ambientais, referência)',
  });
  g.add(label('Perfil de corrente', [58, -18, 36], '#33ccff', .8));

  // grupos de redundância A/B/C + cenário de falha (perder o grupo C)
  const groups = new THREE.Group();
  const groupOfX = { '88': 'A', '0': 'B', '-88': 'C' };
  for (const x of [-88, 0, 88]) for (const s of [-1, 1]) {
    const ringM = new THREE.Mesh(new THREE.TorusGeometry(5.6, .3, 10, 40), groupMat[groupOfX[String(x)]]);
    ringM.rotation.x = Math.PI / 2; ringM.position.set(x, -19.8, s * 13); groups.add(ringM);
  }
  for (const [x, z] of genPos) {                                                 // faixa do grupo em cada gerador
    const key = x > 63 ? 'A' : x > 46 ? 'B' : 'C';
    groups.add(box(11.2, .5, 4.8, groupMat[key], x, 6.35, z));
  }
  registry.animated.push((t) => {                                                // grupo C "falhando": pulsa e apaga
    groupMat.C.opacity = .35 + Math.abs(Math.sin(t * 1.1)) * .65;
    groupMat.C.emissiveIntensity = .15 + Math.abs(Math.sin(t * 1.1)) * .5;
  });
  add(groups, {
    id: 'dp-redundancy-groups', system: 'dp', name: 'Grupos de redundância DP3 (A/B/C)',
    brief: 'Anéis coloridos agrupam propulsores e geradores: A proa, B meio, C popa. O grupo C pulsa simulando a pior falha simples.',
    detail: '<p>Em DP3, nenhuma falha simples — nem incêndio ou alagamento de uma praça — pode tirar o navio de posição. Se o grupo C (popa, pulsando no modelo) cair, os grupos A e B redistribuem o empuxo e mantêm o footprint, com alarme e possível suspensão da perfuração.</p><p><b>REFERÊNCIA TÍPICA:</b> redundância tripla com separação física em DP3. <b>HIPÓTESE DE PROJETO:</b> agrupamento por pares de propulsores x=88/0/-88 e geradores x=72/55/38; a divisão real segue quadros e praças. <b>PENDENTE DE VALIDAÇÃO:</b> estudo de pior falha simples (WCF) e capacidade pós-falha.</p>',
    material: '— (visualização dos grupos)',
    dimensions: '3 grupos · 2 propulsores + 2 geradores por grupo (hipótese)',
    standard: 'IMO MSC/Circ.645 · DNV DYNPOS-AUTRO (DP3)',
  });
  g.add(label('Grupo C — falha simulada', [-88, -27, 13], '#7cfc00', .85));

  // fluxos de sinal e alimentação do DP (toda linha desenhada tem fluxo)
  flow([[57.2, 23.6, 12], [59.5, 24, 6], [60.4, 43.2, 6], [84.9, 43.2, 6]], 'dp', 1);          // quadro emergência -> UPS
  flow([[55, 7, 15], [57, 12, 8], [59.6, 30, 4.8], [83.8, 42.6, 4.8]], 'dp', 1);                // quadro principal -> UPS
  flow([[84.9, 45.05, 6], [84.9, 45.05, -6]], 'dp', .8);                                       // bandeja emergência -> UPS A/B/C
  flow([[83.8, 42.6, 4.8], [83.8, 45.35, 4.8], [85.15, 45.35, 4.8], [85.15, 45.35, -6]], 'dp', .8); // bandeja principal -> UPS A/B/C
  for (const z of [-6, 0, 6]) {
    flow([[84.9, 45.05, z], [84.9, 44.7, z]], 'dp', .8);                                       // descida emergência
    flow([[85.15, 45.35, z], [85.15, 44.7, z]], 'dp', .8);                                     // descida principal
  }
  for (const [i, z] of [-6, 0, 6].entries()) {
    const cabZ = z === 0 ? 0 : Math.sign(z) * 10;
    flow([[85.5, 44.5, z], [86, 44.5, cabZ], [85.9, 44.2, cabZ]], 'dp', .8);                   // UPS -> computador (armários z=0/±10)
  }
  for (const z of [-8, 0, 8])
    flow([[86.4, 45.65, z * 1.25], [88.7, 45.65, z], [91.2, 44.6, z]], 'dp', .8);                 // bandeja -> console
  flow([[94, 47.6, 6], [90, 45.9, 4], [86.4, 44.9, 0]], 'dp', .7);                             // DGPS -> computador B
  flow([[72, 26.75, 0], [79, 33, 0], [85.8, 43.8, 0]], 'dp', .7);                               // giro B -> computador B
  flow([[30.2, -7.2, -14], [45, 12, -8], [60.4, 34, -4], [85.8, 43.5, -10]], 'dp', .6);            // taut-wire -> computador A
  flow([[52, -12.7, 14], [58, 8, 8], [70, 34, 6], [85.8, 43.5, 10]], 'dp', .6);                  // ADCP -> computador C
  flow([[91.6, 47.8, 20.55], [-22, 23.1, 78]], 'dp', 1.4);                                      // feixe laser -> refletor
  flow([[31, -170, -17], [30.2, -13.4, -14]], 'dp', .5);                                          // fio taut-wire (sinal)
  for (const [depth, len, tilt] of profile)
    flow([[52, depth, 36], [52 + len * Math.cos(tilt), depth + len * Math.sin(tilt) * .4, 36 + len * Math.sin(tilt)]], 'dp', .9); // corrente
  for (const s of [-1, 1])
    flow([[86.4, 44, s * 10], [68, 28, s * 10], [40, 9, s * 14], [20, 4.5, s * 14]], 'dp', 1.1);   // comando DP -> VFDs

  // ---------- overlay de falha DP3 na energia (issue #3) ----------
  // Mesmo cenário de dp-detail.js (dp3-failure-scenario), visto pelo
  // sistema Energia: marcador sobre a praça perdida sincronizado pela
  // mesma fase de 6 s de t. Volumes ligeiramente maiores que os de
  // dp-detail.js para não haver z-fighting se DP e Energia estiverem
  // ativos ao mesmo tempo. Praças reais: geradores x=38/55/72, z=±10,5.
  const failureOverlay = new THREE.Group(); failureOverlay.userData.noBatchSubtree = true;
  const lostMatP = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, emissive: 0xef4444, emissiveIntensity: .55, transparent: true, opacity: .32, depthWrite: false });
  const keptMatP = new THREE.MeshStandardMaterial({ color: 0x14532d, emissive: 0x22c55e, emissiveIntensity: .45, transparent: true, opacity: .28, depthWrite: false });
  const overlayVolumes = [-1, 1].map((s) => {
    const v = box(53, 7.6, 11.6, keptMatP, 55, 4.5, s * 10.5);
    v.castShadow = false; v.receiveShadow = false; failureOverlay.add(v); return v;
  });
  const overlayBanner = box(52, 2, 1, new THREE.MeshStandardMaterial({ color: 0x111827, emissive: 0xef4444, emissiveIntensity: .4, transparent: true, opacity: .88 }), 55, 12.6, 0);
  overlayBanner.castShadow = false; overlayBanner.receiveShadow = false; failureOverlay.add(overlayBanner);
  add(failureOverlay, {
    id: 'dp3-power-failure-overlay', system: 'power', name: 'Falha DP3 — praça perdida (energia)',
    brief: 'Praça de máquinas perdida em vermelho; a remanescente (verde) mantém geração 11 kV e posição. Lados alternam a cada 6 s.',
    detail: '<p>Na perda de uma praça por incêndio ou alagamento, os geradores e o quadro do bordo sadio assumem as cargas essenciais e os propulsores, e o DP redistribui o empuxo dentro do footprint. A separação física A-60 e as rotas de cabos por bordo impedem que a falha se propague.</p><p><b>DOCUMENTADO:</b> redundância física após pior falha simples é exigência DP3. <b>HIPÓTESE VISUAL:</b> volumes translúcidos e alternância de 6 s são didáticos, sincronizados com o cenário no sistema DP.</p>',
    material: '— (visualização sobre as praças reais)',
    dimensions: 'Volumes 53 × 7,6 × 11,6 m sobre geradores x=38..72, z=±10,5',
    standard: 'IMO MSC.1/Circ.1580 · DNV DYNPOS-AUTRO (DP3) · SOLAS II-2 (A-60)',
  });
  const overlayLabel = label('Praça perdida (DP3)', [55, 16.2, 0], '#ff3355', .85);
  g.add(overlayLabel);
  const overlayMeshes = [];
  failureOverlay.traverse((o) => { if (o.isMesh) overlayMeshes.push(o); });
  failureOverlay.visible = false; overlayLabel.visible = false;
  registry.animated.push((t, _dt, app) => {
    const show = Boolean(app && app.mode === 'xray' && app.activeSystems?.has('power'));
    failureOverlay.visible = show;
    overlayLabel.visible = show && Boolean(app?.labels);
    if (!show) return;
    for (const m of overlayMeshes) if (m.userData.origMaterial) m.material = m.userData.origMaterial;
    const lostSide = Math.floor(t / 6) % 2;                                     // mesma fase de dp-detail.js
    overlayVolumes[0].material = lostSide === 0 ? lostMatP : keptMatP;
    overlayVolumes[1].material = lostSide === 1 ? lostMatP : keptMatP;
    overlayBanner.material.emissiveIntensity = .35 + Math.abs(Math.sin(t * 2.2)) * .45;
  });

  return g;
}
