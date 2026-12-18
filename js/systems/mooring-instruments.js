import * as THREE from 'three';
import { M, box, cyl, sphere, pipeBetween, tubePath, label } from '../builders.js?v=5.17.2';
import { registerPart, registry } from '../catalog.js?v=5.17.2';
import { DECK_Y } from '../ship.js?v=5.17.2';
// =====================================================================
// ANCORAGEM AUXILIAR + INSTRUMENTAÇÃO DO WELL TEST (issue #4)
// Em ultraprofundo quem segura posição é o DP3 — ancoragem é auxiliar
// (porto, águas rasas, espera, contingência). Não duplica o bloco
// simplificado de ship.js (id 'mooring'); aqui as peças ganham detalhe
// e metadados próprios para o raio-X do sistema 'mooring'. O bloco
// antigo de ship.js é duplicidade a remover na integração (fora do
// escopo desta fatia); as peças novas evitam sobrepor a geometria dele.
// =====================================================================

const Y = DECK_Y;
export function buildMooringInstruments(scene) {
  const g = new THREE.Group(); scene.add(g);
  const add = (o, m) => { g.add(o); if (m) registerPart(o, m); return o; };
  const meta = (id, name, brief, detail, material, dimensions, standard = 'API RP 2SK · IMO MODU Code · OCIMF MEG4') =>
    ({ id, system: 'mooring', name, brief, detail, material, dimensions, standard });

  // ---------- Guinchos de amarração (4 cantos + 4 meia-nau) ----------
  // Em drillship DP3 os winches de âncora/amarração existem, mas as linhas
  // só são usadas fora de ultraprofundo. Tambor horizontal + base + motor.
  const winches = new THREE.Group();
  // Arbitragem Muse: posições explícitas conferidas contra o casco
  // (meia-boca por estação em ship.js), acomodação (x 61..95, z ±18),
  // contêineres de popa e estoque de riser — o escalonamento 0,96/0,94
  // do Grok punha os guinchos de proa dentro da acomodação.
  // Revisão Gemini (PR #54): guinchos de popa recuados de (-100, ±17)
  // para (-94, ±17,5) — a base sobrepunha a caixa azul do bloco antigo
  // de ship.js (-101, ±14) e os cabeços existentes em (-100, ±19,6).
  const winchSpots = [
    [106, 9], [106, -9], [-94, 17.5], [-94, -17.5],
    // (-49,5 a boreste: o motor em -48,5 sobrepunha o contêiner (-40, -16);
    // a bombordo -48,5 fica, pois -49,5 encostaria no estoque de riser)
    [56, 18], [56, -18], [-48.5, 18], [-49.5, -18],
  ];
  winchSpots.forEach(([x, z], i) => {
    const wx = x, wz = z;
    // base / fundação
    winches.add(box(4.2, 0.55, 3.4, M.steelDark, wx, Y + 0.28, wz));
    // corpo do guincho
    winches.add(box(3.4, 1.6, 2.6, M.steelDark, wx, Y + 1.15, wz));
    // motor / redutor lateral
    winches.add(box(1.3, 1.15, 1.5, M.blue, wx - Math.sign(x || 1) * 2.1, Y + 1.05, wz));
    // tambor (eixo transversal)
    const drum = cyl(0.95, 0.95, 2.35, M.yellow, wx, Y + 2.55, wz, 16);
    drum.rotation.x = Math.PI / 2;
    winches.add(drum);
    // flanges do tambor
    for (const oz of [-1.25, 1.25]) {
      const flange = cyl(1.25, 1.25, 0.18, M.steelDark, wx, Y + 2.55, wz + oz, 16);
      flange.rotation.x = Math.PI / 2;
      winches.add(flange);
    }
    // poste de controle local
    winches.add(box(0.45, 1.5, 0.35, M.orange, wx + Math.sign(x || 1) * 1.9, Y + 1.0, wz + 1.35));
  });
  add(winches, meta(
    'mooring-winches',
    'Guinchos de amarração (8×)',
    'Oito guinchos de amarração/âncora nos cantos e meia-nau — base, tambor, motor e posto local.',
    '<p>Em ultraprofundo o navio trabalha em DP3 e <b>não ancora</b>: os guinchos ficam disponíveis para porto, águas rasas, espera e contingência. Cada unidade tem tambor horizontal, redutor e controle local; a tração e o freio suportam amarras grau R3/R4 ou cabo de aço.</p><p>As linhas em catenária só são visíveis no raio-X do sistema de ancoragem auxiliar.</p>',
    'Aço estrutural, tambor fundido, pintura amarela de convés',
    '8 unidades · SWL típico 80–150 t · tambor Ø ~1,9 m',
  ));
  g.add(label('Guinchos', [106, Y + 7.5, 9], '#ffe600', 0.85));

  // ---------- Fairleads (buzinas) — guiam a amarra pelo costado ----------
  const fairleads = new THREE.Group();
  // Revisão Gemini (PR #54): fairleads de proa/popa fora dos cilindros
  // do bloco antigo de ship.js ((104, ±14) e (-106, ±14), r=1,7);
  // meia-nau de vante fora dos cabeços existentes (70..71,3, ±19,6) e
  // de ré fora da fileira 3 do estoque de riser (x -81..-51, z 16,8..19,6).
  const flSpots = [
    [108, 11.5], [108, -11.5], [-109.5, 10.5], [-109.5, -10.5],
    [74, 19.2], [74, -19.2], [-88, 19.2], [-88, -19.2],
  ];
  flSpots.forEach(([x, z]) => {
    const fx = x, fz = z; // arbitragem: sem escalonamento, posição = convés real
    // pedestal
    fairleads.add(cyl(0.55, 0.7, 1.1, M.steelDark, fx, Y + 0.55, fz, 12));
    // buzina / chifre (dois cilindros inclinados formando o “V” de guia)
    for (const s of [-1, 1]) {
      const horn = cyl(0.22, 0.32, 1.6, M.steel, fx + s * 0.55, Y + 1.55, fz, 10);
      horn.rotation.z = s * 0.55;
      fairleads.add(horn);
    }
    // roldana / roller horizontal
    const roller = cyl(0.35, 0.35, 0.9, M.steelDark, fx, Y + 1.35, fz, 12);
    roller.rotation.x = Math.PI / 2;
    fairleads.add(roller);
  });
  add(fairleads, meta(
    'mooring-fairleads',
    'Fairleads / buzinas (8×)',
    'Buzinas e roldanas que guiam a amarra ou o cabo do guincho até o costado, reduzindo atrito e ângulo de saída.',
    '<p>Fairleads de pedestal com roller evitam que a linha corte a borda do convés. Em fundeio auxiliar a linha passa pelo fairlead, pelo stopper e chega ao tambor do guincho. Em ultraprofundo permanecem instalados, mas fora de serviço operacional contínuo.</p>',
    'Aço fundido / forjado, roller de aço endurecido',
    '8 unidades · pedestal ~1,1 m · abertura útil ~0,9 m',
  ));

  // ---------- Stoppers de amarra (chain stoppers) ----------
  const stoppers = new THREE.Group();
  // Um stopper por linha, próximo ao fairlead de proa/popa
  const stSpots = [
    [100, 10.5], [100, -10.5], [-104, 17.5], [-104, -17.5],
  ];
  stSpots.forEach(([x, z]) => {
    const sx = x, sz = z; // arbitragem: fora da acomodação/contêineres
    // corpo do stopper (garra / barrete)
    stoppers.add(box(2.4, 1.1, 1.4, M.steelDark, sx, Y + 0.7, sz));
    // mandíbula superior (articulada visualmente)
    stoppers.add(box(2.0, 0.45, 1.15, M.yellow, sx, Y + 1.45, sz));
    // pino / eixo
    const pin = cyl(0.12, 0.12, 1.5, M.steel, sx, Y + 1.2, sz, 8);
    pin.rotation.x = Math.PI / 2;
    stoppers.add(pin);
    // base de fixação ao convés
    stoppers.add(box(2.8, 0.25, 1.7, M.steelDark, sx, Y + 0.12, sz));
  });
  add(stoppers, meta(
    'mooring-stoppers',
    'Stoppers de amarra (4×)',
    'Garras que travam a amarra sob carga, aliviando o guincho após o fundeio ou durante a espera.',
    '<p>O chain stopper (ou devil’s claw / barrete) segura a amarra entre o fairlead e o tambor. Em operação de fundeio auxiliar trava a linha depois do tensionamento; em DP3 ultraprofundo fica em stand-by. Capacidade alinhada à SWL dos guinchos e à amarra R3/R4.</p>',
    'Aço fundido de alta resistência, pino forjado',
    '4 unidades · SWL compatível com amarra Ø 76–84 mm típico',
  ));

  // ---------- Cabeços de amarração (bollards) — detalhe do sistema mooring ----------
  // ship.js já tem bollards simples no costado (estrutura); aqui registramos
  // cabeços duplos de proa/popa e de ponto de amarração a PSV, no sistema mooring.
  const bollards = new THREE.Group();
  const bolSpots = [
    // proa / popa — pares para amarras de porto
    [110, 5], [110, -5], [-112, 12], [-112, -12],
    // pontos de amarração a PSV (bordo de bombordo, z positivo)
    // (-44 em vez de -52: a base sobrepunha a fileira 3 do riser store
    // e o guincho de meia-nau em (-48,5, 18) — revisão Gemini PR #54)
    [-84, 19.4], [-44, 19.4], [-20, 19.4], [20, 19.4],
  ];
  bolSpots.forEach(([x, z]) => {
    // base
    bollards.add(box(2.2, 0.2, 1.15, M.steelDark, x, Y + 0.1, z));
    // dois postes (double bollard)
    for (const ox of [-0.55, 0.55]) {
      bollards.add(cyl(0.38, 0.42, 1.05, M.steelDark, x + ox, Y + 0.65, z, 12));
      // chapéu
      bollards.add(cyl(0.48, 0.42, 0.18, M.steel, x + ox, Y + 1.25, z, 12));
    }
    // barra transversal de união
    const bar = cyl(0.1, 0.1, 1.35, M.steel, x, Y + 0.95, z, 8);
    bar.rotation.z = Math.PI / 2;
    bollards.add(bar);
  });
  add(bollards, meta(
    'mooring-bollards',
    'Cabeços de amarração (8× pares)',
    'Cabeços duplos de proa, popa e bordo de amarração a PSV — pontos de fixação de cabos e amarras em porto ou apoio.',
    '<p>Cabeços (bollards) recebem voltas de cabo de amarração a cais ou a embarcação de apoio. Os de proa/popa servem ao atracamento; os do bordo de bombordo alinham-se aos pontos de transferência com o PSV. Em ultraprofundo o posicionamento continua a cargo do DP; os cabeços são infraestrutura de porto e logística.</p>',
    'Aço fundido, base soldada ao convés',
    '8 pares · Ø poste ~0,8 m · altura útil ~1,1 m',
    'OCIMF MEG4 · ABS/DNV Mooring',
  ));

  // ---------- Paiol de amarras (chain locker) — abaixo do convés, proa ----------
  // Visível no raio-X: caixas de estiva das amarras sob o convés de proa.
  const locker = new THREE.Group();
  for (const s of [-1, 1]) {
    // compartimento do paiol (casco interno)
    locker.add(box(10, 8, 5, M.steelDark, 100, 6, s * 7)); // arbitragem: à vante da acomodação, dentro do afilamento do casco
    // abertura / porta de visita no topo (nível de convés)
    locker.add(box(3.2, 0.35, 2.4, M.yellow, 100, Y + 0.15, s * 7));
    // amarras estivadas (bobinas empilhadas — hipótese visual)
    for (let k = 0; k < 3; k++) {
      const coil = cyl(1.6, 1.6, 2.8, M.steel, 100 - 3 + k * 3.2, 4.2 + (k % 2) * 1.4, s * 7, 14);
      coil.rotation.z = Math.PI / 2;
      locker.add(coil);
    }
    // guia de saída da amarra para o convés
    locker.add(pipeBetween([100, 10, s * 7], [108, Y + 0.4, s * 11.5], 0.22, M.steelDark, 10));
  }
  add(locker, meta(
    'chain-locker',
    'Paiol de amarras (proa)',
    'Dois compartimentos sob o convés de proa que estivam as amarras das linhas de fundeio auxiliar.',
    '<p>O paiol (chain locker) guarda a amarra quando recolhida. Em drillship DP3 ultraprofundo o volume de amarra é dimensionado para uso ocasional (porto/águas rasas), não para station-keeping permanente. A saída sobe por tubos-guia até fairleads e stoppers no convés.</p><p><b>HIPÓTESE VISUAL:</b> bobinas empilhadas ilustram o volume estivado; geometria real de stowage varia por estaleiro.</p>',
    'Aço naval, revestimento interno antiabrasivo',
    '2 compartimentos · ~10 × 8 × 5 m (modelo)',
  ));
  g.add(label('Paiol', [100, Y + 4, 7], '#ffe600', 0.8));

  // ---------- Linhas em catenária + âncoras (auxiliar — raio-X) ----------
  // Mantém o conceito do bloco antigo: 8 linhas até o fundo, só relevantes
  // quando o sistema mooring está ativo no raio-X.
  const lines = new THREE.Group();
  // Partida alinhada aos fairleads (flSpots) — revisão Gemini PR #54.
  const lineEnds = [
    [108, 11.5], [108, -11.5], [-109.5, 10.5], [-109.5, -10.5],
    [74, 19.2], [74, -19.2], [-88, 19.2], [-88, -19.2],
  ];
  lineEnds.forEach(([x, z]) => {
    const ax = x * 2.15, az = z * 4.6;
    lines.add(tubePath(
      [[x, Y + 1, z], [x * 1.45, -40, z * 2.5], [x * 1.85, -130, z * 3.9], [ax, -174, az]],
      0.16, M.steelDark, 40,
    ));
    // âncora de arrasto de alta holding (HHP)
    const anchor = box(6.5, 2.2, 4.4, M.steelDark, ax, -173.6, az);
    anchor.rotation.y = Math.atan2(az, ax);
    lines.add(anchor);
    // haste / shank amarelo de identificação
    lines.add(box(1, 4.4, 4.8, M.yellow, ax - Math.sign(x) * 3.4, -172.4, az));
  });
  registry.mooringGroup = lines;
  add(lines, meta(
    'mooring-system',
    'Ancoragem auxiliar (8 linhas em catenária)',
    'Sistema auxiliar/opcional: drillship DP3 ultraprofundo NÃO ancora — linhas só aparecem no raio-X ao ativar o sistema.',
    '<p>Em ultraprofundo o navio trabalha em DP3 sem âncoras; o sistema de amarração serve para locações rasas, espera e contingência. Linhas em catenária até âncoras de alta eficiência (HHP) no fundo. Fluxo típico de fundeio auxiliar: guincho → stopper → fairlead → amarra → âncora; recolhimento inverso com estiva no paiol.</p>',
    'Cabo de aço / amarra grau R3–R4, âncoras de arrasto de alta holding',
    '8 linhas · âncoras ~15–20 t típico',
  ));
  g.add(label('Ancoragem', [108, Y + 9.5, 11.5], '#ffd60a', 0.9));

  // ---------- Cabos de amarração ao PSV (bordo de bombordo) ----------
  // ship.js já tem defensas pneumáticas; aqui os cabos tensionados entre
  // cabeços do sonda e o PSV (posição aproximada do PSV em ship.js).
  const psvLines = new THREE.Group();
  // Revisão Gemini (PR #54): extremos calculados nos cabeços REAIS do
  // PSV — ship.js põe o PSV em (-52, 0, 78) com rotation.y = 0,04 e
  // pares de cabeços locais (bx, 7,18, -8,7) e (bx + 0,85, 7,18, -8,7),
  // bx ∈ [-34, -20, -6, 8, 18]. Aplicamos a transformada (rotação Y +
  // translação) ao centro de cada par escolhido: bx -34 → mundo
  // (-85,90, 7,18, 70,65); bx -6 → (-57,92, 7,18, 69,53);
  // bx 18 → (-33,94, 7,18, 68,57). O PSV oscila em y/rotação z
  // (ship.js), então o cabo estático casa com a posição de repouso.
  const psvBollardWorld = (bx) => {
    const lx = bx + 0.425, lz = -8.7, th = 0.04;
    return [
      -52 + lx * Math.cos(th) + lz * Math.sin(th),
      7.18,
      78 - lx * Math.sin(th) + lz * Math.cos(th),
    ];
  };
  // [cabeço do sonda (bolSpots, z=19,4), bx do cabeço do PSV]
  for (const [x, bx] of [[-84, -34], [-44, -6], [-20, 18]]) {
    const end = psvBollardWorld(bx);
    psvLines.add(tubePath(
      [
        [x, Y + 1.1, 19.5],
        [x + (end[0] - x) * 0.25, Y - 2, 32],
        [x + (end[0] - x) * 0.65, 4.5, 55],
        end,
      ],
      0.08, M.rubber, 24,
    ));
    // olhal / manilha no extremo do sonda
    psvLines.add(sphere(0.22, M.steel, x, Y + 1.1, 19.5));
    // olhal no cabeço do PSV
    psvLines.add(sphere(0.22, M.steel, end[0], end[1], end[2]));
  }
  add(psvLines, meta(
    'psv-mooring-lines',
    'Cabos de amarração ao PSV',
    'Três cabos de amarração entre cabeços do bordo de bombordo e a embarcação de apoio (PSV).',
    '<p>Em transferência de carga o PSV opera em DP2 ao lado do sonda; cabos de amarração (ou “ship-to-ship lines”) limitam o afastamento relativo e complementam o posicionamento dinâmico. As defensas pneumáticas (já modeladas no costado) absorvem o contato residual. Em ultraprofundo o sonda permanece em DP3 — a amarração a PSV é logística, não station-keeping do poço.</p>',
    'Cabo de fibra (HMPE/poliéster) ou aço com capa',
    '3 linhas · Ø nominal ~48–64 mm (modelo)',
    'OCIMF MEG4 · IMCA (operações ship-to-ship)',
  ));
  // ---------- Instrumentação do well test (mantida — sistema flare) ----------
  const instruments = new THREE.Group();
  const spots = [
    ['PT-101', -8, Y + 8.6, 15.5, 'Pressão HP antes do choke'],
    ['PT-102', -19, Y + 6.4, 14.5, 'Pressão após o choke (LP)'],
    ['TT-101', -23, Y + 6.8, 13.5, 'Temperatura de entrada do separador'],
    ['PT-103', -27, Y + 9.6, 12, 'Pressão interna do separador'],
    ['LT-101', -31.5, Y + 5.4, 15.8, 'Nível de óleo do separador'],
    ['LT-102', -31.5, Y + 3.2, 15.8, 'Interface óleo/água'],
    ['PT-104', -41, Y + 9.4, 4, 'Pressão na sucção do KO drum'],
    ['PT-105', -6, Y + 5.6, 19.4, 'Pressão do header de flare'],
  ];
  for (const [tag, x, y, z, desc] of spots) {
    instruments.add(box(.62, .8, .42, M.white, x, y, z));
    instruments.add(sphere(.13, new THREE.MeshStandardMaterial({ color: 0x33ff88, emissive: 0x11aa55, emissiveIntensity: 2 }), x, y + .18, z + .26));
    instruments.add(pipeBetween([x, y - .4, z], [x, y - 1.7, z], .06, M.steel));
    g.add(label(tag, [x, y + 1.15, z], '#ffffff', .5));
    const holder = new THREE.Group(); holder.position.set(x, y, z);
    add(holder, {
      id: 'inst-' + tag.toLowerCase(), system: 'flare', name: tag + ' — instrumento',
      brief: desc + '.',
      detail: '<p>Instrumento do pacote de well test com tag de modelagem (não é tag de P&ID real). Fronteira HP/LP: choke de 15.000 psi a montante, separador ~1.440 psi a jusante, com alívio por PSVs.</p>',
      material: 'Transmissor eletrônico IP66, conexão de processo em aço inoxidável',
      dimensions: 'Tag de modelagem',
      standard: 'ISA 5.1 (tags) · API 14C (segurança de processo)',
    });
  }
  const panel = new THREE.Group(); panel.position.set(-18, Y, 19.6);
  panel.add(box(4.6, 3.2, .7, M.steelDark, 0, 2.2, 0));
  for (let i = 0; i < 6; i++)
    panel.add(box(1.15, .72, .12, new THREE.MeshStandardMaterial({ color: 0x0a2a1a, emissive: 0x18ff9a, emissiveIntensity: .55 }),
      -1.5 + (i % 3) * 1.5, 2.9 - Math.floor(i / 3) * 1.15, .42));
  instruments.add(panel);
  add(instruments, {
    id: 'welltest-instruments', system: 'flare', name: 'Instrumentação do well test (PT/TT/LT)',
    brief: 'Transmissores de pressão, temperatura e nível/ninterface ao longo do processo, com painel local.',
    detail: '<p>Marca a fronteira de pressão HP→LP no choke e vigia o separador trifásico: nível de óleo e interface óleo/água controlam as saídas de cada fase.</p>',
    material: 'Transmissores eletrônicos, painel local IP66',
    dimensions: '8 instrumentos + painel',
    standard: 'ISA 5.1 · API 14C',
  });
  return g;
}
