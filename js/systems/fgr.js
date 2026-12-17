import * as THREE from 'three';
import { M, box, cyl, sphere, pipeBetween, tubePath, valve, label } from '../builders.js?v=5.11.0';
import { registerPart, registry } from '../catalog.js?v=5.11.0';
import { DECK_Y } from '../ship.js?v=5.11.0';

// FGR — recuperação de gás de flare (referência Zeeco): derivação paralela
// do header, compressor de anel líquido, separador de descarga, resfriador.
const Y = DECK_Y;
export function buildFgr(scene) {
  const g = new THREE.Group(); scene.add(g);
  const add = (o, m) => { g.add(o); if (m) registerPart(o, m); return o; };
  const meta = (id, name, brief, detail, material, dimensions, standard = 'API 521/537 · prática Zeeco FGR') =>
    ({ id, system: 'flare', name, brief, detail, material, dimensions, standard });

  const skid = new THREE.Group(); skid.position.set(-52, Y, -2);
  skid.add(box(15, .7, 8, M.steelDark, 0, .35, 0));
  skid.add(cyl(1.15, 1.15, 5.6, M.steel, -5.6, 3.4, -1.8, 18));                    // scrubber de sucção
  skid.add(sphere(1.15, M.steel, -5.6, 6.2, -1.8));
  const comp = cyl(1.35, 1.35, 3.6, M.blue, -1.2, 2.1, -1.6, 20); comp.userData.noBatch = true; comp.rotation.z = Math.PI / 2; skid.add(comp);
  const motor = cyl(1.05, 1.05, 3.2, M.steelDark, 3.4, 1.9, -1.6, 18); motor.userData.noBatch = true; motor.rotation.z = Math.PI / 2; skid.add(motor);
  const sep = cyl(1.4, 1.4, 6.4, M.steel, .6, 3.1, 2.2, 20); sep.rotation.z = Math.PI / 2; skid.add(sep);
  skid.add(box(3.6, 2.6, 1.6, M.pipeYellow, 5.8, 1.9, 2.2));                       // resfriador
  skid.add(cyl(.8, .8, 3.4, M.yellow, -5.8, 2.2, 2.4, 14));                        // tanque líquido de serviço
  skid.add(tubePath([[-5.6, 6.6, -1.8], [-3.4, 5.6, -1.7], [-2.6, 3.6, -1.6]], .3, M.pipeYellow));
  skid.add(tubePath([[.4, 4.4, -1.6], [.6, 5.2, .6], [.6, 4.6, 2.2]], .3, M.pipeYellow));
  skid.add(tubePath([[3.4, 4.2, 2.2], [5.8, 3.6, 2.2]], .26, M.pipe));
  skid.add(tubePath([[-5.8, 3.9, 2.4], [-4.4, 3.2, -.6], [-2.4, 2.6, -1.6]], .17, M.blue)); // recirculação
  const v = valve(.34, M.pipeYellow); v.position.set(-5.6, 8.2, -1.8); skid.add(v);
  registry.animated.push((t, dt) => { motor.rotation.x += dt * 9; comp.rotation.x += dt * 9; });
  add(skid, meta('fgr-skid', 'Skid FGR — recuperação de gás de flare',
    'Em vez de queimar o gás residual, captura no header, comprime em compressor de anel líquido e devolve como gás combustível.',
    '<p>Derivação paralela do header (nunca em série): em operação normal recupera o gás; em alívio grande, o excesso segue para os booms e o flare continua sendo a rota de segurança. Scrubber de sucção, compressor de anel líquido, separador de descarga, resfriador e recirculação do líquido de serviço — arranjo do vídeo da Zeeco adaptado como sistema opcional/didático, pois em teste de poço de drillship o gás normalmente é queimado.</p>',
    'Aço carbono, compressor de anel líquido, motor elétrico',
    'Skid ~15 × 8 m (hipótese de arranjo)'));
  g.add(label('FGR — recuperação de gás', [-52, Y + 11.5, -2], '#ff8c1a', .9));

  const lines = new THREE.Group();
  lines.add(tubePath([[-41, Y + 6.5, 4], [-46, Y + 7.6, 1], [-57.6, Y + 8.2, -3.8]], .3, M.pipeYellow, 32));
  lines.add(tubePath([[-46.2, Y + 3.2, .2], [-38, Y + 4.4, -6], [-24, Y + 5, -10]], .26, M.pipe, 32));
  add(lines, meta('fgr-lines', 'Linhas do FGR: sucção e gás recuperado',
    'Sucção derivada do header antes do selo líquido; gás recuperado retorna ao sistema de gás combustível.',
    '<p>Válvula de reciclo controla baixa vazão (turndown). Pilotos permanecem acesos 24h mesmo recuperando.</p>',
    'Aço carbono',
    'Ø 6–8″ típico (hipótese)'));

  const flow = (pts, speed = 1) => registry.flowPaths.push({
    curve: new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', .06),
    system: 'flare', speed });
  flow([[-41, Y + 6.5, 4], [-46, Y + 7.6, 1], [-57.6, Y + 8.2, -3.8], [-53.2, Y + 3.4, -3.6], [-51.4, Y + 4.6, .2]], 1);
  flow([[-46.2, Y + 3.2, .2], [-38, Y + 4.4, -6], [-24, Y + 5, -10]], .9);
  return g;
}
