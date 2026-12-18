// Matemática pura do fundo do mar (issue #88) — sem Three.js, para o
// layout determinístico (relevo, rochas, marine snow) ser testável em
// Node (scripts/test-seafloor.mjs) e idêntico a cada carregamento.
// Classificação: relevo/sedimento = HIPÓTESE visual; marine snow =
// REFERÊNCIA TÍPICA (partículas em suspensão na coluna d'água).

export const SEABED_Y = -175;      // lâmina comprimida (real até ~3.600 m)
export const WELL_X = 8;           // DX do drilling.js (poço/BOP)
export const MANIFOLD = { x: WELL_X + 34, z: -18, hx: 11, hz: 7.5 };

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp01 = (v) => Math.min(1, Math.max(0, v));
export const smoothstep01 = (v) => { const t = clamp01(v); return t * t * (3 - 2 * t); };

// Relevo suave determinístico (soma de senos, comprimentos de onda
// 90–260 m p/ a malha 64×64 de 20 m de passo não aliasar). Achatado
// perto do poço e do manifold p/ equipamentos não flutuarem/enterraram.
export function seabedHeight(x, z) {
  let h = 1.15 * Math.sin(x * 0.021 + 1.7) * Math.cos(z * 0.017 - 0.6)
        + 0.75 * Math.sin((x + z) * 0.043 + 0.4)
        + 0.45 * Math.sin(x * 0.068 - z * 0.052 + 2.9);
  const dWell = Math.hypot(x - WELL_X, z);
  const dMan = Math.hypot(x - MANIFOLD.x, z - MANIFOLD.z);
  const flat = 0.10 + 0.90 * smoothstep01((Math.min(dWell, dMan + 18) - 34) / 46);
  return h * flat;
}

// Variação de sedimento 0..1 (cor do vértice) — determinística.
export function sedimentTone(x, z) {
  return clamp01(0.5
    + 0.28 * Math.sin(x * 0.055 + 0.8) * Math.sin(z * 0.047 - 1.9)
    + 0.22 * Math.sin((x - z) * 0.11 + 3.1));
}

// Rochas: fora do poço (r>34 m), fora da caixa do manifold expandida e
// dentro do raio útil do leito. Retorna primitivas p/ o builder.
export function rockLayout(count = 64, seed = 0xab155a1) {
  const rnd = mulberry32(seed);
  const rocks = [];
  let guard = 0;
  while (rocks.length < count && guard++ < count * 60) {
    const a = rnd() * Math.PI * 2;
    const r = 36 + Math.pow(rnd(), 0.8) * 400;
    const x = WELL_X + Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (Math.abs(x - MANIFOLD.x) < MANIFOLD.hx + 6 && Math.abs(z - MANIFOLD.z) < MANIFOLD.hz + 6) continue;
    const rad = 0.8 + rnd() * 2.8;
    rocks.push({
      x, z, r: rad,
      sx: 0.75 + rnd() * 0.7, sy: 0.42 + rnd() * 0.35, sz: 0.75 + rnd() * 0.7,
      rotY: rnd() * Math.PI * 2, geo: Math.floor(rnd() * 3),
      y: SEABED_Y - 0.4 + seabedHeight(x, z) + rad * 0.22,
    });
  }
  return rocks;
}

// Marine snow: caixa ao redor do poço, da superfície ao leito.
export function snowLayout(count = 900, seed = 0x5eaf00d) {
  const rnd = mulberry32(seed);
  const pts = [];
  for (let i = 0; i < count; i++) {
    pts.push({
      x: WELL_X + (rnd() - 0.5) * 380,
      y: -8 - rnd() * 162,
      z: (rnd() - 0.5) * 380,
      fall: 0.22 + rnd() * 0.4,        // m/s de queda (típico: lento)
      phase: rnd() * Math.PI * 2,
    });
  }
  return pts;
}

// Fatores do fog submerso contínuo (main.js): depthK 0 na superfície
// (y=2, limiar histórico) → 1 a y=-14; deepK 0 a -14 → 1 a -142.
export function underwaterFogFactors(cameraY) {
  return {
    depthK: smoothstep01((2 - cameraY) / 16),
    deepK: smoothstep01((-cameraY - 14) / 128),
  };
}
