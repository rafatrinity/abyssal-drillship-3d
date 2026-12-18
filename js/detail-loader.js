// Gerenciador de zonas de detalhe sob demanda (issue #71).
//
// Uma zona só busca/constrói o módulo pesado quando a câmera entra no
// gatilho; ao sair, ela some, aguarda um grace period e só então libera
// pickables, callbacks e recursos próprios. O loader não importa THREE
// estaticamente: o main injeta a mesma instância da cena, o que também
// permite testar a máquina de estados em Node com objetos falsos.

const DEFAULTS = {
  maxLoaded: 3,
  graceMs: 20_000,
  retryCooldownMs: 10_000,
  throttleMs: 200,
};

function xyz(value, name) {
  const out = Array.isArray(value)
    ? { x: value[0], y: value[1], z: value[2] }
    : { x: value?.x, y: value?.y, z: value?.z };
  if (![out.x, out.y, out.z].every(Number.isFinite)) {
    throw new TypeError(`${name} precisa ter x/y/z finitos`);
  }
  return out;
}

function coordinate(value, axis, index) {
  return Array.isArray(value) ? value[index] : value?.[axis];
}

function distanceBetween(a, b) {
  const dx = coordinate(a, 'x', 0) - coordinate(b, 'x', 0);
  const dy = coordinate(a, 'y', 1) - coordinate(b, 'y', 1);
  const dz = coordinate(a, 'z', 2) - coordinate(b, 'z', 2);
  if (![dx, dy, dz].every(Number.isFinite)) {
    throw new TypeError('posições precisam ter x/y/z finitos');
  }
  return Math.hypot(dx, dy, dz);
}

/** Distância da câmera à superfície da esfera da zona (não ao centro). */
export function effectiveDistance(cameraPos, anchorWorld, radius) {
  if (!Number.isFinite(radius) || radius < 0) throw new TypeError('radius inválido');
  return Math.max(0, distanceBetween(cameraPos, anchorWorld) - radius);
}

/**
 * Fração da altura do viewport ocupada pelo diâmetro aparente da esfera.
 * `distance` é a distância ao centro da esfera.
 */
export function apparentFraction(radius, distance, fovDeg) {
  if (!Number.isFinite(radius) || radius < 0) throw new TypeError('radius inválido');
  if (!Number.isFinite(distance) || distance < 0) throw new TypeError('distance inválida');
  if (!Number.isFinite(fovDeg) || fovDeg <= 0 || fovDeg >= 180) {
    throw new TypeError('fovDeg inválido');
  }
  if (radius === 0) return 0;
  if (distance === 0) return Infinity;
  return radius / (distance * Math.tan((fovDeg * Math.PI) / 360));
}

export function shouldEnterZone(metrics, zone) {
  const byDistance = metrics.effectiveDistance <= zone.enterDist;
  const bySize = metrics.apparentFraction >= zone.enterFraction;
  if (!byDistance && !bySize) return false;
  // Fora do frustum, só pré-carrega bem perto (evita pop-in ao girar sem
  // baixar detalhe de uma zona distante que apenas ocupa tela por zoom
  // numa direção diferente).
  return metrics.inFrustum !== false ||
    metrics.effectiveDistance <= zone.enterDist / 2;
}

export function shouldStayInZone(metrics, zone) {
  return metrics.effectiveDistance <= zone.exitDist ||
    metrics.apparentFraction >= zone.exitFraction;
}

function versionQueryFromModule() {
  try {
    const version = new URL(import.meta.url).searchParams.get('v');
    return version ? `?v=${encodeURIComponent(version)}` : '';
  } catch {
    return '';
  }
}

