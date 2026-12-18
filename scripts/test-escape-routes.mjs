// Issue #78 — valida as rotas de fuga pintadas contra NAV_OBSTACLES.
// Falha se qualquer trecho pintado sobrepor footprint de equipamento, se
// alguma travessia cruzar moonpool/estoque/pipe deck, ou se a rota
// primária (bombordo de ré → muster de vante) não for contínua por
// trechos que se tocam. Estrangulamentos declarados são só relatório.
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

const HAZARDS = ['moonpool', 'riser-storage', 'pipe-deck'];
for (const route of ESCAPE_ROUTES) {
  if (route.width < 1.2) fail(`${route.id}: largura ${route.width} < 1,2 m`);
  for (let i = 0; i < route.points.length - 1; i++) {
    const [x1, z1] = route.points[i], [x2, z2] = route.points[i + 1];
    const len = Math.hypot(x2 - x1, z2 - z1);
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
        const t = Math.max(0, Math.min(1,
          ((p[0] - x1) * (x2 - x1) + (p[1] - z1) * (z2 - z1)) /
          ((x2 - x1) ** 2 + (z2 - z1) ** 2)));
        best = Math.min(best, Math.hypot(p[0] - (x1 + t * (x2 - x1)), p[1] - (z1 + t * (z2 - z1))));
      }
    }
  }
  return best;
}
for (let i = 0; i < PRIMARY.length - 1; i++) {
  const a = byId.get(PRIMARY[i]), b = byId.get(PRIMARY[i + 1]);
  const gap = minPointDist(a, b);
  // Último salto (guincho de vante) é estrangulamento declarado.
  const declared = PRIMARY[i + 1] === 'muster-corridor-starboard';
  console.log(`primária ${a.id} → ${b.id}: vão ${gap.toFixed(2)} m${declared ? ' (estrangulamento declarado)' : ''}`);
  if (!declared && gap > 1.5) fail(`rota primária descontínua entre ${a.id} e ${b.id} (${gap.toFixed(2)} m)`);
}

for (const arrow of ESCAPE_ARROWS) {
  const hit = obstacleAt(arrow.x, arrow.z);
  if (hit) fail(`seta sobre ${hit} em (${arrow.x}, ${arrow.z})`);
}

console.log(`trechos pintados: ${ESCAPE_ROUTES.length}, setas: ${ESCAPE_ARROWS.length}`);
for (const pinch of ESCAPE_PINCHES)
  console.log(`estrangulamento declarado (${pinch.x}, ${pinch.z}): ${pinch.note}`);

if (failures) { console.error(`${failures} falha(s)`); process.exit(1); }
console.log('test-escape-routes: OK');
