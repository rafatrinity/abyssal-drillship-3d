// Teste determinístico do detail-loader (issue #71), do unregisterPart
// simétrico e das texturas/ponte sob demanda (issues #72/#73).
import assert from 'node:assert';
import {
  createDetailLoader,
  effectiveDistance,
  apparentFraction,
  shouldEnterZone,
  shouldStayInZone,
} from '../js/detail-loader.js';
import { registry, registerPart, unregisterPart } from '../js/catalog.js';
import {
  makeScreenTexture,
  makeGaugeTexture,
  makeLabelTexture,
} from '../js/details/screen-textures.js';
import { buildBridgeScreens } from '../js/details/bridge-screens.js';
import { buildValveStation } from '../js/details/valve-station.js';
import { buildBridgeInterior } from '../js/details/bridge-interior.js';

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

function fakeMesh(name = 'mesh') {
  return {
    name,
    isMesh: true,
    visible: true,
    parent: null,
    userData: {},
    traverse(fn) { fn(this); },
  };
}
function fakeGroup(name = 'group', children = []) {
  const group = {
    name,
    visible: true,
    parent: null,
    children: [],
    userData: {},
    add(child) {
      child.parent = group;
      group.children.push(child);
      return group;
    },
    remove(child) {
      const i = group.children.indexOf(child);
      if (i >= 0) group.children.splice(i, 1);
      if (child.parent === group) child.parent = null;
      return group;
    },
    traverse(fn) {
      fn(group);
      for (const child of [...group.children]) child.traverse(fn);
    },
  };
  for (const child of children) group.add(child);
  return group;
}
function fakeParent() {
  return fakeGroup('ship');
}
function makeLoader(overrides = {}) {
  const parent = overrides.parent || fakeParent();
  const camera = overrides.camera || { position: { x: 0, y: 0, z: 0 }, fov: 46 };
  const localRegistry = overrides.registry || { animated: [] };
  const loader = createDetailLoader({
    parent,
    camera,
    registry: localRegistry,
    throttleMs: 0,
    graceMs: 100,
    retryCooldownMs: 100,
    logger: { error() {} },
    ...overrides,
    parent,
    camera,
    registry: localRegistry,
  });
  return { loader, parent, camera, registry: localRegistry };
}

// --- funções puras / histerese / frustum ---
assert.equal(effectiveDistance([30, 0, 0], [0, 0, 0], 21), 9);
assert.equal(effectiveDistance([10, 0, 0], [0, 0, 0], 21), 0);
assert.ok(Math.abs(apparentFraction(21, 100, 46) - 0.494) < 0.01);
assert.equal(apparentFraction(0, 100, 46), 0);
assert.equal(apparentFraction(21, 0, 46), Infinity);
const zoneCfg = { enterDist: 14, exitDist: 30, enterFraction: .55, exitFraction: .38 };
assert.equal(shouldEnterZone(
  { effectiveDistance: 40, apparentFraction: .6, inFrustum: true }, zoneCfg), true,
  'zoom forte entra por tamanho aparente');
assert.equal(shouldEnterZone(
  { effectiveDistance: 40, apparentFraction: .6, inFrustum: false }, zoneCfg), false,
  'fora do frustum e longe não pré-carrega');
assert.equal(shouldEnterZone(
  { effectiveDistance: 7, apparentFraction: .1, inFrustum: false }, zoneCfg), true,
  'bem perto pré-carrega mesmo fora do frustum');
assert.equal(shouldStayInZone(
  { effectiveDistance: 31, apparentFraction: .39 }, zoneCfg), true,
  'histerese por fração mantém a zona');
assert.equal(shouldStayInZone(
  { effectiveDistance: 31, apparentFraction: .37 }, zoneCfg), false);

// --- unregisterPart por objeto não apaga o macro com o mesmo partId ---
{
  registry.parts.clear();
  registry.pickables.length = 0;
  const macroMesh = fakeMesh('macro');
  const macro = fakeGroup('macro-group', [macroMesh]);
  const detailMesh = fakeMesh('detail');
  const detail = fakeGroup('detail-group', [detailMesh]);
  const meta = { id: 'bridge-consoles', system: 'dp', name: 'Consoles' };
  registerPart(macro, meta);
  registerPart(detail, meta);
  assert.equal(registry.pickables.length, 2);
  assert.equal(unregisterPart(detail, 'bridge-consoles'), true);
  assert.deepEqual(registry.pickables, [macroMesh], 'macro permanece pickable');
  assert.deepEqual(registry.parts.get('bridge-consoles').objects, [macro]);
  assert.equal(detailMesh.userData.partId, undefined);
  assert.equal(macroMesh.userData.partId, 'bridge-consoles');
}

