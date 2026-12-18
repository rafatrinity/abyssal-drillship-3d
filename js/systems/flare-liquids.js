// Módulo escrito pelo ChatGPT, avaliado pelo Gemini (aprovado com correções)
// e integrado/arbitrado pelo Muse — ver docs/metodo-multi-ia.md
import * as THREE from 'three';
import {
  M,
  box,
  cyl,
  sphere,
  pipeBetween,
  tubePath,
  valve,
  label,
} from '../builders.js?v=5.17.0';
import { registerPart, registry } from '../catalog.js?v=5.17.0';
import { DECK_Y } from '../ship.js?v=5.17.0';

// =====================================================================
// FLARE V2 — SISTEMA INDEPENDENTE DE QUEIMA DE LÍQUIDOS
//
// Arquitetura:
// Separador trifásico
//   -> Tanque pulmão de óleo
//   -> Bombas de alimentação 1+1
//   -> Filtros duplex
//   -> Header de alimentação de óleo
//   -> Linhas independentes nos dois booms
//   -> Queimadores de líquidos / atomizadores
//
// Os queimadores de líquidos são independentes dos queimadores de gás.
// As linhas existentes de gás, pilotos e cortina d'água são preservadas.
//
// Classificação:
// - Equipamentos e princípios: referências industriais documentadas.
// - Dimensões e posicionamentos: hipóteses de modelagem do NS Abissal.
// - Geometria: representação visual, não desenho de fabricação.
//
// =====================================================================

const Y = DECK_Y;

const state = {
  flames: [],
  pumps: [],
};

function meta(id, name, brief, detail, material, dimensions, standard) {
  return {
    id,
    system: 'flare',
    name,
    brief,
    detail,
    material,
    dimensions,
    standard: standard || 'API 521 / API 537 · ASME VIII',
  };
}

function addPart(parent, object, metadata) {
  parent.add(object);
  if (metadata) registerPart(object, metadata);
  return object;
}

function makePipe(points, radius, material, segments = 64) {
  return tubePath(points, radius, material, segments);
}

function makeValve(parent, position, radius = 0.3, material = M.pipeRed) {
  const v = valve(radius, material);
  v.position.set(position[0], position[1], position[2]);
  parent.add(v);
  return v;
}

function makeMotor(parent, x, y, z, scale = 1) {
  const motor = new THREE.Group();

  motor.add(
    cyl(
      0.48 * scale,
      0.48 * scale,
      1.5 * scale,
      M.steelDark,
      0,
      0,
      0,
      16
    )
  );

  motor.add(
    box(
      1.6 * scale,
      0.9 * scale,
      1.1 * scale,
      M.steelDark,
      0,
      0,
      0
    )
  );

  motor.add(
    cyl(
      0.13 * scale,
      0.13 * scale,
      0.5 * scale,
      M.steel,
      0.95 * scale,
      0,
      0,
      10
    )
  );

  motor.add(
    box(
      0.65 * scale,
      0.18 * scale,
      0.55 * scale,
      M.steel,
      0,
      0.5 * scale,
      0
    )
  );

  motor.position.set(x, y, z);
  parent.add(motor);

  return motor;
}

