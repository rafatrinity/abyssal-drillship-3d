// Issue #78 — valida as rotas de fuga pintadas contra NAV_OBSTACLES.
// Falha se qualquer trecho pintado sobrepor footprint de equipamento, se
// alguma travessia cruzar moonpool/estoque/pipe deck, se a rota
// primária (bombordo de ré → muster de vante) não for contínua por
// trechos que se tocam, se metadados/geometria de trechos ou setas
// forem inválidos, ou se ESCAPE_PINCHES divergir da lista declarada.
import { NAV_OBSTACLES, ESCAPE_ROUTES, ESCAPE_PINCHES, ESCAPE_ARROWS, isWalkable } from '../js/nav-zones.js';

let failures = 0;
const fail = (msg) => { failures++; console.error('FAIL', msg); };

function obstacleAt(x, z) {
  for (const o of NAV_OBSTACLES) {
    if ('r' in o) { if (Math.hypot(x - o.x, z - o.z) < o.r - 1e-9) return o.id; }
    else if (x > o.minX + 1e-9 && x < o.maxX - 1e-9 && z > o.minZ + 1e-9 && z < o.maxZ - 1e-9) return o.id;
  }
  return null;
}

const isValidPoint = (p) => Array.isArray(p) && p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]);

function distToSegment(x, z, x1, z1, x2, z2) {
  const dx = x2 - x1, dz = z2 - z1;
  const len2 = dx * dx + dz * dz;
  const t = Math.max(0, Math.min(1, ((x - x1) * dx + (z - z1) * dz) / len2));
  return Math.hypot(x - (x1 + t * dx), z - (z1 + t * dz));
}

const HAZARDS = ['moonpool', 'riser-storage', 'pipe-deck'];
const seenIds = new Set();
for (const route of ESCAPE_ROUTES) {
  if (typeof route.id !== 'string' || route.id.length === 0) {
    fail('trecho sem id válido');
  } else if (seenIds.has(route.id)) {
    fail(`${route.id}: id duplicado`);
  } else {
    seenIds.add(route.id);
  }
  if (route.lllSide !== -1 && route.lllSide !== 1)
    fail(`${route.id}: lllSide inválido (${route.lllSide}); esperado -1 ou 1`);
  if (!Number.isFinite(route.width) || route.width < 1.2)
    fail(`${route.id}: largura ${route.width} < 1,2 m`);
  if (!Array.isArray(route.points) || route.points.length < 2) {
    fail(`${route.id}: menos de 2 pontos`);
    continue;
  }
  let badPoints = false;
  for (let i = 0; i < route.points.length; i++) {
    if (!isValidPoint(route.points[i])) {
      fail(`${route.id}: ponto ${i} inválido/não finito`);
      badPoints = true;
    }
  }
  if (badPoints) continue;
  for (let i = 0; i < route.points.length - 1; i++) {
    const [x1, z1] = route.points[i], [x2, z2] = route.points[i + 1];
    const len = Math.hypot(x2 - x1, z2 - z1);
    if (!(len > 0)) {
      fail(`${route.id}: segmento ${i} com comprimento 0`);
      continue;
    }
    const n = Math.max(1, Math.ceil(len / 0.2));
    const dx = (x2 - x1) / len, dz = (z2 - z1) / len;
    for (let k = 0; k <= n; k++) {
      const x = x1 + (x2 - x1) * k / n, z = z1 + (z2 - z1) * k / n;
      for (const off of [-route.width / 2, -route.width / 4, 0, route.width / 4, route.width / 2]) {
        const hit = obstacleAt(x - dz * off, z + dx * off);
        if (hit) {
          fail(`${route.id}: faixa sobre ${hit} em (${x.toFixed(1)}, ${z.toFixed(1)})` +
            (HAZARDS.includes(hit) ? ' [travessia sobre área de risco]' : ''));
          k = n + 1; break;
        }
      }
      if (k <= n && !isWalkable(x, z, 0.35)) {
        // Centro da faixa precisa ser caminhável pelo avatar (raio 0,35),
        // exceto nos corredores do muster fora das zonas do convés principal.
        if (!route.id.startsWith('muster-corridor'))
          fail(`${route.id}: centro não caminhável em (${x.toFixed(1)}, ${z.toFixed(1)})`);
        break;
      }
    }
  }
}

// A faixa e o alinhamento precisam pertencer ao MESMO segmento.
const ALIGN_COS = Math.cos(Math.PI / 6); // ±30° em qualquer sentido
function arrowMatchesAnyRouteSegment(x, z, ux, uz, routes) {
  for (const route of routes) {
    if (!Number.isFinite(route.width) || !Array.isArray(route.points) || route.points.length < 2) continue;
    for (let i = 0; i < route.points.length - 1; i++) {
      const p1 = route.points[i], p2 = route.points[i + 1];
      if (!isValidPoint(p1) || !isValidPoint(p2)) continue;
      const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
      if (!(len > 0)) continue;
      if (distToSegment(x, z, p1[0], p1[1], p2[0], p2[1]) > route.width / 2 + 1e-9) continue;
      const tx = (p2[0] - p1[0]) / len, tz = (p2[1] - p1[1]) / len;
      if (Math.abs(ux * tx + uz * tz) >= ALIGN_COS - 1e-9) return true;
    }
  }
  return false;
}