// --- ciclo completo: entra, grace, reentra sem recarregar, expira e limpa ---
{
  registry.parts.clear();
  registry.pickables.length = 0;
  const macroMesh = fakeMesh('macro');
  const macro = fakeGroup('macro-group', [macroMesh]);
  registerPart(macro, { id: 'bridge-consoles', system: 'dp', name: 'Consoles' });

  const localRegistry = { animated: [] };
  const { loader, parent, camera } = makeLoader({
    registry: localRegistry,
    registerPart,
    unregisterPart,
  });
  let loads = 0, enters = 0, exits = 0, ownDisposed = 0, moduleDisposed = 0;
  loader.registerZone({
    id: 'bridge-screens',
    anchor: [0, 0, 0],
    radius: 21,
    enterDist: 14,
    exitDist: 30,
    enterFraction: .55,
    exitFraction: .38,
    onEnter: () => enters++,
    onExit: () => exits++,
    load(ctx) {
      loads++;
      const mesh = fakeMesh('detail-screen');
      const group = fakeGroup('detail', [mesh]);
      ctx.registerPart(group, { id: 'bridge-consoles', system: 'dp', name: 'Consoles' });
      ctx.addAnimated(() => {});
      ctx.own({ dispose: () => ownDisposed++ });
      return { group, dispose: () => moduleDisposed++ };
    },
  });

  camera.position.x = 30; // efetiva 9 m
  loader.update(0);
  await flush();
  assert.equal(loader.getZoneState('bridge-screens').state, 'active');
  assert.equal(parent.children.length, 1);
  assert.equal(enters, 1);
  assert.equal(registry.pickables.length, 2);
  assert.equal(localRegistry.animated.length, 1);

  camera.position.x = 200;
  loader.update(10);
  assert.equal(loader.getZoneState('bridge-screens').state, 'grace');
  assert.equal(parent.children[0].visible, false);
  assert.equal(exits, 1);
  assert.equal(ownDisposed, 0, 'grace não descarta');

  camera.position.x = 30;
  loader.update(50);
  assert.equal(loader.getZoneState('bridge-screens').state, 'active');
  assert.equal(loads, 1, 'reentrada no grace não recarrega');
  assert.equal(enters, 2);

  camera.position.x = 200;
  loader.update(60);
  loader.update(159);
  assert.equal(loader.getZoneState('bridge-screens').state, 'grace');
  loader.update(160);
  assert.equal(loader.getZoneState('bridge-screens').state, 'idle');
  assert.equal(parent.children.length, 0);
  assert.equal(ownDisposed, 1);
  assert.equal(moduleDisposed, 1);
  assert.equal(localRegistry.animated.length, 0);
  assert.deepEqual(registry.pickables, [macroMesh], 'dispose da zona preserva o macro');
  loader.disposeAll();
}

// --- sair durante loading: Promise tardia não anexa nem chama onEnter ---
{
  const { loader, parent, camera } = makeLoader();
  let resolveLoad;
  let enters = 0, exits = 0, ownDisposed = 0;
  loader.registerZone({
    id: 'slow',
    anchor: [0, 0, 0],
    radius: 10,
    enterDist: 5,
    exitDist: 10,
    enterFraction: 2,
    exitFraction: 1.5,
    onEnter: () => enters++,
    onExit: () => exits++,
    load(ctx) {
      ctx.own({ dispose: () => ownDisposed++ });
      return new Promise((resolve) => { resolveLoad = resolve; });
    },
  });
  camera.position.x = 12;
  loader.update(0);
  assert.equal(loader.getZoneState('slow').state, 'loading');
  camera.position.x = 100;
  loader.update(1);
  resolveLoad({ group: fakeGroup('late') });
  await flush();
  assert.equal(loader.getZoneState('slow').state, 'idle');
  assert.equal(parent.children.length, 0, 'grupo tardio não entra na cena');
  assert.equal(enters, 0);
  assert.equal(exits, 1, 'onExit de limpeza restaura macro hipotético');
  assert.equal(ownDisposed, 1);
  loader.disposeAll();
}

