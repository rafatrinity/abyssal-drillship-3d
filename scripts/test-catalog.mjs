import assert from 'node:assert/strict';
import {
  registry,
  partMeta,
  registerCatalogEntry,
  registerPart,
  unregisterPart,
} from '../js/catalog.js';

function makeMesh(material = { name: 'mat' }) {
  return {
    isMesh: true,
    userData: {},
    material,
    traverse(fn) {
      fn(this);
    },
  };
}

function makeGroup(...children) {
  return {
    isMesh: false,
    userData: {},
    children,
    traverse(fn) {
      fn(this);
      for (const child of this.children) child.traverse(fn);
    },
  };
}

const createdIds = [];
function uniqueId(label) {
  const id = `test-catalog-${label}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  createdIds.push(id);
  return id;
}

function cleanup() {
  const idSet = new Set(createdIds);
  for (const id of idSet) registry.parts.delete(id);
  registry.pickables = registry.pickables.filter((m) => !idSet.has(m.userData?.partId));
}

try {
  // 1. Stub aparece em registry.parts sem objetos.
  {
    const id = uniqueId('stub');
    const stubMeta = {
      id,
      system: 'dp',
      name: 'Stub teste',
      brief: 'Resumo stub',
      detail: '<p>Detalhe stub</p>',
      material: 'Aço',
      dimensions: '1 m',
      standard: 'IMO',
    };
    const entry = registerCatalogEntry(stubMeta, { focusAnchor: [89.5, 44.5, 0] });
    assert.equal(registry.parts.has(id), true);
    assert.equal(entry.catalogOnly, true);
    assert.deepEqual(entry.objects, []);
    assert.deepEqual(entry.focusAnchor, [89.5, 44.5, 0]);
    assert.deepEqual(partMeta(id), stubMeta);
  }

  // 2. registerPart real sobre o stub atualiza meta, adiciona objeto e mantém catalogOnly/focusAnchor.
  {
    const id = uniqueId('promote');
    const stubMeta = { id, system: 'dp', name: 'Stub antigo', brief: 'Stub' };
    const realMeta = { id, system: 'dp', name: 'Peça real', brief: 'Real', detail: '<p>Real</p>' };
    registerCatalogEntry(stubMeta, { focusAnchor: [10, 20, 30] });

    const mesh = makeMesh();
    const group = makeGroup(mesh);
    registerPart(group, realMeta);

    const entry = registry.parts.get(id);
    assert.ok(entry);
    assert.equal(entry.catalogOnly, true);
    assert.deepEqual(entry.focusAnchor, [10, 20, 30]);
    assert.deepEqual(entry.meta, realMeta);
    assert.deepEqual(entry.objects, [group]);
    assert.equal(mesh.userData.partId, id);
    assert.equal(mesh.userData.system, 'dp');
    assert.ok(registry.pickables.includes(mesh));
  }

  // 3. unregisterPart do objeto mantém a entrada catalogOnly (sem objetos e sem malhas em pickables).
  {
    const id = uniqueId('survive');
    const stubMeta = { id, system: 'dp', name: 'Stub' };
    const realMeta = { id, system: 'dp', name: 'Real' };
    registerCatalogEntry(stubMeta, { focusAnchor: [1, 2, 3] });

    const mesh = makeMesh();
    const group = makeGroup(mesh);
    registerPart(group, realMeta);

    const changed = unregisterPart(group, id);
    assert.equal(changed, true);
    const entry = registry.parts.get(id);
    assert.ok(entry, 'entrada catalogOnly deve sobreviver ao unregisterPart');
    assert.equal(entry.catalogOnly, true);
    assert.deepEqual(entry.objects, []);
    assert.deepEqual(entry.meta, realMeta);
    assert.deepEqual(entry.focusAnchor, [1, 2, 3]);
    assert.equal(registry.pickables.includes(mesh), false);
    assert.equal(mesh.userData.partId, undefined);
  }

  // 4. Entrada comum sem stub é deletada no unregisterPart.
  {
    const id = uniqueId('regular');
    const meta = { id, system: 'drilling', name: 'Comum' };
    const mesh = makeMesh();
    const group = makeGroup(mesh);
    registerPart(group, meta);

    assert.equal(registry.parts.has(id), true);
    const changed = unregisterPart(group, id);
    assert.equal(changed, true);
    assert.equal(registry.parts.has(id), false, 'entrada comum deve ser deletada ao ficar sem objetos');
    assert.equal(registry.pickables.includes(mesh), false);
  }

  // 5. Stub duplicado não apaga objetos nem sobrescreve meta real (mas preenche focusAnchor se ausente).
  {
    const id = uniqueId('dup');
    const realMeta = { id, system: 'safety', name: 'Real existente' };
    const dupStubMeta = { id, system: 'dp', name: 'Stub duplicado' };
    const mesh = makeMesh();
    const group = makeGroup(mesh);
    registerPart(group, realMeta);

    const entryAfterDup = registerCatalogEntry(dupStubMeta, { focusAnchor: [4, 5, 6] });
    assert.equal(entryAfterDup, registry.parts.get(id));
    assert.deepEqual(entryAfterDup.objects, [group]);
    assert.deepEqual(entryAfterDup.meta, realMeta);
    assert.equal(entryAfterDup.catalogOnly, undefined);
    assert.deepEqual(entryAfterDup.focusAnchor, [4, 5, 6]);
    assert.ok(registry.pickables.includes(mesh));

    // Chamada subsequente não sobrescreve focusAnchor já definido.
    registerCatalogEntry(dupStubMeta, { focusAnchor: [7, 8, 9] });
    assert.deepEqual(registry.parts.get(id).focusAnchor, [4, 5, 6]);
  }

  // 6. Regressão REV-001: zona reusando partId macro não sobrescreve a meta
  // macro, e o unload do detalhe preserva objeto+meta macro.
  {
    const id = uniqueId('macro');
    const macroMeta = { id, system: 'dp', name: 'Consoles macro' };
    const detailMeta = { id, system: 'dp', name: 'Faces das telas' };
    const macroMesh = makeMesh(); const macroGroup = makeGroup(macroMesh);
    registerPart(macroGroup, macroMeta);
    const detailMesh = makeMesh(); const detailGroup = makeGroup(detailMesh);
    registerPart(detailGroup, detailMeta);
    assert.deepEqual(registry.parts.get(id).meta, macroMeta);
    assert.deepEqual(registry.parts.get(id).objects, [macroGroup, detailGroup]);
    unregisterPart(detailGroup, id);
    assert.deepEqual(registry.parts.get(id).meta, macroMeta);
    assert.deepEqual(registry.parts.get(id).objects, [macroGroup]);
  }

  console.log('test-catalog: 6/6 ok');
} finally {
  cleanup();
}
