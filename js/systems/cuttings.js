import * as THREE from 'three';
import { M, box, cyl, sphere, pipeBetween, tubePath, valve, label, person, railing } from '../builders.js?v=5.17.0';
import { registerPart, registry } from '../catalog.js?v=5.17.0';
import { DECK_Y } from '../ship.js?v=5.17.0';

// MANEJO DE CASCALHOS — calha das peneiras, transportador helicoidal,
// secador, skips com contenção (zero discharge para OBM/SBM) e rota de
// descarga ao mar apenas para cascalho de fluido base água (WBM) permitido.
const Y = DECK_Y;
export function buildCuttings(scene) {
  const g = new THREE.Group(); scene.add(g);
  const add = (o, m) => { g.add(o); if (m) registerPart(o, m); return o; };
  const meta = (id, name, brief, detail, material, dimensions, standard) =>
    ({ id, system: 'mud', name, brief, detail, material, dimensions, standard });
  const cuttingsMat = new THREE.MeshStandardMaterial({ color: 0x5d4630, roughness: 1 });

  // ---------- calha coletora + transportador helicoidal inclinado ----------
  const conveyor = new THREE.Group();
  // calha aberta sob a descarga das 4 peneiras (z=-17,6, a bombordo delas)
  conveyor.add(box(21, .35, 2.1, M.steelDark, -14, Y + 2.35, -17.6));
  for (const dz of [-1.02, 1.02])
    conveyor.add(box(21, .95, .16, M.steelDark, -14, Y + 2.85, -17.6 + dz));
  conveyor.add(box(20.4, .3, 1.7, cuttingsMat, -14, Y + 2.62, -17.6));   // leito de cascalho
  for (let i = 0; i < 4; i++) {                                          // bocas de descarga das peneiras
    const x = -22 + i * 5.2;
    conveyor.add(pipeBetween([x, Y + 4.5, -16.6], [x, Y + 3.1, -17.6], .5, M.steelDark, 10));
  }
  for (const x of [-23.5, -17, -10.5, -4.5])                             // apoios da calha
    for (const dz of [-.85, .85])
      conveyor.add(pipeBetween([x, Y, -17.6 + dz], [x, Y + 2.35, -17.6 + dz], .12, M.steel));
  // helicoidal fechado inclinado: sobe da calha até o secador
  conveyor.add(pipeBetween([-4.2, Y + 2.9, -19.1], [-24.6, Y + 7.6, -19.1], .58, M.yellow, 14));
  for (const t of [.12, .38, .64, .9]) {                                 // mancais / flanges do tubo
    const x = -4.2 + (-24.6 + 4.2) * t, y = Y + 2.9 + 4.7 * t;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.62, .1, 8, 20), M.steelDark);
    ring.position.set(x, y, -19.1); ring.rotation.y = Math.PI / 2; ring.rotation.z = Math.atan2(4.7, -20.4);
    ring.castShadow = true; conveyor.add(ring);
  }
  conveyor.add(box(2.2, 1.8, 1.8, M.blue, -3.2, Y + 2.7, -19.1));        // motorredutor
  conveyor.add(cyl(.55, .55, 1.6, M.steelDark, -3.2, Y + 4.2, -19.1, 12));
  for (const [x, top] of [[-9, Y + 4.0], [-15, Y + 5.4], [-21, Y + 6.8]]) // torres de apoio
    conveyor.add(pipeBetween([x, Y, -19.1], [x, top, -19.1], .16, M.steel));
  add(conveyor, meta('cuttings-conveyor', 'Calha e transportador helicoidal de cascalho',
    'O cascalho que sai das peneiras cai na calha e um helicoidal fechado o leva ao secador, sem contato com o convés nem com o mar.',
    '<p>Transportadores helicoidais fechados são o arranjo <b>TÍPICO</b> para cascalho com lama base óleo/sintética (OBM/SBM): contenção total do ponto de geração ao skip. A inclinação vence o desnível até o secador elevado sobre o skip em enchimento (<b>HIPÓTESE DE PROJETO</b> deste arranjo).</p>',
    'Aço carbono, helicoide em aço antidesgaste, motorredutor elétrico',
    'Calha ~21 m · tubo helicoidal Ø ~1,1 m (hipótese)',
    'API RP 13C (processamento de fluidos/sólidos) · contenção OBM/SBM'));
  g.add(label('Transportador de cascalho', [-14, Y + 6.2, -18.4], '#b26bff', .75));

  // ---------- secador de cascalho (centrífuga vertical) sobre o skip ----------
  const dryer = new THREE.Group();
  const DX = -26.2, DZ = -18.4;
  for (const [ox, oz] of [[-1.9, -1.5], [1.9, -1.5], [-1.9, 1.5], [1.9, 1.5]])
    dryer.add(pipeBetween([DX + ox, Y, DZ + oz], [DX + ox * .8, Y + 5.2, DZ + oz * .8], .15, M.steel));
  dryer.add(box(4.6, .3, 3.8, M.steelDark, DX, Y + 5.35, DZ));           // plataforma
  dryer.add(railing([DX - 2.3, Y + 5.5, DZ + 1.9], [DX + 2.3, Y + 5.5, DZ + 1.9], M.yellow));
  dryer.add(cyl(1.55, 1.75, 3.4, M.orange, DX, Y + 7.3, DZ, 22));        // corpo da centrífuga
  dryer.add(cyl(.5, 1.55, 1.5, M.steelDark, DX, Y + 4.85, DZ, 22));      // cone de descarga de sólidos
  dryer.add(cyl(.85, .85, 1.3, M.blue, DX, Y + 9.6, DZ, 16));            // motor
  // cesto rotativo interno (pivot no eixo do secador, coordenadas locais)
  const basket = new THREE.Group(); basket.userData.noBatchSubtree = true;
  basket.position.set(DX, Y + 7.3, DZ);
  const basketWire = new THREE.MeshStandardMaterial({ color: 0xd7dde3, roughness: .4, metalness: .75, wireframe: true, side: THREE.DoubleSide });
  const basketMesh = new THREE.Mesh(new THREE.CylinderGeometry(1.18, .72, 2.7, 18, 6, true), basketWire);
  basketMesh.castShadow = true; basket.add(basketMesh);
  for (const [ry, rr] of [[-1.35, .72], [0, .95], [1.35, 1.18]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(rr, .07, 8, 28), M.steelDark);
    ring.rotation.x = Math.PI / 2; ring.position.y = ry; ring.castShadow = true; basket.add(ring);
  }
  basket.add(cyl(.2, .2, 3.6, M.steel, 0, .6, 0, 12));                        // eixo
  dryer.add(basket);
  registerPart(basket, meta('cuttings-dryer-basket', 'Cesto rotativo do secador de cascalho',
    'Tela cônica giratória: a força centrífuga espreme o fluido do cascalho contra a tela.',
    '<p>O cascalho entra pelo topo, é lançado contra a tela cônica e desce seco pelo cone de descarga; o fluido atravessa a tela e é coletado no anel externo. Rotação animada em torno do próprio eixo (pivot local). Tela e dimensões são <b>HIPÓTESE DE PROJETO</b> coerente com o corpo existente.</p>',
    'Tela de aço inoxidável/antidesgaste, eixo de aço',
    'Cesto Ø 1,4–2,4 m × 2,7 m (hipótese)',
    'API RP 13C (processamento de fluidos/sólidos)'));
  registry.animated.push((t) => { basket.rotation.y = t * 7; });
  // acionamento: acoplamento e guarda entre motor existente e eixo do cesto
  const drive = new THREE.Group(); drive.userData.noBatchSubtree = true;
  drive.add(cyl(.48, .48, .7, M.steelDark, DX, Y + 8.95, DZ, 16));
  drive.add(box(1.5, .85, 1.1, M.yellow, DX + 1.05, Y + 9.15, DZ));
  drive.add(pipeBetween([DX + .45, Y + 9.3, DZ], [DX + .85, Y + 9.6, DZ], .14, M.steelDark));
  dryer.add(drive);
  registerPart(drive, meta('cuttings-dryer-drive', 'Acionamento do secador de cascalho',
    'Acoplamento e guarda de transmissão entre o motor de topo e o eixo do cesto.',
    '<p>O motor existente no topo aciona o cesto por eixo vertical; a guarda protege o acoplamento. Potência/rotação não são especificadas (<b>PENDENTE DE VALIDAÇÃO</b> com fornecedor).</p>',
    'Aço, guarda de transmissão pintada',
    'Conjunto conceitual sobre o corpo do secador',
    'API RP 13C · hipótese de arranjo'));
  // coleta local: anel ao redor do cone + bocal curto até a linha de
  // recuperação JÁ existente (início em DX-1,4,Y+6,2,DZ+0,8) — sem duplicá-la.
  const collection = new THREE.Group(); collection.userData.noBatchSubtree = true;
  const trough = new THREE.Mesh(new THREE.TorusGeometry(1.62, .3, 10, 32), M.steelDark);
  trough.rotation.x = Math.PI / 2; trough.position.set(DX, Y + 6.05, DZ); trough.castShadow = true; collection.add(trough);
  collection.add(cyl(1.78, 1.6, .55, M.steel, DX, Y + 6.35, DZ, 24));
  collection.add(pipeBetween([DX - 1.15, Y + 6.1, DZ + .55], [DX - 1.4, Y + 6.2, DZ + .8], .24, M.pipe));
  dryer.add(collection);
  registerPart(collection, meta('cuttings-dryer-collection', 'Coleta de fluido recuperado do secador',
    'Anel coletor ao redor do cone que entrega o fluido espremido à linha de retorno aos tanques.',
    '<p>O fluido que atravessa a tela cai no anel coletor e sai pelo bocal para a linha de recuperação já modelada até os tanques de lama — esta fatia só detalha a coleta local, sem duplicar a linha.</p>',
    'Aço carbono/inóxidável, bocal flangeado',
    'Anel Ø ~3,5 m ao redor do cone (hipótese)',
    'API RP 13C · contenção OBM/SBM'));
  dryer.add(pipeBetween([-24.6, Y + 7.6, -19.1], [DX + .8, Y + 8.6, DZ], .5, M.yellow, 12)); // alimentação
  dryer.add(tubePath([[DX - 1.4, Y + 6.2, DZ + .8], [-29, Y + 2, -11], [-24, 10, -7], [-19, 7.2, -9]],
    .3, M.pipe, 40));                                                    // fluido recuperado → tanques
  const dryerValve = valve(.3, M.blue); dryerValve.position.set(DX - 2.2, Y + 4.4, -15.2); dryer.add(dryerValve);
  add(dryer, meta('cuttings-dryer', 'Secador de cascalho (cuttings dryer)',
    'Centrífuga vertical que espreme o fluido retido no cascalho: o fluido volta aos tanques e o sólido seco cai no skip.',
    '<p>Reduzir o óleo retido sobre o cascalho (<i>oil on cuttings</i>) diminui massa a transportar/tratar em terra e recupera fluido caro de OBM/SBM — função <b>TÍPICA</b> de secadores em navios sonda. Não torna o cascalho OBM/SBM descartável ao mar: ele continua contido para tratamento em terra (ex.: dessorção térmica).</p>',
    'Aço inoxidável / antidesgaste, tela cônica rotativa',
    'Corpo Ø ~3,2 m · elevado ~5,5 m sobre o skip (hipótese)',
    'API RP 13C (processamento de fluidos/sólidos) · boas práticas OBM/SBM'));
  g.add(label('Secador de cascalho', [DX, Y + 11.6, DZ], '#b26bff', .75));

  // ---------- skips + contenção ----------
  function skip(x, z, fill, rotY = 0) {
    const s = new THREE.Group(); s.position.set(x, Y, z); s.rotation.y = rotY;
    s.add(box(4.6, .25, 2.4, M.steelDark, 0, .35, 0));                   // fundo / skid
    for (const dz of [-1.12, 1.12]) s.add(box(4.6, 1.9, .14, M.yellow, 0, 1.4, dz));
    for (const dx of [-2.23, 2.23]) s.add(box(.14, 1.9, 2.4, M.yellow, dx, 1.4, 0));
    for (let i = 0; i < 5; i++)                                          // nervuras externas
      for (const dz of [-1.22, 1.22]) s.add(box(.18, 1.9, .1, M.steelDark, -1.8 + i * .9, 1.4, dz));
    if (fill > 0) {
      const load = box(4.2, .5, 2.0, cuttingsMat, 0, .75 + fill, 0); s.add(load);
      const mound = sphere(1.5, cuttingsMat, 0, .95 + fill, 0); mound.scale.set(1.35, .42, .62); s.add(mound);
    } else {
      s.add(box(4.7, .16, 2.5, M.steelDark, 0, 2.45, 0));                // tampa do skip cheio/fechado
    }
    for (const [ox, oz] of [[-2, -1], [2, -1], [-2, 1], [2, 1]]) {      // olhais de içamento
      const lug = box(.16, .55, .3, M.steelDark, ox, 2.55, oz); s.add(lug);
    }
    return s;
  }
  const skips = new THREE.Group();
  skips.add(skip(DX, DZ, 1.05));                                         // em enchimento, sob o secador
  skips.add(box(6.4, .5, 4.4, M.steelDark, DX, Y + .12, DZ));            // contenção sob o enchimento
  // pátio de skips fechados em fila no bordo de bombordo, a ré do guindaste
  skips.add(box(17.5, .5, 3.9, M.steelDark, -55.5, Y + .12, -18.8));     // laje de contenção
  for (const dz of [-20.6, -17.0])
    skips.add(box(17.5, .55, .25, M.yellow, -55.5, Y + .55, dz));        // muretas do dique
  for (const dx of [-64.1, -46.9])
    skips.add(box(.25, .55, 3.9, M.yellow, dx, Y + .55, -18.8));
  skips.add(skip(-50.2, -18.8, 0)); skips.add(skip(-55.5, -18.8, 0)); skips.add(skip(-60.8, -18.8, 0));
  const slops = cyl(1.2, 1.2, 3.2, M.steelDark, -45.4, Y + 1.6, -18.9, 18); // tanque de slops do dreno
  skips.add(slops);
  skips.add(tubePath([[-46.8, Y + .5, -18.8], [-45.9, Y + .7, -18.9], [-45.4, Y + 2.6, -18.9]], .16, M.pipe, 16));
  skips.add(person(-46.2, Y, -16.2, -1.9, 0xd8ff3d));
  add(skips, meta('cuttings-skips', 'Skips de cascalho e contenção (zero discharge)',
    'Cascalho OBM/SBM vai para skips tampados, içados pelo guindaste ao PSV e tratados em terra — nada é descartado ao mar.',
    '<p>Skip em enchimento sob o secador + pátio de skips fechados sobre dique de contenção com dreno para tanque de slops. Skips offshore típicos têm <b>REFERÊNCIA TÍPICA</b> de ~4–6 m³ e são içados como carga offshore (referência de classe DNV 2.7-1 / EN 12079 para contêineres offshore — aplicabilidade exata ao modelo de skip: <b>PENDENTE DE VALIDAÇÃO</b>). No Brasil, cascalho com fluido não aquoso é contido e destinado em terra, sem descarte ao mar. Skip cheio pesa da ordem de 8–11 t (<b>TÍPICO</b>): reforço de convés sob o pátio é item estrutural a validar (<b>PENDENTE</b>).</p>',
    'Aço carbono reforçado, tampa vedada, olhais de içamento',
    'Skip ~4,6 × 2,4 × 2,4 m · ~5 m³ (típico)',
    'DNV 2.7-1 / EN 12079 (classe, a validar) · contenção OBM/SBM'));
  g.add(label('Skips — zero discharge', [-55.5, Y + 5.4, -18.8], '#b26bff', .8));
  g.add(label('Skip em enchimento', [DX, Y + 3.6, DZ - 1.2], '#b26bff', .55));

  // ---------- estação de amostragem geológica ----------
  const sample = new THREE.Group();
  sample.add(box(2.6, .18, 1.1, M.steel, -3.4, Y + 1.05, -9.6));
  for (const [ox, oz] of [[-1.15, -.42], [1.15, -.42], [-1.15, .42], [1.15, .42]])
    sample.add(pipeBetween([-3.4 + ox, Y, -9.6 + oz], [-3.4 + ox, Y + 1.05, -9.6 + oz], .06, M.steel));
  for (let i = 0; i < 4; i++) sample.add(box(.42, .55, .3, i % 2 ? M.white : M.orange, -4.3 + i * .62, Y + 1.42, -9.6));
  sample.add(cyl(.3, .38, .8, M.steelDark, -2.5, Y + 1.55, -9.6, 12));   // peneira de amostra
  sample.add(person(-3.4, Y, -8.2, Math.PI, 0xffffff));
  add(sample, meta('cuttings-sampling', 'Estação de amostragem de cascalho',
    'Amostras do cascalho são lavadas, descritas e ensacadas para a geologia acompanhar a formação perfurada.',
    '<p>O cascalho é a única amostra direta da rocha durante a perfuração sem testemunhagem: descrição litológica, shows de hidrocarboneto e arquivamento de amostras secas/úmidas são rotina <b>TÍPICA</b> da equipe de mud logging.</p>',
    'Bancada de aço inoxidável, sacos de amostra',
    'Bancada ~2,6 m (hipótese)',
    'Rotina de mud logging / geologia de poço'));
  g.add(label('Amostragem', [-3.4, Y + 3.4, -9.6], '#b26bff', .55));

  // ---------- rota WBM: descarga ao mar só se permitida + pluma didática ----------
  const discharge = new THREE.Group();
  discharge.add(pipeBetween([-4.2, Y + 3.0, -17.6], [-4.2, Y + 2.2, -22.6], .42, M.steelDark, 12));
  discharge.add(pipeBetween([-4.2, Y + 2.2, -22.6], [-4.2, Y + .6, -22.9], .42, M.steelDark, 12));
  discharge.add(pipeBetween([-4.2, Y, -20.6], [-4.2, Y + 2.35, -21.8], .12, M.steel)); // escora fora de bordo
  const dv = valve(.38, M.pipeRed); dv.position.set(-4.2, Y + 2.75, -19.6); discharge.add(dv);
  discharge.add(box(1.5, 1.0, .12, M.white, -4.2, Y + 4.3, -19.6));      // placa de aviso
  add(discharge, meta('wbm-discharge', 'Descarga de cascalho WBM (rota condicionada)',
    'Cascalho de fluido base água só pode ser descartado ao mar se a licença ambiental permitir; a válvula fica fechada por padrão.',
    '<p>Rota <b>condicionada</b>: cascalho OBM/SBM nunca usa esta linha (contenção total nos skips). Para WBM, o descarte depende de licença e condições do órgão ambiental. A pluma animada aparece só no raio-X do sistema de lama, como representação didática da dispersão — não é descarte rotineiro no modo realista.</p>',
    'Aço carbono, válvula gaveta com placa de aviso',
    'Calha Ø ~0,85 m fora de bordo (hipótese)',
    'Licença ambiental aplicável · contenção OBM/SBM'));
  g.add(label('Descarga WBM — só se permitida', [-4.2, Y + 6.0, -20.5], '#ffb26b', .6));

  // pluma de partículas (só raio-X + lama ativa)
  const N = 260, pos = new Float32Array(N * 3), seed = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { seed[i * 3] = Math.random(); seed[i * 3 + 1] = Math.random() * 2 - 1; seed[i * 3 + 2] = Math.random() * 2 - 1; }
  const plumeGeo = new THREE.BufferGeometry();
  plumeGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const plume = new THREE.Points(plumeGeo, new THREE.PointsMaterial({
    color: 0xa9825a, size: .55, transparent: true, opacity: .5, depthWrite: false }));
  plume.visible = false; plume.frustumCulled = false; g.add(plume);
  registry.animated.push((t, dt, app) => {
    const on = app.mode === 'xray' && app.activeSystems.has('mud');
    plume.visible = on;
    if (!on) return;
    for (let i = 0; i < N; i++) {
      const f = (seed[i * 3] + t * .055) % 1;                            // fração da queda
      const spread = .4 + f * 5.5;
      pos[i * 3] = -4.2 + seed[i * 3 + 1] * spread + f * f * 7;          // deriva com a corrente
      pos[i * 3 + 1] = Y + .4 - f * 52;                                  // afunda abaixo do casco
      pos[i * 3 + 2] = -23 + seed[i * 3 + 2] * spread * .7 - f * 4;
    }
    plumeGeo.attributes.position.needsUpdate = true;
  });

  const flow = (pts, speed = .9) => registry.flowPaths.push({
    curve: new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', .06),
    system: 'mud', speed });
  flow([[-6, Y + 3.0, -17.6], [-14, Y + 3.0, -17.6], [-20, Y + 5.4, -19.1], [DX, Y + 8.4, DZ], [DX, Y + 4.6, DZ]], .8);
  flow([[DX - 1.4, Y + 6.2, DZ + .8], [-29, Y + 2, -11], [-24, 10, -7], [-19, 7.2, -9]], 1);
  return g;
}