// --- erro parcial + cooldown + retry ---
{
  const { loader, camera } = makeLoader();
  let attempts = 0, ownDisposed = 0;
  loader.registerZone({
    id: 'flaky',
    anchor: [0, 0, 0],
    radius: 10,
    enterDist: 5,
    exitDist: 10,
    enterFraction: 2,
    exitFraction: 1.5,
    load(ctx) {
      attempts++;
      ctx.own({ dispose: () => ownDisposed++ });
      if (attempts === 1) throw new Error('import falhou');
      return { group: fakeGroup('ok') };
    },
  });
  camera.position.x = 12;
  loader.update(0);
  await flush();
  assert.equal(loader.getZoneState('flaky').state, 'idle');
  assert.equal(ownDisposed, 1, 'erro parcial limpa recursos próprios');
  loader.update(50);
  await flush();
  assert.equal(attempts, 1, 'cooldown impede retry imediato');
  loader.update(100);
  await flush();
  assert.equal(attempts, 2);
  assert.equal(loader.getZoneState('flaky').state, 'active');
  loader.disposeAll();
}

// --- LRU: ativa nunca é despejada; grace mais antiga sai p/ dar lugar ---
{
  const { loader, camera } = makeLoader({ maxLoaded: 2 });
  const loads = { a: 0, b: 0, c: 0 };
  const disposed = { a: 0, b: 0, c: 0 };
  const register = (id, enterDist, exitDist) => loader.registerZone({
    id,
    anchor: [0, 0, 0],
    radius: 10,
    enterDist,
    exitDist,
    enterFraction: 2,
    exitFraction: 1.5,
    load(ctx) {
      loads[id]++;
      ctx.own({ dispose: () => disposed[id]++ });
      return { group: fakeGroup(id) };
    },
  });
  register('a', 5, 8);
  register('b', 20, 30);
  register('c', 20, 30);
  camera.position.x = 12; // efetiva 2: todas querem entrar, teto=2
  loader.update(0);
  await flush();
  assert.equal(loader.getZoneState('a').state, 'active');
  assert.equal(loader.getZoneState('b').state, 'active');
  assert.equal(loader.getZoneState('c').state, 'idle', 'teto respeitado sem despejar ativa');
  assert.equal(loads.c, 0);

  camera.position.x = 25; // efetiva 15: a sai p/ grace, b/c continuam dentro
  loader.update(10);
  await flush();
  assert.equal(loader.getZoneState('a').state, 'idle', 'grace despejada por LRU');
  assert.equal(disposed.a, 1);
  assert.equal(loader.getZoneState('b').state, 'active');
  assert.equal(loader.getZoneState('c').state, 'active');
  loader.disposeAll();
}

// --- texturas procedurais + ponte com THREE/canvas falsos ---
function fakeContext() {
  const gradient = { addColorStop() {} };
  return new Proxy({}, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (prop === 'createLinearGradient' || prop === 'createConicGradient') return () => gradient;
      if (prop === 'measureText') return (value) => ({ width: String(value).length * 10 });
      return () => {};
    },
    set(target, prop, value) {
      target[prop] = value;
      return true;
    },
  });
}
function fakeCanvas(width, height) {
  return { width, height, getContext: () => fakeContext() };
}
class FakeTexture {
  constructor(canvas) {
    this.canvas = canvas;
    this.disposeCount = 0;
  }
  dispose() { this.disposeCount++; }
}
const FakeTHREEForTextures = {
  CanvasTexture: FakeTexture,
  SRGBColorSpace: 'srgb',
  LinearMipmapLinearFilter: 'linear-mipmap-linear',
  LinearFilter: 'linear',
};
for (const kind of ['dp', 'ecdis', 'radar', 'conning', 'cctv', 'alarm']) {
  const handle = makeScreenTexture(kind, {
    THREE: FakeTHREEForTextures,
    size: 512,
    anisotropy: 99,
    createCanvas: fakeCanvas,
  });
  assert.equal(handle.texture.colorSpace, 'srgb');
  assert.equal(handle.texture.anisotropy, 8, 'anisotropia limitada a 8');
  assert.equal(handle.redraw({}), true);
  handle.dispose();
  handle.dispose();
  assert.equal(handle.texture.disposeCount, 1, 'dispose idempotente');
  assert.equal(handle.redraw({}), false, 'redraw após dispose é no-op');
}
assert.equal(makeGaugeTexture({
  THREE: FakeTHREEForTextures, createCanvas: fakeCanvas, label: 'XV-1023',
}).texture.canvas.width, 256);
assert.equal(makeLabelTexture('XV-1023', {
  THREE: FakeTHREEForTextures, createCanvas: fakeCanvas,
}).texture.canvas.height, 128);

