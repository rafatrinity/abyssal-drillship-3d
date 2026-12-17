#!/usr/bin/env node
// Harness do avatar (issue #31 — defeitos do teste geral v5.7.0).
// Sem dependências: nav/controller reais + avatar-ui com stub mínimo de DOM.
// Uso: node scripts/test-avatar.mjs
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as nav from '../js/nav-zones.js';
import { createAvatarController } from '../js/avatar-controller.js';
import { createAvatarUI } from '../js/avatar-ui.js';
import { pickRayFar, selectPickHit } from '../js/avatar-pick.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let asserts = 0;
function ok(cond, label) {
  asserts++;
  if (!cond) throw new Error(`FALHOU: ${label}`);
  console.log(`ok ${asserts} - ${label}`);
}
const near = (a, b, eps = 0.05) => Math.abs(a - b) <= eps;

// ---------- stub mínimo de DOM p/ avatar-ui ----------
class El {
  constructor(tag) {
    this.tagName = tag.toUpperCase();
    this.children = [];
    this.style = {};
    this.textContent = '';
    this.parentNode = null;
    this.listeners = {};
    const classes = new Set();
    this.classList = {
      add: (...c) => c.forEach((x) => classes.add(x)),
      remove: (...c) => c.forEach((x) => classes.delete(x)),
      contains: (c) => classes.has(c),
      toggle: (c, force) => (force ? classes.add(c) : classes.delete(c)),
    };
    this._classes = classes;
  }
  set className(v) { this._classes.clear(); v.split(/\s+/).filter(Boolean).forEach((c) => this._classes.add(c)); }
  get className() { return [...this._classes].join(' '); }
  set innerHTML(v) { this._html = v; }
  get innerHTML() { return this._html || ''; }
  append(...kids) { kids.forEach((k) => this.appendChild(k)); }
  appendChild(k) { k.parentNode = this; this.children.push(k); return k; }
  removeChild(k) { this.children = this.children.filter((c) => c !== k); k.parentNode = null; }
  setAttribute() {}
  addEventListener(t, f) { (this.listeners[t] ||= []).push(f); }
  removeEventListener(t, f) { this.listeners[t] = (this.listeners[t] || []).filter((x) => x !== f); }
  dispatch(t, ev = {}) {
    const e = { preventDefault() {}, stopPropagation() {}, target: this, currentTarget: this, ...ev };
    (this.listeners[t] || []).slice().forEach((f) => f(e));
  }
  closest(sel) { return this.classList.contains(sel.slice(1)) ? this : null; }
  setPointerCapture() {}
  releasePointerCapture() {}
  find(cls) {
    if (this.classList.contains(cls)) return this;
    for (const k of this.children) { const hit = k.find?.(cls); if (hit) return hit; }
    return null;
  }
}
let fakeNow = 1000;
globalThis.document = { createElement: (t) => new El(t), pointerLockElement: null };
globalThis.window = {
  innerWidth: 540, innerHeight: 1170,
  matchMedia: (q) => ({ matches: q.includes('coarse') }),
};
const realNow = performance.now.bind(performance);
// performance.now é read-only em alguns runtimes (Node 18): defineProperty.
Object.defineProperty(performance, 'now', { value: () => fakeNow, configurable: true, writable: true });

// ---------- controller com dublês de câmera/controles ----------
const keyListeners = {};
globalThis.addEventListener = (t, f) => { keyListeners[t] = f; };
globalThis.removeEventListener = () => {};
function makeController(pickAtCenter = () => null) {
  const canvas = new El('canvas');
  const camera = {
    position: { x: 347, y: 168, z: 414, set(x, y, z) { Object.assign(this, { x, y, z }); } },
    up: { x: 0, y: 1, z: 0, set(x, y, z) { Object.assign(this, { x, y, z }); } },
    near: 0.5, updateProjectionMatrix() {}, lookAt() {},
  };
  const controls = {
    target: { x: 0, y: 26, z: 0, set(x, y, z) { Object.assign(this, { x, y, z }); } },
    enabled: true, enableDamping: true, update() {},
  };
  const ui = { show() {}, hide() {}, setView() {}, setZoneName() {}, setCrosshair() {} };
  const avatar = { position: { set() {} }, rotation: {} };
  const controller = createAvatarController({
    camera, controls, canvas, nav: { ...nav }, ui, avatar,
    setAvatarPose() {},
    getShipTransform: () => ({ position: { x: 0, y: 0, z: 0 }, quaternion: { x: 0, y: 0, z: 0, w: 1 } }),
    onEnter() {}, onExit() {}, onPick() {}, pickAtCenter,
  });
  return { controller, camera, controls };
}
const key = (type, k) => keyListeners[type]({ key: k, target: { tagName: 'BODY' }, preventDefault() {} });

