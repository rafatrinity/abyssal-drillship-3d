// Teste determinístico do fundo do mar (issue #88): layout semeado
// idêntico entre construções, rochas fora do poço/manifold, relevo
// achatado junto aos equipamentos e fatores de fog contínuos.
import assert from 'node:assert';
import { seabedHeight, rockLayout, snowLayout, underwaterFogFactors, MANIFOLD, WELL_X }
  from '../js/seafloor-math.js';

const r1 = rockLayout(), r2 = rockLayout();
assert.equal(r1.length, 64, '64 rochas');
assert.deepEqual(r1, r2, 'layout de rochas determinístico');
for (const rk of r1) {
  assert.ok(Math.hypot(rk.x - WELL_X, rk.z) > 34, 'rocha longe do poço');
  assert.ok(!(Math.abs(rk.x - MANIFOLD.x) < MANIFOLD.hx + 6 &&
              Math.abs(rk.z - MANIFOLD.z) < MANIFOLD.hz + 6), 'rocha fora do manifold');
  assert.ok(rk.r >= 0.8 && rk.r <= 3.6, 'raio plausível');
}
const s1 = snowLayout(), s2 = snowLayout();
assert.equal(s1.length, 900);
assert.deepEqual(s1, s2, 'marine snow determinístico');
assert.ok(s1.every((p) => p.y <= -8 && p.y >= -170), 'snow na coluna d’água');

// relevo: amplitude contida e achatado perto do poço/manifold
let maxAbs = 0, maxNear = 0;
for (let x = -600; x <= 600; x += 10) for (let z = -600; z <= 600; z += 10) {
  const h = Math.abs(seabedHeight(x, z));
  maxAbs = Math.max(maxAbs, h);
  if (Math.hypot(x - WELL_X, z) < 34) maxNear = Math.max(maxNear, h);
}
assert.ok(maxAbs < 2.6, `amplitude ${maxAbs.toFixed(2)} m`);
assert.ok(maxNear < 0.35, `perto do poço ${maxNear.toFixed(2)} m (não enterra BOP)`);

// fog contínuo: 0 na superfície, monotônico, 1 no fundo; sem salto
let prev = underwaterFogFactors(30);
assert.equal(prev.depthK, 0); assert.equal(prev.deepK, 0);
for (let y = 30; y >= -175; y -= 1) {
  const f = underwaterFogFactors(y);
  assert.ok(f.depthK >= prev.depthK && f.deepK >= prev.deepK, 'monotônico');
  assert.ok(f.depthK - prev.depthK < 0.12 && f.deepK - prev.deepK < 0.02, 'sem pop');
  prev = f;
}
assert.equal(underwaterFogFactors(2).depthK, 0, 'superfície = fog de superfície');
assert.equal(underwaterFogFactors(-14).depthK, 1);
assert.equal(underwaterFogFactors(-175).deepK, 1);

console.log('test-seafloor OK — 64 rochas, 900 snow, relevo máx',
  maxAbs.toFixed(2), 'm, perto do poço', maxNear.toFixed(2), 'm');
