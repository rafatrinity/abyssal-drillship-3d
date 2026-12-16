import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Water } from 'three/addons/objects/Water.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { SYSTEMS, registry, partMeta } from './catalog.js';
import { buildShip } from './ship.js';
import { buildFlare, FLARE_FLOW_STEPS } from './systems/flare.js';
import { buildDrilling } from './systems/drilling.js';
import { buildPowerDp } from './systems/power-dp.js';
import { buildSafety } from './systems/safety.js';
import { buildMud } from './systems/mud.js';
import { buildFlareLiquids } from './systems/flare-liquids.js';
import { buildFgr } from './systems/fgr.js';
import { buildMooringInstruments } from './systems/mooring-instruments.js';
import { buildBallast } from './systems/ballast.js';
import { buildDeckLogistics } from './systems/deck-logistics.js';

const app = {
  mode: 'real',                       // 'real' | 'xray'
  activeSystems: new Set(['flare']),
  flareOn: true, flowRate: .65, burnSide: 1,
  labels: true, flow: true, life: true,
  selectedPart: null, descMode: 'brief',
};

// ---------- cena / render ----------
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = .62;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x9fc6dd, 700, 2600);

const camera = new THREE.PerspectiveCamera(46, innerWidth / innerHeight, .5, 6000);
camera.position.set(215, 96, 255);

const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 26, 0);
controls.enableDamping = true; controls.dampingFactor = .06;
controls.maxPolarAngle = Math.PI * .55;
controls.minDistance = 18; controls.maxDistance = 950;

// ---------- céu, sol, oceano ----------
const sky = new Sky(); sky.scale.setScalar(9000); scene.add(sky);
const sun = new THREE.Vector3();
const phi = THREE.MathUtils.degToRad(90 - 24), theta = THREE.MathUtils.degToRad(138);
sun.setFromSphericalCoords(1, phi, theta);
sky.material.uniforms.sunPosition.value.copy(sun);
sky.material.uniforms.turbidity.value = 5.5;
sky.material.uniforms.rayleigh.value = 1.6;

const sunLight = new THREE.DirectionalLight(0xfff2dd, 2.6);
sunLight.position.copy(sun).multiplyScalar(600);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.left = -190; sunLight.shadow.camera.right = 190;
sunLight.shadow.camera.top = 190; sunLight.shadow.camera.bottom = -190;
sunLight.shadow.camera.far = 1400; sunLight.shadow.bias = -0.0004;
scene.add(sunLight);
scene.add(new THREE.HemisphereLight(0xbfe3ff, 0x1c3a4a, .85));

const water = new Water(new THREE.PlaneGeometry(7000, 7000), {
  textureWidth: 512, textureHeight: 512,
  waterNormals: new THREE.TextureLoader().load(
    'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/textures/waternormals.jpg',
    (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; }),
  sunDirection: sun.clone().normalize(),
  sunColor: 0xffe9c4, waterColor: 0x06344d,
  distortionScale: 4.6, fog: true, alpha: .96,
});
water.rotation.x = -Math.PI / 2;
scene.add(water);

// fundo escuro do raio-X (grade sutil)
const xrayBg = new THREE.Color(0x02060d);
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
for (const [key, sys] of Object.entries(SYSTEMS)) {
  fluorMats[key] = new THREE.MeshStandardMaterial({
    color: sys.color, emissive: sys.color, emissiveIntensity: 2.3,
    roughness: .35, metalness: .1, transparent: true, opacity: .96,
  });
}

function applyMode() {
  const xray = app.mode === 'xray';
  document.getElementById('mode-real').classList.toggle('active', !xray);
  document.getElementById('mode-xray').classList.toggle('active', xray);
  water.visible = !xray;
  sky.visible = !xray;
  grid.visible = xray;
  scene.background = xray ? xrayBg : null;
  scene.fog = xray ? null : new THREE.Fog(0x9fc6dd, 700, 2600);
  sunLight.intensity = xray ? .7 : 2.6;
  if (registry.lifeGroup) registry.lifeGroup.visible = app.life && !xray;

  for (const mesh of registry.pickables) {
    if (!xray) { mesh.material = mesh.userData.origMaterial; continue; }
    const sys = mesh.userData.system;
    mesh.material = app.activeSystems.has(sys) ? fluorMats[sys] : ghostMat;
  }
  // peças sem sistema (guarda-corpos etc.) somem no raio-X
  scene.traverse((o) => {
    if (o.isMesh && !o.userData.partId && o !== water && o.parent !== scene) {
      if (o.userData.origMaterial === undefined) o.userData.origMaterial = o.material;
      o.material = xray ? ghostMat : o.userData.origMaterial;
    }
  });
  if (registry.mooringGroup) registry.mooringGroup.visible = xray && app.activeSystems.has('mooring');
  updateLabels();
  refreshSystemPanel();
}

function updateLabels() {
  for (const sp of registry.labels) sp.visible = app.labels;
}

// ---------- painel de sistemas ----------
const systemsList = document.getElementById('systems-list');
function refreshSystemPanel() {
  systemsList.innerHTML = '';
  for (const [key, sys] of Object.entries(SYSTEMS)) {
    const active = app.activeSystems.has(key);
    const btn = document.createElement('button');
    btn.className = 'system-row' + (active ? ' active' : '');
    btn.innerHTML = `
      <span class="dot" style="background:${active ? sys.css : '#33475e'};box-shadow:${active ? `0 0 12px ${sys.css}` : 'none'}"></span>
      <span><span class="sys-name">${sys.name}</span><span class="sys-sub">${sys.sub} · ${sys.status}</span></span>
      <span class="sys-state">${active ? 'ACESO' : 'OFF'}</span>`;
    btn.onclick = () => {
      active ? app.activeSystems.delete(key) : app.activeSystems.add(key);
      if (app.activeSystems.size && app.mode === 'real') app.mode = 'xray';
      applyMode();
    };
    systemsList.appendChild(btn);
  }
}

