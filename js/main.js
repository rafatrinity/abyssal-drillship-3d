import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js?v=5.27.0';
import { Water } from 'three/addons/objects/Water.js?v=5.27.0';
import { Sky } from 'three/addons/objects/Sky.js?v=5.27.0';
import { SYSTEMS, registry, partMeta, registerPart, registerCatalogEntry, unregisterPart } from './catalog.js?v=5.27.0';
import { buildShip } from './ship.js?v=5.27.0';
import { buildFlare, FLARE_FLOW_STEPS } from './systems/flare.js?v=5.27.0';
import { buildDrilling } from './systems/drilling.js?v=5.27.0';
import { buildPowerDp } from './systems/power-dp.js?v=5.27.0';
import { buildSafety } from './systems/safety.js?v=5.27.0';
import { buildMud } from './systems/mud.js?v=5.27.0';
import { buildFlareLiquids } from './systems/flare-liquids.js?v=5.27.0';
import { buildFgr } from './systems/fgr.js?v=5.27.0';
import { buildMooringInstruments } from './systems/mooring-instruments.js?v=5.27.0';
import { buildBallast } from './systems/ballast.js?v=5.27.0';
import { buildDeckLogistics } from './systems/deck-logistics.js?v=5.27.0';
import { buildSeparatorOutlets } from './systems/separator-outlets.js?v=5.27.0';
import { buildCuttings } from './systems/cuttings.js?v=5.27.0';
import { buildRealism } from './systems/realism.js?v=5.27.0';
import { buildMgsDual } from './systems/mgs-dual.js?v=5.27.0';
import { buildInterior } from './systems/interior.js?v=5.27.0';
import { buildDpDetail } from './systems/dp-detail.js?v=5.27.0';
import { buildWeather } from './systems/weather.js?v=5.27.0';
import { finalizeRenderBatches, initRustTextures } from './builders.js?v=5.27.0';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js?v=5.27.0';
import { NAV_SPAWNS, getZoneName as getAvatarZoneName, isWalkable as isAvatarWalkable, resolveMove as resolveAvatarMove } from './nav-zones.js?v=5.27.0';
import { createAvatarUI } from './avatar-ui.js?v=5.27.0';
import { createAvatarController } from './avatar-controller.js?v=5.27.0';
import { pickRayFar, selectPickHit } from './avatar-pick.js?v=5.27.0';
import { underwaterFogFactors } from './seafloor-math.js?v=5.27.0';
import { createDetailLoader } from './detail-loader.js?v=5.27.0';

const app = {
  mode: 'real',                       // 'real' | 'xray'
  opMode: 'testing',                  // 'drilling' | 'testing' | 'eds'
  activeSystems: new Set(['flare']),
  flareOn: true, flowRate: .65, burnSide: 1,
  labels: false, flow: false, life: false, night: false, weather: false,
  selectedPart: null, descMode: 'brief',
};

// ---------- cena / render ----------
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = .55;
renderer.localClippingEnabled = true;
initRustTextures(renderer);   // issue #14: KTX2 opt-in (?textures=ktx2), fallback JPG por mapa
const cutPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);

const scene = new THREE.Scene();
{ // reflexos PBR nos metais (env map procedural, sem asset externo)
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
  scene.environmentIntensity = .35;
}
scene.fog = new THREE.Fog(0xa8c8de, 500, 1900);

const camera = new THREE.PerspectiveCamera(46, innerWidth / innerHeight, .5, 6000);
const fitDist = innerWidth < innerHeight ? 560 : 340;
camera.position.set(fitDist * .62, fitDist * .30, fitDist * .74);

const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 26, 0);
controls.enableDamping = true; controls.dampingFactor = .06;
controls.maxPolarAngle = Math.PI * .52;
controls.minDistance = 18; controls.maxDistance = 950;

// ---------- céu, sol, oceano ----------
const sky = new Sky(); sky.scale.setScalar(9000); scene.add(sky);
const sun = new THREE.Vector3();
const phi = THREE.MathUtils.degToRad(90 - 36), theta = THREE.MathUtils.degToRad(138);
sun.setFromSphericalCoords(1, phi, theta);
sky.material.uniforms.sunPosition.value.copy(sun);
sky.material.uniforms.turbidity.value = 4.0;
sky.material.uniforms.rayleigh.value = 2.2;

const sunLight = new THREE.DirectionalLight(0xfff2dd, 2.4);
sunLight.position.copy(sun).multiplyScalar(600);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
// caixa 320 m (navio 228 m + sombra a 36° de elevação): texel ~15,6 cm
// no mapa 2048; normalBias menor p/ sombra de contato legível (issue #85)
sunLight.shadow.bias = -0.0002; sunLight.shadow.normalBias = .6;
sunLight.shadow.camera.left = -160; sunLight.shadow.camera.right = 160;
sunLight.shadow.camera.top = 160; sunLight.shadow.camera.bottom = -160;
sunLight.shadow.camera.far = 1400;
scene.add(sunLight);
const hemiLight = new THREE.HemisphereLight(0xbfe3ff, 0x2a4a5a, 1.0);
scene.add(hemiLight);

// estrelas (só à noite, modo realista) — 1 draw call, tamanho/brilho variáveis e atenuação no horizonte
const stars = (() => {
  const n = 1600;
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const size = new Float32Array(n);
  const alpha = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sinE = Math.random() * .985 + .015;
    const e = Math.asin(sinE);
    const r = 4200;
    const cosE = Math.cos(e);
    pos.set([Math.cos(a) * cosE * r, sinE * r, Math.sin(a) * cosE * r], i * 3);
    const horizon = THREE.MathUtils.smoothstep(sinE, .02, .28);
    const bright = Math.pow(Math.random(), 2.2);
    size[i] = 1.1 + bright * 2.5;
    alpha[i] = (.28 + bright * .72) * horizon;
    const temp = Math.random();
    if (temp < .22) col.set([.78, .86, 1], i * 3);
    else if (temp > .82) col.set([1, .91, .78], i * 3);
    else col.set([.92, .95, 1], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1));
  const pts = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms: { uPixelRatio: { value: renderer.getPixelRatio() }, uOpacity: { value: 1 } },
    vertexShader: `
      attribute float aSize;
      attribute float aAlpha;
      varying vec3 vColor;
      varying float vAlpha;
      uniform float uPixelRatio;
      uniform float uOpacity;
      void main() {
        vColor = color;
        vAlpha = aAlpha * uOpacity;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uPixelRatio;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float mask = smoothstep(0.5, 0.06, d);
        if (mask < 0.01) discard;
        gl_FragColor = vec4(vColor, mask * vAlpha);
      }
    `,
    transparent: true, depthWrite: false, vertexColors: true, fog: false,
  }));
  pts.frustumCulled = false;
  pts.visible = false;
  scene.add(pts);
  return pts;
})();

