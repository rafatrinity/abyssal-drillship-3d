import * as THREE from 'three';
import { M, box, cyl, sphere } from '../builders.js?v=5.8.1';
import { registerPart, registry } from '../catalog.js?v=5.8.1';
import { DECK_Y } from '../ship.js?v=5.8.1';

// CLIMA (issue #9 / roadmap realismo): chuva inclinada pelo vento, spray
// do mar junto à linha d'água e convés molhado com poças junto aos
// imbornais. Toggle no menu, desligado por padrão (custo mobile ~0
// desligado: 2 draw calls de shader + poças só quando ligado).
// Pesquisa Gemini (docs/research/gemini-weather-v58.txt), arbitrada:
// velocidade terminal da chuva ~9 m/s (TÍPICO); vento relativo moderado
// de ~5 m/s inclina as gotas ~29° (o navio DP aproa para o tempo, por
// isso não os ~50° de vento livre de 12 m/s); spray de impacto 2–6 m
// acima da linha d'água em mar moderado (TÍPICO). Contestação aceita:
// poças junto às bordas/imbornais (caimento do convés), não aleatórias
// no centro; polygonOffset contra z-fighting; grupo acompanha o balanço
// do navio (swayGroups no main) para o spray nascer no casco.
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const RAIN_H = 95;           // altura do volume de chuva (m)
const FALL = 9;              // velocidade terminal típica (m/s)
const WIND = [-4.2, 2.4];    // vento relativo x/z (m/s) — DP aproado

