// Navegação 2.5D do convés principal — coordenadas locais do navio (m).
// Módulo puro: sem Three.js, DOM, câmera ou estado global mutável.
const DECK_Y = 20;
const AVATAR_GUARD = 0.9; // margem adicional para guarda-corpo além do raio do avatar.

// Zonas retangulares em whitelist. A abertura do moonpool e a sua borda
// (x=-5.5..21.5, z=-6.9..6.9) não pertencem a nenhuma zona.
export const NAV_ZONES = Object.freeze([
  { id: 'aft-deck', name: 'Convés Principal', y: DECK_Y, minX: -108, maxX: -7, minZ: -16.0, maxZ: 16.0 },
  { id: 'forward-deck', name: 'Convés Principal', y: DECK_Y, minX: 23, maxX: 60, minZ: -16.0, maxZ: 16.0 },
  // Faixas laterais de circulação; terminam antes da superestrutura.
  { id: 'port-side', name: 'Convés Principal', y: DECK_Y, minX: -108, maxX: 60, minZ: -18.0, maxZ: -15.2 },
  { id: 'starboard-side', name: 'Convés Principal', y: DECK_Y, minX: -108, maxX: 60, minZ: 15.2, maxZ: 18.0 },
].map((zone) => Object.freeze(zone)));

// Obstáculos AABB/círculo: projeção conservadora no plano XZ.
// As margens incluem volume de equipamento e folga operacional, não só a malha.
export const NAV_OBSTACLES = Object.freeze([
  // Subestrutura do derrick (centro x=8; colunas ±11/±13.5) e borda do moonpool.
  { id: 'derrick-moonpool', minX: -5.5, maxX: 21.5, minZ: -14.5, maxZ: 14.5 },
  // Racks: berço de risers 28×9 m em (-58,-10); tubos armazenados em (-88,6..8.5).
  { id: 'riser-rack', minX: -73.5, maxX: -42.5, minZ: -15.5, maxZ: -4.5 },
  { id: 'pipe-rack', minX: -96.5, maxX: -79.5, minZ: 4.5, maxZ: 10.0 },
  // Contêineres 12.2×2.9 m: centros e alturas declarados em ship.js.
  { id: 'container-aft-1', minX: -98.1, maxX: -85.9, minZ: -13.45, maxZ: -10.55 },
  { id: 'container-aft-2', minX: -98.1, maxX: -85.9, minZ: -6.45, maxZ: -3.55 },
  { id: 'container-aft-3', minX: -86.1, maxX: -73.9, minZ: -14.45, maxZ: -11.55 },
  { id: 'container-aft-4', minX: -110.1, maxX: -97.9, minZ: 6.55, maxZ: 9.45 },
  { id: 'container-aft-5', minX: -98.1, maxX: -85.9, minZ: 11.55, maxZ: 14.45 },
  { id: 'container-mid-1', minX: -46.1, maxX: -33.9, minZ: 13.55, maxZ: 16.45 },
  { id: 'container-mid-2', minX: -46.1, maxX: -33.9, minZ: -17.45, maxZ: -14.55 },
  // Silos verticais de lama: cilindros Ø6.2 m em x=-24, z=-13/-7/13.
  { id: 'mud-silo-port-a', x: -24, z: -13, r: 3.5 },
  { id: 'mud-silo-port-b', x: -24, z: -7, r: 3.5 },
  { id: 'mud-silo-starboard', x: -24, z: 13, r: 3.5 },
  // Pedestais de guindaste: cilindros Ø5.2/6.4 m, centros (±38, ±17).
  { id: 'crane-pedestal-aft', x: -38, z: 17, r: 3.6 },
  { id: 'crane-pedestal-forward', x: 38, z: -17, r: 3.6 },
  // Bases e estruturas inferiores de guindaste, conservadoramente afastadas.
  { id: 'crane-base-aft', minX: -42, maxX: -34, minZ: 12.5, maxZ: 21 },
  { id: 'crane-base-forward', minX: 34, maxX: 42, minZ: -21, maxZ: -12.5 },
  // Área de teste/flare: painel, drenos, vasos e skid ocupam a faixa de boreste
  // junto ao centro; os obstáculos evitam atravessar os volumes de piso.
  { id: 'flare-test-equipment', minX: -54, maxX: -25, minZ: 10.5, maxZ: 19.2 },
  { id: 'flare-control-panel', minX: 17.0, maxX: 22.0, minZ: 14.5, maxZ: 17.0 },
  // Acomodações: grupo deslocado -10; bloco principal x=61..95, parede z=±18.
  // Não se cria corredor fictício entre x=80..90 e o costado.
  { id: 'accommodation', minX: 59.5, maxX: 96.5, minZ: -19.5, maxZ: 19.5 },
].map((obstacle) => Object.freeze(obstacle)));

