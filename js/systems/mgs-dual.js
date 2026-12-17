import * as THREE from 'three';
import { M, box, cyl, sphere, pipeBetween, tubePath, lattice, label, person } from '../builders.js?v=5.10.0';
import { registerPart, registry } from '../catalog.js?v=5.10.0';
import { DECK_Y } from '../ship.js?v=5.10.0';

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
