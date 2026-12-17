import * as THREE from 'three';
import { M, box, cyl, sphere, pipeBetween, tubePath, valve, label } from '../builders.js?v=5.11.1';
import { registerPart, registry } from '../catalog.js?v=5.11.1';
import { DECK_Y } from '../ship.js?v=5.11.1';

// =====================================================================
// SEGURANÇA — firewater, deluge, detecção, ESD e abandono
// =====================================================================
const Y = DECK_Y;

export function buildSafety(scene) {
  const g = new THREE.Group(); scene.add(g);
  const add = (obj, m) => { g.add(obj); if (m) registerPart(obj, m); return obj; };
  const meta = (id, name, brief, detail, material, dimensions, standard = 'IMO MODU Code · SOLAS · NFPA 15/72 (ref.)') =>
    ({ id, system: 'safety', name, brief, detail, material, dimensions, standard });

  // Anel principal de firewater no convés aberto. O ramal de vante termina
  // em x=60 com fechamento transversal: a diagonal anterior (66→100)
  // atravessava a projeção das acomodações. z=±19,6 fica dentro do
  // guarda-corpo (z=±20,4); caixa de mangueira chega a 20,3.
  const ring = new THREE.Group();
  for (const s of [-1, 1]) {
    ring.add(pipeBetween([-104, Y + 2.2, s * 19.6], [60, Y + 2.2, s * 19.6], .3, M.pipeRed));
    for (let x = -96; x <= 48; x += 24) {
      const hydrant = new THREE.Group();
      hydrant.add(pipeBetween([x, Y, s * 19.6], [x, Y + 2.2, s * 19.6], .16, M.pipeRed));
      const v = valve(.3, M.pipeRed); v.position.set(x, Y + 1.2, s * 19.6); hydrant.add(v);
      hydrant.add(box(1.5, 1.9, .8, M.pipeRed, x + 2.2, Y + 1, s * 19.9));   // caixa de mangueira
      ring.add(hydrant);
      // filho registrado antes do pai: registerPart só atribui partId a mesh
      // sem um, então cada hidrante mantém identidade/metadados próprios.
      registerPart(hydrant, meta(
        `fire-hydrant-${s > 0 ? 'stbd' : 'port'}-${x < 0 ? 'm' : ''}${Math.abs(x)}`, // sinal no id: |x| colidiria -48/48
        `Hidrante ${s > 0 ? 'boreste' : 'bombordo'} — estação x=${x}`,
        'Hidrante de incêndio com válvula de isolamento e caixa de mangueira.',
        '<p>Estação de conexão para mangueira da rede principal de firewater.</p><p><b>Classificação: HIPÓTESE DE PROJETO.</b> Posição e configuração esquemáticas; pressão, vazão e cobertura dependem de dimensionamento hidráulico não representado.</p>',
        'Aço carbono revestido, válvula e conexão de bronze/inox',
        'Ramal DN 65–100 (hipótese de projeto)',
        'IMO MODU Code · SOLAS II-2 · NFPA 14 (referências)'));
    }
  }
  // Fechamento transversal em x=60, antes das acomodações. Sobre o pipe
  // deck (x até 61, z −13…−4,2, topo ≈ Y+2,3) o trecho sobe para Y+3,4
  // para não intersectar os feixes de tubos nem os protetores em x=59,8.
  const crossPts = [[60, Y + 2.2, 19.6], [60, Y + 2.2, -2], [60, Y + 3.4, -2],
    [60, Y + 3.4, -15], [60, Y + 2.2, -15], [60, Y + 2.2, -19.6]];
  for (let i = 0; i < crossPts.length - 1; i++)
    ring.add(pipeBetween(crossPts[i], crossPts[i + 1], .3, M.pipeRed));
  ring.add(pipeBetween([-104, Y + 2.2, -19.6], [-104, Y + 2.2, 19.6], .3, M.pipeRed));
  // bombas de incêndio (dentro do casco, visíveis no raio-X), individualizadas
  const firePumps = [
    { id: 'fire-pump-main-port', name: 'Bomba principal de incêndio — bombordo', x: -70, z: -12, role: 'principal' },
    { id: 'fire-pump-main-stbd', name: 'Bomba principal de incêndio — boreste', x: -70, z: 12, role: 'principal' },
    { id: 'fire-pump-emergency', name: 'Bomba de incêndio de emergência', x: 52, z: 0, role: 'emergência' },
  ];
  for (const pump of firePumps) {
    const unit = new THREE.Group();
    const body = cyl(1.5, 1.5, 4.6, M.pipeRed, pump.x, 3.4, pump.z, 16);
    body.rotation.z = Math.PI / 2;
    unit.add(body);
    unit.add(box(3.4, 3, 3, M.steelDark, pump.x + 4.6, 3.2, pump.z));
    unit.add(pipeBetween([pump.x, 5.6, pump.z], [pump.x, Y + 2.2, pump.z > 0 ? 19.6 : -19.6], .26, M.pipeRed));
    ring.add(unit);
    registerPart(unit, meta(pump.id, pump.name,
      `Conjunto de bombeamento de firewater — serviço ${pump.role}.`,
      '<p>Conjunto esquemático de bomba, acionamento e conexão ao anel principal.</p><p><b>Classificação: HIPÓTESE DE PROJETO.</b> Arquitetura elétrica/diesel, redundância, sucção, vazão, pressão e autonomia exigiriam projeto hidráulico; nenhuma capacidade é declarada.</p>',
      'Bomba centrífuga e acionamento industrial; tubulação de aço revestido',
      'Conjunto esquemático; dimensões e capacidade não especificadas',
      'IMO MODU Code · SOLAS II-2 · NFPA 20 (referências)'));
  }
  add(ring, meta('firewater', 'Rede de incêndio (firewater)',
    'Anel principal de firewater no convés aberto, hidrantes, caixas de mangueira e três conjuntos de bombeamento.',
    '<p>O circuito fecha transversalmente em x=60 (antes das acomodações) e na popa em x=-104; hidrantes e bombas têm fichas individuais. Deluge e espuma permanecem consumidores separados, sem duplicação de coletores ou monitores.</p><p><b>Classificação: HIPÓTESE DE PROJETO.</b> Traçado esquemático: não se afirma cobertura integral, dois jatos simultâneos em qualquer ponto, pressão residual, vazão ou redundância certificada.</p>',
    'Tubulação de aço carbono revestida / Cu-Ni, pintura vermelha',
    'Anel principal esquemático · diâmetro e capacidade a dimensionar'));
  g.add(label('Firewater', [-60, Y + 6.5, 19.6], '#ff3355', .9));

  // monitores de incêndio
  const monitors = new THREE.Group();
  // monitor de vante em (56,0): fora da projeção das acomodações (era 64,0)
  for (const [x, z] of [[-44, 17], [-44, -17], [34, 17], [34, -17], [56, 0]]) {
    monitors.add(cyl(.5, .7, 3.4, M.pipeRed, x, Y + 1.7, z, 12));
    const barrel = pipeBetween([x, Y + 3.6, z], [x + 2.6, Y + 5.4, z + (z > 0 ? 2.4 : -2.4)], .26, M.pipeRed);
    monitors.add(barrel);
    monitors.add(sphere(.42, M.steelDark, x, Y + 3.6, z));
  }
  add(monitors, meta('fire-monitors', 'Monitores de incêndio',
    'Canhões de água/espuma telecomandados que protegem drill floor, área de teste e convés de carga.',
    '<p>Operados da sala de controle, lançam jato a dezenas de metros sem expor tripulante ao calor.</p><p><b>Classificação: HIPÓTESE DE PROJETO.</b> Posições e alcance esquemáticos; vazão, pressão e cobertura dependem de dimensionamento hidráulico não representado.</p>',
    'Bronze/aço inoxidável',
    'Alcance ~60–80 m (hipótese típica, não certificada)'));

  // Detecção de gás/fogo + estações ESD, pontos individualizados e fora
  // das acomodações (removidos o detector em (70,14) e o ESD em (88,18)).
  const detection = new THREE.Group();
  const detectorSpots = [
    { x: -88, z: 10, type: 'gas', name: 'Detector IR de gás — popa', area: 'popa' },
    { x: -60, z: 0, type: 'h2s', name: 'Detector H₂S — área de processo', area: 'processo' },
    { x: -41, z: 16, type: 'flame', name: 'Detector UV/IR de chama — bombordo', area: 'processo' },
    { x: -27, z: 15, type: 'gas', name: 'Detector IR de gás — perfuração bombordo', area: 'perfuração' },
    { x: -14, z: 16, type: 'flame', name: 'Detector UV/IR de chama — perfuração', area: 'perfuração' },
    { x: 8, z: 10, type: 'gas', name: 'Detector IR de gás — perfuração central', area: 'perfuração' },
    { x: 8, z: -10, type: 'h2s', name: 'Detector H₂S — perfuração boreste', area: 'perfuração' },
    { x: 30, z: 14, type: 'flame', name: 'Detector UV/IR de chama — boreste', area: 'convés aberto' },
    { x: 48, z: -14, type: 'gas', name: 'Detector IR de gás — convés boreste', area: 'convés aberto' },
    { x: 58, z: 12, type: 'gas', name: 'Detector IR de gás — limite de vante', area: 'convés aberto' },
  ];
  const detectorKind = {
    gas: ['gás combustível', 'infravermelho (IR)', 'Detector fixo industrial, invólucro Ex/IP66'],
    h2s: ['H₂S', 'sensor eletroquímico', 'Detector fixo industrial, invólucro Ex/IP66'],
    flame: ['chama', 'óptico UV/IR', 'Detector óptico UV/IR, invólucro industrial Ex'],
  };
  detectorSpots.forEach((spot, i) => {
    const [what, tech, material] = detectorKind[spot.type];
    const sensor = new THREE.Group();
    sensor.add(pipeBetween([spot.x, Y, spot.z], [spot.x, Y + 3.2, spot.z], .08, M.steelDark));
    sensor.add(box(.55, .55, .55, spot.type === 'flame' ? M.orange : M.yellow, spot.x, Y + 3.5, spot.z));
    const eye = sphere(.14, new THREE.MeshStandardMaterial({
      color: 0xff2222, emissive: 0xdd1111, emissiveIntensity: 2,
    }), spot.x, Y + 3.5, spot.z + .34);
    eye.userData.noBatch = true;
    sensor.add(eye);
    detection.add(sensor);
    registerPart(sensor, meta(`detector-${spot.type}-${i + 1}`, spot.name,
      `Ponto de detecção de ${what} na área de ${spot.area}.`,
      `<p>Sensor esquemático de ${what} por tecnologia ${tech}.</p><p><b>Classificação: HIPÓTESE DE PROJETO.</b> Quantidade, altura, orientação, setpoints, votação lógica e cobertura exigiriam estudo de dispersão e classificação de áreas; nenhum alcance certificado é declarado.</p>`,
      material,
      'Ponto de instalação esquemático; altura de referência 3,5 m',
      'IMO MODU Code · IEC 60079 · IEC 61511 (referências)'));
    registry.animated.push((t) => {
      eye.material.emissiveIntensity = 1.2 + Math.sin(t * 2.4 + i * 1.7) * 1.1;
    });
  });
  const esdStations = [
    { x: 19, z: 12, id: 'esd-station-drilling', name: 'Estação ESD manual — perfuração' },
    { x: -8, z: 18, id: 'esd-station-port', name: 'Estação ESD manual — bombordo' },
    { x: 58, z: 16, id: 'esd-station-forward', name: 'Estação ESD manual — limite de vante' },
  ];
  for (const station of esdStations) {
    const panel = new THREE.Group();
    panel.add(box(.9, 1.5, .5, M.pipeRed, station.x, Y + 1.5, station.z));
    panel.add(sphere(.2, M.yellow, station.x, Y + 1.9, station.z + .3));
    detection.add(panel);
    registerPart(panel, meta(station.id, station.name,
      'Estação manual de parada de emergência com acionamento local.',
      '<p>Representação do hardware de um ponto manual de solicitação de ESD.</p><p><b>Classificação: HIPÓTESE DE PROJETO.</b> Níveis de parada, votação, circuitos, segregação e ações finais não são implementados por este elemento visual.</p>',
      'Caixa industrial vermelha, botão de emergência amarelo',
      'Painel esquemático ~0,9 × 1,5 m',
      'IMO MODU Code · IEC 61511 · IEC 60079 (referências)'));
  }
  add(detection, meta('detection-esd', 'Detecção de gás/fogo e estações ESD',
    'Dez pontos identificados de detecção de gás, H₂S e chama, além de três estações ESD manuais.',
    '<p>Sensores e estações têm fichas individuais e ficam no convés aberto, fora das acomodações. Não há lógica funcional de votação, alarme, fechamento de válvulas ou ESD automático nesta fatia: os pontos representam a instalação física esquemática.</p><p><b>Classificação: HIPÓTESE DE PROJETO.</b> Cobertura de detecção não calculada.</p>',
    'Sensores infravermelhos/eletroquímicos/UV-IR, caixas IP66',
    'Pontos distribuídos no convés aberto; cobertura não calculada',
    'IMO MODU Code · IEC 60079 (áreas classificadas)'));
  g.add(label('Detecção + ESD', [-27, Y + 8, 15], '#ff3355', .9));

  // baleeira de queda livre na popa + balsas (suportes em múltiplos z/longitudinal p/ corte lateral)
  const abandon = new THREE.Group();
  const rampAng = .42, rampCos = Math.cos(rampAng), rampSin = Math.sin(rampAng);
  for (const s of [-1, 1]) {
    const zc = s * 11;
    const ramp = box(15, .7, 4.6, M.steelDark, -106, Y + 7.5, zc);
    ramp.rotation.z = rampAng; abandon.add(ramp);
    // trilhos-guia amarelos ao longo da rampa
    for (const sd of [-1, 1]) {
      const rail = box(14.6, .35, .28, M.yellow, -106, Y + 7.95, zc + sd * 1.95);
      rail.rotation.z = rampAng; abandon.add(rail);
    }
    // pórticos de sustentação redundantes (3 estações longitudinais × 3 planos em z)
    const stations = [-5.5, 0, 5.5];
    const zOffs = [-1.85, 0, 1.85];
    const stPos = stations.map((lx) => ({
      x: -106 + lx * rampCos,
      y: Y + 7.5 + lx * rampSin - .35,
    }));
    stPos.forEach((p, idx) => {
      abandon.add(box(.5, .36, 4.2, M.steelDark, p.x, p.y - .15, zc));
      const midY = Y + (p.y - Y) * .5;
      abandon.add(pipeBetween([p.x, midY, zc - 1.85], [p.x, midY, zc + 1.85], .12, M.steelDark));
      for (const zOff of zOffs) {
        abandon.add(pipeBetween([p.x, Y, zc + zOff], [p.x, p.y, zc + zOff], .18, M.steelDark));
        if (idx < stPos.length - 1) {
          const nxt = stPos[idx + 1];
          abandon.add(pipeBetween([p.x, Y + .5, zc + zOff], [nxt.x, nxt.y - .3, zc + zOff], .11, M.steelDark));
        }
      }
    });
    // plataforma e escada de embarque na extremidade superior da rampa;
    // escada deslocada para dentro p/ não atravessar os contêineres de popa
    abandon.add(box(2.6, .32, 4.2, M.steelDark, -99.8, Y + 9.8, zc));
    const stairZ = zc - s * 2.6;
    for (const sd of [-1, 1]) {
      abandon.add(pipeBetween([-98.8, Y, zc + sd * 1.7], [-98.8, Y + 9.8, zc + sd * 1.7], .16, M.steelDark));
      abandon.add(pipeBetween([-94.8, Y, stairZ + sd * 1.0], [-98.8, Y + 9.8, stairZ + sd * 1.0], .12, M.yellow));
    }
    for (let k = 0; k < 8; k++) {
      const t = (k + .5) / 8;
      abandon.add(box(.75, .14, 2.2, M.steelDark, -94.8 - t * 4.0, Y + t * 9.8, stairZ));
    }
    const boat = new THREE.Group(); boat.position.set(-103, Y + 10.6, zc); boat.rotation.z = rampAng;
    const hullB = box(9.5, 3, 3.6, M.orange, 0, 0, 0); boat.add(hullB);
    boat.add(box(8.4, 1.7, 3.1, M.orange, .3, 2.1, 0));
    boat.add(box(8.5, .9, 3.2, M.glass, .3, 2.4, 0));
    // patins de quilha apoiados na rampa, verdugo, faixa superior e escotilha traseira
    for (const sd of [-1, 1]) {
      boat.add(box(7.8, .35, .45, M.steelDark, -.2, -1.65, sd * 1.05));
      boat.add(box(9.2, .22, .16, M.rubber, 0, .4, sd * 1.84));
    }
    boat.add(box(6.6, .1, .65, M.white, .2, 3.0, 0));
    boat.add(box(.24, 1.55, 1.35, M.white, 4.6, .75, 0));
    boat.add(box(.26, 1.15, .95, M.steelDark, 4.64, .75, 0));
    // trava de retenção na popa da cápsula
    abandon.add(pipeBetween([-99.4, Y + 9.9, zc], [-98.7, Y + 12.1, zc], .18, M.yellow));
    abandon.add(boat);
    for (let i = 0; i < 4; i++) {
      abandon.add(box(1.5, .45, 1.2, M.steelDark, -92 + i * 2.6, Y + .22, s * 18.6));
      const raft = cyl(1.05, 1.05, 1.7, M.white, -92 + i * 2.6, Y + 1.2, s * 18.6, 14);
      raft.rotation.x = Math.PI / 2;
      abandon.add(raft);
    }
  }
  add(abandon, meta('freefall-lifeboats', 'Baleeiras de queda livre e balsas',
    'Cápsulas laranja em rampas na popa: soltam e caem no mar com a tripulação dentro, longe do fogo.',
    '<p>Complementam as baleeiras de pescante das acomodações. Capacidade total de abandono deve ser ≥ 200% da tripulação somando bordos e balsas infláveis em berços.</p>',
    'GRP laranja internacional, rampa de aço',
    '9,5 m · 50–70 pessoas cada (típico)',
    'SOLAS LSA Code'));
  g.add(label('Queda livre', [-103, Y + 17, 11], '#ff3355', .9));

  // fluxo firewater
  const flow = (points, speed = 1.3) => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', .05);
    registry.flowPaths.push({ curve, system: 'safety', speed });
  };
  const flowRun = (group, points, radius, material, speed = 1.3) => {
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i], b = points[i + 1];
      group.add(pipeBetween(a, b, radius, material));
    }
    flow(points, speed);
  };
  const setMeshesVisible = (root, visible) => root.traverse((o) => {
    if (o.isMesh) o.visible = visible;
  });
  const makeDelugeZone = ({ id, name, area, header, feed, nozzles, valvePosition, dimensions,
    supportBaseY = Y }) => {
    const zone = new THREE.Group();
    zone.userData.noBatchSubtree = true;
    zone.visible = false;
    flowRun(zone, feed, .16, M.blue);
    flowRun(zone, header, .13, M.blue);
    // suportes esquemáticos do coletor até o convés (zona só aparece no raio-X)
    const supportPts = header.filter((_, i) => i < header.length - 1 && (header.length <= 5 || i % 2 === 0));
    for (const [x, y, z] of supportPts)
      zone.add(pipeBetween([x, supportBaseY, z], [x, y, z], .07, M.steelDark));
    const v = valve(.34, M.pipeRed);
    v.position.set(...valvePosition);
    zone.add(v);
    const spray = new THREE.Group();
    spray.visible = false;
    const sprayMat = new THREE.MeshBasicMaterial({
      color: 0x9fdcff, transparent: true, opacity: .14, depthWrite: false, side: THREE.DoubleSide,
    });
    for (const [x, y, z, dx, dz] of nozzles) {
      flowRun(zone, [[x, y, z], [x, y - .42, z]], .07, M.blue);
      const head = cyl(.13, .2, .28, M.blue, x, y - .52, z, 10);
      zone.add(head);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(.9, 5.2, 9, 1, true), sprayMat);
      cone.position.set(x + dx * .8, y - 3.1, z + dz * .8);
      cone.rotation.z = Math.PI;
      cone.userData.noBatch = true;
      cone.userData.partId = id;
      cone.userData.system = 'safety';
      cone.userData.origMaterial = sprayMat;
      spray.add(cone);
    }
    spray.userData.noBatchSubtree = true;
    g.add(spray);
    const description = `<p>Zona esquemática de dilúvio para ${area}, alimentada pela rede de firewater e com válvula de atuação local. Bicos e cones translúcidos são representação visual, não cálculo de cobertura ou desempenho.</p><p><b>Classificação: HIPÓTESE DE PROJETO.</b> Posição, quantidade de bicos, traçado e dimensões são hipóteses para visualização; vazão, pressão, simultaneidade e certificação exigem engenharia do navio.</p>`;
    add(zone, meta(id, name,
      `Coletor, válvula de dilúvio e bicos esquemáticos dedicados à zona ${area}.`,
      description,
      'Tubulação de aço carbono revestida, bicos de bronze/inox e válvula de dilúvio',
      dimensions,
      'IMO MODU Code · NFPA 15 (referências típicas)'));
    const valveMeshes = new Set();
    v.traverse((o) => { if (o.isMesh) valveMeshes.add(o); });
    zone.traverse((o) => {
      if (!o.isMesh) return;
      o.visible = false;
      if (!valveMeshes.has(o)) o.raycast = () => {};
    });
    let zoneOn = false, sprayOn = false;
    registry.animated.push((t, dt, state) => {
      const visible = state.mode === 'xray' && state.activeSystems.has('safety');
      if (visible !== zoneOn) {
        zone.visible = visible;
        setMeshesVisible(zone, visible);
        zoneOn = visible;
      }
      const active = visible && state.flow;
      if (active !== sprayOn) { spray.visible = active; sprayOn = active; }
      if (active) sprayMat.opacity = .11 + (Math.sin(t * 2.1) + 1) * .025;
    });
  };

  // Deluge fora do flare: cada linha física tem partículas no mesmo trecho.
  makeDelugeZone({
    id: 'deluge-moonpool', name: 'Dilúvio — moonpool', area: 'moonpool',
    header: [[-1, Y + 11.5, -9], [17, Y + 11.5, -9], [17, Y + 11.5, 9],
      [-1, Y + 11.5, 9], [-1, Y + 11.5, -9]],
    feed: [[8, Y + 2.2, 19.6], [8, Y + 2.2, 17], [8, Y + 11.5, 17], [8, Y + 11.5, 9]],
    nozzles: [
      [1, Y + 11.5, -9, 0, 1], [8, Y + 11.5, -9, 0, 1], [15, Y + 11.5, -9, 0, 1],
      [1, Y + 11.5, 9, 0, -1], [8, Y + 11.5, 9, 0, -1], [15, Y + 11.5, 9, 0, -1],
    ],
    valvePosition: [8, Y + 11.5, 17], dimensions: 'Coletor perimetral esquemático ~18 × 18 m',
    supportBaseY: Y + 10.4,
  });
  makeDelugeZone({
    id: 'deluge-drill-floor', name: 'Dilúvio — convés de perfuração', area: 'convés de perfuração',
    header: [[-5, Y + 18, -15.1], [21, Y + 18, -15.1], [21, Y + 18, 15.1],
      [-5, Y + 18, 15.1], [-5, Y + 18, -15.1]],
    feed: [[8, Y + 2.2, 19.6], [8, Y + 2.2, 18.6], [8, Y + 18, 18.6], [8, Y + 18, 15.1]],
    nozzles: [
      [-3, Y + 18, -15.1, 0, 1], [8, Y + 18, -15.1, 0, 1], [19, Y + 18, -15.1, 0, 1],
      [-3, Y + 18, 15.1, 0, -1], [8, Y + 18, 15.1, 0, -1], [19, Y + 18, 15.1, 0, -1],
    ],
    valvePosition: [8, Y + 18, 18.6], dimensions: 'Coletor perimetral esquemático ~26 × 30 m',
  });
  makeDelugeZone({
    id: 'deluge-process', name: 'Dilúvio — processo/separador', area: 'área de processo e separador',
    header: [[-50, Y + 16, 8], [-8, Y + 16, 8], [-8, Y + 16, 20.2],
      [-50, Y + 16, 20.2], [-50, Y + 16, 8]],
    feed: [[-45, Y + 2.2, 19.6], [-45, Y + 16, 19.6], [-45, Y + 16, 8]],
    nozzles: [
      [-45, Y + 16, 8, 0, 1], [-35, Y + 16, 8, 0, 1], [-20, Y + 16, 8, 0, 1],
      [-45, Y + 16, 20.2, 0, -1], [-35, Y + 16, 20.2, 0, -1], [-20, Y + 16, 20.2, 0, -1],
      [-8, Y + 16, 14, -1, 0],
    ],
    valvePosition: [-45, Y + 16, 19.6], dimensions: 'Coletor perimetral esquemático ~42 × 12 m',
  });
  const heliDelugeRing = [];
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    heliDelugeRing.push([110 + Math.cos(a) * 14.5, Y + 18.5, Math.sin(a) * 14.5]);
  }
  makeDelugeZone({
    id: 'deluge-helideck', name: 'Dilúvio — helideck', area: 'helideck',
    header: heliDelugeRing,
    feed: [[60, Y + 2.2, 19.6], [66, Y + 2.2, 19.6], [66, Y + 2.2, 19], [90, Y + 2.2, 19], [98, Y + 2.2, 17.8], [104, Y + 2.2, 15],
      [110, Y + 18.5, 14.5]],
    nozzles: heliDelugeRing.slice(0, 8).map(([x, y, z]) => {
      const dx = 110 - x, dz = -z;
      const len = Math.hypot(dx, dz) || 1;
      return [x, y, z, dx / len, dz / len];
    }),
    valvePosition: [110, Y + 18.5, 14.5], dimensions: 'Anel esquemático Ø ~29 m',
    supportBaseY: Y + 16.3,
  });

  // Concentrado/proporcionador alimenta monitores já modelados; não duplica DIFFS.
  const foamSystem = new THREE.Group();
  foamSystem.userData.noBatchSubtree = true;
  const foamSkid = new THREE.Group();
  foamSkid.add(box(6, .24, 3.2, M.steelDark, 52, Y + .16, 4.5));
  foamSkid.add(cyl(1.15, 1.15, 2.5, M.white, 50, Y + 1.55, 4.5, 24));
  foamSkid.add(cyl(1.2, 1.2, .22, M.steelDark, 50, Y + .3, 4.5, 24));
  foamSkid.add(cyl(.22, .22, .45, M.pipe, 50, Y + 2.95, 4.5, 12));
  foamSkid.add(box(2.5, 1.8, 1.8, M.yellow, 53.5, Y + 1.05, 4.5));
  foamSkid.add(box(.8, .8, .7, M.steelDark, 54.2, Y + 2.35, 4.5));
  const foamLines = new THREE.Group();
  foamLines.userData.noBatchSubtree = true;
  flowRun(foamLines, [[59.5, Y + 2.2, 19.6], [59.5, Y + 1.9, 19.6],
    [59.5, Y + 1.9, 4.5], [53.5, Y + 1.9, 4.5]], .11, M.blue);
  flowRun(foamLines, [[53.5, Y + 2.3, 4.5], [59.5, Y + 3.5, 4.5], [59.5, Y + 3.5, 19],
    [90, Y + 3.5, 19], [98, Y + 3.5, 17.8], [102, Y + 3.5, 16], [110, Y + 17.2, 14.8]],
  .1, M.yellow, 1.05);
  flowRun(foamLines, [[50, Y + 2.8, 4.5], [52, Y + 2.8, 4.5],
    [52, Y + 2.3, 4.5], [53.5, Y + 2.3, 4.5]], .08, M.orange, 1.05);
  const heliFoamRing = [];
  for (let i = 0; i <= 8; i++) {
    const a = -Math.PI / 2 + (i / 8) * Math.PI * 2;
    heliFoamRing.push([110 + Math.cos(a) * 14.8, Y + 17.2, Math.sin(a) * 14.8]);
  }
  flowRun(foamLines, heliFoamRing, .1, M.yellow, 1.05);
  const heliFoamOutlets = [
    [110 + Math.cos(.6) * 11.6, Y + 17.4, Math.sin(.6) * 11.6],
    [110 + Math.cos(2.5) * 11.6, Y + 17.4, Math.sin(2.5) * 11.6],
    [110 + Math.cos(4.4) * 11.6, Y + 17.4, Math.sin(4.4) * 11.6],
  ];
  const heliRingNodes = [heliFoamRing[2], heliFoamRing[4], heliFoamRing[6]];
  heliFoamOutlets.forEach((outlet, i) => flowRun(foamLines,
    [heliRingNodes[i], [outlet[0], Y + 17.2, outlet[2]], outlet], .1, M.yellow, 1.05));
  foamSystem.add(foamSkid, foamLines);
  add(foamSystem, meta('foam-system', 'Espuma — tanque e proporcionador',
    'Tanque de concentrado e proporcionador em skid com ramal esquemático para o DIFFS existente no helideck.',
    '<p>O proporcionador mistura concentrado de espuma à água de incêndio. Os ramais ilustram alimentação dos três monitores DIFFS já modelados no helideck; nenhum monitor adicional foi criado.</p><p><b>Classificação: HIPÓTESE DE PROJETO.</b> Localização, traçado e dimensões do skid/linhas são esquemáticos. Tipo de concentrado, proporção, vazão, autonomia e desempenho não estão especificados nem são declarados como capacidade real.</p>',
    'Tanque de concentrado em aço revestido, skid de aço carbono, tubulação identificada',
    'Skid ~6 × 3,2 m · tanque esquemático Ø 2,3 m × 2,5 m',
    'NFPA 11 · CAP 437 · IMO MODU Code (referências)'));
  foamLines.visible = false;
  foamLines.traverse((o) => {
    if (o.isMesh) { o.visible = false; o.raycast = () => {}; }
  });
  let foamLinesOn = false;
  registry.animated.push((t, dt, state) => {
    const visible = state.mode === 'xray' && state.activeSystems.has('safety');
    if (visible !== foamLinesOn) {
      foamLines.visible = visible;
      setMeshesVisible(foamLines, visible);
      foamLinesOn = visible;
    }
  });

  // Marcação fixa de evacuação: é pintura/sinalização, não tubulação nem fluxo.
  const escape = new THREE.Group();
  escape.userData.noBatchSubtree = true;
  const routeMat = new THREE.MeshStandardMaterial({
    color: 0x9ee83e, emissive: 0x263e0b, emissiveIntensity: .35, roughness: .8,
  });
  const addRoute = (points) => {
    for (let i = 0; i < points.length - 1; i++)
      escape.add(pipeBetween(points[i], points[i + 1], .085, routeMat));
  };
  const deckPoint = (x, z) => [x, Y + .14, z];
  for (const s of [-1, 1]) {
    addRoute([
      deckPoint(-80, s * 17.6), deckPoint(-46, s * 17.6),
      deckPoint(-46, s * 15.2), deckPoint(-30, s * 15.2), deckPoint(-30, s * 17.6),
      deckPoint(32, s * 17.6), deckPoint(32, s * 15.2), deckPoint(44, s * 15.2),
      deckPoint(44, s * 17.6), deckPoint(59, s * 17.6),
    ]);
    addRoute([deckPoint(8, s * 15.3), deckPoint(8, s * 17.6)]);
    addRoute([deckPoint(59, s * 17.6), deckPoint(61, s * 18.4), deckPoint(72, s * 18.4), deckPoint(72, s * 19)]);
    addRoute([deckPoint(-96, s * 17.6), deckPoint(-96, s * 15.2)]);
    addRoute([
      deckPoint(-80, s * 17.6), deckPoint(-98.3, s * 17.6),
      deckPoint(-99, s * 15.3), deckPoint(-101, s * 15.3),
      deckPoint(-101, s * 11.5),
    ]);
  }
  addRoute([deckPoint(-48, 16), deckPoint(-48, 17.6)]);
  const signTexture = (text) => {
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#08733b'; ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 12; ctx.strokeRect(10, 10, 492, 236);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 256, 128, 450);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map: texture, roughness: .7 });
  };
  const addSign = (x, z, text) => {
    const post = box(.12, 1.65, .12, M.steelDark, x, Y + .9, z);
    const board = box(1.8, .82, .12, signTexture(text), x, Y + 2.05, z);
    escape.add(post, board);
  };
  for (const s of [-1, 1]) {
    addSign(72, s * 19, 'MUSTER');
    addSign(96, s * 14.95, 'EMBARQUE');
    addSign(-96, s * 15, 'MUSTER');
    addSign(-100, s * 11.5, 'Baleeira');
  }
  add(escape, meta('escape-routes', 'Rotas de fuga, muster e embarque',
    'Rotas direcionais no convés principal terminam em pontos de reunião; o embarque nas baleeiras de proa usa o boat deck das acomodações.',
    '<p>A rota principal segue pelo convés aberto e termina no muster em x=72, z=±18,4. A partir de x=66, esse trecho fica fora da parede das acomodações (|z|=18) e dentro do guarda-corpo; não há linha desenhada de x=72 até as baleeiras em x=80/94 porque a acomodação bloqueia o corredor externo. O acesso às baleeiras de proa é representado como via escada interna e boat deck das acomodações; a placa EMBARQUE em x=96 é um marcador local, não uma rota contínua no convés principal. A rota de popa segue até a baleeira de queda livre. As faixas são sinalização estática, não tubulação, portanto não recebem fluxo.</p><p><b>Classificação: HIPÓTESE DE PROJETO.</b> Os trajetos, placas e pontos de reunião não substituem um plano aprovado de abandono, análise de acessibilidade, iluminação de emergência ou validação de rotas a bordo.</p>',
    'Faixa antiderrapante fotoluminescente e placas verdes de segurança',
    'Duas rotas laterais no convés principal; muster de proa em x=72, rota de popa até a baleeira de queda livre',
    'SOLAS II-2 · IMO MODU Code · ISO 7010 (referências)'));
  escape.traverse((o) => { if (o.isMesh && o.material === routeMat) o.raycast = () => {}; });

  flow([[-70, 4, 12], [-70, Y + 2.2, 19.6], [-20, Y + 2.2, 19.6], [40, Y + 2.2, 19.6], [60, Y + 2.2, 19.6], [60, Y + 2.2, 0]]);
  flow([[-70, 4, -12], [-70, Y + 2.2, -19.6], [-10, Y + 2.2, -19.6], [60, Y + 2.2, -19.6]]);

  return g;
}