// 1) Spawn padrão aberto (boreste) + câmera sem oclusão
{
  const { controller, camera } = makeController();
  ok(nav.NAV_SPAWNS[0].id === 'spawn-mid-starboard', 'spawn padrão é o de boreste (corredor aberto)');
  controller.enter();
  const s = controller.getState();
  ok(s.x === -15 && s.z === 10, 'avatar nasce em (-15, 10)');
  ok(near(camera.position.x, -19.2) && near(camera.position.z, 10.55),
    `câmera 3ª pessoa atrás do avatar (${camera.position.x.toFixed(2)}, ${camera.position.z.toFixed(2)})`);
  const clear = [0.3, 0.55, 0.8, 1].every((t) =>
    nav.isWalkable(s.x + (camera.position.x - s.x) * t, s.z + (camera.position.z - s.z) * t, 0.1));
  ok(clear, 'segmento avatar→câmera livre de footprint de equipamento');
  controller.dispose();
}
// 1b) Anti-oclusão: de costas para a parede das peneiras a câmera encurta
{
  const { controller, camera } = makeController();
  controller.enter({ x: -15, y: 20, z: -8.8, yaw: -Math.PI / 2, zoneId: 'aft-deck' });
  const dist = Math.hypot(camera.position.x + 15, camera.position.z + 8.8);
  ok(dist < 4.2 && dist >= 1.1, `câmera encurtou diante de obstáculo (${dist.toFixed(2)} m)`);
  ok(nav.isWalkable(camera.position.x, camera.position.z, 0.1), 'câmera fora do footprint das peneiras');
  ok(camera.position.y > 21.7, 'câmera sobe ao encurtar');
  controller.dispose();
}
// 3a) Toque curto de WASD vira passo perceptível; segurar anda de verdade
{
  const { controller } = makeController();
  controller.enter();
  const x0 = controller.getState().x;
  key('keydown', 'w');
  for (let i = 0; i < 3; i++) controller.update(1 / 60); // ~50 ms
  key('keyup', 'w');
  for (let i = 0; i < 60; i++) controller.update(1 / 60); // deslize desacelerando
  const tap = controller.getState().x - x0;
  ok(tap > 0.08, `toque de 50 ms desloca ${tap.toFixed(3)} m (> 0,08; antes ~0,013)`);
  key('keydown', 'w');
  for (let i = 0; i < 60; i++) controller.update(1 / 60); // 1 s segurado
  key('keyup', 'w');
  ok(controller.getState().x - x0 > 1.8, 'segurar W por 1 s anda > 1,8 m');
  ok(near(controller.getState().speed, 2.2, 0.15), 'velocidade de marcha ~2,2 m/s');
  // colisão: continua para leste até a parede do moonpool/derrick
  key('keydown', 'w');
  for (let i = 0; i < 60 * 8; i++) controller.update(1 / 60);
  key('keyup', 'w');
  const x = controller.getState().x;
  // Zona caminhável termina em x=-7 (antes da abertura do moonpool).
  ok(x <= -7.3 && x > -7.6, `bloqueado antes do moonpool (x=${x.toFixed(2)})`);
  controller.dispose();
}
// 4) Saída ampla e elevada
{
  const { controller, camera, controls } = makeController();
  controller.enter();
  controller.exit();
  const d = Math.hypot(camera.position.x - controls.target.x,
    camera.position.y - controls.target.y, camera.position.z - controls.target.z);
  ok(d >= 48, `Visão Geral sai a ${d.toFixed(1)} m do avatar (antes 8 m)`);
  ok((camera.position.y - controls.target.y) / d >= 0.34, 'elevação mínima de ~20° na saída');
  ok(camera.near === 0.5 && controls.enabled, 'near/controles restaurados na saída');
  controller.dispose();
}
// 2/5) Regressões estáticas de main.js/CSS (menu, mira, ficha, label)
{
  const main = readFileSync(join(root, 'js/main.js'), 'utf8');
  ok(main.includes('setSystemsCollapsed(true)') && main.includes('systemsCollapsed'),
    'entrar no avatar recolhe SISTEMAS e sair restaura o estado');
  ok(main.includes('isWalkable: isAvatarWalkable'), 'controller recebe nav.isWalkable (anti-oclusão)');
  ok(main.includes("infoPanel.classList.add('hidden')") && main.includes('app.selectedPart = null'),
    'entrar no avatar fecha a ficha inicial');
  ok(main.includes('pickAtPoint(point.clientX, point.clientY, 10)'),
    'tap/clique inspeciona pelo ponto tocado, não só pelo centro');
  const css = readFileSync(join(root, 'css/avatar.css'), 'utf8');
  ok(css.includes('100dvw') && css.includes('100dvh'), 'overlay usa viewport visual dvw/dvh');
  ok(css.includes('transform: translate(-50%, -50%)'), 'crosshair centrado por transform');
  ok(css.includes('max-width: min(340px, calc(100dvw - 24px))') &&
     css.includes('bottom: calc(148px + env(safe-area-inset-bottom, 0px))'),
    'label quebra sem cortar e hint fica acima da engrenagem em portrait');
}
// 6) Pick central: alcance a partir do avatar, hit inválido não bloqueia
{
  const metaFor = (id) => ({ name: `Peça ${id}` });
  const avatar = { x: -15, y: 21.3, z: 10 };
  // Plataforma a 8 m do avatar = 12,2 m da câmera em 3ª pessoa: o far
  // antigo de 10 m a partir da câmera cortava esse hit (issue #33).
  ok(pickRayFar(10, 4.2) > 12.2, 'far do raio cobre 10 m do avatar com câmera 4,2 m atrás');
  const hits = [
    { distance: 3, point: { x: -16, y: 21.3, z: 10 }, object: { userData: {} } },
    { distance: 12.2, point: { x: -7, y: 21.3, z: 10 },
      object: { userData: { partId: 'plataforma' } } },
  ];
  const hit = selectPickHit(hits, { maxDistance: 10, origin: avatar, metaFor });
  ok(hit?.partId === 'plataforma' && near(hit.distance, 8),
    'hit válido a 8 m do avatar (12,2 m da câmera) é selecionado');
  const far = selectPickHit(
    [{ distance: 15, point: { x: -3, y: 21.3, z: 10 },
       object: { userData: { partId: 'longe' } } }],
    { maxDistance: 10, origin: avatar, metaFor });
  ok(far === null, 'peça além de 10 m do avatar não inspeciona');
  const inst = selectPickHit(
    [{ distance: 5, instanceId: 2, point: { x: -11, y: 21.3, z: 10 },
       object: { userData: { instancePartIds: [null, null, 'tubo'] } } }],
    { maxDistance: 10, origin: avatar, metaFor });
  ok(inst?.partId === 'tubo', 'partId de InstancedMesh resolve no pick');
}
// 3b/5) UI: joystick, dica, tap com coordenadas, mira/rótulo, mouse
{
  const picks = [];
  const looks = [];
  const rootEl = new El('body');
  const ui = createAvatarUI(rootEl, {
    onLook: (dx, dy) => looks.push([dx, dy]),
    onPick: (point) => picks.push(point),
  });
  ui.show({ view: 'third', zoneName: 'Convés Principal' });
  const overlay = rootEl.children[0];
  ok(overlay.find('avatar-controls-hint').classList.contains('avatar-hint-visible'),
    'dica de controles visível em tela touch');
  const left = overlay.find('avatar-zone-left');
  fakeNow = 1000;
  left.dispatch('pointerdown', { pointerId: 1, pointerType: 'touch', clientX: 100, clientY: 800 });
  ok(overlay.find('avatar-joystick').classList.contains('avatar-joystick-active'),
    'joystick aparece ao tocar na metade esquerda');
  left.dispatch('pointermove', { pointerId: 1, pointerType: 'touch', clientX: 100, clientY: 756 });
  const v = ui.getMoveVector();
  ok(v.z > 0.5 && Math.abs(v.x) < 0.01, `joystick para cima = frente (z=${v.z.toFixed(2)})`);
  fakeNow = 1600;
  left.dispatch('pointerup', { pointerId: 1, pointerType: 'touch', clientX: 100, clientY: 756 });
  ok(ui.getMoveVector().z === 0 && picks.length === 0,
    'arrastar e soltar o joystick não inspeciona');
  // Tap curto na metade esquerda inspeciona o ponto tocado.
  fakeNow = 2000;
  left.dispatch('pointerdown', { pointerId: 3, pointerType: 'touch', clientX: 120, clientY: 500 });
  fakeNow = 2150;
  left.dispatch('pointerup', { pointerId: 3, pointerType: 'touch', clientX: 120, clientY: 500 });
  ok(picks.length === 1 && picks[0].clientX === 120 && picks[0].center === false,
    'tap na metade esquerda inspeciona pelo ponto tocado');
  const right = overlay.find('avatar-zone-right');
  fakeNow = 5000;
  right.dispatch('pointerdown', { pointerId: 2, pointerType: 'touch', clientX: 400, clientY: 585 });
  fakeNow = 5400; // tap de 400 ms (antes o limiar de 250 ms descartava)
  right.dispatch('pointerup', { pointerId: 2, pointerType: 'touch', clientX: 400, clientY: 585 });
  ok(picks.length === 2 && picks[1].clientX === 400 && picks[1].center === false,
    'tap de 400 ms numa peça inspeciona pelo ponto tocado');
  // Mira: tap inspeciona o centro; arrastar gira a câmera.
  const cross = overlay.find('avatar-crosshair');
  fakeNow = 6000;
  cross.dispatch('pointerdown', { pointerId: 4, pointerType: 'touch', clientX: 270, clientY: 585 });
  fakeNow = 6150;
  cross.dispatch('pointerup', { pointerId: 4, pointerType: 'touch', clientX: 270, clientY: 585 });
  ok(picks.length === 3 && picks[2].center === true, 'tap na mira inspeciona o centro');
  fakeNow = 7000;
  cross.dispatch('pointerdown', { pointerId: 5, pointerType: 'touch', clientX: 270, clientY: 585 });
  cross.dispatch('pointermove', { pointerId: 5, pointerType: 'touch', clientX: 330, clientY: 585 });
  cross.dispatch('pointerup', { pointerId: 5, pointerType: 'touch', clientX: 330, clientY: 585 });
  ok(looks.length === 1 && looks[0][0] === 60 && picks.length === 3,
    'arrastar a partir da mira gira a câmera sem inspecionar');
  ui.setCrosshair({ active: true, label: 'Boom do queimador — boreste' });
  const label = overlay.find('avatar-crosshair-label');
  fakeNow = 8000;
  label.dispatch('pointerdown', { pointerId: 6, pointerType: 'touch', clientX: 270, clientY: 620 });
  fakeNow = 8150;
  label.dispatch('pointerup', { pointerId: 6, pointerType: 'touch', clientX: 270, clientY: 620 });
  ok(picks.length === 4 && picks[3].center === true, 'tap no rótulo inspeciona o centro');
  // Mouse na metade esquerda: clique inspeciona, arrasto olha (não joystick).
  fakeNow = 9000;
  left.dispatch('pointerdown', { pointerId: 7, pointerType: 'mouse', button: 0, clientX: 150, clientY: 400 });
  fakeNow = 9150;
  left.dispatch('pointerup', { pointerId: 7, pointerType: 'mouse', button: 0, clientX: 150, clientY: 400 });
  ok(picks.length === 5 && picks[4].clientX === 150,
    'clique de mouse na metade esquerda inspeciona o cilindro clicado');
  fakeNow = 10000;
  left.dispatch('pointerdown', { pointerId: 8, pointerType: 'mouse', button: 0, clientX: 150, clientY: 400 });
  left.dispatch('pointermove', { pointerId: 8, pointerType: 'mouse', clientX: 230, clientY: 400 });
  left.dispatch('pointerup', { pointerId: 8, pointerType: 'mouse', button: 0, clientX: 230, clientY: 400 });
  ok(looks.length === 2 && looks[1][0] === 80 && ui.getMoveVector().x === 0,
    'arrasto de mouse na metade esquerda olha, sem virar joystick');
  ui.destroy();
}
// 7) Conectividade BFS, bordas, moonpool e sobreposições documentadas (issue #38)
{
  const HULL_SECTIONS = [
    [-114, 17.5], [-108, 20.4], [-92, 21], [-50, 21], [0, 21],
    [50, 21], [82, 20.6], [98, 18.5], [108, 13.5], [114, 4.5],
  ];
  const halfBeamAt = (x) => {
    if (x < HULL_SECTIONS[0][0] || x > HULL_SECTIONS[HULL_SECTIONS.length - 1][0]) return -Infinity;
    for (let i = 0; i < HULL_SECTIONS.length - 1; i++) {
      const [x0, z0] = HULL_SECTIONS[i];
      const [x1, z1] = HULL_SECTIONS[i + 1];
      if (x <= x1) return z0 + (z1 - z0) * ((x - x0) / (x1 - x0));
    }
    return HULL_SECTIONS[HULL_SECTIONS.length - 1][1];
  };
  const pairKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
  const obsOverlap = (a, b) => {
    const ac = 'r' in a;
    const bc = 'r' in b;
    if (ac && bc) return Math.hypot(a.x - b.x, a.z - b.z) < a.r + b.r;
    if (!ac && !bc) return a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ;
    const c = ac ? a : b;
    const box = ac ? b : a;
    const nx = Math.max(box.minX, Math.min(c.x, box.maxX));
    const nz = Math.max(box.minZ, Math.min(c.z, box.maxZ));
    return (c.x - nx) ** 2 + (c.z - nz) ** 2 < c.r ** 2;
  };

  // Spawns fora de obstáculos e em piso válido
  for (const sp of nav.NAV_SPAWNS) {
    ok(nav.isWalkable(sp.x, sp.z, 0.35), `spawn ${sp.id} caminhável em (${sp.x}, ${sp.z})`);
  }

  // Moonpool bloqueado no centro e nas bordas
  for (const [label, x, z] of [
    ['centro', 8, 0],
    ['borda oeste', -5.2, 0],
    ['borda leste', 21.2, 0],
    ['borda bombordo', 8, -6.5],
    ['borda boreste', 8, 6.5],
  ]) {
    ok(!nav.isWalkable(x, z, 0), `moonpool bloqueado (${label}: ${x}, ${z})`);
  }

  // 0 violações de borda do casco (AVATAR_GUARD = 0,9 m) + BFS em grade 0,5 m e 0,25 m
  const radius = 0.35;
  let borderViolations = 0;
  const runBfs = (step) => {
    const xs = [];
    const zs = [];
    for (let x = -114; x <= 114; x += step) xs.push(Number(x.toFixed(4)));
    for (let z = -21; z <= 21; z += step) zs.push(Number(z.toFixed(4)));
    const nx = xs.length;
    const nz = zs.length;
    const walk = new Uint8Array(nx * nz);
    const vis = new Uint8Array(nx * nz);
    let total = 0;
    for (let ix = 0; ix < nx; ix++) {
      for (let iz = 0; iz < nz; iz++) {
        if (nav.isWalkable(xs[ix], zs[iz], radius)) {
          walk[ix * nz + iz] = 1;
          total++;
          const safe = Math.min(halfBeamAt(xs[ix] - radius), halfBeamAt(xs[ix] + radius)) - 0.9;
          if (Math.abs(zs[iz]) + radius > safe + 1e-9) borderViolations++;
        }
      }
    }
    const sx = xs.findIndex((v) => Math.abs(v - (-15)) <= step / 2);
    const sz = zs.findIndex((v) => Math.abs(v - 10) <= step / 2);
    const reached = new Set();
    const q = [[sx, sz]];
    vis[sx * nz + sz] = 1;
    let head = 0;
    while (head < q.length) {
      const [cx, cz] = q[head++];
      reached.add(`${xs[cx]},${zs[cz]}`);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const tx = cx + dx;
        const tz = cz + dz;
        if (tx < 0 || tx >= nx || tz < 0 || tz >= nz) continue;
        const tid = tx * nz + tz;
        if (walk[tid] && !vis[tid]) {
          vis[tid] = 1;
          q.push([tx, tz]);
        }
      }
    }
    let comps = 1;
    for (let ix = 0; ix < nx; ix++) {
      for (let iz = 0; iz < nz; iz++) {
        const id = ix * nz + iz;
        if (!walk[id] || vis[id]) continue;
        comps++;
        const cq = [[ix, iz]];
        vis[id] = 1;
        let ch = 0;
        while (ch < cq.length) {
          const [cx, cz] = cq[ch++];
          for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const tx = cx + dx;
            const tz = cz + dz;
            if (tx < 0 || tx >= nx || tz < 0 || tz >= nz) continue;
            const tid = tx * nz + tz;
            if (walk[tid] && !vis[tid]) {
              vis[tid] = 1;
              cq.push([tx, tz]);
            }
          }
        }
      }
    }
    const cellArea = step * step;
    const hasPoint = (px, pz) => reached.has(`${px},${pz}`);
    return { totalArea: total * cellArea, spawnArea: q.length * cellArea, comps, hasPoint };
  };

  const bfs05 = runBfs(0.5);
  ok(borderViolations === 0, '0 violações de borda do casco (AVATAR_GUARD = 0,9 m)');
  ok(bfs05.spawnArea >= 2800, `BFS 0,5 m: spawn alcança ${bfs05.spawnArea.toFixed(1)} m² (>= 2800, ${((100 * bfs05.spawnArea) / bfs05.totalArea).toFixed(1)}%)`);
  ok(bfs05.hasPoint(-15, 10) && bfs05.hasPoint(-43, 0.5) && bfs05.hasPoint(-15, -10),
    'BFS 0,5 m: spawn conecta pontos-alvo centrais e de bombordo');
  ok(bfs05.hasPoint(-100, 0) && bfs05.hasPoint(-70, 5) && bfs05.hasPoint(30, 0),
    'BFS 0,5 m: spawn conecta popa (-100, 0 / -70, 5) e vante (30, 0)');

  // Em grade 0,25 m spawn conecta centro, popa e vante (issue #50).
  const bfs025 = runBfs(0.25);
  ok(bfs025.spawnArea >= 2800 && bfs025.hasPoint(-100, 0) && bfs025.hasPoint(-70, 5) && bfs025.hasPoint(30, 0),
    `BFS 0,25 m: spawn conecta centro, popa e vante (${bfs025.spawnArea.toFixed(1)} m², ${((100 * bfs025.spawnArea) / bfs025.totalArea).toFixed(1)}%)`);
  // Passagem limpa a boreste (2,30 m entre torre z=14,3 e pedestal do flare z=16,6; >=1,2 m) — issue #50.
  ok(nav.isWalkable(19, 15.45, 0.35) && nav.isWalkable(21, 15.45, 0.35) &&
     nav.isWalkable(21, 14.9, 0.35) && nav.isWalkable(21, 16.0, 0.35),
    'passagem limpa a boreste (2,30 m, >=1,2 m) entre torre e pedestal do flare boom está livre');
  // Corredor real de 2,30 m a bombordo entre subestrutura da torre e pedestal do flare boom.
  ok(nav.isWalkable(21, -15.45, 0.35),
    'passagem lateral real a bombordo (2,30 m) entre torre e pedestal do flare boom está livre');

  // Sobreposições: zero par não documentado e zero entrada obsoleta
  const documented = new Set(nav.NAV_DOCUMENTED_OVERLAPS.map((e) => pairKey(e.a, e.b)));
  const found = new Set();
  const undocumented = [];
  for (let i = 0; i < nav.NAV_OBSTACLES.length; i++) {
    for (let j = i + 1; j < nav.NAV_OBSTACLES.length; j++) {
      const a = nav.NAV_OBSTACLES[i];
      const b = nav.NAV_OBSTACLES[j];
      if (obsOverlap(a, b)) {
        const k = pairKey(a.id, b.id);
        found.add(k);
        if (!documented.has(k)) undocumented.push(k);
      }
    }
  }
  const stale = [...documented].filter((k) => !found.has(k));
  ok(undocumented.length === 0, `0 sobreposições não documentadas (${found.size} reais documentadas)`);
  ok(stale.length === 0, '0 entradas obsoletas em NAV_DOCUMENTED_OVERLAPS');
}
// 8) Câmera: snapshot/restore de camera.near e anti-oclusão densa (issue #38)
{
  const { controller, camera } = makeController();
  camera.near = 0.27;
  controller.enter();
  ok(near(camera.near, 0.12, 0.001), 'entrar no avatar reduz camera.near para 0,12');
  controller.exit();
  ok(near(camera.near, 0.27, 0.001), `sair restaura camera.near original (${camera.near})`);
  controller.dispose();

  const { controller: cFallback, camera: camFallback } = makeController();
  camFallback.near = Number.NaN;
  cFallback.enter();
  cFallback.exit();
  ok(camFallback.near === 0.5, 'camera.near inválido faz fallback seguro para 0,5');
  cFallback.dispose();

  // Obstáculo fino (0,3 m) entre avatar e câmera (ex.: flare-test-rail-cross em x=-52,15..-51,85)
  const { controller: cThin, camera: camThin } = makeController();
  cThin.enter({ x: -50.2, y: 20, z: 12.5, yaw: 0, zoneId: 'aft-deck' });
  ok(camThin.position.x > -51.85,
    `anti-oclusão densa bloqueia câmera antes do trilho fino x=-51,85 (x=${camThin.position.x.toFixed(2)})`);
  cThin.dispose();
}
// 9) Mecanismo de conectores verticais (NAV_CONNECTORS vazio sem rota fantasma)
{
  ok(Array.isArray(nav.NAV_CONNECTORS) && nav.NAV_CONNECTORS.length === 0,
    'NAV_CONNECTORS permanece vazio (sem rampa fantasma)');
  const fixture = [{
    id: 'test-ramp-drill-floor',
    kind: 'ramp',
    name: 'Rampa de teste',
    from: { x: -10, y: 20, z: 0, zoneId: 'aft-deck' },
    to: { x: 0, y: 29, z: 0, zoneId: 'drill-floor' },
    halfWidth: 1.5,
  }];
  const opts = { connectors: fixture };
  ok(nav.isWalkable(-5, 0, 0.35, { y: 24.5, ...opts }),
    'conector vertical libera passagem com y interpolado');
  ok(!nav.isWalkable(-5, 0, 0.35, { y: 20, ...opts }),
    'conector vertical respeita diferença de altura (maxDeltaY)');
  ok(!nav.isWalkable(-5, 1.4, 0.35, { y: 24.5, ...opts }),
    'conector vertical respeita meia-largura com raio do avatar');
  const zMid = nav.getZone({ x: -5, y: 24.5, z: 0 }, opts);
  ok(zMid?.connectorId === 'test-ramp-drill-floor' && near(zMid.y, 24.5, 0.01),
    'getZone retorna conector vertical e y interpolado');
  const start = nav.createNavState(-10, 0, 0, 20, opts);
  const moved = nav.resolveMove(start, 5, 0, 0.35, opts);
  ok(near(moved.x, -5, 0.01) && near(moved.y, 24.5, 0.25),
    `resolveMove interpola y ao subir rampa (y=${moved.y.toFixed(2)})`);
}
Object.defineProperty(performance, 'now', { value: realNow, configurable: true, writable: true });
console.log(`\nPASS — ${asserts} asserts (issues #31+#33+#38+#50)`);