// normal map procedural tileable (sem costura e sem asset externo):
// harmônicas periódicas inteiras (kx, ky ∈ ℤ) garantem continuidade exata
// do campo e de suas derivadas nas bordas 0 e 2π.
function createWaterNormalMap(size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const waves = [
    [1, 0, .55, .4], [0, 1, .50, 1.7], [1, 1, .42, 2.9], [-1, 1, .38, .8],
    [2, 1, .28, 3.6], [1, -2, .26, 5.1], [2, 2, .20, 1.2], [-3, 1, .17, 4.4],
    [3, 2, .14, 2.1], [-2, 3, .13, .5], [4, -1, .11, 3.1], [1, 4, .10, 5.7],
    [5, 2, .075, 1.9], [-4, 4, .065, 4.2], [6, -3, .05, .9], [-3, -6, .048, 2.6],
  ];
  const tau = Math.PI * 2;
  const slope = .34; // issue #84: quebra o reflexo espelhado sem serrilhar (revisão Gemini)
  for (let y = 0; y < size; y++) {
    const v = (y / size) * tau;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * tau;
      let dhdx = 0, dhdy = 0;
      for (let w = 0; w < waves.length; w++) {
        const wave = waves[w];
        const dc = wave[2] * Math.cos(wave[0] * u + wave[1] * v + wave[3]);
        dhdx += wave[0] * dc;
        dhdy += wave[1] * dc;
      }
      let nx = -dhdx * slope, ny = -dhdy * slope, nz = 1;
      const inv = 1 / Math.hypot(nx, ny, nz);
      nx *= inv; ny *= inv; nz *= inv;
      const i = (y * size + x) * 4;
      data[i] = Math.round((nx * .5 + .5) * 255);
      data[i + 1] = Math.round((ny * .5 + .5) * 255);
      data[i + 2] = Math.round((nz * .5 + .5) * 255);
      data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const waterNormalMap = createWaterNormalMap(256);
const water = new Water(new THREE.PlaneGeometry(16000, 16000), {
  textureWidth: 512, textureHeight: 512,
  waterNormals: waterNormalMap,
  sunDirection: sun.clone().normalize(),
  sunColor: 0xffe9c4, waterColor: 0x06344d,
  distortionScale: 7.5, fog: true, alpha: .93,
});
water.rotation.x = -Math.PI / 2;
scene.add(water);

// mar noturno: reutiliza o normal map procedural (sem gerar pixels extras)
// com maior rugosidade e menor metalicidade/envMap para evitar manchas laranjas
// e brancas borradas sob os floodlights.
const nightWaterNormals = waterNormalMap.clone();
nightWaterNormals.wrapS = nightWaterNormals.wrapT = THREE.RepeatWrapping;
nightWaterNormals.repeat.set(480, 480); // tile ~33 m no plano de 16 km
nightWaterNormals.anisotropy = 8;
nightWaterNormals.colorSpace = THREE.NoColorSpace;
nightWaterNormals.needsUpdate = true;
const nightSea = new THREE.Mesh(
  new THREE.PlaneGeometry(16000, 16000),
  new THREE.MeshStandardMaterial({
    // issue #84: roughness BAIXA estreita o lóbulo GGX — só as facetas das
    // ondas alinhadas refletem o flare (caminho de brilho tremulante);
    // metalness/envMap mínimos matam a mancha laranja larga (revisão Gemini)
    color: 0x020a12, roughness: .30, metalness: .02, envMapIntensity: .05,
    normalMap: nightWaterNormals, normalScale: new THREE.Vector2(.48, .48), fog: true,
  }));
nightSea.rotation.x = -Math.PI / 2;
nightSea.position.y = -.15;
nightSea.visible = false;
scene.add(nightSea);

// fundo escuro do raio-X (grade sutil)
const xrayBg = new THREE.Color(0x02060d);
const _fog = new THREE.Fog(0xa8c8de, 500, 1900);
const _bg = new THREE.Color(0x060b14);
const _tmpVec = new THREE.Vector3();
let _lastMode='', _lastNight=null, _lastUnder=null, _lastDepthK=0;
const _cShallow = new THREE.Color(), _cDeep = new THREE.Color();
const chkCutEl = document.getElementById('chk-cut');
const grid = new THREE.GridHelper(900, 90, 0x123a55, 0x0a2236);
grid.position.y = -34; grid.visible = false; scene.add(grid);

// ---------- navio + sistemas ----------
const ship = buildShip(scene);
const flare = buildFlare(scene);
const drilling = buildDrilling(scene);
const powerDp = buildPowerDp(scene);
const safety = buildSafety(scene);
const mud = buildMud(scene);
const flareLiquids = buildFlareLiquids(scene);
const fgr = buildFgr(scene);
const mooringInst = buildMooringInstruments(scene);
const ballast = buildBallast(scene);
const deckLogistics = buildDeckLogistics(scene);
const separatorOutlets = buildSeparatorOutlets(scene);
const cuttings = buildCuttings(scene);
const realism = buildRealism(scene);
const mgsDual = buildMgsDual(scene);
const interior = buildInterior(scene);
const dpDetail = buildDpDetail(scene);
const weather = buildWeather(scene);
const swayGroups = [flare, drilling, powerDp, safety, mud, flareLiquids, fgr, mooringInst, ballast, deckLogistics, separatorOutlets, cuttings, realism, mgsDual, dpDetail, weather];
// O benchmark faz dois renders adicionais e só roda explicitamente com ?debugRenderBatching=1.
const debugRenderBatching = new URLSearchParams(location.search).get('debugRenderBatching') === '1';
let renderBatchStats;
if (debugRenderBatching) {
  const previousInfoAutoReset = renderer.info.autoReset;
  renderer.info.autoReset = false;
  renderer.info.reset();
  renderer.render(scene, camera);
  const drawCallsBeforeBatching = renderer.info.render.calls;
  renderer.info.reset();
  renderBatchStats = finalizeRenderBatches(scene);
  renderer.render(scene, camera);
  const drawCallsAfterBatching = renderer.info.render.calls;
  renderer.info.reset();
  renderer.info.autoReset = previousInfoAutoReset;
  console.info('[NS Abissal] render batching benchmark (debug):', {
    ...renderBatchStats, drawCallsBeforeBatching, drawCallsAfterBatching,
    drawCallsDelta: drawCallsAfterBatching - drawCallsBeforeBatching,
    drawCallsReductionPercent: drawCallsBeforeBatching > 0
      ? Number(((drawCallsBeforeBatching - drawCallsAfterBatching) / drawCallsBeforeBatching * 100).toFixed(1)) : null,
  });
} else {
  renderBatchStats = finalizeRenderBatches(scene);
}

// ---------- dia / noite ----------
// Sem bloom (custo mobile): brilho noturno = emissivo + halos aditivos +
// PointLights reais nos floodlights de convés (sem sombra). Índices em
// deckLampPos: 0-3 = postes (-60/40, ±18), 4-5 = torre (só emissivo,
// alto demais p/ render), 6-7 = popa (-92, ±19,2; issue #81 — o QA da
// v5.18.1 mostrou que emissivo+hemi não tiraram a popa do preto, então
// a popa ganha luz real; qualidade visual prevalece sobre o custo de
// +2 luzes pontuais).
const deckPointLights = [0, 1, 2, 3, 6, 7]
  .filter((i) => registry.deckLampPos[i])
  .map((i) => {
    const [x, y, z] = registry.deckLampPos[i];
    const pl = new THREE.PointLight(0xffdfae, 0, 120, 1.9);
    pl.position.set(x, y, z);
    pl.userData.nightIntensity = i >= 6 ? 430 : 550;
    scene.add(pl);
    return pl;
  });
// Calibração issue #85: sol mais alto (36°) e rayleigh maior p/ céu com
// cor sem horizonte lavado; exposição menor + hemi maior p/ superestrutura
// não estourar e casco não fechar; noite com exposição menor (sem tom
// rosado) e hemi maior p/ casco legível fora dos floodlights.
const DAY = { elev: 36, azim: 138, turb: 4.0, ray: 2.2, sunI: 2.4, sunC: 0xfff2dd,
  hemiI: 1.0, hemiSky: 0xbfe3ff, hemiGnd: 0x2a4a5a, exposure: .55,
  fog: 0xa8c8de, waterSun: 0xffe9c4, water: 0x06344d };
const NIGHT = { elev: -26, azim: 138, turb: 1, ray: .04, sunI: .34, sunC: 0x8ab4f8,
  hemiI: .26, hemiSky: 0x22344d, hemiGnd: 0x05090f, exposure: .85,
  fog: 0x060d18, waterSun: 0x1c2c40, water: 0x010a12 };
// Disco lunar com halo (issue #85): coerente com a direção da luz "lua"
// (azim+160, elev 42°), sem fog (está além do far do fog noturno).
const moonDisc = (() => {
  const g = new THREE.Group();
  const dir = new THREE.Vector3().setFromSphericalCoords(1,
    THREE.MathUtils.degToRad(90 - 42), THREE.MathUtils.degToRad(138 + 160));
  g.position.copy(dir).multiplyScalar(4000);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(95, 40),
    new THREE.MeshBasicMaterial({ color: 0xdfe9f5, fog: false, depthWrite: false }));
  disc.lookAt(0, 0, 0);
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const ctx = cv.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 64);
  grad.addColorStop(0, 'rgba(190,214,245,.55)');
  grad.addColorStop(.45, 'rgba(150,185,230,.18)');
  grad.addColorStop(1, 'rgba(150,185,230,0)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 128, 128);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(cv), transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  halo.scale.setScalar(720);
  g.add(disc, halo);
  g.visible = false;
  scene.add(g);
  return g;
})();
function applyDayNight() {
  const c = app.night ? NIGHT : DAY;
  const v = new THREE.Vector3().setFromSphericalCoords(1,
    THREE.MathUtils.degToRad(90 - c.elev), THREE.MathUtils.degToRad(c.azim));
  sky.material.uniforms.sunPosition.value.copy(v);
  sky.material.uniforms.turbidity.value = c.turb;
  sky.material.uniforms.rayleigh.value = c.ray;
  // à noite a "lua" fica no azimute oposto, alta, para sombrear o convés
  const moon = new THREE.Vector3().setFromSphericalCoords(1,
    THREE.MathUtils.degToRad(90 - 42), THREE.MathUtils.degToRad(c.azim + 160));
  sunLight.position.copy(app.night ? moon : v).multiplyScalar(600);
  sunLight.color.setHex(c.sunC);
  hemiLight.intensity = c.hemiI;
  hemiLight.color.setHex(c.hemiSky);
  hemiLight.groundColor.setHex(c.hemiGnd);
  renderer.toneMappingExposure = c.exposure;
  water.material.uniforms.sunDirection.value.copy(app.night ? moon : v).normalize();
  water.material.uniforms.sunColor.value.setHex(c.waterSun);
  water.material.uniforms.waterColor.value.setHex(c.water);
  water.material.uniforms.distortionScale.value = app.night ? 3.2 : 7.5;
  water.material.uniforms.alpha.value = app.night ? .985 : .96;
  for (const pl of deckPointLights) pl.intensity = app.night ? pl.userData.nightIntensity : 0;
  for (const m of registry.deckLampMats) m.emissiveIntensity = app.night ? 3.4 : .55;
  for (const m of registry.navLampMats) m.emissiveIntensity = app.night ? 3.6 : 1.1;
  for (const m of registry.heliLampMats ?? []) m.emissiveIntensity = app.night ? 2.0 : .3;
  for (const m of registry.windowMats ?? []) m.emissiveIntensity = app.night ? 2.2 : 0;
  moonDisc.visible = app.night && app.mode === 'real';
  const glowOn = app.night && app.mode === 'real';
  for (const sp of registry.glowSprites) sp.material.opacity = glowOn ? .8 : 0;
  stars.visible = glowOn;
  applyMode();   // reaplica intensidade do sol conforme realista/raio-X
}

// Hook de integração do clima (auditoria E): o overcast diurno também
// dessatura o reflexo do Water e reduz a exposição. Restauração
// determinística a cada frame — inclusive quando overcast volta a 0,
// à noite, no raio-X ou submerso — sem depender de transição.
const _waterSunDay = new THREE.Color(DAY.waterSun);
const _waterSunOvercast = new THREE.Color(0xaebfca);
const _waterSunNight = new THREE.Color(NIGHT.waterSun);
const _waterDay = new THREE.Color(DAY.water);
const _waterOvercast = new THREE.Color(0x27363f); // cinza-azulado de céu fechado
const _waterNight = new THREE.Color(NIGHT.water);
let _starFade = 1; // 1 = céu limpo; 0 = chuva cobre as estrelas (issue #84)
function applyWeatherOvercastHook() {
  const ws = weather.userData.weatherState;
  const oc = (app.mode === 'real' && !app.night && camera.position.y >= 2)
    ? THREE.MathUtils.clamp(ws?.overcast ?? 0, 0, 1)
    : 0;
  // estrelas: fade suave com a intensidade do clima (também à noite, onde
  // o overcast visual fica 0 para não clarear a cena)
  const rain = app.mode === 'real'
    ? THREE.MathUtils.clamp(ws?.intensity ?? 0, 0, 1) : 0;
  _starFade = 1 - rain;
  stars.material.uniforms.uOpacity.value = _starFade;
  renderer.toneMappingExposure = app.night ? NIGHT.exposure
    : THREE.MathUtils.lerp(DAY.exposure, .48, oc);
  water.material.uniforms.sunColor.value
    .copy(app.night ? _waterSunNight : _waterSunDay)
    .lerp(_waterSunOvercast, oc);
  // issue #84: sob céu fechado o reflexo quebra (distorção alta) e
  // dessatura (waterColor acinzentado); alfa do Water não é tocado aqui
  // (não atenua reflexo, só translucidez — revisão Gemini)
  water.material.uniforms.waterColor.value
    .copy(app.night ? _waterNight : _waterDay)
    .lerp(_waterOvercast, oc);
  water.material.uniforms.distortionScale.value = app.night ? 3.2
    : THREE.MathUtils.lerp(7.5, 15, oc);
}

// partículas de fluxo (esferas brilhantes correndo pelas tubulações)
const flowParticles = [];
{
  const geo = new THREE.SphereGeometry(.42, 10, 8);
  for (const path of registry.flowPaths) {
    const mat = new THREE.MeshBasicMaterial({ color: SYSTEMS[path.system].color });
    const n = Math.max(6, Math.round(path.curve.getLength() / 7));
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(geo, mat);
      scene.add(m);
      flowParticles.push({ mesh: m, path, offset: i / n });
    }
  }
}

