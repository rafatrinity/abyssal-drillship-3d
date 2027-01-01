import assert from 'node:assert/strict';
import { SYSTEMS, registry, registerCatalogEntry } from '../js/catalog.js';
import {
  normText,
  buildPartIndex,
  searchParts,
  planFocusFlight,
} from '../js/part-index.js';

const createdIds = [];
function uniqueId(label) {
  const id = `test-part-index-${label}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  createdIds.push(id);
  return id;
}

function cleanup() {
  for (const id of createdIds) registry.parts.delete(id);
}

function dist3(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

try {
  // 1. Stub catalogOnly entra no índice, em partsBySystem.dp e é encontrado sem acento.
  const stubId = uniqueId('bridge-interior');
  const stubMeta = {
    id: stubId,
    system: 'dp',
    name: 'Interior do passadiço (mobiliário e painéis)',
    brief: 'Cadeiras de operador sobre trilhos, joysticks DP e painéis EDS.',
    standard: 'SOLAS V · IMO MSC/Circ.982',
  };
  registerCatalogEntry(stubMeta, { focusAnchor: [89.5, 44.5, 0] });

  const { partIndex, partsBySystem } = buildPartIndex([...registry.parts.values()], SYSTEMS);
  assert.ok(partIndex.some((p) => p.meta.id === stubId), 'stub catalogOnly deve entrar em partIndex');
  assert.ok((partsBySystem.dp || []).some((m) => m.id === stubId), 'stub deve aparecer em partsBySystem.dp');

  const hit = searchParts(partIndex, normText('passadico'));
  assert.ok(hit.some((m) => m.id === stubId), 'busca "passadico" sem acento deve encontrar o stub');

  // 2. Tiers ordenam prefixo do nome antes de brief.
  const briefId = uniqueId('brief');
  const prefixId = uniqueId('prefix');
  const containsId = uniqueId('contains');
  const tierIndex = buildPartIndex([
    { meta: { id: briefId, system: 'dp', name: 'Alfa', brief: 'Painel do passadiço central', standard: '' } },
    { meta: { id: containsId, system: 'dp', name: 'Acesso ao passadiço', brief: '', standard: '' } },
    { meta: { id: prefixId, system: 'dp', name: 'Passadiço auxiliar', brief: '', standard: '' } },
  ], SYSTEMS).partIndex;

  const tiered = searchParts(tierIndex, 'passadico').map((m) => m.id);
  assert.deepEqual(tiered, [prefixId, containsId, briefId]);

  // 3. planFocusFlight com focusAnchor sem boxes usa dist=26 e câmera a 26 m do centro.
  const anchorPlan = planFocusFlight({
    boxes: [],
    focusAnchor: [89.5, 44.5, 0],
    cameraPosition: [0, 0, 0],
    controlsTarget: [0, 0, 0],
    systemView: [[170, 70, 200], [0, 0, 0]],
  });
  assert.ok(anchorPlan);
  assert.equal(anchorPlan.kind, 'anchor');
  assert.equal(anchorPlan.dist, 26);
  assert.deepEqual(anchorPlan.center, [89.5, 44.5, 0]);
  assert.ok(Math.abs(dist3(anchorPlan.camera, anchorPlan.center) - 26) < 1e-6);

  // 4. Box gigante (diag > 180) com systemView retorna kind='system-view'.
  const systemView = [[170, 70, 200], [0, 0, 0]];
  const giantPlan = planFocusFlight({
    boxes: [{ min: [-120, 0, -10], max: [120, 20, 10] }],
    cameraPosition: [50, 40, 50],
    controlsTarget: [0, 0, 0],
    systemView,
  });
  assert.ok(giantPlan);
  assert.equal(giantPlan.kind, 'system-view');
  assert.deepEqual(giantPlan.camera, systemView[0]);
  assert.deepEqual(giantPlan.target, systemView[1]);
  assert.deepEqual(giantPlan.center, [0, 10, 0]);

  // 5. Boxes espalhados usam a maior caixa em vez da união.
  const smallBox = { min: [100, 0, 0], max: [102, 2, 2] }; // diag ~3.46
  const largeBox = { min: [-20, 0, 0], max: [-10, 6, 8] }; // diag = sqrt(100+36+64) = 14.14
  const scatteredPlan = planFocusFlight({
    boxes: [smallBox, largeBox],
    cameraPosition: [0, 30, 40],
    controlsTarget: [0, 0, 0],
  });
  assert.ok(scatteredPlan);
  assert.equal(scatteredPlan.kind, 'box');
  assert.deepEqual(scatteredPlan.center, [-15, 3, 4]);
  const expectedDist = Math.min(240, Math.max(14, 1.9 * Math.hypot(10, 6, 8)));
  assert.ok(Math.abs(scatteredPlan.dist - expectedDist) < 1e-6);
  assert.ok(Math.abs(dist3(scatteredPlan.camera, scatteredPlan.center) - expectedDist) < 1e-6);

  // 6. Sem boxes e sem focusAnchor retorna null.
  assert.equal(planFocusFlight({ boxes: [], focusAnchor: null }), null);
  assert.equal(planFocusFlight({}), null);

  // 7. Caixa gigante sem systemView: só marcador, sem voo (REV-001).
  const markerPlan = planFocusFlight({
    boxes: [{ min: [-120, 0, -10], max: [120, 20, 10] }],
    cameraPosition: [50, 40, 50],
    controlsTarget: [0, 0, 0],
  });
  assert.ok(markerPlan);
  assert.equal(markerPlan.kind, 'marker-only');
  assert.deepEqual(markerPlan.center, [0, 10, 0]);
  assert.equal(markerPlan.camera, undefined);

  console.log('test-part-index: 7/7 ok');
} finally {
  cleanup();
}
