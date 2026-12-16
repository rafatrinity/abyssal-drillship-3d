import * as THREE from 'three';
import { M, box, cyl, sphere, pipeBetween, tubePath, valve, label } from '../builders.js?v=5.3.1';
import { registerPart, registry } from '../catalog.js?v=5.3.1';
import { DECK_Y } from '../ship.js?v=5.3.1';

// =====================================================================
// SEGURANÇA — firewater, deluge, detecção, ESD e abandono
// =====================================================================
const Y = DECK_Y;

export function buildSafety(scene) {
  const g = new THREE.Group(); scene.add(g);
  const add = (obj, m) => { g.add(obj); if (m) registerPart(obj, m); return obj; };
  const meta = (id, name, brief, detail, material, dimensions, standard = 'IMO MODU Code · SOLAS · NFPA 15/72 (ref.)') =>
    ({ id, system: 'safety', name, brief, detail, material, dimensions, standard });

  // anel principal de firewater ao redor do convés
  const ring = new THREE.Group();
  for (const s of [-1, 1]) {
    ring.add(pipeBetween([-104, Y + 2.2, s * 19.6], [66, Y + 2.2, s * 19.6], .3, M.pipeRed));
    ring.add(pipeBetween([66, Y + 2.2, s * 19.6], [100, Y + 2.2, s * 13], .3, M.pipeRed));
    for (let x = -96; x <= 60; x += 24) {
      ring.add(pipeBetween([x, Y, s * 19.6], [x, Y + 2.2, s * 19.6], .16, M.pipeRed));   // hidrante
      const v = valve(.3, M.pipeRed); v.position.set(x, Y + 1.2, s * 19.6); ring.add(v);
      ring.add(box(1.5, 1.9, .8, M.pipeRed, x + 2.2, Y + 1, s * 19.9));                  // caixa de mangueira
    }
  }
  ring.add(pipeBetween([-104, Y + 2.2, -19.6], [-104, Y + 2.2, 19.6], .3, M.pipeRed));
  // bombas de incêndio (dentro do casco, visíveis no raio-X)
  for (const [x, z] of [[-70, -12], [-70, 12], [52, 0]]) {
    ring.add(cyl(1.5, 1.5, 4.6, M.pipeRed, x, 3.4, z, 16)).children;
    ring.children[ring.children.length - 1].rotation.z = Math.PI / 2;
    ring.add(box(3.4, 3, 3, M.steelDark, x + 4.6, 3.2, z));
    ring.add(pipeBetween([x, 5.6, z], [x, Y + 2.2, z > 0 ? 19.6 : -19.6], .26, M.pipeRed));
  }
  add(ring, meta('firewater', 'Rede de incêndio (firewater)',
    'Anel principal pressurizado ao redor do convés, hidrantes, caixas de mangueira e três bombas de incêndio.',
    '<p>Qualquer ponto do navio é alcançado por dois jatos de mangueira. As bombas (elétricas e diesel de emergência) mantêm o anel pressurizado 24h e alimentam deluge, cortinas d’água e espuma do helideck.</p>',
    'Tubulação de aço carbono revestida / Cu-Ni, pintura vermelha',
    'Anel Ø 12″ típico · bombas ~2.400 m³/h cada (típico)'));
  g.add(label('Firewater', [-60, Y + 6.5, 19.6], '#ff3355', .9));

  // monitores de incêndio
  const monitors = new THREE.Group();
  for (const [x, z] of [[-44, 17], [-44, -17], [34, 17], [34, -17], [64, 0]]) {
    monitors.add(cyl(.5, .7, 3.4, M.pipeRed, x, Y + 1.7, z, 12));
    const barrel = pipeBetween([x, Y + 3.6, z], [x + 2.6, Y + 5.4, z + (z > 0 ? 2.4 : -2.4)], .26, M.pipeRed);
    monitors.add(barrel);
    monitors.add(sphere(.42, M.steelDark, x, Y + 3.6, z));
  }
  add(monitors, meta('fire-monitors', 'Monitores de incêndio',
    'Canhões de água/espuma telecomandados que protegem drill floor, área de teste e convés de carga.',
    '<p>Operados da sala de controle, lançam jato a dezenas de metros sem expor tripulante ao calor.</p>',
    'Bronze/aço inoxidável',
    'Alcance ~60–80 m (típico)'));

  // detecção de gás/fogo + estações ESD
  const detection = new THREE.Group();
  const detectorSpots = [[-14, 16], [-27, 15], [-41, 16], [8, 10], [8, -10], [30, 14], [-60, 0], [70, 14]];
  detectorSpots.forEach(([x, z], i) => {
    detection.add(pipeBetween([x, Y, z], [x, Y + 3.2, z], .08, M.steelDark));
    const head = box(.55, .55, .55, i % 2 ? M.yellow : M.orange, x, Y + 3.5, z);
    detection.add(head);
    const eye = sphere(.14, new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xdd1111, emissiveIntensity: 2 }), x, Y + 3.5, z + .34);
    eye.userData.noBatch = true;
    detection.add(eye);
    registry.animated.push((t) => { eye.material.emissiveIntensity = 1.2 + Math.sin(t * 2.4 + i * 1.7) * 1.1; });
  });
  for (const [x, z] of [[19, 12], [-8, 18], [58, 16], [88, 18]]) {
    detection.add(box(.9, 1.5, .5, M.pipeRed, x, Y + 1.5, z));
    detection.add(sphere(.2, M.yellow, x, Y + 1.9, z + .3));
  }
  add(detection, meta('detection-esd', 'Detecção de gás/fogo e estações ESD',
    'Detectores de gás, H₂S e chama vigiam as áreas de risco; botões ESD param a operação em níveis.',
    '<p>Dois detectores confirmando gás disparam alarmes, fecham válvulas e podem disparar o ESD geral: para perfuração, isola poço e desliga fontes de ignição. As estações manuais ficam nas rotas de fuga.</p>',
    'Sensores infravermelhos/catalíticos, caixas IP66',
    'Cobertura por zonas de incêndio',
    'IMO MODU Code · IEC 60079 (áreas classificadas)'));
  g.add(label('Detecção + ESD', [-27, Y + 8, 15], '#ff3355', .9));

  // baleeira de queda livre na popa + balsas
  const abandon = new THREE.Group();
  for (const s of [-1, 1]) {
    const ramp = box(15, .7, 4.6, M.steelDark, -106, Y + 7.5, s * 11);
    ramp.rotation.z = .42; abandon.add(ramp);
    const boat = new THREE.Group(); boat.position.set(-103, Y + 10.6, s * 11); boat.rotation.z = .42;
    const hullB = box(9.5, 3, 3.6, M.orange, 0, 0, 0); boat.add(hullB);
    boat.add(box(8.4, 1.7, 3.1, M.orange, .3, 2.1, 0));
    boat.add(box(8.5, .9, 3.2, M.glass, .3, 2.4, 0));
    abandon.add(boat);
    for (let i = 0; i < 4; i++)
      abandon.add(cyl(1.05, 1.05, 1.7, M.white, -92 + i * 2.6, Y + 1.2, s * 18.6, 14)).children,
      abandon.children[abandon.children.length - 1].rotation.x = Math.PI / 2;
  }
  add(abandon, meta('freefall-lifeboats', 'Baleeiras de queda livre e balsas',
    'Cápsulas laranja em rampas na popa: soltam e caem no mar com a tripulação dentro, longe do fogo.',
    '<p>Complementam as baleeiras de pescante das acomodações. Capacidade total de abandono deve ser ≥ 200% da tripulação somando bordos e balsas infláveis em berços.</p>',
    'GRP laranja internacional, rampa de aço',
    '9,5 m · 50–70 pessoas cada (típico)',
    'SOLAS LSA Code'));
  g.add(label('Queda livre', [-103, Y + 17, 11], '#ff3355', .9));

  // fluxo firewater
  const flow = (points) => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', .05);
    registry.flowPaths.push({ curve, system: 'safety', speed: 1.3 });
  };
  flow([[-70, 4, 12], [-70, Y + 2.2, 19.6], [-20, Y + 2.2, 19.6], [40, Y + 2.2, 19.6], [84, Y + 2.2, 15]]);
  flow([[-70, 4, -12], [-70, Y + 2.2, -19.6], [-10, Y + 2.2, -19.6], [50, Y + 2.2, -19.6]]);

  return g;
}
