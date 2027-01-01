// Catálogo de sistemas e peças do NS Abissal.
// Cada peça registrada aqui ganha: clique para inspecionar, descrição
// breve/detalhada, material, dimensões e destaque no modo raio-X.

export const SYSTEMS = {
  flare:      { name: 'Flare — queima de gases', sub: 'Teste de poço · queimadores laterais', color: 0xff7a1a, css: '#ff7a1a', status: 'detalhado' },
  drilling:   { name: 'Perfuração', sub: 'Drill floor, riser, tensionadores, BOP/LMRP, ROV', color: 0x00e5ff, css: '#00e5ff', status: 'detalhado' },
  dp:         { name: 'Posicionamento DP', sub: 'Propulsores azimutais + referências', color: 0xff2fd6, css: '#ff2fd6', status: 'detalhado' },
  mooring:    { name: 'Ancoragem auxiliar', sub: 'Guinchos, âncoras e amarras', color: 0xffe600, css: '#ffe600', status: 'detalhado' },
  power:      { name: 'Energia', sub: 'Geradores 11 kV, quadros, VFDs e cabos', color: 0x7CFC00, css: '#7cfc00', status: 'detalhado' },
  mud:        { name: 'Lama e processo', sub: 'Peneiras, tanques, bombas HP, standpipe', color: 0xb26bff, css: '#b26bff', status: 'detalhado' },
  safety:     { name: 'Segurança / ESD', sub: 'Firewater, detecção, ESD, abandono', color: 0xff3355, css: '#ff3355', status: 'detalhado' },
  // v5.0.3: casco/PSV/fundo do mar saíram de 'drilling' — estavam pintando
  // o navio inteiro de ciano opaco no raio-X da Perfuração (verificação
  // visual v5.0.3). Estrutura é contexto: fantasma nos outros sistemas.
  estrutura:  { name: 'Estrutura e entorno', sub: 'Casco, PSV de apoio, fundo do mar', color: 0x4a6b8a, css: '#6f93b5', status: 'detalhado' },
};

export const registry = globalThis[Symbol.for('ns-abissal.registry.v1')] ||= {
  parts: new Map(),      // id -> { meta, objects:[Object3D] }
  pickables: [],         // meshes clicáveis
  labels: [],            // sprites de rótulo
  flowPaths: [],         // { curve, system, speed }
  animated: [],          // fn(t, dt, state)
  deckLampMats: [],      // materiais emissivos dos floodlights (modo noite)
  deckLampPos: [],       // posições dos floodlights p/ PointLights no main
  navLampMats: [],       // materiais das luzes de navegação (brilho noturno)
  heliLampMats: [],      // materiais emissivos da iluminação do helideck (CAP 437)
  glowSprites: [],       // halos aditivos visíveis à noite (bloom barato)
  batchBounds: new Map(), // bounds capturados antes de consolidar meshes
};

export function registerCatalogEntry(meta, { focusAnchor } = {}) {
  const existing = registry.parts.get(meta.id);
  if (existing) {
    if (focusAnchor && !existing.focusAnchor) existing.focusAnchor = focusAnchor;
    return existing;
  }
  const entry = { meta, objects: [], catalogOnly: true, focusAnchor };
  registry.parts.set(meta.id, entry);
  return entry;
}

export function registerPart(object, meta) {
  const existing = registry.parts.get(meta.id);
  if (!existing) {
    registry.parts.set(meta.id, { meta, objects: [object] });
  } else {
    if (existing.catalogOnly) existing.meta = meta; // stub: meta real substitui; macro: preserva a primeira
    existing.objects.push(object);
  }
  object.traverse((o) => {
    if (o.isMesh && !o.userData.partId) {   // subgrupo já registrado mantém a própria peça
      o.userData.partId = meta.id;
      o.userData.system = meta.system;
      if (!o.userData.origMaterial) o.userData.origMaterial = o.material;
      registry.pickables.push(o);
    }
  });
  return object;
}

export function partMeta(id) {
  return registry.parts.get(id)?.meta;
}

/**
 * Remove somente o objeto informado (e as malhas dele) do catálogo.
 *
 * A remoção é por referência de objeto, nunca só pelo id: zonas de detalhe
 * podem reusar o partId de uma peça macro (ex.: telas detalhadas reusando
 * `bridge-consoles`), e descarregar a zona não pode apagar o macro nem o
 * batch que o representa. Se `id` for informado, só malhas desse id dentro
 * do objeto são removidas; subpeças com outro id permanecem registradas.
 */
export function unregisterPart(object, id) {
  if (!object || typeof object.traverse !== 'function') return false;
  const removedMeshes = new Set();
  const affectedIds = new Set();
  object.traverse((o) => {
    const partId = o.userData?.partId;
    if (!o.isMesh || !partId || (id && partId !== id)) return;
    removedMeshes.add(o);
    affectedIds.add(partId);
  });
  if (id) affectedIds.add(id);

  let changed = false;
  if (removedMeshes.size) {
    const before = registry.pickables.length;
    registry.pickables = registry.pickables.filter((mesh) => !removedMeshes.has(mesh));
    changed = registry.pickables.length !== before;
    for (const mesh of removedMeshes) {
      if (!id || mesh.userData.partId === id) {
        delete mesh.userData.partId;
        delete mesh.userData.system;
        delete mesh.userData.origMaterial;
      }
    }
  }
  for (const partId of affectedIds) {
    const entry = registry.parts.get(partId);
    if (!entry) continue;
    const before = entry.objects.length;
    entry.objects = entry.objects.filter((candidate) => candidate !== object);
    if (entry.objects.length !== before) changed = true;
    if (!entry.objects.length && !entry.catalogOnly) {
      registry.parts.delete(partId);
      changed = true;
    }
  }
  return changed;
}
