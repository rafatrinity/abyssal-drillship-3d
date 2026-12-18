import * as THREE from 'three';
import { M, box, cyl, sphere } from '../builders.js?v=5.22.0';
import { registerPart, registry } from '../catalog.js?v=5.22.0';
import { DECK_Y } from '../ship.js?v=5.22.0';

// CLIMA (issue #9 / roadmap realismo / issue #40 Trilha E): chuva inclinada
// pelo vento, céu fechado (overcast) dinâmico no modo realista diurno, spray
// do mar junto à linha d'água e convés molhado com poças junto aos imbornais.
// Toggle no menu, desligado por padrão (custo mobile ~0 desligado: shaders
// e poças ocultos, sem mutação em céu/luzes/fog).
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

const OVERCAST_FOG_COLOR = new THREE.Color(0x667887);
const OVERCAST_SUN_COLOR = new THREE.Color(0xc2d0dc);
const OVERCAST_HEMI_SKY = new THREE.Color(0x7f93a3);
const OVERCAST_HEMI_GND = new THREE.Color(0x16242e);

export function buildWeather(scene) {
  const g = new THREE.Group(); scene.add(g);
  const rand = rng(20261216);

  // estado exposto para integração opcional (ex.: main.js / Water / exposure)
  const weatherState = { intensity: 0, overcast: 0 };
  g.userData.weatherState = weatherState;

  // ---------- cúpula de céu fechado (overcast) fora de swayGroups ----------
  // Adicionada direto à cena (o parent === scene protege contra troca por
  // ghostMat no raio-X). Raio 4000 m cabe dentro das faces do Sky (4500 m) e
  // do camera.far (6000 m), inclusive na distância máxima da órbita (950 m).
  const overcastUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
  };
  const overcastDome = new THREE.Mesh(
    new THREE.SphereGeometry(4000, 32, 16),
    new THREE.ShaderMaterial({
      uniforms: overcastUniforms,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      fog: false,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform float uTime; uniform float uOpacity; varying vec3 vDir;
        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }
        void main() {
          float h = clamp(vDir.y, 0.0, 1.0);
          vec3 horizon = vec3(0.40, 0.47, 0.53);
          vec3 mid     = vec3(0.29, 0.36, 0.42);
          vec3 zenith  = vec3(0.17, 0.22, 0.27);
          vec3 col = mix(horizon, mid, smoothstep(0.0, 0.30, h));
          col = mix(col, zenith, smoothstep(0.25, 0.90, h));
          vec2 uv = vDir.xz / (h + 0.22);
          float c1 = noise(uv * 1.1 + vec2(uTime * 0.012, -uTime * 0.008));
          float c2 = noise(uv * 2.4 + vec2(-uTime * 0.018, uTime * 0.010));
          float cloud = smoothstep(0.28, 0.82, c1 * 0.65 + c2 * 0.35);
          float cloudMask = smoothstep(0.02, 0.22, h);
          col = mix(col * 0.88, col * 1.12, cloud * cloudMask);
          gl_FragColor = vec4(col, uOpacity);
        }`,
    }),
  );
  overcastDome.frustumCulled = false;
  overcastDome.visible = false;
  overcastDome.renderOrder = 0;
  overcastDome.castShadow = false;
  overcastDome.userData.noCut = true; // céu não entra no corte lateral
  overcastDome.receiveShadow = false;
  scene.add(overcastDome);

  // ---------- chuva: LineSegments com wrap vertical no shader ----------
  const DROPS = 5200; // issue #86: 2600 sumia contra o céu (1 draw call)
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
    uTime: { value: 0 }, uIntensity: { value: 0 }, uAlpha: { value: 0.62 },
    uColor: { value: new THREE.Color(0x9cb4c8) },
  };
  const rain = new THREE.LineSegments(rainGeo, new THREE.ShaderMaterial({
    uniforms: rainUniforms, transparent: true, depthWrite: false,
    vertexShader: `
      attribute float aTip; attribute float aSeed;
      uniform float uTime; varying float vFade; varying float vTip; varying float vDepth;
      void main() {
        float speed = ${FALL.toFixed(1)} * (0.85 + 0.3 * aSeed);
        float y = mod(position.y - uTime * speed, ${RAIN_H.toFixed(1)});
        vec3 p = vec3(position.x, y, position.z);
        // deriva horizontal enquanto cai + wrap do volume ao redor do navio
        p.x = mod(p.x + (${RAIN_H.toFixed(1)} - y) * ${(WIND[0] / FALL).toFixed(3)} + 135.0, 270.0) - 135.0;
        p.z = mod(p.z + (${RAIN_H.toFixed(1)} - y) * ${(WIND[1] / FALL).toFixed(3)} + 70.0, 140.0) - 70.0;
        // risca alinhada ao vetor vento+queda (~2,2–3,2 m para leitura na visão geral)
        float len = 0.20 + 0.12 * aSeed;
        p += aTip * vec3(${WIND[0].toFixed(1)}, ${(-FALL).toFixed(1)}, ${WIND[1].toFixed(1)}) * len;
        vFade = smoothstep(0.0, 8.0, y) * (1.0 - smoothstep(${RAIN_H - 12}.0, ${RAIN_H}.0, y));
        vTip = 0.45 + 0.55 * aTip;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        // atenuação por distância (#86): perto reforça leve, longe some
        // sem virar ruído/cintilação; também corta fill-rate do overdraw
        float dist = max(-mv.z, 1.0);
        vDepth = (0.62 + 0.38 * aSeed) * mix(1.15, 0.35, smoothstep(120.0, 380.0, dist));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uIntensity; uniform float uAlpha;
      varying float vFade; varying float vTip; varying float vDepth;
      void main() { gl_FragColor = vec4(uColor, uAlpha * uIntensity * vFade * vTip * vDepth); }`,
  }));
  rain.frustumCulled = false; rain.visible = false; rain.renderOrder = 8;
  g.add(rain);

  // ---------- spray: Points cíclicos junto à linha d'água ----------
  const SPRAY = 1500; // issue #86: nuvem de gotas, não fita de espuma
  const sPos = new Float32Array(SPRAY * 3);
  const sDir = new Float32Array(SPRAY * 2);
  const sSeed = new Float32Array(SPRAY);
  for (let i = 0; i < SPRAY; i++) {
    const bow = rand() < 0.34;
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
    uColor: { value: new THREE.Color(0xddebf5) },
    uAlpha: { value: 0.68 },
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
        p.x += aDir.x * cycle * 2.8 + cycle * ${WIND[0].toFixed(1)} * 0.35;
        p.z += aDir.y * cycle * 2.8 + cycle * ${WIND[1].toFixed(1)} * 0.35;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp((10.0 + 30.0 * cycle) * uPixelRatio * 75.0 / max(-mv.z, 1.0), 2.0, 34.0);
        vAlpha = (1.0 - cycle) * smoothstep(0.0, 0.12, cycle);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float uIntensity; uniform float uAlpha; uniform vec3 uColor; varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.18, d) * uAlpha * uIntensity * vAlpha; // núcleo definido (#86)
        if (a < 0.004) discard;
        gl_FragColor = vec4(uColor, a);
      }`,
  }));
  spray.frustumCulled = false; spray.visible = false; spray.renderOrder = 8;
  g.add(spray);

  // ---------- poças: reflexo molhado junto aos imbornais (issue #81) ----------
  // Água é dielétrica: metalness 0 (o 0,35 anterior lia como oval preto
  // fosco); cor azul-acinzentada clara + envMap dão o reflexo do céu.
  // Centros encostados na borda (z=±18,7) alinhados aos imbornais
  // (x a cada 24 m), com filete de escoamento até a grelha em z=±20,35.
  const puddleMat = new THREE.MeshStandardMaterial({
    color: 0x5d7f9c, roughness: 0.05, metalness: 0.0, emissive: 0x2c4a66, emissiveIntensity: 0.9,
    transparent: true, opacity: 0, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    envMapIntensity: 1.7,
  });
  const puddles = new THREE.Group(); g.add(puddles);
  const puddleSpots = [];
  for (const side of [-1, 1])
    for (const sx of [-84, -60, -36, 36, 60])
      puddleSpots.push([sx + (rand() - 0.5) * 3, side * 18.7,
        4.6 + rand() * 2.0, 1.05 + rand() * 0.35, side, sx]);
  const puddleMeshes = [];
  for (const [x, z, rx, rz, side, sx] of puddleSpots) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(1, 28), puddleMat);
    m.rotation.x = -Math.PI / 2;
    m.scale.set(rx, rz, 1);
    m.position.set(x, DECK_Y + 0.14, z);
    m.renderOrder = 3; m.visible = false; m.castShadow = false;
    puddles.add(m); puddleMeshes.push(m);
    // filete de escoamento poça -> imbornal (caimento p/ a borda)
    const streak = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 1.9), puddleMat);
    streak.rotation.x = -Math.PI / 2;
    streak.position.set(sx, DECK_Y + 0.145, side * 19.75);
    streak.renderOrder = 3; streak.visible = false; streak.castShadow = false;
    puddles.add(streak); puddleMeshes.push(streak);
  }
  registerPart(puddles, { id: 'wet-deck', system: 'estrutura', name: 'Convés molhado e poças',
    brief: 'Chuva e spray deixam o convés escorregadio; a água escoa pelo caimento até os imbornais nas bordas.',
    detail: '<p>Com chuva ou spray, o aço pintado molhado perde atrito e vira risco de escorregamento — por isso convéses offshore usam revestimento antiderrapante, rotas de fuga demarcadas (as faixas amarelas) e caimento para as bordas, onde os <b>imbornais</b> (scuppers) drenam a água para fora do casco e evitam acúmulo (superfície livre prejudica a estabilidade). No helideck, drenagem e atrito da superfície são exigência específica do CAP 437. As gotas caem a ~9 m/s (velocidade terminal típica) inclinadas pelo vento relativo; o spray de impacto junto ao casco sobe tipicamente 2–6 m em mar moderado.</p><p><b>Classificação:</b> TÍPICO (velocidade terminal, altura de spray, prática de drenagem/antiderrapante; CAP 437 para o helideck); posição e tamanho das poças/filetes são HIPÓTESE visual. Áreas de processo com risco de óleo não drenam para o mar: vão para tanques de slop (ver imbornais).</p>',
    material: 'Água sobre aço com revestimento antiderrapante', dimensions: 'Poças de ~8–12 m junto aos imbornais, com filete de escoamento · chuva ~9 m/s', standard: 'CAP 437 (helideck) · prática MODU/SOLAS' });

  // anéis de impacto da chuva nas poças (CPU, 24 anéis)
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xd8ecf8, transparent: true, opacity: 0, depthWrite: false,
    side: THREE.DoubleSide,
  });
  const rings = [];
  for (let i = 0; i < 24; i++) {
    const [x, z, rx, rz] = puddleSpots[i % puddleSpots.length];
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.5, 20), ringMat.clone());
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x + (rand() - 0.5) * rx, DECK_Y + 0.17, z + (rand() - 0.5) * rz);
    ring.renderOrder = 4; ring.visible = false;
    ring.userData.phase = rand();
    g.add(ring); rings.push(ring);
  }

  // ---------- imbornais (scuppers): sempre visíveis, detalhe real ----------
  const drains = new THREE.Group(); g.add(drains);
  const grateBarMats = [];
  for (const side of [-1, 1]) {
    for (let x = -84; x <= 84; x += 24) {
      drains.add(box(1.7, 0.28, 0.55, M.steelDark, x, DECK_Y + 0.14, side * 20.35));
      // boca escura rebaixada + grelha de barras (legível de perto, #81)
      drains.add(box(1.5, 0.05, 0.42, M.rubber, x, DECK_Y + 0.29, side * 20.35));
      for (let b = -2; b <= 2; b++)
        grateBarMats.push([x + b * 0.3, side * 20.35]);
      drains.add(cyl(0.14, 0.14, 7, M.steelDark, x, DECK_Y - 3.6, side * 21.15, 8));
      drains.add(sphere(0.2, M.steelDark, x, DECK_Y - 0.15, side * 21.05));
    }
  }
  const grate = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.09, 0.05, 0.44), M.steel, grateBarMats.length);
  {
    const m4 = new THREE.Matrix4();
    grateBarMats.forEach(([x, z], i) => {
      m4.makeTranslation(x, DECK_Y + 0.33, z);
      grate.setMatrixAt(i, m4);
    });
    grate.instanceMatrix.needsUpdate = true;
    grate.computeBoundingBox(); grate.computeBoundingSphere();
  }
  drains.add(grate);
  registerPart(drains, { id: 'deck-drains', system: 'estrutura', name: 'Imbornais de drenagem do convés',
    brief: 'Aberturas nas bordas que drenam chuva e spray do convés principal para fora do casco.',
    detail: '<p>A cada ~24 m, um imbornal recolhe a água que o caimento do convés leva às bordas e a descarrega por um tubo externo no costado, abaixo do convés. Sem drenagem, água acumulada no convés vira superfície livre (prejudica a estabilidade), acelera corrosão e aumenta o risco de escorregamento. Áreas de processo com risco de óleo drenam separadamente para tanques de slop, não direto ao mar.</p><p><b>Classificação:</b> TÍPICO (prática de drenagem de convés em MODUs); espaçamento e diâmetro no modelo são HIPÓTESE.</p>',
    material: 'Aço carbono pintado, grelha removível', dimensions: 'Caixa ~1,7 m com grelha de 5 barras · tubo Ø 0,28 m · a cada ~24 m (hipótese)', standard: 'Prática MODU · MARPOL (áreas de processo)' });

  // ---------- sincronização de atmosfera (sky / luzes / fog) ----------
  let atmoRefs = null;
  let base = null;
  let lastWritten = null;
  let applied = false;
  let lastMode = '';
  let lastNight = null;

  function findAtmoRefs() {
    if (atmoRefs) return atmoRefs;
    let skyMesh = null;
    let sunLight = null;
    let sunFallback = null;
    let hemiLight = null;
    scene.traverse((o) => {
      if (!skyMesh && o.isMesh && o !== overcastDome && o.material?.uniforms?.turbidity && o.material?.uniforms?.rayleigh) {
        skyMesh = o;
      } else if (o.isDirectionalLight) {
        if (o.castShadow && !sunLight) sunLight = o;
        else if (!sunFallback) sunFallback = o;
      } else if (!hemiLight && o.isHemisphereLight) {
        hemiLight = o;
      }
    });
    atmoRefs = { skyMesh, sunLight: sunLight || sunFallback, hemiLight };
    return atmoRefs;
  }

  function captureBase(refs) {
    const u = refs.skyMesh?.material?.uniforms;
    base = {
      fog: scene.fog?.isFog ? {
        color: scene.fog.color.clone(),
        near: scene.fog.near,
        far: scene.fog.far,
      } : null,
      bg: scene.background?.isColor ? scene.background.clone() : null,
      sky: u ? {
        turbidity: u.turbidity.value,
        rayleigh: u.rayleigh.value,
        mieCoefficient: u.mieCoefficient ? u.mieCoefficient.value : null,
        mieDirectionalG: u.mieDirectionalG ? u.mieDirectionalG.value : null,
      } : null,
      sun: refs.sunLight ? {
        intensity: refs.sunLight.intensity,
        color: refs.sunLight.color.clone(),
      } : null,
      hemi: refs.hemiLight ? {
        intensity: refs.hemiLight.intensity,
        color: refs.hemiLight.color.clone(),
        groundColor: refs.hemiLight.groundColor.clone(),
      } : null,
    };
  }

  function syncExternalChanges(refs) {
    if (!base || !lastWritten) return;
    if (scene.fog?.isFog && base.fog) {
      if (Math.abs(scene.fog.near - lastWritten.fogNear) > 1 || Math.abs(scene.fog.far - lastWritten.fogFar) > 1) {
        base.fog.color.copy(scene.fog.color);
        base.fog.near = scene.fog.near;
        base.fog.far = scene.fog.far;
      }
    }
    if (refs.sunLight && base.sun && Math.abs(refs.sunLight.intensity - lastWritten.sunI) > 0.02) {
      base.sun.intensity = refs.sunLight.intensity;
      base.sun.color.copy(refs.sunLight.color);
    }
    if (refs.hemiLight && base.hemi && Math.abs(refs.hemiLight.intensity - lastWritten.hemiI) > 0.02) {
      base.hemi.intensity = refs.hemiLight.intensity;
      base.hemi.color.copy(refs.hemiLight.color);
      base.hemi.groundColor.copy(refs.hemiLight.groundColor);
    }
    const u = refs.skyMesh?.material?.uniforms;
    if (u && base.sky && Math.abs(u.turbidity.value - lastWritten.turb) > 0.05) {
      base.sky.turbidity = u.turbidity.value;
      base.sky.rayleigh = u.rayleigh.value;
      if (u.mieCoefficient) base.sky.mieCoefficient = u.mieCoefficient.value;
      if (u.mieDirectionalG) base.sky.mieDirectionalG = u.mieDirectionalG.value;
    }
  }

  function restoreAtmosphere(refs, keepFog = false) {
    if (!applied || !base) {
      applied = false; base = null; lastWritten = null;
      return;
    }
    if (!keepFog) {
      if (scene.fog?.isFog && base.fog) {
        scene.fog.color.copy(base.fog.color);
        scene.fog.near = base.fog.near;
        scene.fog.far = base.fog.far;
      }
      if (scene.background?.isColor && base.bg) {
        scene.background.copy(base.bg);
      }
    }
    const u = refs.skyMesh?.material?.uniforms;
    if (u && base.sky) {
      u.turbidity.value = base.sky.turbidity;
      u.rayleigh.value = base.sky.rayleigh;
      if (u.mieCoefficient && base.sky.mieCoefficient !== null) u.mieCoefficient.value = base.sky.mieCoefficient;
      if (u.mieDirectionalG && base.sky.mieDirectionalG !== null) u.mieDirectionalG.value = base.sky.mieDirectionalG;
    }
    if (refs.sunLight && base.sun) {
      refs.sunLight.intensity = base.sun.intensity;
      refs.sunLight.color.copy(base.sun.color);
    }
    if (refs.hemiLight && base.hemi) {
      refs.hemiLight.intensity = base.hemi.intensity;
      refs.hemiLight.color.copy(base.hemi.color);
      refs.hemiLight.groundColor.copy(base.hemi.groundColor);
    }
    applied = false;
    base = null;
    lastWritten = null;
  }

  function applyOvercast(refs, k) {
    if (!applied) captureBase(refs);
    else syncExternalChanges(refs);
    applied = true;

    const lerp = THREE.MathUtils.lerp;
    const lw = { fogNear: 0, fogFar: 0, sunI: 0, hemiI: 0, turb: 0, ray: null, mie: null, mieG: null,
      sunR: null, sunG: null, sunB: null, hemiR: null, hemiG: null, hemiB: null,
      gndR: null, gndG: null, gndB: null };

    if (scene.fog?.isFog && base.fog) {
      scene.fog.color.copy(base.fog.color).lerp(OVERCAST_FOG_COLOR, k);
      scene.fog.near = lerp(base.fog.near, Math.min(base.fog.near, 280), k);
      scene.fog.far = lerp(base.fog.far, Math.min(base.fog.far, 1350), k);
      lw.fogNear = scene.fog.near;
      lw.fogFar = scene.fog.far;
    }
    if (scene.background?.isColor && base.bg) {
      scene.background.copy(base.bg).lerp(OVERCAST_FOG_COLOR, k);
    }
    const u = refs.skyMesh?.material?.uniforms;
    if (u && base.sky) {
      u.turbidity.value = lerp(base.sky.turbidity, 14.0, k);
      u.rayleigh.value = lerp(base.sky.rayleigh, 0.42, k);
      if (u.mieCoefficient && base.sky.mieCoefficient !== null)
        u.mieCoefficient.value = lerp(base.sky.mieCoefficient, 0.032, k);
      if (u.mieDirectionalG && base.sky.mieDirectionalG !== null)
        u.mieDirectionalG.value = lerp(base.sky.mieDirectionalG, 0.62, k);
      lw.turb = u.turbidity.value;
      lw.ray = u.rayleigh.value;
      lw.mie = u.mieCoefficient ? u.mieCoefficient.value : null;
      lw.mieG = u.mieDirectionalG ? u.mieDirectionalG.value : null;
    }
    if (refs.sunLight && base.sun) {
      refs.sunLight.intensity = lerp(base.sun.intensity, base.sun.intensity * 0.42, k);
      refs.sunLight.color.copy(base.sun.color).lerp(OVERCAST_SUN_COLOR, k);
      lw.sunI = refs.sunLight.intensity;
      lw.sunR = refs.sunLight.color.r; lw.sunG = refs.sunLight.color.g; lw.sunB = refs.sunLight.color.b;
    }
    if (refs.hemiLight && base.hemi) {
      refs.hemiLight.intensity = lerp(base.hemi.intensity, base.hemi.intensity * 0.82, k);
      refs.hemiLight.color.copy(base.hemi.color).lerp(OVERCAST_HEMI_SKY, k);
      refs.hemiLight.groundColor.copy(base.hemi.groundColor).lerp(OVERCAST_HEMI_GND, k);
      lw.hemiI = refs.hemiLight.intensity;
      lw.hemiR = refs.hemiLight.color.r; lw.hemiG = refs.hemiLight.color.g; lw.hemiB = refs.hemiLight.color.b;
      lw.gndR = refs.hemiLight.groundColor.r; lw.gndG = refs.hemiLight.groundColor.g; lw.gndB = refs.hemiLight.groundColor.b;
    }
    lastWritten = lw;
  }

  // Em troca de modo/dia-noite, main.js reaplica só parte do estado
  // (applyMode: sunLight.intensity; applyDayNight: turbidity/rayleigh,
  // sunLight.color, hemiLight). Restaura apenas os campos que ainda estão
  // exatamente como o overcast os escreveu — os demais já pertencem ao
  // novo regime e não podem ser sobrescritos com o snapshot antigo.
  function restoreWrittenFields(refs) {
    if (!applied || !base || !lastWritten) return;
    const near = (a, b) => a !== null && b !== null && Math.abs(a - b) <= 0.001;
    const u = refs.skyMesh?.material?.uniforms;
    if (u && base.sky) {
      if (near(u.turbidity.value, lastWritten.turb)) u.turbidity.value = base.sky.turbidity;
      if (near(u.rayleigh.value, lastWritten.ray)) u.rayleigh.value = base.sky.rayleigh;
      if (u.mieCoefficient && base.sky.mieCoefficient !== null && near(u.mieCoefficient.value, lastWritten.mie))
        u.mieCoefficient.value = base.sky.mieCoefficient;
      if (u.mieDirectionalG && base.sky.mieDirectionalG !== null && near(u.mieDirectionalG.value, lastWritten.mieG))
        u.mieDirectionalG.value = base.sky.mieDirectionalG;
    }
    if (refs.sunLight && base.sun) {
      if (Math.abs(refs.sunLight.intensity - lastWritten.sunI) <= 0.02)
        refs.sunLight.intensity = base.sun.intensity;
      const c = refs.sunLight.color;
      if (near(c.r, lastWritten.sunR) && near(c.g, lastWritten.sunG) && near(c.b, lastWritten.sunB))
        c.copy(base.sun.color);
    }
    if (refs.hemiLight && base.hemi) {
      if (Math.abs(refs.hemiLight.intensity - lastWritten.hemiI) <= 0.02)
        refs.hemiLight.intensity = base.hemi.intensity;
      const c = refs.hemiLight.color;
      if (near(c.r, lastWritten.hemiR) && near(c.g, lastWritten.hemiG) && near(c.b, lastWritten.hemiB))
        c.copy(base.hemi.color);
      const g = refs.hemiLight.groundColor;
      if (near(g.r, lastWritten.gndR) && near(g.g, lastWritten.gndG) && near(g.b, lastWritten.gndB))
        g.copy(base.hemi.groundColor);
    }
  }

  function isUnderwaterFog() {
    // issue #88: fog submerso agora é contínuo (near cruza 150 só a
    // ~-10 m); a flag do main.js marca submerso já em y<2.
    if (registry.underwater) return true;
    if (!scene.fog?.isFog) return false;
    if (applied && lastWritten) {
      return Math.abs(scene.fog.near - lastWritten.fogNear) > 1 && scene.fog.near < 150;
    }
    return scene.fog.near < 150;
  }

  function hideParticles() {
    rain.visible = false;
    spray.visible = false;
    for (const m of puddleMeshes) m.visible = false;
    for (const r of rings) r.visible = false;
  }


  // ---------- piso molhado (issue #81): material do convés reage à chuva ----------
  // O convés principal é a tampa do casco (hullMat, compartilhado com o
  // costado — molhar o costado junto é fisicamente coerente em chuva/spray);
  // M.deck cobre drill floor/PSV. Roughness menor + envMap maior dão o
  // brilho especular controlado sem virar espelho; cor do M.deck escurece
  // (superfície molhada absorve mais). Restauração determinística em
  // applyWet(0) ao desligar, no raio-X e submerso.
  let wetMats = null;
  let lastWet = -1;
  function applyWet(k) {
    if (k === lastWet) return;
    lastWet = k;
    if (!wetMats) {
      const hullObj = registry.parts.get('hull')?.objects?.[0];
      const hullMat = hullObj?.userData?.origMaterial || hullObj?.material;
      wetMats = {
        hull: hullMat ? { mat: hullMat, rough: hullMat.roughness, env: hullMat.envMapIntensity } : null,
        deck: { mat: M.deck, rough: M.deck.roughness, env: M.deck.envMapIntensity, color: M.deck.color.clone() },
      };
    }
    const lerp = THREE.MathUtils.lerp;
    if (wetMats.hull) {
      wetMats.hull.mat.roughness = lerp(wetMats.hull.rough, 0.40, k); // arbitragem: costado não vira espelho
      wetMats.hull.mat.envMapIntensity = lerp(wetMats.hull.env, 1.2, k);
    }
    wetMats.deck.mat.roughness = lerp(wetMats.deck.rough, 0.45, k);
    wetMats.deck.mat.envMapIntensity = lerp(wetMats.deck.env, 1.5, k);
    wetMats.deck.mat.color.copy(wetMats.deck.color).multiplyScalar(lerp(1, 0.72, k));
  }

  // ---------- animação: intensidade com transição suave ----------
  let intensity = 0;
  registry.animated.push((t, dt, app) => {
    const isReal = app.mode === 'real';
    const modeChanged = lastMode !== '' && (app.mode !== lastMode || app.night !== lastNight);
    lastMode = app.mode;
    lastNight = app.night;

    // main.js reaplica só parte de fog/luzes/céu em troca de modo ou
    // dia/noite; restaura o que ainda é nosso e descarta o snapshot antigo
    // para nunca restaurar valores de outro regime.
    if (modeChanged) {
      restoreWrittenFields(findAtmoRefs());
      applied = false;
      base = null;
      lastWritten = null;
      overcastDome.visible = false;
    }

    if (!isReal) {
      intensity = 0;
      applyWet(0);
      weatherState.intensity = 0;
      weatherState.overcast = 0;
      overcastDome.visible = false;
      hideParticles();
      return;
    }

    const under = isUnderwaterFog();
    if (under) {
      applyWet(0);
      if (applied) restoreAtmosphere(findAtmoRefs(), true);
      overcastDome.visible = false;
      hideParticles();
      weatherState.intensity = intensity;
      weatherState.overcast = 0;
      return;
    }

    const target = app.weather ? 1 : 0;
    if (intensity === 0 && target === 0) {
      applyWet(0);
      if (applied) restoreAtmosphere(findAtmoRefs());
      overcastDome.visible = false;
      weatherState.intensity = 0;
      weatherState.overcast = 0;
      return; // desligado: custo ~0
    }

    intensity += Math.sign(target - intensity) * Math.min(Math.abs(target - intensity), dt * 0.55);
    if (intensity < 0.0005 && target === 0) intensity = 0;
    applyWet(intensity);

    // à noite não clarear nem acinzentar céu/fog: overcast fica 0
    const overcast = app.night ? 0 : intensity;
    weatherState.intensity = intensity;
    weatherState.overcast = overcast;

    const refs = findAtmoRefs();
    if (overcast > 0.001) {
      applyOvercast(refs, overcast);
      overcastDome.visible = true;
      overcastUniforms.uTime.value = t;
      overcastUniforms.uOpacity.value = 0.90 * overcast;
    } else {
      if (applied) restoreAtmosphere(refs);
      overcastDome.visible = false;
    }

    const on = intensity > 0.02;
    rain.visible = spray.visible = on;
    for (const m of puddleMeshes) m.visible = on;
    if (!on) { for (const r of rings) r.visible = false; return; }

    const night = !!app.night;
    rainUniforms.uTime.value = t;
    rainUniforms.uIntensity.value = intensity;
    rainUniforms.uAlpha.value = night ? 0.44 : 0.72; // #86 (noite moderado: revisão Gemini)
    rainUniforms.uColor.value.setHex(night ? 0x6f8fa8 : 0x9cb4c8);

    sprayUniforms.uTime.value = t;
    sprayUniforms.uIntensity.value = intensity;
    sprayUniforms.uAlpha.value = night ? 0.55 : 0.68; // #86: spray visível à noite
    sprayUniforms.uColor.value.setHex(night ? 0x8fb0c4 : 0xddebf5);

    puddleMat.envMapIntensity = night ? 1.8 : 1.7; // #86 (2,0 estouraria: revisão Gemini)
    puddleMat.opacity = (night ? 0.78 : 0.85) * intensity;
    // noite: reflexo quente dos floodlights reais da cena (0xffdfae no main)
    puddleMat.emissive.setHex(night ? 0x5a4526 : 0x2c4a66);
    puddleMat.emissiveIntensity = night ? 0.55 : 0.9;

    const ringAlpha = night ? 0.34 : 0.62;
    for (const ring of rings) {
      const c = (t * 0.9 + ring.userData.phase) % 1;
      ring.visible = true;
      ring.scale.setScalar(0.55 + c * 2.4);
      ring.material.opacity = ringAlpha * intensity * (1 - c);
    }
  });

  return g;
}
