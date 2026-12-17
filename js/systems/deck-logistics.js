import * as THREE from 'three';
import { M, box, cyl, sphere, pipeBetween, tubePath, lattice, label, person } from '../builders.js?v=5.12.1';
import { registerPart, registry } from '../catalog.js?v=5.12.1';
import { DECK_Y } from '../ship.js?v=5.12.1';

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
  add(pipeDeck, meta('pipe-deck-bays', 'Pipe deck — baias de tubos',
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

  // ---------- Defensas pneumáticas + carretéis de cabo para PSV (issue #4) ----------
  // ship.js já coloca esferas simples no costado (estrutura); aqui registramos
  // defensas com metadados do sistema mooring e carretéis de cabo sobressalente
  // no convés, sem duplicar geometria nos mesmos pontos.
  const fenders = new THREE.Group();
  // defensas adicionais um pouco deslocadas (não coincidem com -84/-52/-20 de ship.js);
  // -28 em vez de -4: a proa do PSV termina em x≈-10 no mundo (revisão Gemini PR #54)
  for (const fx of [-68, -36, -28]) {
    const f = sphere(2.4, M.rubber, fx, 3.2, 44); // mesmo alinhamento das defensas de ship.js
    f.scale.set(1.55, 0.82, 0.82);
    fenders.add(f);
    // correntes / cabos de retenção da defensa ao costado
    fenders.add(pipeBetween([fx, 5.2, 44], [fx, Y, 20.5], 0.07, M.steelDark));
    fenders.add(pipeBetween([fx - 1.2, 4.0, 44], [fx - 1.2, Y - 0.5, 20.8], 0.06, M.steelDark));
  }
  add(fenders, {
    id: 'psv-fenders',
    system: 'mooring',
    name: 'Defensas pneumáticas (bordo PSV)',
    brief: 'Defensas pneumáticas flutuantes entre o costado do sonda e o PSV de apoio, com correntes de retenção.',
    detail: '<p>Absorvem o contato residual durante transferência de carga. O PSV opera em DP2; o sonda em DP3 ultraprofundo. As defensas complementam os cabos de amarração ship-to-ship (peça em mooring-instruments). Dimensão e pressão típicas de Yokohama/pneumatic fenders usados em operações offshore.</p>',
    material: 'Borracha reforçada com cordas sintéticas, válvula de ar',
    dimensions: 'Ø ~2,4–3,3 m (modelo) · 3 unidades adicionais',
    standard: 'ISO 17357 · OCIMF MEG4',
  });

  // carretéis de cabo de amarração sobressalente no convés (logística)
  const reels = new THREE.Group();
  // arbitragem Muse: fora do estoque de riser (x -81..-51) e do contêiner (-40,15)
  for (const [rx, rz] of [[-30, 18], [28, 18]]) {
    reels.add(box(3.6, 0.35, 2.4, M.steelDark, rx, Y + 0.18, rz));          // base
    const reel = cyl(1.35, 1.35, 2.0, M.yellow, rx, Y + 1.55, rz, 16);
    reel.rotation.x = Math.PI / 2;
    reels.add(reel);
    for (const oz of [-1.1, 1.1]) {
      const fl = cyl(1.55, 1.55, 0.16, M.steelDark, rx, Y + 1.55, rz + oz, 14);
      fl.rotation.x = Math.PI / 2;
      reels.add(fl);
    }
    // cabo enrolado (hipótese visual — anéis)
    for (let k = 0; k < 4; k++) {
      const coil = cyl(1.05 - k * 0.08, 1.05 - k * 0.08, 1.7, M.rubber, rx, Y + 1.55, rz, 12);
      coil.rotation.x = Math.PI / 2;
      reels.add(coil);
    }
  }
  add(reels, {
    id: 'mooring-line-reels',
    system: 'mooring',
    name: 'Carretéis de cabo de amarração',
    brief: 'Dois carretéis de cabo sobressalente no convés de bombordo para amarração a PSV e cais.',
    detail: '<p>Cabos de fibra (HMPE/poliéster) estocados em carretéis próximos aos pontos de amarração a PSV. Complementam as linhas já lançadas (psv-mooring-lines) e os cabeços do sistema de ancoragem auxiliar. Em ultraprofundo o station-keeping do poço é DP3; estes carretéis servem à logística ship-to-ship e a atracação.</p>',
    material: 'Estrutura de aço, cabo de fibra de alto módulo',
    dimensions: '2 carretéis · Ø tambor ~2,7 m · cabo Ø 48–64 mm',
    standard: 'OCIMF MEG4 · IMCA',
  });
  g.add(label('Defensas · cabos PSV', [-52, Y + 6, 22], '#ffe600', 0.75));

  return g;
}