export function buildFlareLiquids(scene) {
  const root = new THREE.Group();
  root.name = 'flare-liquids-v2';
  scene.add(root);

  // ================================================================
  // 1. TANQUE PULMÃO DE ÓLEO
  //
  // Posição: popa da área de teste, fora da região ocupada pelo
  // separador, choke manifold e tanque de drenos.
  //
  // Centro aproximado: (-58, DECK_Y + 1.7, 9)
  // Dimensões visuais: 4.8 x 2.1 x 2.0 m
  // ================================================================

  const tank = new THREE.Group();
  tank.name = 'liquid-burner-day-tank';

  const tankX = -58;
  const tankZ = 9;
  const tankY = Y + 1.7;

  // Berço metálico.
  tank.add(
    box(
      5.8,
      0.35,
      2.8,
      M.steelDark,
      0,
      -1.35,
      0
    )
  );

  // Apoios.
  for (const x of [-1.7, 1.7]) {
    tank.add(
      box(
        0.45,
        0.9,
        2.0,
        M.steelDark,
        x,
        -0.75,
        0
      )
    );
  }

  // Corpo cilíndrico horizontal.
  const tankBody = cyl(
    1.0,
    1.0,
    4.6,
    M.white,
    0,
    0,
    0,
    28
  );

  tankBody.rotation.z = Math.PI / 2;
  tank.add(tankBody);

  // Tampos arredondados.
  for (const s of [-1, 1]) {
    const cap = sphere(0.99, M.white, s * 2.3, 0, 0);
    cap.scale.set(0.42, 1, 1);
    tank.add(cap);
  }

  // Anel de reforço.
  for (const x of [-1.6, 1.6]) {
    const ring = cyl(
      1.035,
      1.035,
      0.13,
      M.steelDark,
      x,
      0,
      0,
      24
    );

    ring.rotation.z = Math.PI / 2;
    tank.add(ring);
  }

  // Bocal superior de enchimento.
  tank.add(
    cyl(
      0.19,
      0.19,
      0.65,
      M.pipe,
      -1.1,
      1.12,
      0,
      12
    )
  );

  // Bocal superior de ventilação.
  tank.add(
    cyl(
      0.12,
      0.12,
      0.9,
      M.steelDark,
      1.25,
      1.2,
      0,
      12
    )
  );

  tank.add(
    pipeBetween(
      [1.25, 1.65, 0],
      [1.25, 1.95, 0],
      0.15,
      M.steelDark
    )
  );

  // Indicador visual de nível.
  tank.add(
    pipeBetween(
      [-0.7, -0.65, 1.02],
      [-0.7, 0.65, 1.02],
      0.075,
      M.blue
    )
  );

  tank.add(
    box(
      0.3,
      0.3,
      0.2,
      M.steelDark,
      -0.7,
      0.75,
      1.04
    )
  );

  // Boca de saída inferior.
  tank.add(
    cyl(
      0.18,
      0.18,
      0.85,
      M.pipeRed,
      2.0,
      -0.85,
      0,
      12
    )
  );

  tank.position.set(tankX, tankY, tankZ);

  addPart(
    root,
    tank,
    meta(
      'flare-liquid-tank',
      'Tanque pulmão de óleo — Liquid Burner Day Tank',
      'Tanque de armazenamento intermediário que desacopla a descarga do separador trifásico da alimentação do queimador de líquidos.',
      '<p>Recebe a fase oleosa separada durante o teste de formação. Armazena temporariamente o líquido e alimenta o skid de bombeamento do queimador independente.</p><p>Possui bocais de entrada e saída, ventilação, indicador visual de nível e conexões para instrumentação.</p><p><b>Classificação:</b> configuração e dimensões são hipóteses de modelagem. A geometria não representa um vaso dimensionado para fabricação.</p>',
      'Aço carbono com revestimento compatível com hidrocarbonetos',
      'Envelope visual aproximado: 5,8 × 2,7 × 2,8 m · volume representativo 5–15 m³',
      'ASME VIII · API 650/653 conforme classificação e projeto definitivo'
    )
  );

  root.add(
    label(
      'LIQUID BURNER TANK',
      [tankX, Y + 3.6, tankZ],
      '#ff5555',
      0.75
    )
  );

  // ================================================================
  // 2. SKID DE BOMBAS — CONFIGURAÇÃO 1+1
  //
  // Duas bombas paralelas:
  // - Pump A: operacional.
  // - Pump B: reserva.
  //
  // ================================================================

  const pumpSkid = new THREE.Group();
  pumpSkid.name = 'liquid-burner-pump-skid';

  const pumpSkidX = -49;
  const pumpSkidZ = 9;
  const pumpSkidY = Y + 0.45;

  pumpSkid.add(
    box(
      7.0,
      0.45,
      4.2,
      M.steelDark,
      0,
      0,
      0
    )
  );

  pumpSkid.add(
    box(
      6.7,
      0.15,
      3.9,
      M.steel,
      0,
      0.3,
      0
    )
  );

  const pumps = [];

  for (const [index, z] of [[0, -1.15], [1, 1.15]]) {
    const pump = new THREE.Group();

    // Corpo hidráulico.
    pump.add(
      sphere(
        0.55,
        M.steel,
        -0.85,
        0.75,
        0
      )
    );

    pump.add(
      cyl(
        0.42,
        0.42,
        0.95,
        M.steel,
        -0.85,
        0.75,
        0,
        18
      )
    );

    // Boca de sucção.
    pump.add(
      pipeBetween(
        [-1.55, 0.75, 0],
        [-1.05, 0.75, 0],
        0.23,
        M.pipeRed
      )
    );

    // Boca de descarga.
    pump.add(
      pipeBetween(
        [-0.35, 0.75, 0],
        [0.1, 0.75, 0],
        0.20,
        M.pipeRed
      )
    );

    // Motor elétrico.
    makeMotor(
      pump,
      0.95,
      0.85,
      0,
      0.85
    );

    // Acoplamento.
    pump.add(
      cyl(
        0.2,
        0.2,
        0.35,
        M.yellow,
        0.05,
        0.75,
        0,
        12
      )
    );

    // Suportes.
    pump.add(
      box(
        2.9,
        0.35,
        1.65,
        M.steelDark,
        0,
        0.45,
        0
      )
    );

    pump.position.set(0, 0, z);

    pumpSkid.add(pump);
    pumps.push(pump);
    state.pumps.push(pump);

    registerPart(
      pump,
      meta(
        `flare-liquid-pump-${index === 0 ? 'a' : 'b'}`,
        `Bomba de alimentação de óleo ${index === 0 ? 'A' : 'B'}`,
        index === 0
          ? 'Bomba principal de alimentação do queimador de líquidos.'
          : 'Bomba reserva instalada em paralelo com a bomba operacional.',
        `<p>Bomba de alimentação do sistema de queima de líquidos. Possui acionamento elétrico, conexões de sucção e descarga e acoplamento mecânico.</p><p>Configuração visual 1+1: uma unidade operacional e outra reserva. O modelo não representa capacidade hidráulica ou pressão operacional calculada.</p>`,
        'Corpo metálico de processo, motor elétrico industrial e acoplamento protegido',
        'Envelope visual aproximado: 2,9 × 1,7 × 1,65 m',
        'API 610 como referência de construção, conforme seleção real'
      )
    );
  }

  // Coletores de sucção e descarga.
  pumpSkid.add(
    pipeBetween(
      [-2.1, 0.75, -1.15],
      [-2.1, 0.75, 1.15],
      0.22,
      M.pipeRed
    )
  );

  pumpSkid.add(
    pipeBetween(
      [0.1, 0.75, -1.15],
      [0.1, 0.75, 1.15],
      0.22,
      M.pipeRed
    )
  );

  // Válvulas de isolamento individuais.
  for (const z of [-1.15, 1.15]) {
    makeValve(
      pumpSkid,
      [-2.1, 0.75, z],
      0.22,
      M.pipeRed
    );

    makeValve(
      pumpSkid,
      [0.1, 0.75, z],
      0.22,
      M.pipeRed
    );
  }

  // Instrumentação local simplificada.
  pumpSkid.add(
    cyl(
      0.16,
      0.16,
      0.35,
      M.white,
      2.5,
      1.1,
      -1.15,
      12
    )
  );

  pumpSkid.add(
    cyl(
      0.16,
      0.16,
      0.35,
      M.white,
      2.5,
      1.1,
      1.15,
      12
    )
  );

  pumpSkid.position.set(pumpSkidX, pumpSkidY, pumpSkidZ);

  addPart(
    root,
    pumpSkid,
    meta(
      'flare-liquid-pump-skid',
      'Skid de bombeamento de óleo — 1+1',
      'Conjunto de duas bombas paralelas com motores elétricos, coletores de sucção e descarga e válvulas de isolamento.',
      '<p>O skid recebe óleo do tanque pulmão e alimenta o sistema de distribuição dos queimadores de líquidos.</p><p>As bombas são representadas em configuração 1+1. A unidade reserva permanece disponível para substituição da operacional.</p><p>O arranjo não implementa lógica operacional ou dimensionamento hidráulico.</p>',
      'Aço carbono, aço inoxidável e motores elétricos industriais',
      'Skid aproximado: 7 × 1,7 × 4,2 m · 2 bombas',
      'API 610 como referência de equipamento'
    )
  );

  root.add(
    label(
      'LIQUID PUMPS 1+1',
      [pumpSkidX, Y + 3.2, pumpSkidZ],
      '#ff5555',
      0.72
    )
  );

  // ================================================================
  // 3. FILTROS DUPLEX
  //
  // Dois corpos verticais com válvulas de isolamento.
  // Representação visual de filtros comutáveis.
  // ================================================================

  const filters = new THREE.Group();
  filters.name = 'liquid-burner-duplex-filters';

  const filterX = -45;
  const filterZ = 9;
  const filterY = Y + 1.5;

  filters.add(
    box(
      4.5,
      0.35,
      3.4,
      M.steelDark,
      0,
      -1.25,
      0
    )
  );

  for (const z of [-0.85, 0.85]) {
    // Corpo do filtro.
    filters.add(
      cyl(
        0.48,
        0.48,
        2.0,
        M.steel,
        0,
        0,
        z,
        20
      )
    );

    // Tampa superior.
    filters.add(
      sphere(
        0.48,
        M.steelDark,
        0,
        1.0,
        z
      )
    );

    // Tampa inferior.
    filters.add(
      sphere(
        0.48,
        M.steelDark,
        0,
        -1.0,
        z
      )
    );

    // Flanges visuais.
    filters.add(
      cyl(
        0.58,
        0.58,
        0.13,
        M.steelDark,
        0,
        0.65,
        z,
        20
      )
    );

    filters.add(
      cyl(
        0.58,
        0.58,
        0.13,
        M.steelDark,
        0,
        -0.65,
        z,
        20
      )
    );

    // Conexões superiores.
    filters.add(
      pipeBetween(
        [0, 1.15, z],
        [0, 1.55, z],
        0.16,
        M.pipeRed
      )
    );

    // Conexões inferiores.
    filters.add(
      pipeBetween(
        [0, -1.15, z],
        [0, -1.55, z],
        0.16,
        M.pipeRed
      )
    );

    // Indicador diferencial.
    filters.add(
      cyl(
        0.13,
        0.13,
        0.25,
        M.yellow,
        0.55,
        0.45,
        z,
        12
      )
    );

    makeValve(
      filters,
      [0, 1.55, z],
      0.18,
      M.pipeRed
    );

    makeValve(
      filters,
      [0, -1.55, z],
      0.18,
      M.pipeRed
    );
  }

  // Coletor comum.
  filters.add(
    pipeBetween(
      [0, 1.55, -0.85],
      [0, 1.55, 0.85],
      0.16,
      M.pipeRed
    )
  );

  filters.add(
    pipeBetween(
      [0, -1.55, -0.85],
      [0, -1.55, 0.85],
      0.16,
      M.pipeRed
    )
  );

  filters.position.set(filterX, filterY, filterZ);

  addPart(
    root,
    filters,
    meta(
      'flare-liquid-duplex-filter',
      'Filtros duplex da alimentação de óleo',
      'Dois filtros comutáveis que retêm partículas sólidas antes da alimentação dos queimadores de líquidos.',
      '<p>O conjunto possui dois corpos de filtragem com válvulas de isolamento e indicadores visuais de diferencial de pressão.</p><p>A configuração duplex permite representar manutenção de um elemento enquanto o outro permanece disponível, conforme a filosofia operacional do pacote.</p>',
      'Corpos metálicos de aço carbono ou inoxidável, elementos filtrantes substituíveis',
      'Dois corpos verticais de aproximadamente Ø 0,96 × 2 m',
      'Prática industrial de filtragem de hidrocarbonetos'
    )
  );

  root.add(
    label(
      'DUPLEX FILTERS',
      [filterX, Y + 3.5, filterZ],
      '#ff5555',
      0.7
    )
  );

  // ================================================================
  // 4. LINHA DE ENTRADA DO SEPARADOR AO TANQUE PULMÃO
  //
  // A saída de óleo existente do separador está aproximadamente em:
  // (-30.4, DECK_Y + 0.8, 15.8)
  //
  // A rota contorna a área ocupada pelos equipamentos existentes.
  // ================================================================

  const separatorOilOutlet = [
    -30.4,
    Y + 0.8,
    15.8,
  ];

  const tankInlet = [
    tankX - 1.0,
    tankY,
    tankZ,
  ];

  const separatorToTankPoints = [
    separatorOilOutlet,
    [-34, Y + 0.8, 19.2],
    [-42, Y + 0.8, 19.2],
    [-48, Y + 0.8, 16.0],
    [-53, Y + 0.8, 12.0],
    tankInlet,
  ];

  const separatorToTank = makePipe(
    separatorToTankPoints,
    0.18,
    M.pipeRed,
    80
  );

  addPart(
    root,
    separatorToTank,
    meta(
      'flare-liquid-separator-transfer',
      'Linha de transferência de óleo do separador',
      'Transporta a fase oleosa da saída do separador trifásico até o tanque pulmão do queimador de líquidos.',
      '<p>Linha independente de hidrocarboneto líquido conectada ao bocal de óleo do separador de teste.</p><p>A rota segue pela região posterior da área de teste e alcança o tanque pulmão sem atravessar os equipamentos principais existentes.</p>',
      'Aço carbono para hidrocarbonetos líquidos',
      'Linha visual Ø aproximado 4–6 polegadas',
      'ASME B31.3'
    )
  );

  // Fluxo animado de óleo na linha de transferência.
  const transferCurve = new THREE.CatmullRomCurve3(
    separatorToTankPoints.map(
      (p) => new THREE.Vector3(p[0], p[1], p[2])
    ),
    false,
    'catmullrom',
    0.08
  );

  registry.flowPaths.push({
    curve: transferCurve,
    system: 'flare',
    speed: 0.32,
  });

  // ================================================================
  // 5. LINHA DE SUCÇÃO DO TANQUE PARA AS BOMBAS
  // ================================================================

  const suctionPoints = [
    [-55.7, tankY - 0.85, tankZ],
    [-53.5, Y + 0.75, tankZ],
    [-51.5, Y + 0.75, tankZ],
    [-49.5, Y + 0.75, tankZ],
  ];

  const suction = makePipe(
    suctionPoints,
    0.19,
    M.pipeRed,
    32
  );

  root.add(suction);

  makeValve(
    root,
    [-53.4, Y + 0.75, tankZ],
    0.24,
    M.pipeRed
  );

  // ================================================================
  // 6. DESCARGA DAS BOMBAS PARA OS FILTROS
  // ================================================================

  const pumpToFilterPoints = [
    [-48.0, Y + 1.2, 9],
    [-46.7, Y + 1.2, 9],
    [-45.5, Y + 1.2, 9],
    [-43.0, Y + 1.2, 9],
  ];

  root.add(
    makePipe(
      pumpToFilterPoints,
      0.17,
      M.pipeRed,
      32
    )
  );

  makeValve(
    root,
    [-45.8, Y + 1.2, 9],
    0.22,
    M.pipeRed
  );

  // ================================================================
  // 7. HEADER DE ALIMENTAÇÃO DE ÓLEO DOS BOOMS
  //
  // O header segue pelo limite posterior do convés, sem cruzar
  // a área principal do choke manifold e do separador.
  //
  // Ramificações independentes para bombordo e boreste.
  // ================================================================

  const oilHeader = new THREE.Group();
  oilHeader.name = 'liquid-burner-oil-header';

  const oilHeaderPoints = [
    [-43, Y + 1.4, 9],
    [-46, Y + 1.4, 13],
    [-46, Y + 1.4, 20.3],
    [-35, Y + 1.4, 20.3],
    [-20, Y + 1.4, 20.3],
    [-2, Y + 1.4, 20.3],
  ];

  oilHeader.add(
    makePipe(
      oilHeaderPoints,
      0.17,
      M.pipeRed,
      80
    )
  );

  // Suportes do header.
  for (const x of [-40, -30, -20, -10, -2]) {
    oilHeader.add(
      box(
        0.4,
        1.0,
        0.4,
        M.steelDark,
        x,
        0.5,
        20.3
      )
    );

    oilHeader.add(
      box(
        1.1,
        0.15,
        1.1,
        M.steelDark,
        x,
        0.1,
        20.3
      )
    );
  }

  // Válvula de isolamento principal.
  makeValve(
    oilHeader,
    [-2, Y + 1.4, 20.3],
    0.27,
    M.pipeRed
  );

  // Distribuidor de dois bordos.
  oilHeader.add(
    pipeBetween(
      [-2, Y + 1.4, 20.3],
      [-2, Y + 1.4, -20.3],
      0.19,
      M.pipeRed
    )
  );

  addPart(
    root,
    oilHeader,
    meta(
      'flare-liquid-oil-header',
      'Header de distribuição de óleo dos queimadores',
      'Coletor que distribui a alimentação de óleo filtrado para os queimadores independentes de bombordo e boreste.',
      '<p>O header recebe a descarga do skid de bombeamento após a filtragem e distribui o fluido para os dois booms.</p><p>Cada bordo possui ramal próprio, válvula de isolamento e linha de alimentação até o conjunto de atomização.</p><p>A distribuição é uma representação arquitetural e não uma especificação hidráulica.</p>',
      'Aço carbono para hidrocarbonetos líquidos',
      'Tubulação visual Ø aproximado 4 polegadas',
      'ASME B31.3'
    )
  );

  // Fluxo animado no header.
  const headerCurve = new THREE.CatmullRomCurve3(
    oilHeaderPoints.map(
      (p) => new THREE.Vector3(p[0], p[1], p[2])
    ),
    false,
    'catmullrom',
    0.08
  );

  registry.flowPaths.push({
    curve: headerCurve,
    system: 'flare',
    speed: 0.42,
  });

  // ================================================================
  // 8. QUEIMADORES DE LÍQUIDOS — DOIS BORDOS
  //
  // Posicionamento independente dos queimadores de gás.
  //
  // Referência espacial:
  // Bombordo: (-42, 38, -58)
  // Boreste:  (-42, 38,  58)
  //
  // Os bicos são posicionados lateralmente ao queimador de gás.
  // ================================================================

  const burnerPositions = [
    {
      side: 'boreste',
      sign: 1,
      tip: [-42, 35.5, 59.5],
      base: [-2, Y + 1.4, 20.3],
    },
    {
      side: 'bombordo',
      sign: -1,
      tip: [-42, 35.5, -59.5],
      base: [-2, Y + 1.4, -20.3],
    },
  ];

  for (const config of burnerPositions) {
    const side = config.side;
    const s = config.sign;

    // ------------------------------------------------------------
    // 8.1. Linha de óleo no boom
    // ------------------------------------------------------------

    const oilRoute = [
      config.base,
      [-10, 25.5, s * 32],
      [-23, 30.5, s * 43],
      [-34, 35.0, s * 52],
      [-42, 37.4, s * 56],
    ];

    const boomOilLine = makePipe(
      oilRoute,
      0.15,
      M.pipeRed,
      72
    );

    addPart(
      root,
      boomOilLine,
      meta(
        `flare-liquid-oil-line-${side}`,
        `Linha de alimentação de óleo — ${side}`,
        `Tubulação independente de hidrocarboneto líquido que alimenta o atomizador do queimador de líquidos de ${side}.`,
        '<p>Linha de alimentação dedicada, visualmente independente da tubulação amarela de gás existente no boom.</p><p>Possui rota própria ao longo da estrutura e termina no conjunto de atomização do queimador de líquidos.</p>',
        'Aço carbono ou inoxidável conforme temperatura e compatibilidade do fluido',
        'Tubulação visual Ø aproximado 3–4 polegadas',
        'ASME B31.3'
      )
    );

    // Fluxo de óleo ao longo do boom.
    const boomOilCurve = new THREE.CatmullRomCurve3(
      oilRoute.map(
        (p) => new THREE.Vector3(p[0], p[1], p[2])
      ),
      false,
      'catmullrom',
      0.08
    );

    registry.flowPaths.push({
      curve: boomOilCurve,
      system: 'flare',
      speed: 0.48,
    });

    // ------------------------------------------------------------
    // 8.2. Linha de meio atomizante
    //
    // Representação visual de utilidade independente.
    // Não representa uma fonte de ar/vapor dimensionada.
    // ------------------------------------------------------------

    const atomizingRoute = [
      [-2, Y + 1.8, s * 21.2],
      [-10, 25.8, s * 33],
      [-23, 31.0, s * 44],
      [-34, 35.5, s * 53],
      [-41.5, 37.9, s * 56.5],
    ];

    const atomizingLine = makePipe(
      atomizingRoute,
      0.085,
      M.blue,
      64
    );

    addPart(
      root,
      atomizingLine,
      meta(
        `flare-liquid-atomizing-line-${side}`,
        `Linha de meio atomizante — ${side}`,
        'Linha independente de utilidade para alimentação do sistema de atomização do líquido.',
        '<p>Representa a conexão de meio atomizante do queimador de líquidos. A fonte de ar ou vapor não faz parte deste módulo.</p>',
        'Tubulação de aço inoxidável',
        'Tubulação visual Ø aproximado 2 polegadas',
        'ASME B31.3'
      )
    );

    // ------------------------------------------------------------
    // 8.3. Conjunto de válvulas na ponta do boom
    // ------------------------------------------------------------

    const tipAssembly = new THREE.Group();
    tipAssembly.name = `liquid-burner-tip-${side}`;

    tipAssembly.position.set(
      config.tip[0],
      config.tip[1],
      config.tip[2]
    );

    // Suporte estrutural independente.
    tipAssembly.add(
      box(
        2.0,
        0.35,
        1.8,
        M.steelDark,
        0,
        -0.35,
        0
      )
    );

    // Suporte vertical.
    tipAssembly.add(
      pipeBetween(
        [0, -0.4, 0],
        [0, 0.7, 0],
        0.14,
        M.steel
      )
    );

    // Corpo do queimador de líquidos.
    const burnerBody = cyl(
      0.38,
      0.48,
      1.6,
      M.steel,
      1.0,
      0.8,
      0,
      20
    );

    burnerBody.rotation.z = Math.PI / 2;
    tipAssembly.add(burnerBody);

    // Cabeçote do atomizador.
    tipAssembly.add(
      cyl(
        0.48,
        0.38,
        0.65,
        M.steelDark,
        1.85,
        0.8,
        0,
        20
      )
    );

    // Bocal de óleo.
    tipAssembly.add(
      pipeBetween(
        [-0.1, 0.8, 0],
        [0.75, 0.8, 0],
        0.12,
        M.pipeRed
      )
    );

    // Bocal do meio atomizante.
    tipAssembly.add(
      pipeBetween(
        [0.05, 0.25, 0.38],
        [0.85, 0.65, 0.38],
        0.085,
        M.blue
      )
    );

    // Conjunto de atomização.
    tipAssembly.add(
      sphere(
        0.22,
        M.steel,
        2.18,
        0.8,
        0
      )
    );

    // Anel externo de proteção.
    const nozzleGuard = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.075, 10, 28),
      M.steelDark
    );

    nozzleGuard.position.set(2.2, 0.8, 0);
    nozzleGuard.rotation.y = Math.PI / 2;
    tipAssembly.add(nozzleGuard);

    // Pequenos bicos periféricos.
    for (let i = 0; i < 4; i++) {
      const angle = (i / 4) * Math.PI * 2;

      const nx = Math.cos(angle) * 0.48;
      const ny = Math.sin(angle) * 0.48;

      tipAssembly.add(
        cyl(
          0.075,
          0.09,
          0.35,
          M.steel,
          2.2,
          0.8 + ny,
          nx,
          10
        )
      );
    }

    // Válvula local de isolamento do líquido.
    const localValve = valve(0.18, M.pipeRed);
    localValve.position.set(0.2, -0.1, -0.45);
    tipAssembly.add(localValve);

    // Sensor visual de chama.
    tipAssembly.add(
      sphere(
        0.13,
        M.yellow,
        1.0,
        1.65,
        -0.55
      )
    );

    // Painel local de identificação.
    tipAssembly.add(
      box(
        0.55,
        0.7,
        0.25,
        M.yellow,
        -0.55,
        0.15,
        0
      )
    );

    // Chama visual independente.
    const flameMaterial = new THREE.MeshBasicMaterial({
      color: 0xff7a18,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.52, 3.2, 12, 1, true),
      flameMaterial
    );

    flame.userData.noBatch = true;
    flame.position.set(3.1, 1.2, 0);
    flame.rotation.z = -Math.PI / 2;
    flame.scale.set(1, 1, 1);
    tipAssembly.add(flame);

    // Núcleo luminoso da chama.
    const flameCore = new THREE.Mesh(
      new THREE.ConeGeometry(0.19, 1.6, 10, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffd166,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );

    flameCore.userData.noBatch = true;
    flameCore.position.set(2.8, 1.2, 0);
    flameCore.rotation.z = -Math.PI / 2;
    tipAssembly.add(flameCore);

    state.flames.push({
      flame,
      flameCore,
      side,
      baseOpacity: 0.0,
    });

    // Registra o conjunto completo.
    addPart(
      root,
      tipAssembly,
      meta(
        `flare-liquid-burner-${side}`,
        `Queimador independente de líquidos — ${side}`,
        `Queimador de hidrocarbonetos líquidos com atomizador próprio, alimentação independente de óleo e conexão de meio atomizante no bordo de ${side}.`,
        '<p>Conjunto de queima de líquidos separado do queimador principal de gás. Possui corpo metálico, cabeçote de atomização, bicos periféricos, conexão de óleo e conexão de meio atomizante.</p><p>O posicionamento lateral permite representar dois sistemas de queima distintos na ponta do boom. O conjunto visual não define a geometria de fabricação, distribuição de gotas ou desempenho de combustão.</p><p><b>Classificação:</b> arquitetura visual hipotética baseada em conceitos industriais de queimadores de líquidos atomizados.</p>',
        'Liga resistente a altas temperaturas, aço inoxidável e materiais refratários conforme projeto',
        'Envelope visual aproximado: 3,5 × 2,0 × 1,8 m',
        'API 537 como referência geral de sistemas de flare'
      )
    );

    root.add(
      label(
        `LIQUID BURNER — ${side.toUpperCase()}`,
        [
          config.tip[0] + 1.0,
          config.tip[1] + 3.0,
          config.tip[2],
        ],
        '#ff6a22',
        0.72
      )
    );
  }

  // ================================================================
  // 9. INSTRUMENTAÇÃO E IDENTIFICAÇÃO DO SKID
  // ================================================================

  const instrumentation = new THREE.Group();
  instrumentation.name = 'liquid-burner-instrumentation';

  // Indicador de pressão na descarga.
  instrumentation.add(
    cyl(
      0.22,
      0.22,
      0.32,
      M.white,
      -43,
      Y + 3.2,
      10.4,
      16
    )
  );

  // Indicador de diferencial dos filtros.
  instrumentation.add(
    cyl(
      0.20,
      0.20,
      0.3,
      M.yellow,
      -42,
      Y + 3.4,
      9.8,
      16
    )
  );

  // Painel local.
  instrumentation.add(
    box(
      1.5,
      1.8,
      0.5,
      M.steelDark,
      -40.5,
      Y + 1.4,
      10.5
    )
  );

  instrumentation.add(
    box(
      1.25,
      1.1,
      0.08,
      M.glass,
      -40.5,
      Y + 1.55,
      10.78
    )
  );

  // Indicadores luminosos.
  for (let i = 0; i < 3; i++) {
    instrumentation.add(
      sphere(
        0.09,
        new THREE.MeshStandardMaterial({
          color: [0x22cc66, 0xffbb22, 0xff3333][i],
          emissive: [0x116633, 0x664400, 0x660000][i],
          emissiveIntensity: 0.8,
        }),
        -40.85 + i * 0.35,
        Y + 1.15,
        10.82
      )
    );
  }

  addPart(
    root,
    instrumentation,
    meta(
      'flare-liquid-instrument-panel',
      'Painel local de instrumentação — queimador de líquidos',
      'Painel visual de acompanhamento da alimentação de óleo e dos equipamentos do skid.',
      '<p>Representa a interface local do pacote de queimador de líquidos. Exibe indicadores de pressão, diferencial dos filtros e estado geral dos equipamentos.</p>',
      'Gabinete metálico industrial com visor e sinalização luminosa',
      '1,5 × 1,8 × 0,5 m',
      'IEC 61439 como referência de construção de painéis'
    )
  );

  // ================================================================
  // 10. ANIMAÇÃO VISUAL DOS QUEIMADORES
  //
  // As chamas permanecem apagadas por padrão.
  // A ativação visual poderá ser integrada posteriormente ao
  // controlador de estado global do sistema de flare.
  // ================================================================

  registry.animated.push((time, dt) => {
    for (const item of state.flames) {
      const { flame, flameCore } = item;

      if (!item.active) {
        flame.material.opacity = 0;
        flameCore.material.opacity = 0;
        continue;
      }

      const pulse = 0.88 + Math.sin(time * 7.5) * 0.12;

      flame.material.opacity = 0.62 * pulse;
      flame.scale.set(
        1 + Math.sin(time * 5.5) * 0.08,
        0.9 + Math.sin(time * 7.0) * 0.12,
        1 + Math.cos(time * 6.0) * 0.08
      );

      flameCore.material.opacity = 0.78 * pulse;
      flameCore.scale.set(
        1,
        0.9 + Math.sin(time * 8.0) * 0.1,
        1
      );
    }
  });

  // ================================================================
  // 11. REFERÊNCIA DO SUBSISTEMA
  // ================================================================

  root.userData.system = 'flare';
  root.userData.subsystem = 'liquid-burner';
  root.userData.version = 2;

  root.userData.liquidBurners = state.flames;
  root.userData.pumps = state.pumps;

  root.userData.setLiquidBurnerActive = (side, active) => {
    const burner = state.flames.find(
      (item) => item.side === side
    );

    if (!burner) return false;

    burner.active = Boolean(active);
    return true;
  };

  root.userData.setAllLiquidBurnersActive = (active) => {
    state.flames.forEach((burner) => {
      burner.active = Boolean(active);
    });
  };

  return root;
}
