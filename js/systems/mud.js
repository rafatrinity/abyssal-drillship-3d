import * as THREE from 'three';
import { M, box, cyl, sphere, pipeBetween, tubePath, valve, label, person } from '../builders.js?v=5.17.2';
import { registerPart, registry } from '../catalog.js?v=5.17.2';
import { DECK_Y } from '../ship.js?v=5.17.2';

// LAMA E PROCESSO — peneiras, tanques, bombas HP, standpipe, desgaseificador
const Y = DECK_Y;
export function buildMud(scene) {
  const g = new THREE.Group(); scene.add(g);
  const add = (o, m) => { g.add(o); if (m) registerPart(o, m); return o; };
  const meta = (id, name, brief, detail, material, dimensions, standard = 'API 13C / 13D · ABS Drilling Systems') =>
    ({ id, system: 'mud', name, brief, detail, material, dimensions, standard });

  const shakers = new THREE.Group();
  const screenWire = new THREE.MeshStandardMaterial({ color: 0xd7dde3, roughness: .45, metalness: .7, wireframe: true });
  for (let i = 0; i < 4; i++) {
    const x = -22 + i * 5.2, sh = new THREE.Group(); sh.userData.noBatchSubtree = true; sh.position.set(x, Y + 4.6, -14.5);
    sh.add(box(4.4, 2.2, 5.4, M.blue, 0, 0, 0));
    // cesta: laterais, fundo inclinado e painéis de tela em wireframe
    for (const sx of [-2.05, 2.05]) sh.add(box(.22, 1.15, 5.0, M.steelDark, sx, 1.55, 0));
    sh.add(box(4.3, .22, .25, M.steelDark, 0, 2.05, 2.45));
    for (let k = 0; k < 3; k++) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(3.9, .07, 1.5, 10, 1, 4), screenWire);
      panel.position.set(0, 1.72 - k * .24, -1.55 + k * 1.55); panel.rotation.x = -.16;
      panel.castShadow = true; sh.add(panel);
      sh.add(box(3.95, .14, .18, M.yellow, 0, 1.78 - k * .24, -.82 + k * 1.55));
    }
    const feedRoll = cyl(.7, .7, 3.6, M.yellow, 0, -.4, 3.4, 12); feedRoll.rotation.z = Math.PI / 2; sh.add(feedRoll);
    // motores vibratórios laterais com massas excêntricas animadas (pivot local)
    const eccentrics = [];
    // Conjunto recuado/encurtado: extremo do excêntrico em |x|=2,50,
    // vizinha começa em 5,2-2,50=2,70 => folga positiva de 0,20 m.
    for (const sx of [-2.0, 2.0]) {
      const motor = cyl(.42, .42, .7, M.orange, sx, .55, -.4, 16); motor.rotation.z = Math.PI / 2; sh.add(motor);
      sh.add(box(.3, .9, 1.0, M.steelDark, sx * .92, .1, -.4));
      const ecc = new THREE.Group(); ecc.position.set(sx + Math.sign(sx) * .42, .55, -.4);
      const eccDisc = cyl(.34, .34, .16, M.steelDark, 0, 0, 0, 16);
      eccDisc.rotation.z = Math.PI / 2; ecc.add(eccDisc);
      ecc.add(box(.14, .5, .3, M.pipeRed, 0, .3, 0));
      sh.add(ecc); eccentrics.push(ecc);
    }
    shakers.add(sh);
    registerPart(sh, meta(`shale-shaker-${i + 1}`, `Peneira vibratória ${i + 1} (shale shaker)`,
      'Cesta com três painéis de tela e dois motores vibratórios: separa o cascalho grosso da lama de retorno.',
      '<p>Os motores com massas excêntricas geram o movimento vibratório da cesta; a lama atravessa as telas (malhas intercambiáveis por API 13C) e o cascalho é transportado até a descarga para a calha coletora. Unidade individualizada para inspeção; arranjo de 4 unidades em paralelo é <b>TÍPICO</b>.</p>',
      'Aço, telas de malha fina intercambiáveis, motores elétricos',
      'Cesta ~4,4 × 5,4 m · 3 painéis de tela (hipótese de arranjo)'));
    registry.animated.push((t) => {
      sh.position.y = Y + 4.6 + Math.sin(t * 34 + i * 2) * .045;
      for (const ecc of eccentrics) ecc.rotation.x = t * 34 + i * 2;
    });
  }
  shakers.add(box(24, 4.4, 7.4, M.steelDark, -14.2, Y + 2.2, -14.5));
  shakers.add(tubePath([[12, Y + 6, 12], [2, Y + 8.6, -4], [-12, Y + 7.4, -12]], .4, M.pipe));
  shakers.add(person(-8, Y + 4.4, -10.6, 2.6, 0xff6a00));
  add(shakers, meta('shale-shakers', 'Peneiras vibratórias (shale shakers)',
    'Primeira limpeza da lama que volta do poço: telas vibratórias separam o cascalho grosso.',
    '<p>A lama retorna pelo riser carregada de cascalho; as peneiras vibram e descartam os sólidos maiores antes dos tanques. É o termômetro do que a broca está cortando.</p>',
    'Aço, telas de malha fina intercambiáveis',
    '4 unidades típicas · telas API 13C'));
  g.add(label('Peneiras', [-14, Y + 11, -14.5], '#b26bff', .9));

  const pits = new THREE.Group();
  const mudSurface = new THREE.MeshStandardMaterial({ color: 0x6b4a2a, roughness: .35 });
  const levelGlass = new THREE.MeshStandardMaterial({ color: 0x9fd8ff, roughness: .15, transparent: true, opacity: .45 });
  for (let i = 0; i < 5; i++) {
    const x = -46 + i * 11, tank = new THREE.Group(); tank.userData.noBatchSubtree = true;
    tank.add(box(10, 5.4, 13, M.steelDark, x, 4.2, -9));
    tank.add(box(9.2, .5, 12.2, mudSurface, x, 6.6, -9));
    // agitador: motor sobre o tanque, eixo e impelidor mergulhado (pivot no eixo)
    const agitator = new THREE.Group(); agitator.position.set(x + 3.4, 7.02, -13); // base apoiada no topo do tanque (y=6,9); impelidor segue submerso
    agitator.add(cyl(.5, .5, 1.5, M.yellow, 0, .95, 0, 12));
    agitator.add(box(1.15, .35, 1.15, M.steelDark, 0, .05, 0));
    const impeller = new THREE.Group(); impeller.position.set(0, -3.4, 0);
    impeller.add(cyl(.12, .12, 3.4, M.steel, 0, 1.7, 0, 10));
    for (let k = 0; k < 4; k++) {
      const blade = box(1.7, .55, .1, M.steel, 0, 0, 0); blade.rotation.y = k * Math.PI / 4; blade.rotation.x = .5;
      impeller.add(blade);
    }
    agitator.add(impeller); tank.add(agitator);
    // visor de nível na face de boreste do tanque (z=-2,5) com coluna de lama
    const level = .45 + (i % 3) * .18;
    tank.add(cyl(.16, .16, 4.6, levelGlass, x - 3.6, 4.2, -2.25, 12));
    tank.add(cyl(.11, .11, 4.6 * level, mudSurface, x - 3.6, 1.9 + 2.3 * level, -2.25, 10));
    for (const gy of [2.0, 4.2, 6.4]) tank.add(box(.55, .12, .3, M.yellow, x - 3.6, gy, -2.35));
    pits.add(tank);
    registerPart(tank, meta(`mud-pit-${i + 1}`, `Tanque de lama ${i + 1} (mud pit)`,
      'Compartimento do sistema de tanques com agitador mecânico e visor de nível.',
      '<p>O agitador mantém barita e sólidos em suspensão, evitando decantação e variação de densidade. O visor de nível permite acompanhar volume ativo/reserva; nível alto inesperado é sinal clássico de influxo (kick) e nível caindo indica perda de circulação. Funções ativo/reserva/tratamento são <b>TÍPICAS</b>; a atribuição por tanque é hipótese de arranjo.</p>',
      'Aço revestido, agitador elétrico, visor de nível',
      'Compartimento ~10 × 13 × 5,4 m (modelo)'));
    registry.animated.push((t) => { impeller.rotation.y = t * 2.4 + i * 1.3; });
  }
  add(pits, meta('mud-pits', 'Tanques de lama (mud pits)',
    'Reservatórios da lama de perfuração dentro do casco, com agitadores mantendo sólidos em suspensão.',
    '<p>Volume ativo, reserva e tanques de tratamento. A lama é o sangue da perfuração: resfria a broca, carrega cascalho e segura a pressão do poço com seu peso.</p>',
    'Aço revestido, agitadores mecânicos',
    'Capacidade total típica ~4.000–5.000 bbl'));
  g.add(label('Tanques de lama', [-24, 11, -9], '#b26bff', .9));

  const pumps = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const x = -34 + i * 13, pump = new THREE.Group(); pump.userData.noBatchSubtree = true; pump.position.set(x, 1.6, 8);
    pump.add(box(8.6, 4.2, 4.8, M.blue, 0, 2.1, 0));
    for (let k = 0; k < 3; k++) pump.add(cyl(.85, .85, 3.4, M.steel, -2.6 + k * 2.6, 4.6, 0, 14));
    // manifold de descarga ligando os três cilindros ao dampener
    const manifold = cyl(.34, .34, 6.4, M.pipeRed, 0, 6.15, 0, 14); manifold.rotation.z = Math.PI / 2; pump.add(manifold);
    for (let k = 0; k < 3; k++) pump.add(cyl(.22, .22, 1.0, M.pipeRed, -2.6 + k * 2.6, 5.8, 0, 10));
    // dampener de descarga (esfera existente) + garrafa de pulsação e manômetro
    pump.add(sphere(1.15, M.steelDark, 5.2, 3.4, 0));
    pump.add(pipeBetween([3.2, 6.15, 0], [5.2, 4.4, 0], .3, M.pipeRed));
    pump.add(cyl(.5, .5, 1.7, M.yellow, 5.2, 5.6, 0, 16));
    pump.add(sphere(.5, M.yellow, 5.2, 6.45, 0));
    const gauge = cyl(.34, .34, .14, M.white, 4.1, 6.9, .8, 18); gauge.rotation.x = Math.PI / 2; pump.add(gauge);
    pump.add(pipeBetween([4.28, 6.8, .74], [5.05, 6.25, .25], .07, M.steel)); // haste manômetro -> garrafa
    // dampener de sucção na frente, alimentado por baixo
    pump.add(sphere(.95, M.steel, -5.3, 2.6, 0));
    pump.add(cyl(.42, .42, 1.4, M.steelDark, -5.3, 4.1, 0, 14));
    pump.add(pipeBetween([-5.3, 1.8, 0], [-4.3, 1.2, 0], .38, M.blue));
    pumps.add(pump);
    registerPart(pump, meta(`mud-pump-${i + 1}`, `Bomba de lama HP ${i + 1} (triplex)`,
      'Bomba triplex de alta pressão com dampeners de sucção e descarga contra pulsação.',
      '<p>Os três êmbolos geram pulsação de vazão; o dampener de descarga (esfera/garrafa com gás) e o de sucção suavizam os picos, protegendo linhas e standpipe. Pressão de até ~7.500 psi é <b>TÍPICA</b> da classe; a bomba individualizada permite inspeção por unidade.</p>',
      'Aço forjado, pistões cerâmicos, dampeners com membrana/gás',
      'Unidade ~2.200 hp típico · 7.500 psi (classe)'));
    registry.animated.push((t) => { pump.position.y = 1.6 + Math.abs(Math.sin(t * 5 + i * 2.1)) * .07; });
  }
  pumps.add(tubePath([[-28, 6.4, 8], [-6, 8, 6], [4, Y + 4, 3], [5.4, Y + 34, 1.6]], .34, M.pipeRed, 48));
  add(pumps, meta('mud-pumps', 'Bombas de lama de alta pressão',
    'Bombas triplex que empurram a lama pelo standpipe até o top drive e descem pela coluna.',
    '<p>Pressão de até ~7.500 psi. A vazão e a pressão na superfície são o pulso da perfuração: queda de pressão pode indicar vazamento ou influxo do poço.</p>',
    'Aço forjado, pistões cerâmicos',
    '3 × 2.200 hp típico · 7.500 psi'));
  g.add(label('Bombas de lama', [-21, 12.5, 8], '#b26bff', .9));

  const aux = new THREE.Group();
  aux.add(cyl(2.1, 2.1, 8.5, M.yellow, -30, Y + 4.4, -15, 18));                    // desgaseificador
  aux.add(cyl(.5, .5, 6, M.pipe, -30, Y + 11, -15, 10));
  aux.add(cyl(1.7, 2.3, 4.6, M.steel, -36.5, Y + 2.6, -14, 16));                  // centrífuga
  aux.add(box(7, 3.6, 4.4, M.white, -43, Y + 1.8, -13.5));                        // laboratório de lama
  add(aux, meta('mud-aux', 'Desgaseificador, centrífuga e laboratório de lama',
    'Remoção de gás e sólidos finos da lama; laboratório controla densidade e reologia.',
    '<p>Se gás entrar na lama, o desgaseificador o retira antes dos tanques. A centrífuga recupera barita e descarta sólidos ultrafinos.</p>',
    'Aço carbono / aço inoxidável',
    'Skids de convés típicos'));

  // SILOS DE GRANEL E UNIDADE DE CIMENTO — acessórios e interligações.
  // Os três silos cilíndricos já são modelados em ship.js (x=-24,
  // z=-13/-7/13, r=3,1, cúpula até Y+14,1); aqui entram filtros de topo,
  // descarga pneumática, skid de preparação e linhas de água/pasta.
  const siloX = -24;
  const siloZ = [-13, -7, 13];

  const bulkFilters = new THREE.Group();
  for (const z of siloZ) {
    bulkFilters.add(cyl(.82, .82, 1.8, M.white, siloX, Y + 15.0, z, 16));
    bulkFilters.add(cyl(.98, .98, .22, M.steel, siloX, Y + 16.0, z, 16));
    bulkFilters.add(sphere(.78, M.steel, siloX, Y + 16.18, z));
    bulkFilters.add(cyl(.16, .16, 1.05, M.pipe, siloX, Y + 16.72, z, 10));
    bulkFilters.add(cyl(.34, .34, .16, M.yellow, siloX, Y + 17.28, z, 12));
    bulkFilters.add(pipeBetween([siloX, Y + 14.1, z], [siloX, Y + 14.2, z], .13, M.pipe));
  }
  add(bulkFilters, meta('bulk-silo-filters', 'Filtros de respiro dos silos de granel',
    'Filtros de topo dos silos de barita/cimento: o ar deslocado no enchimento pneumático sai sem arrastar pó.',
    '<p>Os três silos existentes em ship.js são preservados; os filtros assentam acima das cúpulas (topo em Y+14,1). Arranjo e dimensões são <b>HIPÓTESE DE PROJETO</b>, a validar com o fornecedor do sistema de granel.</p>',
    'Aço carbono pintado, elementos filtrantes',
    '3 filtros de topo · dimensões conceituais',
    'HIPÓTESE DE PROJETO · validar com fornecedor / API aplicável'));

  // Coletor pneumático elevado em z=2,8, Y+8,2: fora da viga do pórtico
  // de risers (x=-66, z=3,8..22,2, y=Y+8,15..9,45; folga de 0,82 m) e da
  // perna dele em z=4,5 (folga de 1,17 m), acima do skid FGR (z=-6..2,
  // equipamentos até ~Y+4,6) e fora do estoque de risers (z=8..18,2).
  // Ramais deslocados: z=-13 sobe em x=-27,5 (longe da linha de fluido
  // recuperado do secador de cascalho) e z=13 sobe em z=12,6 (fora do
  // vaso do separador de teste, centro z=15, r=1,9).
  const bulkHeader = new THREE.Group();
  const branchPaths = [];
  const branchDefs = [
    { z: -13, x: -27.5, zz: -13 },
    { z: -7, x: -28.2, zz: -7 },
    { z: 13, x: -28.2, zz: 12.6 },
  ];
  for (const { z, x, zz } of branchDefs) {
    const branch = [
      [x, Y + 1.1, zz],
      [x, Y + 8.2, zz],
      [x, Y + 8.2, 2.8],
    ];
    branchPaths.push(branch);
    bulkHeader.add(pipeBetween([siloX - 3.05, Y + 1.1, z], [x, Y + 1.1, zz], .13, M.steel));
    bulkHeader.add(tubePath(branch, .13, M.steel, 28));
    const branchValve = valve(.42, M.yellow);
    branchValve.position.set(x, Y + 8.2, zz + (zz < 2.8 ? 1.2 : -1.2));
    bulkHeader.add(branchValve);
  }
  // Coletor começa em x=-27,5, na junção do ramal z=-13, e passa pela
  // junção dos ramais z=-7/z=13 em x=-28,2: sem vão nem tubo duplicado.
  const headerPath = [[-27.5, Y + 8.2, 2.8], [-44, Y + 8.2, 2.8], [-60, Y + 8.2, 2.8], [-70.8, Y + 8.2, 2.8]];
  bulkHeader.add(tubePath(headerPath, .18, M.pipe, 36));
  const headerValve = valve(.48, M.yellow);
  headerValve.position.set(-44, Y + 8.2, 2.8);
  bulkHeader.add(headerValve);
  // Queda do coletor até a moega do skid de cimento (topo em Y+3,95).
  const cementFeedPath = [[-70.8, Y + 8.2, 2.8], [-72.6, Y + 6.2, 1.4], [-74.6, Y + 4.1, 0]];
  bulkHeader.add(tubePath(cementFeedPath, .16, M.pipe, 20));
  const feedValve = valve(.42, M.yellow);
  feedValve.position.set(-72.6, Y + 6.2, 1.4);
  bulkHeader.add(feedValve);
  add(bulkHeader, meta('bulk-pneumatic-header', 'Coletor pneumático dos silos de granel',
    'Ramais de descarga dos três silos reunidos num coletor elevado que alimenta a unidade de cimento.',
    '<p>Transferência pneumática de barita/cimento seco. O coletor elevado em z=2,8 evita a viga e a perna do pórtico de risers, o estoque de risers e o skid FGR. Roteamento e diâmetros são <b>HIPÓTESE DE PROJETO</b>; suportação e segregação ainda precisam ser validadas.</p>',
    'Tubulação de aço carbono, válvulas de isolamento',
    '3 ramais + coletor elevado · dimensões conceituais',
    'HIPÓTESE DE PROJETO · validar segregação e suportação'));

  // Skid de cimento em x=-72, z=0 (12×7 m => x=-78..-66, z=-3,5..3,5):
  // livre do estoque de risers (z≥8), do FGR (x=-59,5..-44,5, z=-6..2),
  // dos skips de cascalho (z=-18,8) e do pipe deck de popa (z=-13..-7).
  const cement = new THREE.Group();
  const cx = -72, cz = 0;
  cement.add(box(12, .55, 7, M.steelDark, cx, Y + .28, cz));
  cement.add(box(4.2, 3.4, 3.8, M.white, cx - 2.6, Y + 2.25, cz));
  cement.add(cyl(1.55, 1.05, 2.6, M.steel, cx + 1.2, Y + 2.0, cz, 18));
  cement.add(cyl(.38, .38, 2.2, M.yellow, cx + 1.2, Y + 3.9, cz, 12));
  cement.add(box(2.2, 2.5, 1.5, M.blue, cx + 4.0, Y + 1.55, cz - 1.7));
  cement.add(box(1.5, 2.2, .28, M.steel, cx + 4.0, Y + 1.8, cz - .82));
  cement.add(pipeBetween([cx - 2.6, Y + 4.0, cz], [cx - 2.6, Y + 5.1, cz], .22, M.pipe));
  cement.add(pipeBetween([cx - 2.6, Y + 5.1, cz], [cx - 1.2, Y + 5.1, cz], .22, M.pipe));
  cement.add(cyl(.55, .55, 1.4, M.yellow, cx + 4.0, Y + 3.5, cz - 1.7, 12));
  add(cement, meta('cement-unit', 'Unidade de preparação de cimento',
    'Skid conceitual com moega, misturador, bomba de transferência e painel local.',
    '<p>O cimento seco recebido dos silos é dosado e misturado com água; a bomba envia a pasta para a linha de descarga. Não representa uma unidade de cimentação de poço completa nem substitui bombas de alta pressão, manifold ou linhas de tratamento. Dimensões e capacidade: <b>HIPÓTESE DE PROJETO</b>.</p>',
    'Estrutura em aço, misturador e bomba',
    'Skid conceitual ~12 × 7 m · capacidade não especificada',
    'HIPÓTESE DE PROJETO · dimensões/capacidade a validar com fornecedor'));
  g.add(label('Unidade de cimento', [cx, Y + 8.6, cz], '#b26bff', .85));

  // Linhas em grupo próprio (não reusar o grupo do skid): água de mistura
  // com origem esquemática em x=-81 e descarga de pasta elevada em z=-7,5
  // até a queda vertical em x=-43, z=-5, sobre o primeiro mud pit
  // (x=-51..-41, z=-15,5..-2,5, topo y≈6,9), fora do FGR e dos risers.
  const cementLines = new THREE.Group();
  const waterLine = [
    [-81, Y + 1.25, -4.8], [-79, Y + 1.25, -4.8], [-77, Y + 1.25, -2.5],
    [-74.5, Y + 1.25, -1], [-70.8, Y + 1.25, 0],
  ];
  cementLines.add(tubePath(waterLine, .12, M.blue, 24));
  const waterValve = valve(.34, M.yellow);
  waterValve.position.set(-77, Y + 1.25, -2.5);
  cementLines.add(waterValve);
  // Continuidade interna do skid: moega -> misturador -> sucção da bomba.
  // O trecho moega->[-73,2,Y+5,1,0] já é desenhado no grupo do skid;
  // aqui entra o trecho que faltava até o misturador e a sucção da bomba.
  const cementHopperMixerPath = [
    [-74.6, Y + 4.1, 0], [-74.6, Y + 5.1, 0], [-73.2, Y + 5.1, 0], [-70.8, Y + 3.35, 0],
  ];
  cementLines.add(tubePath(cementHopperMixerPath.slice(2), .18, M.pipe, 16));
  const cementMixerPumpPath = [
    [-70.8, Y + 2.0, 0], [-70.2, Y + 1.7, -1.0], [-69.1, Y + 1.55, -1.7],
  ];
  cementLines.add(tubePath(cementMixerPumpPath, .16, M.steel, 16));
  const cementDischarge = [
    [-68, Y + 2.8, -1.7], [-64, Y + 2.2, -3], [-61, Y + 5.2, -6],
    [-58, Y + 8.2, -7.5], [-50, Y + 8.2, -7.5], [-43, Y + 8.2, -5],
    [-43, 7.3, -5],
  ];
  cementLines.add(tubePath(cementDischarge, .16, M.yellow, 48));
  cementLines.add(pipeBetween([-43, 7.3, -5], [-43, 6.95, -5], .22, M.yellow));
  const dischargeValve = valve(.4, M.yellow);
  dischargeValve.position.set(-64, Y + 2.2, -3);
  cementLines.add(dischargeValve);
  add(cementLines, meta('cement-transfer-lines', 'Linhas de água e descarga de pasta de cimento',
    'Alimentação de água do misturador e descarga elevada até a borda do primeiro mud pit.',
    '<p>A linha azul representa a água de mistura, com origem esquemática em x=-81 (<b>PENDENTE DE VALIDAÇÃO</b>: ainda não conectada a uma rede de utilidades modelada). A linha amarela representa a pasta preparada e termina num bocal acima do primeiro tanque de lama (topo aproximado em y=6,9). Roteamento: <b>HIPÓTESE DE PROJETO</b>.</p>',
    'Tubulação de aço; identificação cromática esquemática',
    'Roteamento conceitual · descarga termina em y=7,3',
    'HIPÓTESE DE PROJETO · validar segregação e destino operacional'));

  const flow = (pts, speed = 1) => registry.flowPaths.push({
    curve: new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', .06),
    system: 'mud', speed });
  for (const branch of branchPaths) flow(branch, .45);
  flow(headerPath, .5);
  flow(cementFeedPath, .5);
  flow(cementHopperMixerPath, .5);
  flow(cementMixerPumpPath, .55);
  flow(waterLine, .65);
  flow(cementDischarge, .55);
  flow([[12, Y + 6, 12], [2, Y + 8.6, -4], [-12, Y + 7.4, -12], [-20, Y + 5.4, -14]], 1);
  flow([[-20, 7, -9], [-28, 6.4, 2], [-28, 6.4, 8]], .9);
  flow([[-28, 6.4, 8], [-6, 8, 6], [4, Y + 4, 3], [5.4, Y + 34, 1.6]], 1.2);
  return g;
}
