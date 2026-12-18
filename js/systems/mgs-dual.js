import * as THREE from 'three';
import { M, box, cyl, sphere, pipeBetween, tubePath, lattice, label, person, valve, actuator } from '../builders.js?v=5.23.0';
import { registerPart, registry } from '../catalog.js?v=5.23.0';
import { DECK_Y } from '../ship.js?v=5.23.0';

// MGS (poor boy degasser) + DUAL ACTIVITY (centro auxiliar)
const Y = DECK_Y;
export function buildMgsDual(scene) {
  const g = new THREE.Group(); scene.add(g);
  const add = (o, m) => { g.add(o); if (m) registerPart(o, m); return o; };

  const mgs = new THREE.Group();
  const vessel = cyl(.6, .6, 7.5, M.pipeYellow, -8, Y + 4.75, -17, 20); mgs.add(vessel);
  mgs.add(sphere(.6, M.pipeYellow, -8, Y + 8.5, -17, 18));
  mgs.add(cyl(.28, .28, 3.4, M.pipe, -8, Y + 10.6, -17, 12));
  for (const dx of [-1.2, 1.2]) mgs.add(box(.35, 2.4, .35, M.steelDark, -8 + dx, Y + 1.2, -17));
  // contraventamento e bases dentro da projeção existente (-9,4..-6,6 × z=-17):
  // não amplia a pegada nem bloqueia passagem nova do avatar.
  for (const dx of [-1.2, 1.2]) mgs.add(box(.8, .18, .8, M.steelDark, -8 + dx, Y + .09, -17));
  mgs.add(pipeBetween([-9.2, Y + .25, -17], [-6.8, Y + 2.25, -17], .09, M.steel));
  mgs.add(pipeBetween([-9.2, Y + 2.25, -17], [-6.8, Y + .25, -17], .09, M.steel));
  mgs.add(box(2.9, .28, .5, M.steelDark, -8, Y + 2.45, -17));
  // internos (visíveis no raio-X): defletores, demister e nível de lama no fundo
  const internals = new THREE.Group(); internals.userData.noBatchSubtree = true;
  for (const dy of [2.6, 4.1, 5.6]) {
    const plate = cyl(.52, .52, .09, M.steel, -8, Y + dy, -17, 20); plate.rotation.z = .35; internals.add(plate);
  }
  internals.add(cyl(.54, .54, .5, M.steelDark, -8, Y + 7.55, -17, 20));       // demister
  internals.add(cyl(.55, .55, 1.5, new THREE.MeshStandardMaterial({ color: 0x6b4a2a, roughness: .4, transparent: true, opacity: .85 }), -8, Y + 1.75, -17, 20));
  internals.add(pipeBetween([-7.45, Y + 7.0, -17], [-8, Y + 6.2, -17], .16, M.pipe)); // distribuidor de entrada
  mgs.add(internals);
  registerPart(internals, { id: 'mgs-internals', system: 'mud', name: 'Internos do MGS (defletores e demister)',
    brief: 'Placas defletoras e demister dentro do vaso: o gás sobe, a lama cai e volta pelo selo em U.',
    detail: '<p>A mistura gás/lama entra tangencial/distribuída, bate nos defletores e perde velocidade; gotas coalescem no demister antes da saída de gás pelo topo. Internos <b>TÍPICOS</b> de poor boy degasser; geometria exata é hipótese de modelagem.</p>',
    material: 'Aço carbono, malha de demister', dimensions: 'Vaso Ø 1,2 m · internos conceituais', standard: 'API 53 · prática de separação gás/lama' });
  // instrumentação: pressão, nível e PSV de topo (sem duplicar capacidade de alívio)
  const instruments = new THREE.Group(); instruments.userData.noBatchSubtree = true;
  const pGauge = cyl(.3, .3, .13, M.white, -7.15, Y + 6.6, -16.55, 18); pGauge.rotation.x = Math.PI / 2; instruments.add(pGauge);
  instruments.add(pipeBetween([-7.5, Y + 6.6, -16.8], [-7.15, Y + 6.6, -16.6], .06, M.steel));
  instruments.add(cyl(.13, .13, 3.2, new THREE.MeshStandardMaterial({ color: 0x9fd8ff, transparent: true, opacity: .45, roughness: .15 }), -6.95, Y + 2.9, -17, 12));
  instruments.add(cyl(.09, .09, 1.5, M.pipeYellow, -6.95, Y + 2.05, -17, 10));
  for (const dy of [1.35, 4.45]) instruments.add(pipeBetween([-7.45, Y + dy, -17], [-6.95, Y + dy, -17], .07, M.steel));
  instruments.add(cyl(.16, .16, .8, M.pipeRed, -8.55, Y + 9.15, -17, 12));      // PSV
  instruments.add(pipeBetween([-8.55, Y + 9.5, -17], [-8.3, Y + 10.4, -17], .11, M.pipeRed));
  mgs.add(instruments);
  registerPart(instruments, { id: 'mgs-instrumentation', system: 'mud', name: 'Instrumentação do MGS',
    brief: 'Manômetro, visor de nível do selo e PSV de topo do separador de gás.',
    detail: '<p>O nível no fundo mantém o selo líquido em U que impede o gás de escapar pela saída de lama. A PSV protege o vaso; não é uma segunda rota de processo nem duplica a capacidade da linha principal de gás para o flare/vent.</p>',
    material: 'Instrumentos locais, PSV em aço', dimensions: 'Visor ~3,2 m · PSV conceitual', standard: 'API 53 · API 520/521 (alívio, a validar)' });
  // bypass de vent p/ manutenção: ramal pequeno normalmente fechado entre a
  // entrada e a saída de gás existente — não cria capacidade paralela de alívio.
  const bypass = new THREE.Group(); bypass.userData.noBatchSubtree = true;
  bypass.add(tubePath([[-6.4, Y + 6.9, -15.6], [-5.9, Y + 8.6, -16.2], [-6.8, Y + 10.2, -16.8], [-7.75, Y + 11.4, -17]], .13, M.pipeYellow, 28));
  const bypassValve = valve(.24, M.pipeYellow); bypassValve.position.set(-6.15, Y + 8.9, -16.35); bypass.add(bypassValve);
  const bypassActuator = actuator(.3); bypassActuator.position.set(-6.15, Y + 9.18, -16.35); bypass.add(bypassActuator);
  bypass.add(pipeBetween([-6.15, Y + 8.95, -16.35], [-6.15, Y + 9.22, -16.35], .09, M.steelDark)); // suporte/haste válvula -> atuador
  mgs.add(bypass);
  registerPart(bypass, { id: 'mgs-vent-bypass', system: 'mud', name: 'Bypass de vent do MGS (manutenção)',
    brief: 'Ramal pequeno normalmente fechado para vent/manutenção, ligado à saída de gás existente.',
    detail: '<p>Serve para despressurizar/isolar o vaso em manutenção sem abrir a rota principal. Fica <b>normalmente fechado</b> e não deve ser lido como capacidade adicional de alívio ou de separação: em operação, todo o gás segue pela saída de topo existente para o flare/vent.</p>',
    material: 'Aço carbono, válvula atuada', dimensions: 'Ramal Ø ~0,26 m (hipótese)', standard: 'API 53 · hipótese de arranjo' });
  mgs.add(tubePath([[-4, Y + 6, -14], [-6, Y + 6.8, -16], [-7.2, Y + 7.4, -17]], .34, M.pipe, 20));
  mgs.add(tubePath([[-8, Y + 14, -17], [-14, Y + 15, -10], [-24, Y + 13, 8], [-34, Y + 9, 15]], .3, M.pipeYellow, 36));
  mgs.add(tubePath([[-8, Y + 2.2, -17], [-12, Y + 1.4, -13], [-18, Y + 1.6, -9]], .36, M.blue, 24));
  add(mgs, { id: 'mgs', system: 'mud', name: 'MGS — separador de gás da lama',
    brief: 'Poor boy degasser: separa gás livre da lama de retorno e manda o gás para o flare, devolvendo lama aos tanques.',
    detail: '<p>Usado quando há influxo de gás (kick) circulado pelo choke: o gás sai pelo topo para a linha do flare/vent e a lama desgaseificada volta aos tanques por selo líquido em U. Diferente do desgaseificador a vácuo, que trata gás entranhado em operação normal.</p>',
    material: 'Aço carbono, internos de placas defletoras', dimensions: 'Vaso Ø 1,2 m (48") × 7,5 m, selo em U ~3 m (documentado/típico)', standard: 'API 53 · API 92U' });
  g.add(label('MGS', [-8, Y + 13.5, -17], '#b388ff', .8));

  const aux = new THREE.Group();
  aux.add(box(10, 3.2, 10, M.steelDark, 8, Y + 9.5, 11));
  aux.add(lattice([4.5, Y + 11, 7.5], [6, Y + 52, 9.5], 1.1, .55, M.steel, 8));
  aux.add(lattice([11.5, Y + 11, 7.5], [10, Y + 52, 9.5], 1.1, .55, M.steel, 8));
  aux.add(lattice([4.5, Y + 11, 14.5], [6, Y + 52, 12.5], 1.1, .55, M.steel, 8));
  aux.add(lattice([11.5, Y + 11, 14.5], [10, Y + 52, 12.5], 1.1, .55, M.steel, 8));
  aux.add(box(5.5, 3, 5.5, M.pipeRed, 8, Y + 53.5, 11));
  const auxTop = box(2.6, 4.6, 2.6, M.yellow, 8, Y + 38, 11); auxTop.userData.noBatch = true; aux.add(auxTop);
  aux.add(pipeBetween([8, Y + 40.5, 11], [8, Y + 52, 11], .14, M.rubber));
  aux.add(person(5, Y + 11.1, 13.5, -.6, 0xff6a00));
  registry.animated.push((t) => { auxTop.position.y = Y + 38 + Math.sin(t * .45) * 2.6; });
  add(aux, { id: 'dual-activity', system: 'drilling', name: 'Dual activity — centro auxiliar',
    brief: 'Segundo centro de poço na mesma torre: monta BOP/riser ou prepara coluna enquanto o centro principal perfura.',
    detail: '<p>Torres dual-activity (ex.: Deepwater Aquila, 64 m de altura livre) têm dois centros sobre o moonpool alongado. O auxiliar faz operações offline (montagem de BOP, descida de casing) em paralelo, cortando tempo não produtivo.</p>',
    material: 'Estrutura treliçada de aço, top drive auxiliar', dimensions: 'Centro auxiliar ~42 m de curso (hipótese)', standard: 'API 4F · ABS Drilling Systems' });
  g.add(label('Centro auxiliar', [8, Y + 58, 11], '#00e5ff', .8));

  registry.flowPaths.push({ curve: new THREE.CatmullRomCurve3(
    [[-4, Y + 6, -14], [-7.2, Y + 7.4, -17], [-8, Y + 12, -17], [-14, Y + 15, -10], [-34, Y + 9, 15]]
      .map((p) => new THREE.Vector3(...p)), false, 'catmullrom', .06), system: 'mud', speed: .8 });
  return g;
}
