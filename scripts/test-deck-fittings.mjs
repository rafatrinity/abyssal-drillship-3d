// Issue #80 (v5.19.0) — valida escotilhas e grade de tie-downs contra
// footprints e rotas de fuga, usando as mesmas funções puras que o
// ship.js consome (fonte única em js/nav-zones.js).
import { NAV_OBSTACLES, ESCAPE_ROUTES, DECK_HATCHES, deckTieDownPoints, isWalkable }
  from '../js/nav-zones.js';

let failures = 0;
const fail = (msg) => { failures++; console.error('FAIL', msg); };

const segDist = (x, z, a, b) => {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - (a[0] + t * dx), z - (a[1] + t * dz));
};
const routeClear = (x, z) => Math.min(...ESCAPE_ROUTES.flatMap((r) =>
  r.points.slice(0, -1).map((pt, i) => segDist(x, z, pt, r.points[i + 1]) - r.width / 2)));
const obsClear = (x, z, ignoreId) => Math.min(...NAV_OBSTACLES
  .filter((o) => o.id !== ignoreId)
  .map((o) => 'r' in o
    ? Math.hypot(x - o.x, z - o.z) - o.r
    : Math.max(o.minX - x, x - o.maxX, o.minZ - z, z - o.maxZ,
        -Math.min(x - o.minX, o.maxX - x, z - o.minZ, o.maxZ - z))));

// Escotilhas: longe de equipamento e das rotas; centro bloqueado p/ avatar.
for (const h of DECK_HATCHES) {
  if (obsClear(h.x, h.z, h.id) < 1.0) fail(`${h.id}: folga de footprint ${obsClear(h.x, h.z, h.id).toFixed(2)} m < 1,0`);
  if (routeClear(h.x, h.z) < 1.5) fail(`${h.id}: folga de rota ${routeClear(h.x, h.z).toFixed(2)} m < 1,5`);
  if (isWalkable(h.x, h.z, 0.35)) fail(`${h.id}: centro caminhável (gola deveria bloquear o avatar)`);
  if (!NAV_OBSTACLES.some((o) => o.id === h.id)) fail(`${h.id}: sem footprint em NAV_OBSTACLES`);
}

// Tie-downs: nenhum sob equipamento, sobre rota ou duplicado; malha regular.
const pts = deckTieDownPoints();
if (pts.length < 60) fail(`grade de tie-downs pequena demais: ${pts.length}`);
const seen = new Set();
for (const [x, z] of pts) {
  const key = `${x},${z}`;
  if (seen.has(key)) fail(`tie-down duplicado em ${key}`);
  seen.add(key);
  if (obsClear(x, z) < 0.45 - 1e-9) fail(`tie-down sob/perto de equipamento em (${x}, ${z})`);
  if (routeClear(x, z) < 0.35 - 1e-9) fail(`tie-down sobre rota de fuga em (${x}, ${z})`);
  if (x < -108 || x > -60 || Math.abs(z) > 16.5) fail(`tie-down fora do convés de carga em (${x}, ${z})`);
}
console.log(`escotilhas: ${DECK_HATCHES.length}, tie-downs: ${pts.length}`);
if (failures) { console.error(`${failures} falha(s)`); process.exit(1); }
console.log('test-deck-fittings: OK');