// ---------- barra de fluxo ----------
const flowStepsEl = document.getElementById('flow-steps');
FLARE_FLOW_STEPS.forEach((step, i) => {
  if (i) { const a = document.createElement('span'); a.className = 'flow-arrow'; a.textContent = '➜'; flowStepsEl.appendChild(a); }
  const b = document.createElement('button');
  b.className = 'flow-step'; b.textContent = step.label;
  b.onclick = () => {
    document.querySelectorAll('.flow-step').forEach((e) => e.classList.remove('active'));
    b.classList.add('active');
    app.activeSystems.add('flare');
    flyTo(step.cam, step.target);
    selectPart(step.part);
  };
  flowStepsEl.appendChild(b);
});

// voo suave de câmera
let flight = null;
function flyTo(cam, target) {
  flight = {
    t: 0, fromCam: camera.position.clone(), toCam: new THREE.Vector3(...cam),
    fromTg: controls.target.clone(), toTg: new THREE.Vector3(...target),
  };
}

// ---------- seleção de peças ----------
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const tooltip = document.getElementById('tooltip');
let downPos = null;

function pick(ev) {
  pointer.x = (ev.clientX / innerWidth) * 2 - 1;
  pointer.y = -(ev.clientY / innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(registry.pickables.filter((m) => m.visible), false);
  return hits[0]?.object?.userData.partId || null;
}
canvas.addEventListener('pointerdown', (e) => { downPos = [e.clientX, e.clientY]; });
canvas.addEventListener('pointerup', (e) => {
  if (!downPos || Math.hypot(e.clientX - downPos[0], e.clientY - downPos[1]) > 6) return;
  const id = pick(e);
  if (id) selectPart(id);
});
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  const id = pick(e);
  if (id) {
    tooltip.textContent = partMeta(id).name;
    tooltip.style.left = e.clientX + 'px'; tooltip.style.top = e.clientY + 'px';
    tooltip.classList.remove('hidden'); canvas.style.cursor = 'pointer';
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
document.getElementById('info-close').onclick = () => infoPanel.classList.add('hidden');

// ---------- controles da interface ----------
document.getElementById('mode-real').onclick = () => { app.mode = 'real'; applyMode(); };
document.getElementById('mode-xray').onclick = () => { app.mode = 'xray'; applyMode(); };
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
  eds: 'EDS — desconexão de emergência: gavetas cisalhantes fecham o poço e o LMRP se desconecta do BOP.',
};
document.querySelectorAll('#op-modes button').forEach((b) => {
  b.onclick = () => {
    document.querySelectorAll('#op-modes button').forEach((x) => x.classList.toggle('active', x === b));
    document.getElementById('op-desc').textContent = OP_MODES[b.dataset.op];
    const wantFlare = b.dataset.op === 'testing';
    if (wantFlare !== app.flareOn) document.getElementById('btn-flare').click();
    if (b.dataset.op === 'eds') flyTo([70, -120, 90], [8, -160, 0]);
    if (b.dataset.op === 'drilling') flyTo([190, 95, 230], [8, 25, 0]);
    if (b.dataset.op === 'testing') flyTo([-90, 55, 120], [-25, 24, 10]);
  };
});
document.getElementById('chk-labels').onchange = (e) => { app.labels = e.target.checked; updateLabels(); };
document.getElementById('chk-flow').onchange = (e) => { app.flow = e.target.checked; };
document.getElementById('chk-people').onchange = (e) => { app.life = e.target.checked; applyMode(); };

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// ---------- loop ----------
const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), .05);
  const t = clock.elapsedTime;

  water.material.uniforms.time.value += dt * .55;
  // balanço suave do navio (heave/roll/pitch de DP em mar calmo)
  const sway = app.mode === 'real' ? 1 : .25;
  ship.position.y = Math.sin(t * .5) * .9 * sway;
  ship.rotation.z = Math.sin(t * .34) * .0045 * sway;
  ship.rotation.x = Math.sin(t * .27 + 1) * .0035 * sway;
  for (const grp of [flare, drilling, powerDp, safety, mud, flareLiquids, fgr, mooringInst, ballast, deckLogistics]) {
    grp.position.y = ship.position.y;
    grp.rotation.z = ship.rotation.z;
    grp.rotation.x = ship.rotation.x;
  }

  for (const fn of registry.animated) fn(t, dt, app);

  for (const p of flowParticles) {
    const sys = p.path.system;
    const flowVisible = app.flow && (sys !== 'flare' || app.flareOn) &&
      (app.mode === 'xray' ? app.activeSystems.has(sys) : sys === 'flare');
    p.mesh.visible = flowVisible;
    if (!flowVisible) continue;
    const u = (t * .045 * p.path.speed * (.35 + app.flowRate) + p.offset) % 1;
    p.mesh.position.copy(p.path.curve.getPointAt(u));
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
  controls.update();
  if (registry.mooringGroup) registry.mooringGroup.visible = app.mode === 'xray' && app.activeSystems.has('mooring');
  if (app.mode === 'real') {
    const under = camera.position.y < 2;
    scene.fog = new THREE.Fog(under ? 0x06283d : 0x9fc6dd, under ? 60 : 700, under ? 520 : 2600);
    scene.background = under ? new THREE.Color(0x06283d) : null;
    sky.visible = !under; water.visible = !under;
  }
  renderer.render(scene, camera);
}

applyMode();
if (innerWidth > 900) selectPart('flare-tip-boreste');
animate();
setTimeout(() => document.getElementById('loading').classList.add('done'), 500);