// Regressão: estar na faixa de um segmento e alinhada com outro não basta.
const splitEvidenceFixture = [
  { width: 2, points: [[0, 0], [10, 0]] },   // seta em sua faixa, eixo horizontal
  { width: 2, points: [[100, 0], [100, 10]] }, // eixo vertical, mas longe da seta
];
if (arrowMatchesAnyRouteSegment(5, 0, 0, 1, splitEvidenceFixture))
  fail('regressão: faixa e alinhamento de segmentos diferentes foram aceitos');

for (const arrow of ESCAPE_ARROWS) {
  if (!Number.isFinite(arrow.x) || !Number.isFinite(arrow.z) || !Number.isFinite(arrow.angle)) {
    fail(`seta com coordenada/ângulo não finito (${arrow.x}, ${arrow.z}, ${arrow.angle})`);
    continue;
  }
  const hit = obstacleAt(arrow.x, arrow.z);
  if (hit) fail(`seta sobre ${hit} em (${arrow.x}, ${arrow.z})`);
  const ux = Math.cos(arrow.angle), uz = Math.sin(arrow.angle);
  if (!arrowMatchesAnyRouteSegment(arrow.x, arrow.z, ux, uz, ESCAPE_ROUTES))
    fail(`seta fora da faixa ou desalinhada (> ±30°) no mesmo segmento em (${arrow.x}, ${arrow.z})`);
}

// Continuidade da rota primária: trechos encadeados por extremidades
// próximas (≤1,5 m) ou cruzamento com a transversal.
const PRIMARY = ['port-aft', 'port-skip-inboard', 'port-center',
  'transversal-aft-moonpool', 'starboard-forward-inboard',
  'starboard-forward-out', 'muster-corridor-starboard'];
const byId = new Map(ESCAPE_ROUTES.map((r) => [r.id, r]));
function minPointDist(a, b) {
  let best = Infinity;
  for (const p of a.points) for (const q of b.points)
    best = Math.min(best, Math.hypot(p[0] - q[0], p[1] - q[1]));
  // extremidade sobre o corpo do outro trecho (junção em T)
  for (const [route, other] of [[a, b], [b, a]]) {
    for (const p of [route.points[0], route.points[route.points.length - 1]]) {
      for (let i = 0; i < other.points.length - 1; i++) {
        const [x1, z1] = other.points[i], [x2, z2] = other.points[i + 1];
        const len2 = (x2 - x1) ** 2 + (z2 - z1) ** 2;
        if (len2 === 0) continue;
        best = Math.min(best, distToSegment(p[0], p[1], x1, z1, x2, z2));
      }
    }
  }
  return best;
}
for (let i = 0; i < PRIMARY.length - 1; i++) {
  const a = byId.get(PRIMARY[i]), b = byId.get(PRIMARY[i + 1]);
  if (!a || !b) {
    fail(`rota primária sem trecho ${!a ? PRIMARY[i] : PRIMARY[i + 1]}`);
    continue;
  }
  const gap = minPointDist(a, b);
  // Último salto (guincho de vante) é estrangulamento declarado.
  const declared = PRIMARY[i + 1] === 'muster-corridor-starboard';
  console.log(`primária ${a.id} → ${b.id}: vão ${gap.toFixed(2)} m${declared ? ' (estrangulamento declarado)' : ''}`);
  if (!declared && gap > 1.5) fail(`rota primária descontínua entre ${a.id} e ${b.id} (${gap.toFixed(2)} m)`);
}

const EXPECTED_PINCHES = [
  [-38, 19.4],
  [56.4, 17.6],
  [28, -16.6],
  [-52, 17.6],
];
const sameCoords = (a, b) => Math.abs(a.x - b[0]) < 1e-9 && Math.abs(a.z - b[1]) < 1e-9;
if (ESCAPE_PINCHES.length !== EXPECTED_PINCHES.length) {
  fail(`ESCAPE_PINCHES tem ${ESCAPE_PINCHES.length} item(ns); esperado ${EXPECTED_PINCHES.length}`);
} else {
  const used = new Set();
  for (const [ex, ez] of EXPECTED_PINCHES) {
    const idx = ESCAPE_PINCHES.findIndex((p, i) => !used.has(i) && Number.isFinite(p.x) && Number.isFinite(p.z) && sameCoords(p, [ex, ez]));
    if (idx === -1) fail(`ESCAPE_PINCHES sem (${ex}, ${ez})`);
    else used.add(idx);
  }
  for (let i = 0; i < ESCAPE_PINCHES.length; i++) {
    if (!used.has(i)) fail(`ESCAPE_PINCHES inesperado (${ESCAPE_PINCHES[i].x}, ${ESCAPE_PINCHES[i].z})`);
  }
}

console.log(`trechos pintados: ${ESCAPE_ROUTES.length}, setas: ${ESCAPE_ARROWS.length}`);
for (const pinch of ESCAPE_PINCHES)
  console.log(`estrangulamento declarado (${pinch.x}, ${pinch.z}): ${pinch.note}`);

if (failures) { console.error(`${failures} falha(s)`); process.exit(1); }
console.log('test-escape-routes: OK');