export const NAV_CONNECTORS = Object.freeze([]);
export const NAV_SPAWNS = Object.freeze([
  { id: 'spawn-mid-port', name: 'Convés Principal', x: 30, y: DECK_Y, z: -10, yaw: 0, zoneId: 'forward-deck' },
  { id: 'spawn-mid-starboard', name: 'Convés Principal', x: 30, y: DECK_Y, z: 10, yaw: 0, zoneId: 'forward-deck' },
  { id: 'spawn-aft-port', name: 'Convés Principal', x: -78, y: DECK_Y, z: -2, yaw: 0, zoneId: 'aft-deck' },
].map((spawn) => Object.freeze(spawn)));

// Seções do convés extraídas de hullGeometry() em js/ship.js.
// Interpolação linear conservadora da meia-boca no nível do convés.
const HULL_SECTIONS = Object.freeze([
  [-114, 17.5], [-108, 20.4], [-92, 21], [-50, 21], [0, 21],
  [50, 21], [82, 20.6], [98, 18.5], [108, 13.5], [114, 4.5],
]);

function halfBeamAt(x) {
  if (x < HULL_SECTIONS[0][0] || x > HULL_SECTIONS[HULL_SECTIONS.length - 1][0]) return -Infinity;
  for (let i = 0; i < HULL_SECTIONS.length - 1; i++) {
    const [x0, z0] = HULL_SECTIONS[i];
    const [x1, z1] = HULL_SECTIONS[i + 1];
    if (x <= x1) return z0 + (z1 - z0) * ((x - x0) / (x1 - x0));
  }
  return HULL_SECTIONS[HULL_SECTIONS.length - 1][1];
}

function zoneAt(x, z) {
  return NAV_ZONES.find((zone) =>
    x >= zone.minX && x <= zone.maxX && z >= zone.minZ && z <= zone.maxZ
  ) ?? null;
}

function hitsObstacle(x, z, radius) {
  for (const obstacle of NAV_OBSTACLES) {
    if ('r' in obstacle) {
      const clearance = obstacle.r + radius;
      const dx = x - obstacle.x;
      const dz = z - obstacle.z;
      if (dx * dx + dz * dz < clearance * clearance) return true;
    } else {
      const nearestX = Math.max(obstacle.minX, Math.min(x, obstacle.maxX));
      const nearestZ = Math.max(obstacle.minZ, Math.min(z, obstacle.maxZ));
      const dx = x - nearestX;
      const dz = z - nearestZ;
      if ((radius === 0 && x >= obstacle.minX && x <= obstacle.maxX && z >= obstacle.minZ && z <= obstacle.maxZ) ||
          dx * dx + dz * dz < radius * radius) return true;
    }
  }
  return false;
}

export function isWalkable(x, z, radius = 0.35) {
  if (![x, z, radius].every(Number.isFinite) || radius < 0) return false;
  const zone = zoneAt(x, z);
  if (!zone) return false;

  // O círculo do avatar precisa caber no retângulo da zona.
  if (x - radius < zone.minX || x + radius > zone.maxX ||
      z - radius < zone.minZ || z + radius > zone.maxZ) return false;

  // Verifica a meia-boca em ambas as extremidades da circunferência,
  // além do raio + guarda-corpo, protegendo proa afunilada e popa.
  const edgeX0 = x - radius;
  const edgeX1 = x + radius;
  const safeBeam = Math.min(halfBeamAt(edgeX0), halfBeamAt(edgeX1)) - AVATAR_GUARD;
  if (Math.abs(z) + radius > safeBeam) return false;

  return !hitsObstacle(x, z, radius);
}

export function getZone(pos) {
  if (!pos || !Number.isFinite(pos.x) || !Number.isFinite(pos.z)) return null;
  const zone = zoneAt(pos.x, pos.z);
  return zone && isWalkable(pos.x, pos.z, 0) ? zone : null;
}

export function getZoneName(pos) {
  return getZone(pos)?.name ?? null;
}

export function createNavState(x, z, yaw = 0) {
  const zone = getZone({ x, z });
  return { x, y: zone?.y ?? DECK_Y, z, yaw, zoneId: zone?.id ?? null };
}

export function resolveMove(state, dx, dz, radius = 0.35) {
  const startX = state.x;
  const startZ = state.z;
  const distance = Math.max(Math.abs(dx), Math.abs(dz));
  const steps = Math.max(1, Math.ceil(distance / 0.25));
  const stepX = dx / steps;
  const stepZ = dz / steps;
  let x = startX;
  let z = startZ;
  let blockedX = false;
  let blockedZ = false;

  for (let i = 0; i < steps; i++) {
    const nextX = x + stepX;
    if (isWalkable(nextX, z, radius)) x = nextX;
    else blockedX = true;

    const nextZ = z + stepZ;
    if (isWalkable(x, nextZ, radius)) z = nextZ;
    else blockedZ = true;
  }

  const zone = getZone({ x, z });
  return {
    x, y: zone?.y ?? state.y ?? DECK_Y, z,
    yaw: state.yaw ?? 0,
    zoneId: zone?.id ?? null,
    blockedX, blockedZ,
  };
}