export function createDetailLoader(options = {}) {
  const {
    parent,
    camera,
    renderer = null,
    THREE = null,
    registry = null,
    registerPart = null,
    unregisterPart = null,
    getAppState = () => ({}),
    applyVisualState = null,
    refreshCatalog = null,
    onZoneStateChange = null,
    logger = console,
  } = options;
  if (!parent || typeof parent.add !== 'function') {
    throw new TypeError('createDetailLoader: parent precisa aceitar add(group)');
  }
  if (!camera?.position) throw new TypeError('createDetailLoader: camera.position é obrigatório');

  const maxLoaded = options.maxLoaded ?? DEFAULTS.maxLoaded;
  const graceMs = options.graceMs ?? DEFAULTS.graceMs;
  const retryCooldownMs = options.retryCooldownMs ?? DEFAULTS.retryCooldownMs;
  const throttleMs = options.throttleMs ?? DEFAULTS.throttleMs;
  for (const [name, value] of Object.entries({ maxLoaded, graceMs, retryCooldownMs, throttleMs })) {
    if (!Number.isFinite(value) || value < 0 || (name === 'maxLoaded' && value < 1)) {
      throw new TypeError(`createDetailLoader: ${name} inválido`);
    }
  }

  const versionQuery = options.versionQuery ?? versionQueryFromModule();
  const zones = new Map();
  const zonesList = [];
  let disposed = false;
  let lastCheckAt = -Infinity;

  // Temporários reusados: a checagem periódica não aloca vetores/matrizes.
  const anchorLocal = THREE ? new THREE.Vector3() : null;
  const anchorWorld = THREE ? new THREE.Vector3() : null;
  const sphere = THREE ? new THREE.Sphere() : null;
  const frustum = THREE ? new THREE.Frustum() : null;
  const projection = THREE ? new THREE.Matrix4() : null;

  function notify(zone) {
    if (!onZoneStateChange) return;
    try {
      onZoneStateChange(zone.id, zone.state, snapshot(zone));
    } catch (error) {
      logger?.error?.(`[detail-loader] onZoneStateChange falhou (${zone.id})`, error);
    }
  }

  function snapshot(zone) {
    return {
      id: zone.id,
      state: zone.state,
      desiredInside: zone.desiredInside,
      lastUsedAt: zone.lastUsedAt,
      graceSince: zone.graceSince,
      retryAfter: zone.retryAfter,
      error: zone.error,
    };
  }

  function setState(zone, state) {
    if (zone.state === state) return;
    zone.state = state;
    notify(zone);
  }

  function safeCall(zone, label, fn) {
    if (!fn) return true;
    try {
      fn();
      return true;
    } catch (error) {
      logger?.error?.(`[detail-loader] ${label} falhou (${zone.id})`, error);
      return false;
    }
  }

  function callOnEnter(zone) {
    if (zone.entered) return true;
    zone.entered = true;
    return safeCall(zone, 'onEnter', () => zone.onEnter?.(zone.group));
  }

  function callOnExit(zone, { cleanup = false } = {}) {
    if (!zone.entered && !cleanup) return true;
    const wasEntered = zone.entered;
    zone.entered = false;
    if (!wasEntered && !cleanup) return true;
    return safeCall(zone, 'onExit', () => zone.onExit?.(zone.group));
  }

  function makeContext(zone, generation) {
    const cleanup = {
      generation,
      registered: [],
      animated: [],
      owned: new Set(),
      onDispose: [],
      moduleDispose: null,
      group: null,
    };
    const ctx = {
      THREE,
      parent,
      renderer,
      registry,
      versionQuery,
      appState: getAppState(),
      own(resource) {
        if (resource) cleanup.owned.add(resource);
        return resource;
      },
      registerPart(object, meta) {
        if (!registerPart) throw new Error('detail-loader sem registerPart injetado');
        const result = registerPart(object, meta);
        cleanup.registered.push({ object, meta });
        return result;
      },
      addAnimated(fn) {
        if (typeof fn !== 'function') throw new TypeError('addAnimated espera função');
        cleanup.animated.push(fn);
        if (registry?.animated) registry.animated.push(fn);
        return fn;
      },
      onDispose(fn) {
        if (typeof fn !== 'function') throw new TypeError('onDispose espera função');
        cleanup.onDispose.push(fn);
        return fn;
      },
    };
    return { ctx, cleanup };
  }

  function cleanupLoaded(zone, cleanup, { callExitCleanup = false } = {}) {
    if (!cleanup || cleanup.cleaned) return;
    cleanup.cleaned = true;

    if (callExitCleanup) callOnExit(zone, { cleanup: true });
    else callOnExit(zone);

    const group = cleanup.group || zone.group;
    if (group?.parent) group.parent.remove(group);
    else if (group && typeof parent.remove === 'function') parent.remove(group);
    if (group) group.visible = false;

    safeCall(zone, 'dispose do módulo', () => cleanup.moduleDispose?.());
    for (const fn of [...cleanup.onDispose].reverse()) {
      safeCall(zone, 'onDispose', fn);
    }
    if (unregisterPart) {
      for (const { object, meta } of [...cleanup.registered].reverse()) {
        safeCall(zone, 'unregisterPart', () => unregisterPart(object, meta?.id));
      }
    } else if (cleanup.registered.length) {
      logger?.error?.(`[detail-loader] zona ${zone.id} registrou peças sem unregisterPart injetado`);
    }
    if (registry?.animated && cleanup.animated.length) {
      const animated = new Set(cleanup.animated);
      registry.animated = registry.animated.filter((fn) => !animated.has(fn));
    }
    // Só recursos marcados com ctx.own() são descartados. Materiais M.* e
    // geometrias cachedGeo compartilhadas com o macro nunca entram aqui.
    for (const resource of [...cleanup.owned].reverse()) {
      safeCall(zone, 'dispose de recurso próprio', () => resource.dispose?.());
    }
    if (cleanup.registered.length) {
      safeCall(zone, 'refreshCatalog', () => refreshCatalog?.(zone.id));
    }
    if (zone.cleanup === cleanup) zone.cleanup = null;
    if (zone.group === group) zone.group = null;
  }

  function loadedCount() {
    let count = 0;
    for (const zone of zonesList) {
      if (zone.state === 'active' || zone.state === 'grace' || zone.state === 'loading') count++;
    }
    return count;
  }

  function oldestGrace(exceptZone = null) {
    let oldest = null;
    for (const zone of zonesList) {
      if (zone === exceptZone || zone.state !== 'grace') continue;
      if (!oldest ||
          (zone.graceSince ?? zone.lastUsedAt) < (oldest.graceSince ?? oldest.lastUsedAt)) {
        oldest = zone;
      }
    }
    return oldest;
  }

  function evictGraceForCapacity(exceptZone = null) {
    while (loadedCount() >= maxLoaded) {
      const candidate = oldestGrace(exceptZone);
      if (!candidate) return false;
      disposeZone(candidate, 'lru');
    }
    return true;
  }

  function enforceLru() {
    while (loadedCount() > maxLoaded) {
      const candidate = oldestGrace();
      if (!candidate) return; // zona ativa/carregando nunca é despejada
      disposeZone(candidate, 'lru');
    }
  }

  async function startLoad(zone, now) {
    if (!evictGraceForCapacity(zone)) return false;
    const generation = ++zone.generation;
    const { ctx, cleanup } = makeContext(zone, generation);
    zone.cleanup = cleanup;
    zone.error = null;
    zone.lastUsedAt = now;
    setState(zone, 'loading');

    let result;
    try {
      result = await zone.load(ctx);
    } catch (error) {
      if (zone.generation !== generation) {
        cleanupLoaded(zone, cleanup, { callExitCleanup: true });
        if (zone.state === 'disposing') setState(zone, 'idle');
        return true;
      }
      zone.error = error;
      zone.retryAfter = Math.max(now, zone.lastCheckAt) + retryCooldownMs;
      logger?.error?.(`[detail-loader] falha ao carregar zona ${zone.id}`, error);
      cleanupLoaded(zone, cleanup, { callExitCleanup: true });
      setState(zone, 'idle');
      return true;
    }

    const group = result?.group || result;
    cleanup.group = group || null;
    cleanup.moduleDispose = typeof result?.dispose === 'function' ? result.dispose : null;

    // Corrida central do loader: sair/dispor durante o import não pode
    // anexar o grupo nem disparar onEnter quando a Promise resolver.
    if (disposed || zone.generation !== generation || !zone.desiredInside) {
      cleanupLoaded(zone, cleanup, { callExitCleanup: true });
      if ((zone.generation === generation && zone.state === 'loading') ||
          zone.state === 'disposing') setState(zone, 'idle');
      return true;
    }
    if (!group || typeof group !== 'object') {
      const error = new Error(`zona ${zone.id} não retornou um grupo`);
      zone.error = error;
      zone.retryAfter = Math.max(now, zone.lastCheckAt) + retryCooldownMs;
      logger?.error?.(`[detail-loader] falha ao carregar zona ${zone.id}`, error);
      cleanupLoaded(zone, cleanup, { callExitCleanup: true });
      setState(zone, 'idle');
      return true;
    }

    zone.group = group;
    try {
      parent.add(group);
      group.visible = true;
      if (applyVisualState) applyVisualState(group, ctx.appState, zone.id);
      if (!callOnEnter(zone)) throw new Error(`onEnter falhou na zona ${zone.id}`);
    } catch (error) {
      zone.error = error;
      zone.retryAfter = Math.max(now, zone.lastCheckAt) + retryCooldownMs;
      logger?.error?.(`[detail-loader] falha ao ativar zona ${zone.id}`, error);
      cleanupLoaded(zone, cleanup, { callExitCleanup: true });
      setState(zone, 'idle');
      return true;
    }

    zone.lastUsedAt = Math.max(now, zone.lastCheckAt);
    zone.graceSince = null;
    setState(zone, 'active');
    if (cleanup.registered.length) {
      safeCall(zone, 'refreshCatalog', () => refreshCatalog?.(zone.id));
    }
    enforceLru();
    return true;
  }

  function disposeZone(zone, reason = 'dispose') {
    if (zone.state === 'idle' || zone.state === 'disposing') return false;
    const wasLoading = zone.state === 'loading';
    zone.desiredInside = false;
    zone.generation++;
    setState(zone, 'disposing');
    if (!wasLoading) cleanupLoaded(zone, zone.cleanup);
    // Se estava loading, a Promise ainda pode resolver: startLoad vê a
    // geração nova e limpa o resultado sem anexar. Até lá, o estado fica
    // disposing para não disparar uma segunda carga concorrente.
    if (!wasLoading) setState(zone, 'idle');
    zone.lastDisposeReason = reason;
    return true;
  }

  function metricsFor(zone) {
    let anchor = zone.anchor;
    let inFrustum = true;
    if (THREE && anchorLocal && anchorWorld) {
      anchorLocal.set(zone.anchor.x, zone.anchor.y, zone.anchor.z);
      parent.updateWorldMatrix?.(true, false);
      if (typeof parent.localToWorld === 'function') {
        anchorWorld.copy(anchorLocal);
        parent.localToWorld(anchorWorld);
        anchor = anchorWorld;
      } else {
        anchor = anchorLocal;
      }
      camera.updateMatrixWorld?.();
      if (camera.projectionMatrix && camera.matrixWorldInverse && frustum && projection && sphere) {
        projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
        frustum.setFromProjectionMatrix(projection);
        sphere.center.copy(anchor);
        sphere.radius = zone.radius;
        inFrustum = frustum.intersectsSphere(sphere);
      }
    } else if (typeof parent.localToWorld === 'function') {
      anchor = parent.localToWorld({ ...zone.anchor });
    }
    const centerDistance = distanceBetween(camera.position, anchor);
    const metrics = zone.metrics;
    metrics.centerDistance = centerDistance;
    metrics.effectiveDistance = Math.max(0, centerDistance - zone.radius);
    metrics.apparentFraction = apparentFraction(zone.radius, centerDistance, camera.fov || 46);
    metrics.inFrustum = inFrustum;
    return metrics;
  }

  function registerZone(config) {
    if (disposed) throw new Error('detail-loader já foi descartado');
    if (!config?.id || typeof config.id !== 'string') throw new TypeError('zona precisa de id');
    if (zones.has(config.id)) throw new Error(`zona duplicada: ${config.id}`);
    if (typeof config.load !== 'function') throw new TypeError(`zona ${config.id} sem load(ctx)`);
    const zone = {
      id: config.id,
      anchor: xyz(config.anchor, `âncora da zona ${config.id}`),
      radius: config.radius,
      enterDist: config.enterDist ?? 12,
      exitDist: config.exitDist ?? 25,
      enterFraction: config.enterFraction ?? 0.55,
      exitFraction: config.exitFraction ?? 0.38,
      load: config.load,
      onEnter: config.onEnter,
      onExit: config.onExit,
      state: 'idle',
      desiredInside: false,
      entered: false,
      group: null,
      cleanup: null,
      generation: 0,
      lastUsedAt: -Infinity,
      graceSince: null,
      retryAfter: -Infinity,
      lastCheckAt: -Infinity,
      error: null,
      lastDisposeReason: null,
      metrics: {
        centerDistance: Infinity,
        effectiveDistance: Infinity,
        apparentFraction: 0,
        inFrustum: true,
      },
    };
    if (!Number.isFinite(zone.radius) || zone.radius < 0) throw new TypeError(`zona ${zone.id}: radius inválido`);
    if (!(zone.enterDist >= 0) || !(zone.exitDist >= zone.enterDist)) {
      throw new TypeError(`zona ${zone.id}: exitDist precisa ser >= enterDist >= 0`);
    }
    if (!(zone.enterFraction >= 0) || !(zone.exitFraction >= 0) ||
        zone.exitFraction > zone.enterFraction) {
      throw new TypeError(`zona ${zone.id}: exitFraction precisa ser <= enterFraction`);
    }
    zones.set(zone.id, zone);
    zonesList.push(zone);
    return snapshot(zone);
  }

  function update(nowMs = performance.now()) {
    if (disposed || nowMs - lastCheckAt < throttleMs) return;
    lastCheckAt = nowMs;

    for (const zone of zonesList) {
      zone.lastCheckAt = nowMs;
      const metrics = metricsFor(zone);
      const desired = zone.desiredInside
        ? shouldStayInZone(metrics, zone)
        : shouldEnterZone(metrics, zone);
      zone.desiredInside = desired;

      if (zone.state === 'idle' && desired && nowMs >= zone.retryAfter) {
        // startLoad é assíncrono, mas muda o estado para loading de forma
        // síncrona antes do primeiro await do módulo da zona.
        void startLoad(zone, nowMs);
      } else if (zone.state === 'active' && desired) {
        zone.lastUsedAt = nowMs;
      } else if (zone.state === 'active' && !desired) {
        zone.graceSince = nowMs;
        if (zone.group) zone.group.visible = false;
        callOnExit(zone);
        setState(zone, 'grace');
      } else if (zone.state === 'grace' && desired) {
        zone.graceSince = null;
        zone.lastUsedAt = nowMs;
        if (zone.group) zone.group.visible = true;
        if (applyVisualState && zone.group) {
          safeCall(zone, 'applyVisualState', () =>
            applyVisualState(zone.group, getAppState(), zone.id));
        }
        callOnEnter(zone);
        setState(zone, 'active');
      } else if (zone.state === 'grace' && nowMs - zone.graceSince >= graceMs) {
        disposeZone(zone, 'grace-expired');
      } else if (zone.state === 'disposing' && !zone.cleanup?.cleaned && zone.cleanup) {
        // Loading cancelado ainda aguardando a Promise: nada a fazer até
        // ela resolver e limpar o resultado.
      }
    }
    enforceLru();
  }

  function disposeAll() {
    if (disposed) return;
    disposed = true;
    for (const zone of zonesList) disposeZone(zone, 'dispose-all');
  }

  return {
    registerZone,
    update,
    disposeAll,
    versionQuery,
    getZoneState(id) {
      const zone = zones.get(id);
      return zone ? snapshot(zone) : null;
    },
    getSnapshot() {
      return zonesList.map(snapshot);
    },
  };
}