{
  globalThis.document = {
    createElement: () => fakeCanvas(0, 0),
  };
  class Vector3 {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    normalize() {
      const len = Math.hypot(this.x, this.y, this.z) || 1;
      this.x /= len; this.y /= len; this.z /= len;
      return this;
    }
    crossVectors(a, b) {
      this.x = a.y * b.z - a.z * b.y;
      this.y = a.z * b.x - a.x * b.z;
      this.z = a.x * b.y - a.y * b.x;
      return this;
    }
  }
  class Group {
    constructor() {
      this.children = [];
      this.visible = true;
      this.userData = {};
      this.position = { set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
      this.rotation = { x: 0, y: 0, z: 0 };
    }
    add(child) { child.parent = this; this.children.push(child); return this; }
    traverse(fn) {
      fn(this);
      for (const child of this.children) child.traverse?.(fn);
    }
  }
  class Mesh {
    constructor(geometry, material) {
      this.geometry = geometry;
      this.material = material;
      this.isMesh = true;
      this.visible = true;
      this.userData = {};
      this.position = { set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
      this.quaternion = { setFromRotationMatrix(matrix) { this.matrix = matrix; } };
    }
    traverse(fn) { fn(this); }
  }
  class PlaneGeometry {
    constructor(width, height) { this.width = width; this.height = height; }
    dispose() { this.disposed = true; }
  }
  class MeshBasicMaterial {
    constructor(options) { Object.assign(this, options); }
    dispose() { this.disposed = true; }
  }
  const THREE = {
    ...FakeTHREEForTextures,
    Vector3,
    Group,
    Mesh,
    PlaneGeometry,
    MeshBasicMaterial,
    Matrix4: class { makeBasis(x, y, z) { this.basis = [x, y, z]; return this; } },
  };
  const owned = [];
  let registered = null;
  const { group } = await buildBridgeScreens({
    THREE,
    renderer: { capabilities: { getMaxAnisotropy: () => 16 } },
    versionQuery: '',
    own: (resource) => { owned.push(resource); return resource; },
    registerPart: (object, meta) => { registered = { object, meta }; },
  });
  let meshes = 0;
  group.traverse((object) => { if (object.isMesh) meshes++; });
  assert.equal(meshes, 20, '18 telas frontais + 2 de asa');
  assert.equal(registered.meta.id, 'bridge-consoles');
  assert.equal(owned.length, 14, '6 texturas + 6 materiais + 2 geometrias próprias');
  const first = group.children[0];
  assert.equal(typeof first.raycast, 'function');
  assert.equal(first.raycast(), undefined, 'face detalhada não intercepta o clique');
  assert.equal(first.castShadow, false);
  delete globalThis.document;
}

// --- estação de válvulas (#74): duas instâncias parametrizadas + LRU ---
{
  globalThis.document = { createElement: () => fakeCanvas(0, 0) };
  class V3 { constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;} set(x,y,z){this.x=x;this.y=y;this.z=z;return this;} }
  class Geo { dispose(){ this.disposed = true; } }
  class Mat { constructor(o){ Object.assign(this,o); } dispose(){ this.disposed = true; } }
  class FakeMesh {
    constructor(geometry, material){ this.geometry=geometry; this.material=material; this.isMesh=true;
      this.visible=true; this.userData={}; this.position=new V3(); this.scale=new V3(1,1,1);
      this.rotation={x:0,y:0,z:0}; }
    traverse(fn){ fn(this); }
  }
  class FakeInstanced extends FakeMesh {
    constructor(geometry, material, count){ super(geometry, material); this.count=count;
      this.instanceMatrix={}; this.matrices=[]; }
    setMatrixAt(i,m){ this.matrices[i]=m; }
    computeBoundingBox(){} computeBoundingSphere(){}
  }
  class FakeGroup {
    constructor(){ this.children=[]; this.visible=true; this.userData={};
      this.position=new V3(); this.rotation={x:0,y:0,z:0}; }
    add(c){ c.parent=this; this.children.push(c); return this; }
    remove(c){ const i=this.children.indexOf(c); if(i>=0)this.children.splice(i,1); if(c.parent===this)c.parent=null; return this; }
    traverse(fn){ fn(this); for(const c of [...this.children]) c.traverse(fn); }
  }
  const ValveTHREE = { ...FakeTHREEForTextures, Group: FakeGroup, Mesh: FakeMesh,
    InstancedMesh: FakeInstanced, BoxGeometry: Geo, CylinderGeometry: Geo, PlaneGeometry: Geo,
    MeshStandardMaterial: Mat, MeshBasicMaterial: Mat, Vector3: V3,
    Euler: class { set(x,y,z){ this.x=x;this.y=y;this.z=z; } },
    Quaternion: class { setFromEuler(e){ this.euler=e; } },
    Matrix4: class { compose(p,q,s){ return {p,q,s}; } } };

  const build = async (params) => {
    const owned = []; let registered = null;
    const result = await buildValveStation({
      THREE: ValveTHREE, versionQuery: '', createCanvas: fakeCanvas,
      renderer: { capabilities: { getMaxAnisotropy: () => 8 } },
      own: (r) => { owned.push(r); return r; },
      registerPart: (object, meta) => { registered = { object, meta }; },
    }, params);
    return { ...result, owned, registered };
  };
  const firewaterMeta = {
    name: 'Estação de válvulas de firewater — bombordo x=48',
    brief: 'Estação de válvulas detalhada sob demanda sobre o hidrante de bombordo da rede principal de firewater.',
    detail: '<p><b>Classificação: HIPÓTESE DE PROJETO.</b> Posição e configuração esquemáticas; nenhuma pressão, vazão ou cobertura é alegada.</p>',
    material: 'Aço carbono revestido, válvula e conexão de bronze/inox',
    dimensions: 'Ramal DN 65–100 (hipótese de projeto)',
    standard: 'IMO MODU Code · SOLAS II-2 · NFPA 14 (referências)',
  };
  const a = await build(); // choke: 3 ramais, 0°
  const b = await build({ position: [40, 20, -16], rotationY: Math.PI / 2, branches: 2,
    tagBase: 'FW', serviceColor: 0x2060a0, partId: 'firewater-test', system: 'safety',
    stationName: 'FIREWATER', meta: firewaterMeta });
  assert.ok(a.stats.meshes <= 40, `draw calls da zona <= 40 (medido ${a.stats.meshes})`);
  assert.ok(a.stats.bolts >= 100, 'parafusos/porcas instanciados em massa');
  assert.equal(a.registered.meta.id, 'choke-esd');
  assert.equal(a.registered.meta.name, 'Choke manifold e válvula ESD');
  assert.equal(a.registered.meta.standard, 'API 6A · API 521 / API 537 · ABS Drilling Systems');
  assert.equal(b.registered.meta.id, 'firewater-test');
  assert.equal(b.registered.meta.name, firewaterMeta.name);
  assert.equal(b.registered.meta.brief, firewaterMeta.brief);
  assert.equal(b.registered.meta.detail, firewaterMeta.detail);
  assert.equal(b.registered.meta.material, firewaterMeta.material);
  assert.equal(b.registered.meta.dimensions, firewaterMeta.dimensions);
  assert.equal(b.registered.meta.standard, firewaterMeta.standard);
  assert.notEqual(b.registered.meta.name, a.registered.meta.name, 'firewater não registra nome do choke');
  assert.ok(!b.registered.meta.detail.includes('Choke'), 'firewater não herda detalhe do choke');
  assert.ok(b.stats.meshes < a.stats.meshes, 'menos ramais = menos malhas');
  const ownedB = new Set(b.owned);
  assert.ok(a.owned.every((r) => !ownedB.has(r)), 'recursos próprios disjuntos entre instâncias');
  for (const r of a.owned) r.dispose?.();
  assert.ok(b.owned.every((r) => !r.disposed), 'dispose de A não afeta B');

  // Duas zonas vivas juntas; com LRU forçado a 1, a zona em grace é
  // despejada e a ativa nunca é.
  registry.parts.clear(); registry.pickables.length = 0;
  const { loader, camera } = makeLoader({ maxLoaded: 1, graceMs: 100000,
    registerPart, unregisterPart });
  const zoneCfgFor = (id, anchor, params) => ({ id, anchor, radius: 4, enterDist: 8,
    exitDist: 18, enterFraction: .5, exitFraction: .32,
    load: (ctx) => buildValveStation({ ...ctx, THREE: ValveTHREE, createCanvas: fakeCanvas }, params) });
  loader.registerZone(zoneCfgFor('valve-a', [0, 0, 0], { position: [0, 0, 0] }));
  loader.registerZone(zoneCfgFor('valve-b', [200, 0, 0],
    { position: [200, 0, 0], branches: 2, partId: 'firewater-test', system: 'safety' }));
  camera.position = { x: 0, y: 0, z: 6 }; loader.update(1000); await flush(); await flush();
  assert.equal(loader.getZoneState('valve-a').state, 'active');
  camera.position = { x: 200, y: 0, z: 6 }; loader.update(2000); await flush(); await flush();
  assert.equal(loader.getZoneState('valve-b').state, 'active', 'segunda zona ativa');
  assert.equal(loader.getZoneState('valve-a').state, 'idle', 'LRU despejou a zona em grace');
  loader.disposeAll();
  delete globalThis.document;
}

// --- interior da ponte (#73): orçamento, metadados e dispose próprio ---
{
  globalThis.document = { createElement: () => fakeCanvas(0, 0) };
  class V3 { constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;} set(x,y,z){this.x=x;this.y=y;this.z=z;return this;} }
  class Geo { dispose(){ this.disposed = true; } }
  class Mat { constructor(o){ Object.assign(this,o); } dispose(){ this.disposed = true; } }
  class FakeMesh {
    constructor(geometry, material){ this.geometry=geometry; this.material=material; this.isMesh=true;
      this.visible=true; this.userData={}; this.position=new V3(); this.scale=new V3(1,1,1);
      this.rotation={x:0,y:0,z:0}; }
    traverse(fn){ fn(this); }
  }
  class FakeInstanced extends FakeMesh {
    constructor(geometry, material, count){ super(geometry, material); this.count=count;
      this.instanceMatrix={}; this.matrices=[]; }
    setMatrixAt(i,m){ this.matrices[i]=m; }
    computeBoundingBox(){} computeBoundingSphere(){}
  }
  class FakeGroup {
    constructor(){ this.children=[]; this.visible=true; this.userData={};
      this.position=new V3(); this.rotation={x:0,y:0,z:0}; }
    add(c){ c.parent=this; this.children.push(c); return this; }
    traverse(fn){ fn(this); for(const c of [...this.children]) c.traverse(fn); }
  }
  const InteriorTHREE = { ...FakeTHREEForTextures, Group: FakeGroup, Mesh: FakeMesh,
    InstancedMesh: FakeInstanced, BoxGeometry: Geo, CylinderGeometry: Geo,
    SphereGeometry: Geo, PlaneGeometry: Geo,
    MeshStandardMaterial: Mat, MeshBasicMaterial: Mat, Vector3: V3,
    Euler: class { set(x,y,z){ this.x=x;this.y=y;this.z=z; } },
    Quaternion: class { setFromEuler(e){ this.euler=e; } },
    Matrix4: class { compose(p,q,s){ return {p,q,s}; } } };
  const owned = []; let registered = null;
  const result = await buildBridgeInterior({
    THREE: InteriorTHREE, versionQuery: '', createCanvas: fakeCanvas,
    renderer: { capabilities: { getMaxAnisotropy: () => 8 } },
    own: (r) => { owned.push(r); return r; },
    registerPart: (object, meta) => { registered = { object, meta }; },
  });
  assert.ok(result.stats.meshes <= 32,
    `draw calls do interior <= 32 (medido ${result.stats.meshes})`);
  assert.equal(registered.meta.id, 'bridge-interior');
  assert.equal(registered.meta.system, 'dp');
  assert.ok(registered.meta.detail.includes('REFERÊNCIA TÍPICA'));
  assert.ok(owned.length >= 20, 'materiais/geometrias/texturas próprios registrados');
  for (const r of owned) r.dispose?.();
  assert.ok(owned.filter((r) => typeof r.dispose === 'function').every((r) => r.disposed || r.disposeCount > 0),
    'dispose cobre todos os recursos próprios descartáveis');
  delete globalThis.document;
}

console.log('test-detail-loader OK — puras, ciclo de vida, LRU, catálogo, texturas, ponte, válvulas e interior');
