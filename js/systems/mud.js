import * as THREE from 'three';
import { M, box, cyl, sphere, pipeBetween, tubePath, valve, label, person } from '../builders.js?v=5.2.0';
import { registerPart, registry } from '../catalog.js?v=5.2.0';
import { DECK_Y } from '../ship.js?v=5.2.0';

// LAMA E PROCESSO — peneiras, tanques, bombas HP, standpipe, desgaseificador
const Y = DECK_Y;
export function buildMud(scene) {
  const g = new THREE.Group(); scene.add(g);
  const add = (o, m) => { g.add(o); if (m) registerPart(o, m); return o; };
  const meta = (id, name, brief, detail, material, dimensions, standard = 'API 13C / 13D · ABS Drilling Systems') =>
    ({ id, system: 'mud', name, brief, detail, material, dimensions, standard });

  const shakers = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const x = -22 + i * 5.2, sh = new THREE.Group(); sh.userData.noBatchSubtree = true; sh.position.set(x, Y + 4.6, -14.5);
    sh.add(box(4.4, 2.2, 5.4, M.blue, 0, 0, 0));
    const screen = box(3.9, .18, 4.6, M.steel, 0, 1.35, 0); screen.rotation.x = -.16; sh.add(screen);
    sh.add(cyl(.7, .7, 3.6, M.yellow, 0, -.4, 3.4, 12)).children;
    sh.children[sh.children.length - 1].rotation.z = Math.PI / 2;
    shakers.add(sh);
    registry.animated.push((t) => { sh.position.y = Y + 4.6 + Math.sin(t * 34 + i * 2) * .045; });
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
  for (let i = 0; i < 5; i++) {
    const x = -46 + i * 11;
    pits.add(box(10, 5.4, 13, M.steelDark, x, 4.2, -9));
    pits.add(box(9.2, .5, 12.2, new THREE.MeshStandardMaterial({ color: 0x6b4a2a, roughness: .35 }), x, 6.6, -9));
    pits.add(cyl(.5, .5, 3.4, M.yellow, x + 3.4, 8.4, -13, 10));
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
    pump.add(sphere(1.15, M.steelDark, 5.2, 3.4, 0));
    pumps.add(pump);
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
    'Aço carbono / inoxidável',
    'Skids de convés típicos'));

  const flow = (pts, speed = 1) => registry.flowPaths.push({
    curve: new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', .06),
    system: 'mud', speed });
  flow([[12, Y + 6, 12], [2, Y + 8.6, -4], [-12, Y + 7.4, -12], [-20, Y + 5.4, -14]], 1);
  flow([[-20, 7, -9], [-28, 6.4, 2], [-28, 6.4, 8]], .9);
  flow([[-28, 6.4, 8], [-6, 8, 6], [4, Y + 4, 3], [5.4, Y + 34, 1.6]], 1.2);
  return g;
}