// ---------- modo raio-X ----------
const ghostMat = new THREE.MeshBasicMaterial({
  color: 0x3d6a8a, transparent: true, opacity: .07, depthWrite: false, side: THREE.DoubleSide,
});
const fluorMats = {};
const fluorHiMats = {};   // destaque da peça selecionada no raio-X (malhas individuais)
const fluorBatchMats = {}; // shader aplica a cor da instância também à emissão
for (const [key, sys] of Object.entries(SYSTEMS)) {
  fluorMats[key] = new THREE.MeshStandardMaterial({
    color: sys.color, emissive: sys.color, emissiveIntensity: 2.8, toneMapped: false,
    roughness: .35, metalness: .1, transparent: true, opacity: .96,
  });
  fluorHiMats[key] = new THREE.MeshStandardMaterial({
    color: 0xd8d8d8, emissive: sys.color, emissiveIntensity: 2.9,
    roughness: .25, metalness: .1, transparent: true, opacity: 1,
  });
  fluorBatchMats[key] = fluorMats[key].clone();
  fluorBatchMats[key].onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissive_fragment>',
      `#include <emissive_fragment>
#if defined( USE_BATCHING_COLOR ) || defined( USE_INSTANCING_COLOR )
  totalEmissiveRadiance *= vColor.rgb;
#endif`
    );
  };
  fluorBatchMats[key].customProgramCacheKey = () => 'xray-batch-emissive-instance-color-v1';
}
function setBatchInstanceColors(mesh, selectedId, dimOthers = false) {
  const ids = mesh.userData.instancePartIds || mesh.userData.batchPartIds;
  if (!ids || typeof mesh.setColorAt !== 'function') return;
  const white = new THREE.Color(0xffffff), dim = new THREE.Color(0x343434);
  for (let i = 0; i < ids.length; i++) {
    const selected = ids[i] === selectedId && selectedId !== null;
    mesh.setColorAt(i, selected || !dimOthers ? white : dim);
  }
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}
function resetBatchInstanceColors(mesh) {
  const ids = mesh.userData.instancePartIds || mesh.userData.batchPartIds;
  if (!ids || typeof mesh.setColorAt !== 'function') return;
  const white = new THREE.Color(0xffffff);
  for (let i = 0; i < ids.length; i++) mesh.setColorAt(i, white);
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}
function applyHighlight() {
  if (app.mode !== 'xray') return;
  for (const mesh of registry.pickables) {
    const sys = mesh.userData.system, active = app.activeSystems.has(sys);
    if (mesh.userData.isRenderBatch) {
      const ids = mesh.userData.instancePartIds || mesh.userData.batchPartIds || [];
      const hasSelected = active && ids.includes(app.selectedPart);
      mesh.material = active ? fluorBatchMats[sys] : ghostMat;
      setBatchInstanceColors(mesh, hasSelected ? app.selectedPart : null, hasSelected);
      continue;
    }
    mesh.material = mesh.userData.partId === app.selectedPart && active
      ? fluorHiMats[sys] : (active ? fluorMats[sys] : ghostMat);
  }
}

// marcador temporário (anel) no centro da peça focada pela busca/árvore:
// 1 sprite reutilizável, sem depthTest para não sumir atrás do casco
const focusMarker = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const ctx = c.getContext('2d');
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(64, 64, 52, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(64, 64, 40, 0, Math.PI * 2); ctx.stroke();
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(c), transparent: true, opacity: 0,
    depthTest: false, blending: THREE.AdditiveBlending,
  }));
  sp.renderOrder = 999; sp.visible = false;
  scene.add(sp);
  return { sprite: sp, until: 0 };
})();
function showFocusMarker(center) {
  focusMarker.sprite.position.copy(center);
  focusMarker.sprite.visible = true;
  focusMarker.until = performance.now() + 6500;   // voo (1,6 s) + leitura
}

function applyMode() {
  const xray = app.mode === 'xray';
  document.getElementById('mode-real').classList.toggle('active', !xray);
  document.getElementById('mode-xray').classList.toggle('active', xray);
  water.visible = !xray && !app.night;
  nightSea.visible = !xray && app.night;
  sky.visible = !xray && !app.night;
  grid.visible = xray;
  _lastMode = ''; // força animate() a reaplicar fog/background
  sunLight.intensity = xray ? .7 : (app.night ? NIGHT.sunI : DAY.sunI);
  stars.visible = app.night && !xray;
  moonDisc.visible = app.night && !xray;
  document.getElementById('flow-bar').style.display = xray ? 'flex' : 'none';
  for (const sp of registry.glowSprites) sp.material.opacity = (app.night && !xray) ? .8 : 0;
  if (registry.lifeGroup) registry.lifeGroup.visible = app.life && !xray;

  for (const mesh of registry.pickables) {
    if (!xray) {
      mesh.material = mesh.userData.origMaterial;
      if (mesh.userData.isRenderBatch) resetBatchInstanceColors(mesh);
      continue;
    }
    const sys = mesh.userData.system;
    mesh.material = app.activeSystems.has(sys) ? fluorMats[sys] : ghostMat;
  }
  // peças sem sistema (guarda-corpos etc.) somem no raio-X
  scene.traverse((o) => {
    if (o.isMesh && !o.userData.partId && !(o.userData.isRenderBatch && o.userData.batchPickable) && o !== water && o.parent !== scene) {
      if (o.userData.origMaterial === undefined) o.userData.origMaterial = o.material;
      o.material = xray ? ghostMat : o.userData.origMaterial;
    }
  });
  if (registry.mooringGroup) registry.mooringGroup.visible = xray && app.activeSystems.has('mooring');
  applyHighlight();
  updateLabels();
  refreshSystemPanel();
}

function updateLabels() {
  for (const sp of registry.labels) sp.visible = app.labels;
}

// ---------- painel de sistemas: árvore + busca de peças ----------
// Tudo gerado do registry em runtime: a lista nunca desatualiza quando um
// builder registra peça nova. Busca com ranking em tiers (nome > sistema/
// norma > brief) e sem material/id no índice livre (ruído: "aço" casaria
// com dezenas de peças) — desenho revisado pelo Gemini (docs/research/).
const SYSTEM_VIEWS = { flare: [[-90, 55, 120], [-25, 24, 10]], drilling: [[190, 95, 230], [8, 25, 0]],
  dp: [[170, 70, 200], [0, 0, 0]], mooring: [[230, 90, 250], [0, -40, 0]],
  power: [[170, 60, 190], [20, 5, 0]], mud: [[80, 70, -140], [-15, 20, -5]],
  safety: [[180, 80, 210], [0, 24, 0]], estrutura: [[210, 90, 240], [0, 10, 0]] };
