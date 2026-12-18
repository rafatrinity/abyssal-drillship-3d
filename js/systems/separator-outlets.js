import * as THREE from 'three';
import { M, box, cyl, sphere, pipeBetween, tubePath, valve, label } from '../builders.js?v=5.19.1';
import { registerPart, registry } from '../catalog.js?v=5.19.1';
import { DECK_Y } from '../ship.js?v=5.19.1';

// SAÍDAS DO SEPARADOR — óleo e água com LIC/FT e destinos definidos
const Y = DECK_Y;
export function buildSeparatorOutlets(scene) {
  const g = new THREE.Group(); scene.add(g);
  const add = (o, m) => { g.add(o); if (m) registerPart(o, m); return o; };
  const meta = (id, name, brief, detail, material, dimensions) =>
    ({ id, system: 'flare', name, brief, detail, material, dimensions, standard: 'API 14C · ISA 5.1' });

  const oil = new THREE.Group();
  oil.add(tubePath([[-31, Y + 4.6, 13], [-35, Y + 3.4, 10], [-40, Y + 3, 8]], .26, M.pipeRed, 24));
  const lic1 = valve(.34, M.pipeRed); lic1.position.set(-35, Y + 3.4, 10); oil.add(lic1);
  oil.add(box(1.1, 1.1, 1.1, M.white, -37.5, Y + 4.3, 9));
  g.add(label('LIC-101 · FT-101', [-36, Y + 6.4, 9.5], '#ff8c1a', .55));
  add(oil, meta('oil-outlet', 'Saída de óleo do separador',
    'Óleo sai sob controle de nível (LIC-101), passa por medição (FT-101) e vai ao tanque pulmão do queimador de líquidos.',
    '<p>Destino definido: transferência ou queima de líquidos. Nenhuma fase fica sem destino.</p>',
    'Aço carbono, válvula de controle pneumática', 'Linha Ø 4″ típica'));

  const water = new THREE.Group();
  water.add(tubePath([[-27, Y + 1.6, 13], [-27, Y + 1.2, 7], [-33, Y + 1.4, 4.5]], .24, M.blue, 24));
  const lic2 = valve(.32, M.blue); lic2.position.set(-29.5, Y + 1.3, 5.8); water.add(lic2);
  water.add(box(1.05, 1.05, 1.05, M.white, -31.5, Y + 2.4, 5));
  const tank = cyl(2.3, 2.3, 6.4, M.blue, -37, Y + 3.2, 3.5, 20); water.add(tank);
  water.add(cyl(1.2, 1.7, 3.6, M.steel, -42.5, Y + 1.8, 3.5, 16));
  water.add(tubePath([[-34.8, Y + 4.6, 3.5], [-40, Y + 4, 3.5], [-42.5, Y + 3.4, 3.5]], .2, M.blue, 20));
  g.add(label('Água produzida', [-37, Y + 8.4, 3.5], '#4db8ff', .8));
  g.add(label('LIC-102 · FT-102', [-30, Y + 4.4, 5.5], '#4db8ff', .55));
  add(water, meta('water-outlet', 'Saída de água produzida',
    'Água sai sob controle de interface (LIC-102), é medida (FT-102) e vai ao tanque/tratamento — nunca direto ao mar.',
    '<p>Tratamento compacto remove óleo residual antes do gerenciamento de descarte conforme licença ambiental.</p>',
    'Aço revestido, hidrociclone', 'Tanque Ø 4,6 m (hipótese)'));

  const flow = (pts, speed = .9) => registry.flowPaths.push({
    curve: new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', .06),
    system: 'flare', speed });
  flow([[-31, Y + 4.6, 13], [-35, Y + 3.4, 10], [-40, Y + 3, 8]]);
  flow([[-27, Y + 1.6, 13], [-29.5, Y + 1.3, 5.8], [-37, Y + 3, 3.5]]);
  return g;
}
