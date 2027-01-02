// Issue #110 (fatia da #79) — trava a regressão do estoque único de
// risers e do pórtico: pilha 4+3+2 dentro do footprint do nav e fora
// do corredor de fuga, ficha única, pernas dentro do guarda-corpo e
// placa SWL anexada. Fontes lidas como texto, sem dependências.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let failures = 0;
const fail = (msg) => { failures++; console.error('FAIL', msg); };
// Remove comentários para um check não ser satisfeito por texto comentado.
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, ' ');
const read = (rel) => strip(fs.readFileSync(path.join(ROOT, rel), 'utf8'));

const deck = read('js/systems/deck-logistics.js');
const realism = read('js/systems/realism.js');
const nav = read('js/nav-zones.js');

const num = (src, name) => {
  const m = src.match(new RegExp(`\\b${name}\\s*=\\s*([+-]?(?:\\d+\\.?\\d*|\\.\\d+))`));
  return m ? Number(m[1]) : NaN;
};
const JOINT_X = num(deck, 'JOINT_X'), JOINT_LEN = num(deck, 'JOINT_LEN'), BUOY_R = num(deck, 'BUOY_R');
if (JOINT_X !== -66 || JOINT_LEN !== 27.4 || BUOY_R !== 0.685)
  fail(`constantes divergentes: JOINT_X=${JOINT_X} JOINT_LEN=${JOINT_LEN} BUOY_R=${BUOY_R}`);

const layersM = deck.match(/\blayers\s*=\s*(\[\[[\d,\s]+\](?:\s*,\s*\[[\d,\s]+\])*\])/);
const layers = layersM ? JSON.parse(layersM[1]) : null;
const EXPECTED = [[8, 10, 12, 14], [9, 11, 13], [10, 12]];
if (JSON.stringify(layers) !== JSON.stringify(EXPECTED))
  fail(`layers divergente: ${JSON.stringify(layers)} (esperado 4+3+2)`);

// Ficha única em todo js/ (estoque duplicado voltaria com outra ficha).
let metaCount = 0;
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.endsWith('.js') ? [path.join(dir, e.name)] : []);
for (const f of walk(path.join(ROOT, 'js')))
  metaCount += (strip(fs.readFileSync(f, 'utf8')).match(/(?<!\.)\bmeta\(\s*'riser-storage'\s*,/g) || []).length;
if (metaCount !== 1) fail(`meta('riser-storage') aparece ${metaCount}x em js/ (esperado 1)`);

// Footprint derivado dentro do obstáculo do nav e fora do corredor.
const obsM = nav.match(/\{\s*id:\s*'riser-storage',\s*minX:\s*([-\d.]+),\s*maxX:\s*([-\d.]+),\s*minZ:\s*([-\d.]+),\s*maxZ:\s*([-\d.]+)\s*\}/);
if (!obsM) fail("obstáculo 'riser-storage' não encontrado em nav-zones.js");
else if (layers) {
  const [minX, maxX, minZ, maxZ] = obsM.slice(1).map(Number);
  const flat = layers.flat();
  const foot = [JOINT_X - JOINT_LEN / 2, JOINT_X + JOINT_LEN / 2, Math.min(...flat) - BUOY_R, Math.max(...flat) + BUOY_R];
  if (foot[0] < minX || foot[1] > maxX || foot[2] < minZ || foot[3] > maxZ)
    fail(`footprint [${foot.join(', ')}] fora do obstáculo [${[minX, maxX, minZ, maxZ].join(', ')}]`);
  if (foot[3] >= 16.9 || maxZ >= 16.9) fail(`estoque invade o corredor de fuga (z max ${Math.max(foot[3], maxZ)})`);
}

// Pernas do pórtico dentro do guarda-corpo, abraçando o estoque.
const legM = realism.match(/\blegZ\s*=\s*\[([-\d.,\s]+)\]/);
const legZ = legM ? legM[1].split(',').map((s) => Number(s.trim())) : [];
if (JSON.stringify(legZ) !== JSON.stringify([5.5, 16.5]))
  fail(`legZ divergente: ${JSON.stringify(legZ)} (esperado [5.5, 16.5])`);
if (legZ.some((z) => Math.abs(z) > 20.35)) fail(`perna do pórtico fora do guarda-corpo: ${JSON.stringify(legZ)}`);

// Placa SWL: texto na textura e mesh anexada no loop das pernas.
if (!/\bfillText\(\s*'SWL 55 t'\s*,/.test(realism)) fail("fillText('SWL 55 t') ausente em realism.js");
const loopM = realism.match(/for\s*\(\s*const\s*\[\s*z\s*,\s*ry\s*\]\s+of\s*\[\[5\.5,\s*Math\.PI\],\s*\[16\.5,\s*0\]\]\s*\)\s*\{([\s\S]*?)\n  \}/);
if (!loopM) fail('loop das placas do pórtico não encontrado');
else if (!/\bgantry\.add\(\s*plate\s*\)/.test(loopM[1])) fail('gantry.add(plate) ausente no loop das placas');

if (failures) { console.error(`${failures} falha(s)`); process.exit(1); }
console.log(`ok test-riser-gantry: layers=4+3+2 meta=${metaCount} legZ=${legZ.join('/')} footprint dentro do nav, corredor livre`);