const normText = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
let partIndex = [];
let partsBySystem = {};
function rebuildPartIndex() {
  partIndex = [...registry.parts.values()].map(({ meta }) => ({
    meta,
    name: normText(meta.name),
    sys: normText(SYSTEMS[meta.system]?.name),
    std: normText(meta.standard),
    brief: normText(meta.brief),
  })).sort((a, b) => a.meta.name.localeCompare(b.meta.name, 'pt-BR'));
  partsBySystem = {};
  for (const { meta } of partIndex) (partsBySystem[meta.system] ||= []).push(meta);
}
registerCatalogEntry({
  id: 'bridge-interior',
  system: 'dp',
  name: 'Interior do passadiço (mobiliário e painéis)',
  brief: 'Cadeiras de operador sobre trilhos, joysticks DP e painéis EDS nas estações centrais, overhead com indicadores/BNWAS/GMDSS, planning station, wipers e cortinas solares.',
  detail: '<p>De perto, o interior ganha o mobiliário de uma ponte DP3: cadeiras com apoios de braço, apoio de cabeça e trilhos de piso; teclados, trackballs e handsets VHF nos consoles; joystick DP de 3 eixos, dial de aproamento e painel EDS (desconexão de emergência do riser, botões protegidos) embutidos no console fixo das estações centrais; painel overhead com indicadores, relógio UTC, BNWAS e caixa DSC/GMDSS; luminárias de teto; limpadores de para-brisa e cortinas solares; planning station à ré com ECDIS (operação paperless — a carta de papel é licença visual), binóculo, quadro de alarmes, inclinômetro, repetidora de giro, extintor de CO₂ e baú estanque de coletes.</p><p>Classificação: arranjo <b>REFERÊNCIA TÍPICA</b> de ponte DP3; quantidades e posições <b>HIPÓTESE</b> de projeto.</p>',
  material: 'Cadeiras de couro sintético, consoles de aço, baú de PRFV',
  dimensions: '6 estações frontais + 2 de asa · overhead 22 m · planning station 3,3 m',
  standard: 'SOLAS V · SOLAS IV (GMDSS) · IMO MSC/Circ.982 · MSC.1/Circ.1580 (DP)',
}, { focusAnchor: [89.5, 44.5, 0] });
rebuildPartIndex();

let expandedSystem = null;   // acordeão: no máximo 1 ramo aberto (mobile)
const systemsList = document.getElementById('systems-list');

function partRowButton(meta, showSystem) {
  const sys = SYSTEMS[meta.system];
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'part-row' + (app.selectedPart === meta.id ? ' selected' : '');
  b.dataset.partId = meta.id;
  b.innerHTML = `<span class="dot" style="background:${sys.css}"></span>
    <span class="part-name">${meta.name}</span>
    ${showSystem ? `<span class="part-sys">${sys.name}</span>` : ''}`;
  b.onclick = () => focusPart(meta.id);
  return b;
}

function syncSelectedRows() {
  document.querySelectorAll('.part-row').forEach((r) =>
    r.classList.toggle('selected', r.dataset.partId === app.selectedPart));
}
function refreshSystemPanel() {
  const focusKey = systemsList.contains(document.activeElement)
    ? document.activeElement.dataset.focus : null;
  systemsList.innerHTML = '';
  for (const [key, sys] of Object.entries(SYSTEMS)) {
    const active = app.activeSystems.has(key);
    const expanded = expandedSystem === key;
    const row = document.createElement('div');
    row.className = 'system-row' + (active ? ' active' : '');
    const main = document.createElement('button');
    main.type = 'button';
    main.className = 'sys-main';
    main.dataset.focus = `main-${key}`;
    main.setAttribute('aria-pressed', String(active));
    main.innerHTML = `
      <span class="dot" style="background:${active ? sys.css : '#33475e'};box-shadow:${active ? `0 0 12px ${sys.css}` : 'none'}"></span>
      <span class="sys-text"><span class="sys-name">${sys.name}</span><span class="sys-sub">${sys.sub} · ${sys.status}</span></span>
      <span class="sys-state">${active ? 'ACESO' : 'OFF'}</span>`;
    main.onclick = () => {
      exitAvatar();
      active ? app.activeSystems.delete(key) : app.activeSystems.add(key);
      if (app.activeSystems.size && app.mode === 'real') app.mode = 'xray';
      renderFlowBar(app.activeSystems.has(key) ? key : ([...app.activeSystems].pop() || 'flare'));
      if (app.activeSystems.has(key)) {
        const v = SYSTEM_VIEWS[key]; if (v) flyTo(v[0], v[1]);
      }
      applyMode();
    };
    const expand = document.createElement('button');
    expand.type = 'button';
    expand.className = 'sys-expand';
    expand.dataset.focus = `expand-${key}`;
    expand.textContent = expanded ? '−' : '+';
    expand.setAttribute('aria-expanded', String(expanded));
    expand.setAttribute('aria-controls', `tree-${key}`);
    expand.setAttribute('aria-label', `Listar peças de ${sys.name}`);
    expand.title = `${(partsBySystem[key] || []).length} peças`;
    expand.onclick = () => {
      expandedSystem = expanded ? null : key;
      refreshSystemPanel();
    };
    row.append(main, expand);
    systemsList.appendChild(row);
    if (expanded) {
      const tree = document.createElement('div');
      tree.className = 'tree-parts';
      tree.id = `tree-${key}`;
      for (const meta of partsBySystem[key] || []) tree.appendChild(partRowButton(meta, false));
      systemsList.appendChild(tree);
    }
  }
  if (focusKey) systemsList.querySelector(`[data-focus="${focusKey}"]`)?.focus();
}

// voo até a peça: Box3 por objeto (união de objetos espalhados cai no vazio
// entre eles — ex.: propulsores dos dois bordos); peça gigante usa a vista
// curada do sistema em vez de enquadramento arbitrário.
function focusPart(id) {
  exitAvatar();
  const entry = registry.parts.get(id); if (!entry) return;
  const { meta, objects } = entry;
  app.activeSystems.add(meta.system);          // não desliga os outros sistemas
  app.mode = 'xray';
  renderFlowBar(meta.system);
  applyMode();                                  // visibilidade/matrizes antes do Box3
  // caixas por mesh, descartando meshes gigantes (umbilical do ROV, plano
  // do fundo): o centro da união cairia no meio do caminho, longe da peça
  const meshBoxes = [];
  for (const o of objects) {
    o.updateWorldMatrix(true, true);
    o.traverse((m) => {
      if (m.isMesh) {
        const b = new THREE.Box3().setFromObject(m);
        if (!b.isEmpty() && b.getSize(new THREE.Vector3()).length() <= 70) meshBoxes.push(b);
      }
    });
  }
  const storedBatchBoxes = (registry.batchBounds?.get(id) || []).filter(b => !b.isEmpty());
  const boxes = [...meshBoxes, ...storedBatchBoxes];
  if (!boxes.length) boxes.push(...objects.map((o) => new THREE.Box3().setFromObject(o)).filter((b) => !b.isEmpty()));
  if (boxes.length) {
    const union = boxes.reduce((acc, b) => acc.union(b), new THREE.Box3());
    const diag = (b) => b.getSize(new THREE.Vector3()).length();
    let box = union;
    const largest = boxes.reduce((a, b) => (diag(b) > diag(a) ? b : a));
    if (diag(union) > 2.2 * diag(largest) && diag(largest) > 4) box = largest;   // espalhados
    const center = box.getCenter(new THREE.Vector3());
    if (diag(box) > 180) {
      const v = SYSTEM_VIEWS[meta.system]; if (v) flyTo(v[0], v[1]);
      showFocusMarker(center);
    } else {
      const dir = camera.position.clone().sub(controls.target);
      if (dir.lengthSq() < 1) dir.set(1, .5, 1);
      dir.normalize();
      dir.y = Math.max(dir.y, .22);            // piso de elevação (não mergulha)
      dir.normalize();
      const dist = THREE.MathUtils.clamp(1.9 * diag(box), 14, 240);
      flyTo(center.clone().addScaledVector(dir, dist).toArray(), center.toArray());
      showFocusMarker(center);
    }
  } else if (entry.focusAnchor) {
    const center = new THREE.Vector3(...entry.focusAnchor);
    const dir = camera.position.clone().sub(controls.target);
    if (dir.lengthSq() < 1) dir.set(1, .5, 1);
    dir.normalize();
    dir.y = Math.max(dir.y, .22);              // piso de elevação (não mergulha)
    dir.normalize();
    flyTo(center.clone().addScaledVector(dir, 26).toArray(), center.toArray());
    showFocusMarker(center);
  }
  selectPart(id);
  refreshSystemPanel();
  if (innerWidth <= 820) setSystemsCollapsed(true);   // não disputa o rodapé com o info
}

