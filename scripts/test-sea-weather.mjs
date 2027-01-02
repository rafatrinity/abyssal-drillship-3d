// Teste determinístico da matemática clima→mar/estrelas (issue #114, fatia da #84).
import assert from 'node:assert/strict';
import { seaWeatherParams } from '../js/sea-weather.js';

const DAY_EXP = 0.72;
const NIGHT_EXP = 0.85;
const base = {
  mode: 'real',
  night: false,
  cameraY: 20,
  overcast: 0,
  intensity: 0,
  dayExposure: DAY_EXP,
  nightExposure: NIGHT_EXP,
};

// Sem chuva vs chuva cheia (dia e noite)
assert.equal(seaWeatherParams({ ...base, intensity: 0 }).starFade, 1);
assert.equal(seaWeatherParams({ ...base, intensity: 1 }).starFade, 0);
assert.equal(seaWeatherParams({ ...base, night: true, intensity: 0 }).starFade, 1);
assert.equal(seaWeatherParams({ ...base, night: true, intensity: 1 }).starFade, 0);
assert.ok(Math.abs(seaWeatherParams({ ...base, intensity: 0.35 }).starFade - 0.65) < 1e-12);

// Overcast diurno em modo realista: distortionScale monotônica 7.5 → 15 e exposure → 0.48
let prevDist = -Infinity;
for (let i = 0; i <= 10; i++) {
  const overcast = i / 10;
  const r = seaWeatherParams({ ...base, overcast });
  assert.equal(r.oc, overcast);
  assert.ok(r.distortionScale > prevDist, `distortion não monotônica em overcast=${overcast}`);
  prevDist = r.distortionScale;
}
const clear = seaWeatherParams({ ...base, overcast: 0 });
const full = seaWeatherParams({ ...base, overcast: 1 });
assert.equal(clear.distortionScale, 7.5);
assert.equal(full.distortionScale, 15);
assert.equal(clear.exposure, DAY_EXP);
assert.equal(full.exposure, 0.48);

// Fronteira cameraY === 2 ativa oc; submerso (< 2) zera oc
assert.equal(seaWeatherParams({ ...base, cameraY: 2, overcast: 0.6 }).oc, 0.6);
const sub = seaWeatherParams({ ...base, cameraY: 1.99, overcast: 0.8, intensity: 0.5 });
assert.equal(sub.oc, 0);
assert.equal(sub.distortionScale, 7.5);
assert.equal(sub.exposure, DAY_EXP);
assert.equal(sub.starFade, 0.5);

// Noite: oc 0, distortionScale 3.2, exposure fixa em nightExposure
const night = seaWeatherParams({ ...base, night: true, overcast: 1, intensity: 0.4 });
assert.equal(night.oc, 0);
assert.equal(night.distortionScale, 3.2);
assert.equal(night.exposure, NIGHT_EXP);
assert.ok(Math.abs(night.starFade - 0.6) < 1e-12);

// Fora do modo realista: oc 0 e starFade 1 mesmo com overcast/intensity altos
const xray = seaWeatherParams({ ...base, mode: 'xray', overcast: 1, intensity: 1 });
assert.equal(xray.oc, 0);
assert.equal(xray.starFade, 1);
assert.equal(xray.distortionScale, 7.5);
assert.equal(xray.exposure, DAY_EXP);

// Clamps fora de [0, 1] e fallback nullish (?? 0)
const low = seaWeatherParams({ ...base, overcast: -0.5, intensity: -2 });
assert.equal(low.oc, 0);
assert.equal(low.starFade, 1);
assert.equal(low.distortionScale, 7.5);
assert.equal(low.exposure, DAY_EXP);

const high = seaWeatherParams({ ...base, overcast: 2.5, intensity: 3 });
assert.equal(high.oc, 1);
assert.equal(high.starFade, 0);
assert.equal(high.distortionScale, 15);
assert.equal(high.exposure, 0.48);

const undef = seaWeatherParams({ ...base, overcast: undefined, intensity: null });
assert.equal(undef.oc, 0);
assert.equal(undef.starFade, 1);

console.log('test-sea-weather OK — starFade, monotonicidade 7.5→15, noite, fora-real e clamps');