export function buildWeather(scene) {
  const g = new THREE.Group(); scene.add(g);
  const rand = rng(20261216);

  // ---------- chuva: LineSegments com wrap vertical no shader ----------
  const DROPS = 1800;
  const rPos = new Float32Array(DROPS * 2 * 3);
  const rTip = new Float32Array(DROPS * 2);
  const rSeed = new Float32Array(DROPS * 2);
  for (let i = 0; i < DROPS; i++) {
    const x = -135 + rand() * 270, y = rand() * RAIN_H, z = -70 + rand() * 140;
    const s = rand();
    for (let k = 0; k < 2; k++) {
      rPos.set([x, y, z], (i * 2 + k) * 3);
      rTip[i * 2 + k] = k; rSeed[i * 2 + k] = s;
    }
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
  rainGeo.setAttribute('aTip', new THREE.BufferAttribute(rTip, 1));
  rainGeo.setAttribute('aSeed', new THREE.BufferAttribute(rSeed, 1));
  const rainUniforms = {
    uTime: { value: 0 }, uIntensity: { value: 0 },
    uColor: { value: new THREE.Color(0xcfe4f2) },
  };
  const rain = new THREE.LineSegments(rainGeo, new THREE.ShaderMaterial({
    uniforms: rainUniforms, transparent: true, depthWrite: false,
    vertexShader: `
      attribute float aTip; attribute float aSeed;
      uniform float uTime; varying float vFade;
      void main() {
        float speed = ${FALL.toFixed(1)} * (0.85 + 0.3 * aSeed);
        float y = mod(position.y - uTime * speed, ${RAIN_H.toFixed(1)});
        vec3 p = vec3(position.x, y, position.z);
        // deriva horizontal enquanto cai + wrap do volume ao redor do navio
        p.x = mod(p.x + (${RAIN_H.toFixed(1)} - y) * ${(WIND[0] / FALL).toFixed(3)} + 135.0, 270.0) - 135.0;
        p.z = mod(p.z + (${RAIN_H.toFixed(1)} - y) * ${(WIND[1] / FALL).toFixed(3)} + 70.0, 140.0) - 70.0;
        // risca da gota alinhada ao vetor vento+queda (~1,1 m)
        p += aTip * vec3(${WIND[0].toFixed(1)}, ${(-FALL).toFixed(1)}, ${WIND[1].toFixed(1)}) * 0.11;
        vFade = smoothstep(0.0, 10.0, y) * (1.0 - smoothstep(${RAIN_H - 12}.0, ${RAIN_H}.0, y));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uIntensity; varying float vFade;
      void main() { gl_FragColor = vec4(uColor, 0.42 * uIntensity * vFade); }`,
  }));
  rain.frustumCulled = false; rain.visible = false; rain.renderOrder = 8;
  g.add(rain);

  // ---------- spray: Points cíclicos junto à linha d'água ----------
  const SPRAY = 700;
  const sPos = new Float32Array(SPRAY * 3);
  const sDir = new Float32Array(SPRAY * 2);
  const sSeed = new Float32Array(SPRAY);
  for (let i = 0; i < SPRAY; i++) {
    const bow = rand() < 0.3;
    if (bow) { // proa: impacto das ondas no bojo
      const a = (rand() - 0.5) * 1.5;
      sPos.set([104 + Math.cos(a) * 10, 0.4, Math.sin(a) * 20], i * 3);
      sDir.set([Math.cos(a), Math.sin(a)], i * 2);
    } else {   // bordos ao longo do casco
      const side = rand() < 0.5 ? -1 : 1;
      sPos.set([-100 + rand() * 205, 0.4, side * 21.6], i * 3);
      sDir.set([0, side], i * 2);
    }
    sSeed[i] = rand();
  }
  const sprayGeo = new THREE.BufferGeometry();
  sprayGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  sprayGeo.setAttribute('aDir', new THREE.BufferAttribute(sDir, 2));
  sprayGeo.setAttribute('aSeed', new THREE.BufferAttribute(sSeed, 1));
  const sprayUniforms = {
    uTime: { value: 0 }, uIntensity: { value: 0 },
    uPixelRatio: { value: Math.min(globalThis.devicePixelRatio || 1, 1.5) },
  };
  const spray = new THREE.Points(sprayGeo, new THREE.ShaderMaterial({
    uniforms: sprayUniforms, transparent: true, depthWrite: false,
    vertexShader: `
      attribute vec2 aDir; attribute float aSeed;
      uniform float uTime; uniform float uPixelRatio; varying float vAlpha;
      void main() {
        float cycle = fract(uTime * (0.22 + 0.18 * aSeed) + aSeed * 7.31);
        vec3 p = position;
        // sobe 2–6 m (spray de impacto típico) e deriva para fora com o vento
        p.y += cycle * (2.0 + 4.0 * aSeed) * (1.0 - 0.35 * cycle);
        p.x += aDir.x * cycle * 2.2 + cycle * ${WIND[0].toFixed(1)} * 0.35;
        p.z += aDir.y * cycle * 2.2 + cycle * ${WIND[1].toFixed(1)} * 0.35;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp((8.0 + 34.0 * cycle) * uPixelRatio * 60.0 / -mv.z, 1.0, 42.0);
        vAlpha = (1.0 - cycle) * smoothstep(0.0, 0.12, cycle);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float uIntensity; varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.08, d) * 0.52 * uIntensity * vAlpha;
        if (a < 0.004) discard;
        gl_FragColor = vec4(vec3(0.90, 0.96, 1.0), a);
      }`,
  }));
  spray.frustumCulled = false; spray.visible = false; spray.renderOrder = 8;
  g.add(spray);

  // ---------- poças: reflexo molhado junto às bordas/imbornais ----------
  const puddleMat = new THREE.MeshStandardMaterial({
    color: 0x1d2f40, roughness: 0.06, metalness: 0.1,
    transparent: true, opacity: 0, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    envMapIntensity: 1.1,
  });
  const puddles = new THREE.Group(); g.add(puddles);
  const puddleSpots = [];
  for (const side of [-1, 1])
    for (const x of [-86, -60, -36, 34, 56])
      puddleSpots.push([x + (rand() - 0.5) * 6, side * (13.2 + rand() * 1.6),
        5.5 + rand() * 4.5, 1.7 + rand() * 1.1]);
  puddleSpots.push([-94, 0, 6.5, 3.2], [64, -6, 5, 2.4]);
  const puddleMeshes = puddleSpots.map(([x, z, rx, rz]) => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(1, 28), puddleMat);
    m.rotation.x = -Math.PI / 2;
    m.scale.set(rx, rz, 1);
    m.position.set(x, DECK_Y + 0.12, z);
    m.renderOrder = 3; m.visible = false; m.castShadow = false;
    puddles.add(m);
    return m;
  });
  registerPart(puddles, { id: 'wet-deck', system: 'estrutura', name: 'Convés molhado e poças',
    brief: 'Chuva e spray deixam o convés escorregadio; a água escoa pelo caimento até os imbornais nas bordas.',
    detail: '<p>Com chuva ou spray, o aço pintado molhado perde atrito e vira risco de escorregamento — por isso convéses offshore usam revestimento antiderrapante, rotas de fuga demarcadas (as faixas amarelas) e caimento para as bordas, onde os <b>imbornais</b> (scuppers) drenam a água para fora do casco e evitam acúmulo (superfície livre prejudica a estabilidade). No helideck, drenagem e atrito da superfície são exigência específica do CAP 437. As gotas caem a ~9 m/s (velocidade terminal típica) inclinadas pelo vento relativo; o spray de impacto junto ao casco sobe tipicamente 2–6 m em mar moderado.</p><p><b>Classificação:</b> TÍPICO (velocidade terminal, altura de spray, prática de drenagem/antiderrapante; CAP 437 para o helideck); posição e tamanho das poças são HIPÓTESE visual.</p>',
    material: 'Água sobre aço com revestimento antiderrapante', dimensions: 'Poças de ~5–10 m junto às bordas · chuva ~9 m/s', standard: 'CAP 437 (helideck) · prática MODU/SOLAS' });

  // anéis de impacto da chuva nas poças (CPU, 24 anéis)
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xd8ecf8, transparent: true, opacity: 0, depthWrite: false,
    side: THREE.DoubleSide,
  });
  const rings = [];
  for (let i = 0; i < 24; i++) {
    const [x, z, rx, rz] = puddleSpots[i % puddleSpots.length];
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.5, 20), ringMat.clone());
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x + (rand() - 0.5) * rx, DECK_Y + 0.15, z + (rand() - 0.5) * rz);
    ring.renderOrder = 4; ring.visible = false;
    ring.userData.phase = rand();
    g.add(ring); rings.push(ring);
  }

  // ---------- imbornais (scuppers): sempre visíveis, detalhe real ----------
  const drains = new THREE.Group(); g.add(drains);
  for (const side of [-1, 1]) {
    for (let x = -84; x <= 84; x += 24) {
      drains.add(box(1.7, 0.28, 0.55, M.steelDark, x, DECK_Y + 0.14, side * 20.35));
      drains.add(cyl(0.14, 0.14, 7, M.steelDark, x, DECK_Y - 3.6, side * 21.15, 8));
      drains.add(sphere(0.2, M.steelDark, x, DECK_Y - 0.15, side * 21.05));
    }
  }
  registerPart(drains, { id: 'deck-drains', system: 'estrutura', name: 'Imbornais de drenagem do convés',
    brief: 'Aberturas nas bordas que drenam chuva e spray do convés principal para fora do casco.',
    detail: '<p>A cada ~24 m, um imbornal recolhe a água que o caimento do convés leva às bordas e a descarrega por um tubo externo no costado, abaixo do convés. Sem drenagem, água acumulada no convés vira superfície livre (prejudica a estabilidade), acelera corrosão e aumenta o risco de escorregamento. Áreas de processo com risco de óleo drenam separadamente para tanques de slop, não direto ao mar.</p><p><b>Classificação:</b> TÍPICO (prática de drenagem de convés em MODUs); espaçamento e diâmetro no modelo são HIPÓTESE.</p>',
    material: 'Aço carbono pintado, grelha removível', dimensions: 'Caixa ~1,7 m · tubo Ø 0,28 m · a cada ~24 m (hipótese)', standard: 'Prática MODU · MARPOL (áreas de processo)' });

  // ---------- animação: intensidade com transição suave ----------
  let intensity = 0;
  registry.animated.push((t, dt, app) => {
    const target = app.weather && app.mode === 'real' ? 1 : 0;
    if (intensity === 0 && target === 0) return; // desligado: custo ~0
    intensity += Math.sign(target - intensity) * Math.min(Math.abs(target - intensity), dt * 0.55);
    const on = intensity > 0.02;
    rain.visible = spray.visible = on;
    for (const m of puddleMeshes) m.visible = on;
    if (!on) { for (const r of rings) r.visible = false; return; }
    rainUniforms.uTime.value = t;
    rainUniforms.uIntensity.value = intensity;
    rainUniforms.uColor.value.setHex(app.night ? 0x8fb4cc : 0xcfe4f2);
    sprayUniforms.uTime.value = t;
    sprayUniforms.uIntensity.value = intensity;
    puddleMat.opacity = 0.68 * intensity;
    for (const ring of rings) {
      const c = (t * 0.9 + ring.userData.phase) % 1;
      ring.visible = true;
      ring.scale.setScalar(0.4 + c * 1.7);
      ring.material.opacity = 0.4 * intensity * (1 - c);
    }
  });

  return g;
}