// busca: resultados substituem a árvore enquanto houver texto (mobile)
const searchInput = document.getElementById('part-search');
const searchClear = document.getElementById('part-search-clear');
const searchResults = document.getElementById('search-results');
const searchCount = document.getElementById('search-count');
const systemsHint = document.getElementById('systems-hint');
function searchParts(q) {
  if (!q) return [];
  const tiers = [[], [], [], []];
  for (const p of partIndex) {
    if (p.name.startsWith(q)) tiers[0].push(p.meta);
    else if (p.name.includes(q)) tiers[1].push(p.meta);
    else if (q.length >= 2 && (p.sys.includes(q) || p.std.includes(q))) tiers[2].push(p.meta);
    else if (q.length >= 3 && p.brief.includes(q)) tiers[3].push(p.meta);
  }
  return tiers.flat();
}
function renderSearch() {
  const q = normText(searchInput.value.trim());
  searchClear.classList.toggle('hidden', !searchInput.value);
  if (!q) {
    searchResults.classList.add('hidden');
    searchResults.innerHTML = '';
    searchCount.classList.add('hidden');
    systemsList.classList.remove('hidden');
    systemsHint.classList.remove('hidden');
    return;
  }
  const found = searchParts(q);
  systemsList.classList.add('hidden');
  systemsHint.classList.add('hidden');
  searchResults.classList.remove('hidden');
  searchResults.innerHTML = '';
  searchCount.classList.remove('hidden');
  searchCount.textContent = found.length
    ? `${found.length} peça${found.length > 1 ? 's' : ''} — clique para voar até ela`
    : 'Nenhuma peça encontrada. Tente “riser”, “BOP” ou uma norma (API, IMO…).';
  for (const meta of found) searchResults.appendChild(partRowButton(meta, true));
}
searchInput.addEventListener('input', renderSearch);
searchInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    const first = searchResults.querySelector('.part-row');
    if (first) first.click();
  } else if (e.key === 'Escape') {
    if (searchInput.value) { searchInput.value = ''; renderSearch(); }
    else searchInput.blur();
  } else if (e.key === 'ArrowDown') {
    const first = searchResults.querySelector('.part-row');
    if (first) { e.preventDefault(); first.focus(); }
  }
});
searchResults.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    searchInput.value = ''; renderSearch(); searchInput.focus(); return;
  }
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
  const rows = [...searchResults.querySelectorAll('.part-row')];
  const i = rows.indexOf(document.activeElement);
  if (e.key === 'ArrowUp' && i === 0) { e.preventDefault(); searchInput.focus(); return; }
  const next = rows[i + (e.key === 'ArrowDown' ? 1 : -1)];
  if (next) { e.preventDefault(); next.focus(); }
});
searchClear.onclick = () => { searchInput.value = ''; renderSearch(); searchInput.focus(); };

// ---------- barra de fluxo (segue o sistema selecionado) ----------
const SYSTEM_FLOWS = {
  flare: { title: 'Fluxo do flare:', steps: FLARE_FLOW_STEPS },
  drilling: { title: 'Fluxo da perfuração:', steps: [
    { part: 'pipe-deck', label: '1 · Pipe deck', cam: [80, 55, 70], target: [44, 22, -8] },
    { part: 'drill-floor', label: '2 · Drill floor', cam: [55, 62, 65], target: [8, 32, 0] },
    { part: 'riser-tensioners', label: '3 · Tensionadores', cam: [48, 40, 55], target: [8, 24, 0] },
    { part: 'marine-riser', label: '4 · Riser', cam: [70, -60, 90], target: [8, -80, 0] },
    { part: 'bop-lmrp', label: '5 · BOP/LMRP', cam: [62, -128, 78], target: [8, -160, 0] },
    { part: 'rov', label: '6 · ROV', cam: [55, -140, 65], target: [25, -166, 13] },
  ]},
  dp: { title: 'Fluxo do DP:', steps: [
    { part: 'dp-sensors', label: '1 · Referências', cam: [140, 80, 110], target: [88, 48, 0] },
    { part: 'dp-mru', label: '2 · MRU', cam: [115, 45, 75], target: [78, 24, 0] },
    { part: 'dp-control-room', label: '3 · Controle DP', cam: [132, 62, 62], target: [89, 44, 0] },
    { part: 'dp-thrust-vectors', label: '4 · Empuxo', cam: [60, -34, 120], target: [0, -14, 0] },
    { part: 'dp-footprint', label: '5 · Footprint', cam: [70, -120, 95], target: [8, -168, 0] },
  ]},
  power: { title: 'Fluxo da energia:', steps: [
    { part: 'generators', label: '1 · Geradores', cam: [105, 38, 85], target: [55, 6, 0] },
    { part: 'switchboards', label: '2 · Quadros 11 kV', cam: [95, 30, 80], target: [45, 5, 0] },
    { part: 'ballast-tanks', label: '3 · Lastro', cam: [90, 26, 95], target: [40, -6, 0] },
    { part: 'thruster-wash', label: '4 · Propulsores', cam: [60, -34, 120], target: [0, -12, 0] },
  ]},
  mud: { title: 'Fluxo da lama:', steps: [
    { part: 'marine-riser', label: '1 · Retorno riser', cam: [55, 55, 70], target: [8, 28, 0] },
    { part: 'shale-shakers', label: '2 · Peneiras', cam: [25, 45, -55], target: [-14, 26, -14] },
    { part: 'cuttings-skips', label: '3 · Cascalho/skips', cam: [-6, 52, -72], target: [-34, 24, -18] },
    { part: 'mud-pits', label: '4 · Tanques', cam: [30, 32, -70], target: [-24, 5, -9] },
    { part: 'mud-pumps', label: '5 · Bombas HP', cam: [25, 30, 65], target: [-21, 6, 8] },
    { part: 'drill-floor', label: '6 · Top drive', cam: [55, 72, 65], target: [8, 45, 0] },
  ]},
  safety: { title: 'Fluxo da segurança:', steps: [
    { part: 'detection-esd', label: '1 · Detecção', cam: [30, 45, 60], target: [-20, 26, 14] },
    { part: 'firewater', label: '2 · Firewater', cam: [-40, 55, 95], target: [-40, 22, 19] },
    { part: 'fire-monitors', label: '3 · Monitores', cam: [70, 50, 80], target: [34, 24, 17] },
    { part: 'freefall-lifeboats', label: '4 · Abandono', cam: [-150, 55, 80], target: [-103, 30, 11] },
  ]},
  estrutura: { title: 'Estrutura e entorno:', steps: [
    { part: 'hull', label: '1 · Casco', cam: [210, 90, 240], target: [0, 10, 0] },
    { part: 'psv', label: '2 · PSV', cam: [-40, 45, 170], target: [-52, 12, 62] },
    { part: 'seabed', label: '3 · Fundo/manifold', cam: [70, -120, 95], target: [30, -166, -10] },
  ]},
  mooring: { title: 'Fluxo da ancoragem:', steps: [
    { part: 'mooring-system', label: '1 · Guinchos', cam: [150, 60, 110], target: [90, 22, 14] },
    { part: 'mooring-system', label: '2 · Linhas', cam: [190, -70, 190], target: [60, -90, 40] },
    { part: 'mooring-system', label: '3 · Âncoras', cam: [230, -130, 160], target: [205, -170, 69] },
  ]},
};
let flowSystem = 'flare';
function renderFlowBar(system) {
  document.getElementById('flow-bar').style.display = app.mode === 'xray' ? 'flex' : 'none';
  flowSystem = SYSTEM_FLOWS[system] ? system : 'flare';
  const flow = SYSTEM_FLOWS[flowSystem];
  document.getElementById('flow-title').textContent = flow.title;
  const el = document.getElementById('flow-steps');
  el.innerHTML = '';
  flow.steps.forEach((step, i) => {
    if (i) { const a = document.createElement('span'); a.className = 'flow-arrow'; a.textContent = '➜'; el.appendChild(a); }
    const b = document.createElement('button');
    b.className = 'flow-step'; b.textContent = step.label;
    b.onclick = () => {
      exitAvatar();
      el.querySelectorAll('.flow-step').forEach((e) => e.classList.remove('active'));
      b.classList.add('active');
      app.activeSystems.add(flowSystem);
      if (app.mode === 'real') app.mode = 'xray';
      applyMode();
      flyTo(step.cam, step.target);
      selectPart(step.part);
    };
    el.appendChild(b);
  });
}
renderFlowBar('flare');

// voo suave de câmera
let flight = null;
let avatarController = null;
let avatarRestore = null;
function flyTo(cam, target) {
  exitAvatar();
  flight = {
    t: 0, fromCam: camera.position.clone(), toCam: new THREE.Vector3(...cam),
    fromTg: controls.target.clone(), toTg: new THREE.Vector3(...target),
  };
}

// ---------- seleção de peças ----------
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const shipPositionTmp = new THREE.Vector3();
const shipQuaternionTmp = new THREE.Quaternion();
const _avatarOriginTmp = new THREE.Vector3();
const _pickWorldSphere = new THREE.Sphere();
const _pickCandidates = [];
const tooltip = document.getElementById('tooltip');
let downPos = null;
function isAvatarActive() {
  return avatarController?.getState().mode === 'avatar';
}


