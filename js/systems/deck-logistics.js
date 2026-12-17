import * as THREE from 'three';
import { M, box, cyl, sphere, pipeBetween, tubePath, lattice, label, person } from '../builders.js?v=5.10.1';
import { registerPart, registry } from '../catalog.js?v=5.10.1';
import { DECK_Y } from '../ship.js?v=5.10.1';

// LOGÍSTICA DE CONVÉS — pipe deck, estoque de riser, guindastes AHC, ANM vizinha
const Y = DECK_Y;
export function buildDeckLogistics(scene) {
  const g = new THREE.Group(); scene.add(g);
  const add = (o, m) => { g.add(o); if (m) registerPart(o, m); return o; };
  const meta = (id, name, brief, detail, material, dimensions) =>
    ({ id, system: 'drilling', name, brief, detail, material, dimensions, standard: 'API 5DP/5CT · ABS/DNV Lifting' });

  const pipeDeck = new THREE.Group();
  for (let row = 0; row < 3; row++) {
    const z = -13 + row * 4.4;
    pipeDeck.add(box(34, .8, 3.6, M.steelDark, 44, Y + .4, z));
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
      const pipe = cyl(.24, .24, 31, row === 1 ? M.steelDark : M.steel, 44, Y + 1.15 + j * .46, z - 1 + i * .5, 10);
      pipe.rotation.z = Math.PI / 2; pipeDeck.add(pipe);
      pipeDeck.add(cyl(.29, .29, .7, [M.orange, M.blue, M.yellow][row], 59.8, Y + 1.15 + j * .46, z - 1 + i * .5, 10)).children;
      pipeDeck.children[pipeDeck.children.length - 1].rotation.z = Math.PI / 2;
    }
  }
  pipeDeck.add(person(30, Y, -6, 1.2, 0xd8ff3d));
  add(pipeDeck, meta('pipe-deck', 'Pipe deck — baias de tubos',
    'Feixes de drill pipe e casing estocados no convés, com protetores de rosca coloridos por tipo.',
    '<p>Drill pipe 5⅞″/6⅝″ S-135 e casing 13⅜″/9⅝″/7″ P110 alimentam o drill floor pelo catwalk. Cores dos protetores identificam o tipo de conexão.</p>',
    'Aço S-135 / P110', 'Juntas de ~9,5–12 m'));

  const riserStore = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const z = 8 + i * 3.4;
    riserStore.add(box(30, 1, 2.8, M.steelDark, -66, Y + .5, z));
    const joint = cyl(1.05, 1.05, 27, M.pipeYellow, -66, Y + 2.1, z, 18);
    joint.rotation.z = Math.PI / 2; riserStore.add(joint);
    const core = cyl(.62, .62, 28.4, M.pipe, -66, Y + 2.1, z, 14);
    core.rotation.z = Math.PI / 2; riserStore.add(core);
    for (const off of [-9, 0, 9]) {
      const strap = new THREE.Mesh(new THREE.TorusGeometry(1.08, .09, 6, 22), M.rubber);
      strap.position.set(-66 + off, Y + 2.1, z); strap.rotation.y = Math.PI / 2; riserStore.add(strap);
    }
  }
  add(riserStore, meta('riser-storage', 'Estoque de juntas de riser',
    'Juntas de riser com flutuadores sintáticos estocadas no convés de popa.',
    '<p>Mais de 100 juntas para 3.000 m de lâmina d’água. Flutuadores de espuma sintática com cintas de Kevlar aliviam o peso submerso.</p>',
    'Aço X-80, espuma sintática, Kevlar', 'Juntas 22,8–27,4 m · flutuador Ø ~1,35 m'));
  g.add(label('Estoque de riser', [-66, Y + 7, 13], '#00e5ff', .9));

  const cranes = new THREE.Group();
  for (const [x, z, dir] of [[38, 18.5, 1], [38, -18.5, -1], [-38, 18.5, 1], [-38, -18.5, -1]]) {
    const crane = new THREE.Group(); crane.userData.noBatchSubtree = true; crane.position.set(x, Y, z);
    crane.add(cyl(2.4, 2.9, 13, M.white, 0, 6.5, 0, 18));
    crane.add(box(5.4, 4.4, 4.6, M.pipeRed, 0, 15, 0));
    crane.add(box(2.4, 2.2, 2.6, M.glass, 2.6, 15.4, 0));
    const boom = lattice([0, 16.5, 0], [dir * 6, 34, dir * 26], 2.2, 1.1, M.pipeRed, 7);
    crane.add(boom);
    crane.add(pipeBetween([dir * 6, 34, dir * 26], [dir * 6, 12, dir * 26], .07, M.rubber));
    crane.add(box(1.7, 1.7, 1.7, M.steelDark, dir * 6, 11, dir * 26));
    cranes.add(crane);
    registry.animated.push((t) => { crane.rotation.y = Math.sin(t * .11 + x) * .22; });
  }
  add(cranes, meta('deck-cranes', 'Guindastes de convés com AHC',
    'Quatro guindastes de pedestal com compensação ativa de heave para cargas e equipamentos submarinos.',
    '<p>Descem equipamentos pelo moonpool e bordos e movimentam cargas dos PSVs mesmo com o navio balançando.</p>',
    'Aço de alta resistência, lança treliçada', 'SWL 85–165 t típico · lança 40–50 m'));

  const anm = new THREE.Group(); anm.position.set(58, -175, -52);
  anm.add(box(9, 1.4, 9, M.steelDark, 0, .7, 0));
  anm.add(box(4.6, 4.6, 4.6, M.yellow, 0, 3.7, 0));
  anm.add(cyl(1.1, 1.1, 2.4, M.steel, 0, 7.2, 0, 14));
  for (const s of [-1, 1]) {
    anm.add(cyl(.55, .55, 2.6, M.pipeRed, s * 3.2, 3.4, 0, 12)).children;
    anm.children[anm.children.length - 1].rotation.z = Math.PI / 2;
  }
  anm.add(box(2.4, 1.8, .5, M.white, 0, 4.4, 2.55));
  anm.add(tubePath([[4.5, 2.4, 0], [18, 1.6, 14], [30, 2.2, 30]], .4, M.pipe, 24));
  add(anm, meta('christmas-tree', 'Árvore de natal molhada (poço vizinho)',
    'Poço já completado com ANM conectada ao manifold — destino das missões do ROV.',
    '<p>Válvulas master/wing controlam a produção do poço completado; painel de intervenção permite ao ROV operar válvulas. Diferente do BOP, que é equipamento temporário de perfuração.</p>',
    'Aço forjado F22, pintura amarela submarina', '~4,5 m de altura típica'));
  g.add(label('Árvore de natal', [58, -164, -52], '#00e5ff', .9));
  return g;
}