function effectivelyVisible(object) {
  for (let o = object; o; o = o.parent) if (!o.visible) return false;
  return true;
}
function getLocalBoundingSphere(object) {
  if (object.isInstancedMesh || object.isBatchedMesh) {
    if (!object.boundingSphere && typeof object.computeBoundingSphere === 'function') {
      object.computeBoundingSphere();
    }
    return object.boundingSphere || null;
  }
  const geom = object.geometry;
  if (!geom) return null;
  if (!geom.boundingSphere && typeof geom.computeBoundingSphere === 'function') {
    geom.computeBoundingSphere();
  }
  return geom.boundingSphere || null;
}
function passesPickSphere(object) {
  const local = getLocalBoundingSphere(object);
  if (!local || !Number.isFinite(local.radius) || local.radius < 0) return true;
  _pickWorldSphere.copy(local).applyMatrix4(object.matrixWorld);
  _pickWorldSphere.radius = _pickWorldSphere.radius * 1.02 + .15;
  if (Number.isFinite(raycaster.far)) {
    const maxDist = raycaster.far + _pickWorldSphere.radius;
    if (raycaster.ray.origin.distanceToSquared(_pickWorldSphere.center) > maxDist * maxDist) {
      return false;
    }
  }
  return raycaster.ray.intersectsSphere(_pickWorldSphere);
}
function pickableHits() {
  _pickCandidates.length = 0;
  const pickables = registry.pickables;
  for (let i = 0; i < pickables.length; i++) {
    const obj = pickables[i];
    if (effectivelyVisible(obj) && passesPickSphere(obj)) _pickCandidates.push(obj);
  }
  return raycaster.intersectObjects(_pickCandidates, false);
}
function pick(ev) {
  if (isAvatarActive()) return null;
  pointer.x = (ev.clientX / innerWidth) * 2 - 1;
  pointer.y = -(ev.clientY / innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  return selectPickHit(pickableHits(), {
    maxDistance: Infinity, origin: camera.position, metaFor: partMeta,
  })?.partId || null;
}
// Ponto do avatar no mundo: o alcance de inspeção (10 m) é medido a
// partir dele, não da câmera — em 3ª pessoa a câmera está 4,2 m atrás
// e o far antigo cortava a plataforma mirado do spawn (issue #33).
function avatarWorldPoint() {
  if (!isAvatarActive()) return camera.position;
  const s = avatarController.getState();
  ship.updateWorldMatrix(true, false);
  return ship.localToWorld(_avatarOriginTmp.set(s.x, s.y + 1.3, s.z));
}
function pickWithRay(maxDist) {
  const origin = avatarWorldPoint();
  const previousFar = raycaster.far;
  raycaster.far = pickRayFar(maxDist, camera.position.distanceTo(origin));
  try {
    return selectPickHit(pickableHits(), {
      maxDistance: maxDist, origin, metaFor: partMeta,
    });
  } finally {
    raycaster.far = previousFar;
  }
}
function pickAtCenter(maxDist) {
  pointer.set(0, 0);
  raycaster.setFromCamera(pointer, camera);
  return pickWithRay(maxDist);
}
// Clique/toque numa peça visível inspeciona AQUELA peça (raio pelo
// ponto tocado), não só o que estiver sob a mira central (issue #33).
function pickAtPoint(clientX, clientY, maxDist) {
  pointer.x = (clientX / innerWidth) * 2 - 1;
  pointer.y = -(clientY / innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  return pickWithRay(maxDist);
}
canvas.addEventListener('pointerdown', (e) => {
  if (isAvatarActive()) {
    downPos = null;
    return;
  }
  downPos = [e.clientX, e.clientY];
});
canvas.addEventListener('pointerup', (e) => {
  if (isAvatarActive()) {
    downPos = null;
    return;
  }
  if (!downPos) return;
  const moved = Math.hypot(e.clientX - downPos[0], e.clientY - downPos[1]) > 6;
  downPos = null;
  if (moved) return;
  if (tryPickCrew(e)) return;
  const id = pick(e);
  if (id) selectPart(id);
});
canvas.addEventListener('pointermove', (e) => {
  if (isAvatarActive()) {
    tooltip.classList.add('hidden');
    canvas.style.cursor = 'grab';
    return;
  }
  if (e.pointerType !== 'mouse') return;
  const id = pick(e);
  if (id) {
    tooltip.textContent = partMeta(id).name;
    tooltip.style.left = '0px'; tooltip.style.top = '0px';
    tooltip.classList.remove('hidden');
    const tx = Math.min(e.clientX + 14, innerWidth - tooltip.offsetWidth - 8);
    const ty = Math.min(e.clientY + 14, innerHeight - tooltip.offsetHeight - 8);
    tooltip.style.left = Math.max(8, tx) + 'px';
    tooltip.style.top = Math.max(8, ty) + 'px';
    canvas.style.cursor = 'pointer';
  } else { tooltip.classList.add('hidden'); canvas.style.cursor = 'grab'; }
});

const infoPanel = document.getElementById('info-panel');
function selectPart(id) {
  const meta = partMeta(id); if (!meta) return;
  app.selectedPart = id;
  const sys = SYSTEMS[meta.system];
  const sysEl = document.getElementById('info-system');
  sysEl.textContent = '● ' + sys.name; sysEl.style.color = sys.css;
  document.getElementById('info-title').textContent = meta.name;
  document.getElementById('info-brief').textContent = meta.brief;
  document.getElementById('info-detail').innerHTML = meta.detail;
  document.getElementById('info-specs').innerHTML = `
    <div><dt>Material</dt><dd>${meta.material}</dd></div>
    <div><dt>Dimensões</dt><dd>${meta.dimensions}</dd></div>
    <div><dt>Normas</dt><dd>${meta.standard}</dd></div>`;
  infoPanel.classList.remove('hidden');
  setDescMode(app.descMode);
  applyHighlight();
  syncSelectedRows();
}
function setDescMode(mode) {
  app.descMode = mode;
  document.getElementById('desc-brief').classList.toggle('active', mode === 'brief');
  document.getElementById('desc-detail').classList.toggle('active', mode === 'detail');
  document.getElementById('info-brief').classList.toggle('hidden', mode !== 'brief');
  document.getElementById('info-detail').classList.toggle('hidden', mode !== 'detail');
}
document.getElementById('desc-brief').onclick = () => setDescMode('brief');
document.getElementById('desc-detail').onclick = () => setDescMode('detail');
document.getElementById('info-close').onclick = () => {
  infoPanel.classList.add('hidden');
  app.selectedPart = null;
  focusMarker.sprite.visible = false;
  syncSelectedRows();
  applyMode();   // restaura materiais sem o destaque
};

let avatarLookDX = 0;
let avatarLookDY = 0;
let avatarMoveVector = { x: 0, z: 0, fast: false };
const avatarUI = createAvatarUI(document.body, {
  onMoveVector(vector) {
    avatarMoveVector = vector;
  },
  onLook(dx, dy) {
    avatarLookDX += dx;
    avatarLookDY += dy;
  },
  onToggleView() {
    avatarController?.toggleView();
  },
  onExit() {
    exitAvatar();
  },
  onPick(point) {
    const hit = point && !point.center &&
      Number.isFinite(point.clientX) && Number.isFinite(point.clientY)
      ? pickAtPoint(point.clientX, point.clientY, 10)
      : pickAtCenter(10);
    if (hit && hit.distance <= 10) selectPart(hit.partId);
  },
  onPointerLock() {
    if (document.pointerLockElement === canvas) {
      document.exitPointerLock?.();
      return;
    }
    const request = canvas.requestPointerLock?.();
    if (request && typeof request.catch === 'function') {
      request.catch((error) => console.warn('Pointer Lock não disponível:', error));
    }
  },
});

function exitAvatar() {
  if (!avatarController) return;
  if (avatarController.getState().mode === 'avatar') avatarController.exit();
  avatarController.dispose();
  avatarController = null;
  avatarMoveVector = { x: 0, z: 0, fast: false };
  avatarLookDX = 0;
  avatarLookDY = 0;
}

function crewSpawn(member) {
  const spot = member?.spot;
  if (!spot || spot.zone !== 'main-deck' || Math.abs(spot.y - 20) > 0.01) return null;
  return { ...spot, yaw: spot.rotY };
}

function defaultCrewMember(spawn) {
  const candidates = (registry.crewMembers || [])
    .map((member) => ({ member, spawn: crewSpawn(member) }))
    .filter(({ member, spawn }) => member.group && spawn &&
      isAvatarWalkable(spawn.x, spawn.z, 0.35));
  candidates.sort((a, b) =>
    Math.hypot(a.spawn.x - spawn.x, a.spawn.z - spawn.z) -
    Math.hypot(b.spawn.x - spawn.x, b.spawn.z - spawn.z));
  return candidates[0]?.member || null;
}

function enterAvatar(spawn = NAV_SPAWNS[0], member = null) {
  if (isAvatarActive()) return false;
  const selectedMember = member || defaultCrewMember(spawn);
  const selectedSpawn = member ? crewSpawn(member) : spawn;
  if (!selectedMember?.group || !selectedSpawn ||
      !isAvatarWalkable(selectedSpawn.x, selectedSpawn.z, 0.35)) {
    console.warn('Avatar não entrou: tripulante ou spawn não caminhável no convés principal.');
    return false;
  }

  if (avatarController) {
    avatarController.dispose();
    avatarController = null;
  }
  avatarController = createAvatarController({
    camera,
    controls,
    canvas,
    nav: {
      NAV_SPAWNS,
      resolveMove: resolveAvatarMove,
      getZoneName: getAvatarZoneName,
      isWalkable: isAvatarWalkable,
    },
    ui: avatarUI,
    avatar: selectedMember.group,
    setAvatarPose: ({ speed, phase, dt, firstPerson }) => {
      selectedMember.group.userData.setPose?.({ speed, phase, dt });
      selectedMember.group.userData.setFirstPerson?.(firstPerson);
    },
    getShipTransform: () => {
      ship.updateWorldMatrix(true, false);
      return {
        position: ship.getWorldPosition(shipPositionTmp),
        quaternion: ship.getWorldQuaternion(shipQuaternionTmp),
      };
    },
    onEnter: () => {
      avatarRestore = {
        mode: app.mode,
        life: app.life,
        cut: chkCutEl.checked,
        cutPosition: document.getElementById('cut-pos').value,
        cutDisabled: chkCutEl.disabled,
        cutPositionDisabled: document.getElementById('cut-pos').disabled,
        lifeDisabled: document.getElementById('chk-people').disabled,
        systemsCollapsed: document.getElementById('systems-panel')
          .classList.contains('collapsed'),
      };
      // Menu SISTEMAS aberto cobria metade da tela e bloqueava a zona
      // do joystick (z15 acima do overlay do avatar) — recolhe ao
      // entrar e restaura o estado anterior ao sair (issue #31).
      setSystemsCollapsed(true);
      // Ficha inicial (flare no desktop) não acompanha o avatar: fecha
      // ao entrar para não cobrir a exploração (issue #33).
      infoPanel.classList.add('hidden');
      app.selectedPart = null;
      focusMarker.sprite.visible = false;
      syncSelectedRows();
      // Foco fora do botão/menu: WASD/setas vão para o avatar.
      document.activeElement?.blur?.();
      flight = null;
      app.mode = 'real';
      app.life = true;
      document.getElementById('chk-people').checked = true;
      document.getElementById('chk-people').disabled = true;
      chkCutEl.checked = false;
      chkCutEl.disabled = true;
      document.getElementById('cut-pos').disabled = true;
      applyCut();
      applyMode();
    },
    onExit: () => {
      // arbitragem Muse: devolve o tripulante ao posto original (o grupo
      // era teleportado ao spawn e ficava deslocado após sair do avatar)
      const spot = selectedMember.spot;
      if (spot) {
        selectedMember.group.position.set(spot.x, spot.y, spot.z);
        selectedMember.group.rotation.y = spot.rotY;
      }
      if (!avatarRestore) return;
      app.mode = avatarRestore.mode;
      app.life = avatarRestore.life;
      document.getElementById('chk-people').checked = app.life;
      document.getElementById('chk-people').disabled = avatarRestore.lifeDisabled;
      chkCutEl.checked = avatarRestore.cut;
      chkCutEl.disabled = avatarRestore.cutDisabled;
      document.getElementById('cut-pos').value = avatarRestore.cutPosition;
      document.getElementById('cut-pos').disabled = avatarRestore.cutPositionDisabled;
      setSystemsCollapsed(avatarRestore.systemsCollapsed ?? false);
      camera.near = 0.5;
      camera.updateProjectionMatrix();
      avatarRestore = null;
      applyCut();
      applyMode();
    },
    onPick(partId) {
      if (partId) selectPart(partId);
    },
    pickAtCenter,
  });
  avatarController.enter(selectedSpawn);
  return avatarController.getState().mode === 'avatar';
}

function tryPickCrew(event) {
  const members = registry.crewMembers || [];
  if (!members.length || !registry.lifeGroup?.visible || app.mode !== 'real') return false;
  pointer.x = (event.clientX / innerWidth) * 2 - 1;
  pointer.y = -(event.clientY / innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.intersectObjects(members.map(({ group }) => group), true)[0];
  if (!hit) return false;
  const member = members.find(({ group }) => {
    let object = hit.object;
    while (object && object !== group) object = object.parent;
    return object === group;
  });
  if (!member || !crewSpawn(member)) return false;
  return enterAvatar(undefined, member);
}

const avatarButton = document.getElementById('btn-avatar');
avatarButton.onclick = () => {
  if (isAvatarActive()) exitAvatar();
  else enterAvatar();
};

// ---------- controles da interface ----------
document.getElementById('mode-real').onclick = () => { exitAvatar(); app.mode = 'real'; applyMode(); };
document.getElementById('mode-xray').onclick = () => { exitAvatar(); app.mode = 'xray'; applyMode(); };
const flareBtn = document.getElementById('btn-flare');
flareBtn.onclick = () => {
  app.flareOn = !app.flareOn;
  flareBtn.classList.toggle('on', app.flareOn);
  flareBtn.textContent = app.flareOn ? '🔥 Flare: queimando' : '🔥 Flare: pilotos 24h';
};
const sideBtn = document.getElementById('btn-side');
sideBtn.onclick = () => {
  app.burnSide *= -1;
  sideBtn.textContent = app.burnSide > 0 ? '🧭 Queima: boreste' : '🧭 Queima: bombordo';
};
const nightBtn = document.getElementById('btn-night');
nightBtn.onclick = () => {
  app.night = !app.night;
  nightBtn.classList.toggle('on', app.night);
  nightBtn.textContent = app.night ? '☀️ Dia' : '🌙 Noite';
  applyDayNight();
};
const flowRange = document.getElementById('flow-rate');
flowRange.oninput = () => {
  app.flowRate = flowRange.value / 100;
  document.getElementById('flow-value').textContent = flowRange.value + '%';
};
const systemsPanel = document.getElementById('systems-panel');
const systemsToggle = document.getElementById('systems-toggle');
function setSystemsCollapsed(collapsed) {
  systemsPanel.classList.toggle('collapsed', collapsed);
  systemsToggle.setAttribute('aria-expanded', String(!collapsed));
}
systemsToggle.onclick = () => setSystemsCollapsed(!systemsPanel.classList.contains('collapsed'));
if (innerWidth <= 820) setSystemsCollapsed(true);   // no celular começa recolhido
const OP_MODES = {
  drilling: 'Perfuração ativa: lama circulando, top drive girando, flare só nos pilotos.',
  testing: 'Well test ativo: poço produzindo para o separador e queimando no boom a sotavento.',
  eds: 'EDS — desconexão de emergência: a gaveta cisalhante fecha o poço, o LMRP se desconecta do BOP e o riser sobe em recoil freado pelo anti-recoil dos tensionadores (animação didática comprimida).',
};
document.querySelectorAll('#op-modes button').forEach((b) => {
  b.onclick = () => {
    exitAvatar();
    document.querySelectorAll('#op-modes button').forEach((x) => x.classList.toggle('active', x === b));
    app.opMode = b.dataset.op;
    document.getElementById('op-desc').textContent = OP_MODES[b.dataset.op];
    const wantFlare = b.dataset.op === 'testing';
    if (wantFlare !== app.flareOn) document.getElementById('btn-flare').click();
    if (b.dataset.op === 'eds') flyTo([70, -120, 90], [8, -160, 0]);
    if (b.dataset.op === 'drilling') flyTo([190, 95, 230], [8, 25, 0]);
    if (b.dataset.op === 'testing') flyTo([-90, 55, 120], [-25, 24, 10]);
  };
});
document.getElementById('chk-weather').onchange = (e) => { app.weather = e.target.checked; };
document.getElementById('chk-labels').onchange = (e) => { app.labels = e.target.checked; updateLabels(); };
document.getElementById('chk-flow').onchange = (e) => { app.flow = e.target.checked; };
document.getElementById('chk-people').onchange = (e) => { exitAvatar(); app.life = e.target.checked; applyMode(); };
// corte lateral: plano de clipping em z, só no navio (água/céu/rótulos fora)
function applyCut() {
  const on = document.getElementById('chk-cut').checked;
  cutPlane.constant = Number(document.getElementById('cut-pos').value);
  scene.traverse((o) => {
    if (!o.isMesh || o === water || o === nightSea || o === sky || o.userData.noCut) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    mats.forEach((m) => { m.clippingPlanes = on ? [cutPlane] : null; m.clipShadows = on; });
    if (o.userData.origMaterial) o.userData.origMaterial.clippingPlanes = on ? [cutPlane] : null;
  });
}
document.getElementById('chk-cut').onchange = () => { exitAvatar(); applyCut(); };
canvas.addEventListener('pointerdown', () => {
  if (!isAvatarActive()) document.getElementById('tooltip').classList.add('hidden');
});
document.getElementById('btn-reset').onclick = () => {
  exitAvatar();
  const d = innerWidth < innerHeight ? 560 : 340;
  camera.position.set(d * .62, d * .30, d * .74); controls.target.set(0, 26, 0);
};
document.getElementById('cut-pos').oninput = () => { exitAvatar(); applyCut(); };

// ---------- detalhe sob demanda (issues #71/#72) ----------
// O grupo da zona é filho do navio (balança junto); o módulo pesado só é
// buscado quando a câmera entra no gatilho. applyMode/applyCut reaplicados
// na ativação fazem o detalhe nascer no estado visual atual (raio-X/corte),
// sem vazar material realista dentro do raio-X.
function refreshPartCatalog() {
  rebuildPartIndex();
  if (app.selectedPart && !registry.parts.has(app.selectedPart)) {
    app.selectedPart = null;
    infoPanel.classList.add('hidden');
  }
  refreshSystemPanel();
  if (searchInput.value) renderSearch();
}
const detailLoader = createDetailLoader({
  parent: ship,
  camera,
  renderer,
  THREE,
  registry,
  registerPart,
  unregisterPart,
  getAppState: () => ({
    mode: app.mode,
    night: app.night,
    cut: chkCutEl.checked,
    activeSystems: new Set(app.activeSystems),
  }),
  applyVisualState: () => { applyMode(); applyCut(); },
  refreshCatalog: refreshPartCatalog,
  onZoneStateChange: (id, state) => console.info(`[detail-loader] ${id}: ${state}`),
});
detailLoader.registerZone({
  id: 'bridge-screens',
  anchor: [89.5, 44.5, 0],
  radius: 21,
  enterDist: 14,
  exitDist: 30,
  enterFraction: .55,
  exitFraction: .38,
  load: async (ctx) => {
    const mod = await import(`./details/bridge-screens.js${ctx.versionQuery}`);
    return mod.buildBridgeScreens(ctx);
  },
});
detailLoader.registerZone({
  id: 'bridge-interior',
  anchor: [89.5, 44.5, 0],
  radius: 21,
  enterDist: 14,
  exitDist: 30,
  enterFraction: .55,
  exitFraction: .38,
  load: async (ctx) => {
    const mod = await import(`./details/bridge-interior.js${ctx.versionQuery}`);
    return mod.buildBridgeInterior(ctx);
  },
});
detailLoader.registerZone({
  id: 'valve-station-choke',
  anchor: [-14, 22, 16],
  radius: 4,
  enterDist: 8,
  exitDist: 18,
  enterFraction: .5,
  exitFraction: .32,
  load: async (ctx) => {
    const mod = await import(`./details/valve-station.js${ctx.versionQuery}`);
    return mod.buildValveStation(ctx);
  },
});
detailLoader.registerZone({
  id: 'valve-station-firewater',
  anchor: [48, 22, -17.4],
  radius: 4,
  enterDist: 8,
  exitDist: 18,
  enterFraction: .5,
  exitFraction: .32,
  load: async (ctx) => {
    const mod = await import(`./details/valve-station.js${ctx.versionQuery}`);
    return mod.buildValveStation(ctx, {
      position: [48, 20, -17.4],
      rotationY: Math.PI,
      branches: 2,
      system: 'safety',
      partId: 'fire-hydrant-port-48',
      tagBase: 'FW',
      stationName: 'FIREWATER',
      serviceColor: 0xc0392b,
      gaugeLabel: 'PRESSÃO',
      gaugeUnit: 'bar',
      gaugeMax: 16,
      meta: {
        name: 'Estação de válvulas de firewater — bombordo x=48',
        brief: 'Estação de válvulas detalhada sob demanda sobre o hidrante de bombordo da rede principal de firewater.',
        detail: '<p>Detalhe sob demanda associado ao hidrante macro de bombordo (x=48) na rede principal de firewater, com dois ramais, flanges aparafusados, manômetros com bloco e snubber, etiquetas de tag e dreno fechado.</p><p><b>Classificação: HIPÓTESE DE PROJETO.</b> Posição, configuração, tags e leituras visuais são esquemáticas; nenhuma pressão, vazão ou cobertura é alegada.</p>',
        material: 'Aço carbono revestido, válvula e conexão de bronze/inox',
        dimensions: 'Ramal DN 65–100 (hipótese de projeto)',
        standard: 'IMO MODU Code · SOLAS II-2 · NFPA 14 (referências)',
      },
    });
  },
});
registry.detailLoader = detailLoader; // inspeção/QA no console

addEventListener('pagehide', () => {
  exitAvatar();
  detailLoader.disposeAll();
  avatarUI.destroy();
}, { once: true });
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  stars.material.uniforms.uPixelRatio.value = renderer.getPixelRatio();
});

// ---------- loop ----------
const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), .05);
  const t = clock.elapsedTime;
  registry.cameraY = camera.position.y;      // builders (marine snow etc.)
  registry.underwater = camera.position.y < 2;

  water.material.uniforms.time.value += dt * .55;
  if (nightSea.visible) {
    nightWaterNormals.offset.x = (nightWaterNormals.offset.x + dt * .0005) % 1;
    nightWaterNormals.offset.y = (nightWaterNormals.offset.y + dt * .00035) % 1;
  }
  // balanço suave do navio (heave/roll/pitch de DP em mar calmo)
  const sway = app.mode === 'real' ? 1 : .25;
  ship.position.y = Math.sin(t * .5) * .9 * sway;
  ship.rotation.z = Math.sin(t * .34) * .0045 * sway;
  ship.rotation.x = Math.sin(t * .27 + 1) * .0035 * sway;
  for (const grp of swayGroups) {
    grp.position.y = ship.position.y;
    grp.rotation.z = ship.rotation.z;
    grp.rotation.x = ship.rotation.x;
  }

  for (const fn of registry.animated) fn(t, dt, app);
  applyWeatherOvercastHook();

  for (const p of flowParticles) {
    const sys = p.path.system;
    const flowVisible = app.flow && (sys !== 'flare' || app.flareOn) &&
      (!p.path.side || p.path.side === app.burnSide) &&   // flare: só o bordo em queima
      !(registry.edsActive && (sys === 'drilling' || sys === 'mud')) &&   // EDS: circulação parada
      (app.mode === 'xray' ? app.activeSystems.has(sys) : sys === 'flare');
    p.mesh.visible = flowVisible;
    if (!flowVisible) continue;
    const u = (t * .045 * p.path.speed * (.35 + app.flowRate) + p.offset) % 1;
    p.path.curve.getPointAt(u, _tmpVec); p.mesh.position.copy(_tmpVec);
    p.mesh.position.y += ship.position.y;
    const s = app.mode === 'xray' ? 1.5 : .8;
    p.mesh.scale.setScalar(s);
  }

  if (flight) {
    flight.t += dt / 1.6;
    const k = flight.t >= 1 ? 1 : 1 - Math.pow(1 - flight.t, 3);
    camera.position.lerpVectors(flight.fromCam, flight.toCam, k);
    controls.target.lerpVectors(flight.fromTg, flight.toTg, k);
    if (flight.t >= 1) flight = null;
  }
  if (focusMarker.sprite.visible) {
    const left = focusMarker.until - performance.now();
    if (left <= 0) focusMarker.sprite.visible = false;
    else {
      const d = camera.position.distanceTo(focusMarker.sprite.position);
      const s = Math.max(6, d * .16);
      focusMarker.sprite.scale.set(s, s, 1);
      focusMarker.sprite.material.opacity = Math.min(1, left / 1200);
    }
  }
  if (isAvatarActive()) {
    avatarMoveVector = avatarUI.getMoveVector();
    avatarController.update(dt, {
      moveX: avatarMoveVector.x,
      moveZ: avatarMoveVector.z,
      lookDX: avatarLookDX,
      lookDY: avatarLookDY,
      fast: avatarMoveVector.fast,
    });
    avatarLookDX = 0;
    avatarLookDY = 0;
  }
  if (!isAvatarActive()) controls.update();
  detailLoader.update(performance.now());
  const mooringVisible = app.mode === 'xray' && app.activeSystems.has('mooring');
  if (registry.mooringGroup) registry.mooringGroup.visible = mooringVisible;
  for (const mesh of registry.pickables) if (mesh.userData.system === 'mooring') mesh.visible = mooringVisible;
  const under = camera.position.y < 2;
  // Fog contínuo por profundidade (issue #88): sem "pop" ao cruzar a
  // superfície — depthK 0 em y=2 (valores de superfície) → 1 a y=-14
  // (teal raso, far 780 p/ o fundo a ~175 m não apagar); deepK escurece
  // até o fundo (far 600: manifold a ~100 m com ~12% de fog, borda do
  // leito a 640 m dissolvida). Acima da água em regime estável não
  // escreve: o weather.js é dono do fog no overcast.
  const { depthK, deepK } = underwaterFogFactors(camera.position.y);
  const regimeChanged = app.mode !== _lastMode || app.night !== _lastNight;
  if (regimeChanged || depthK > 0 || _lastDepthK > 0) {
    _lastMode = app.mode; _lastNight = app.night; _lastUnder = under;
    const lerp = THREE.MathUtils.lerp;
    if (app.mode === 'xray') {
      _fog.color.setHex(0x060b14).lerp(_cShallow.setHex(0x04121f), depthK);
      _fog.near = lerp(900, 80, depthK); _fog.far = lerp(2800, 700, depthK);
      scene.fog = _fog; scene.background = _bg.copy(_fog.color);
      water.visible = false; nightSea.visible = false;
    } else {
      _fog.color.setHex(app.night ? NIGHT.fog : DAY.fog)
        .lerp(_cShallow.setHex(app.night ? 0x04121f : 0x0d4258), depthK)
        .lerp(_cDeep.setHex(app.night ? 0x020a14 : 0x041a2a), deepK);
      _fog.near = lerp(lerp(app.night ? 700 : 500, 45, depthK), 35, deepK);
      _fog.far = lerp(lerp(app.night ? 2600 : 1900, 780, depthK), 600, deepK);
      scene.fog = _fog;
      scene.background = (under || app.night) ? _bg.copy(_fog.color) : null;
    }
  }
  _lastDepthK = depthK;
  if (app.mode === 'real') {
    sky.visible = !under && !app.night;
    water.visible = !under && !app.night;
    nightSea.visible = !under && app.night;
    stars.visible = app.night && !under && _starFade > .01;
    moonDisc.visible = app.night && !under;
  }
  interior.visible = app.mode === 'xray' || chkCutEl.checked;
  renderer.render(scene, camera);
}

applyMode();
animate();
setTimeout(() => document.getElementById('loading').classList.add('done'), 500);
