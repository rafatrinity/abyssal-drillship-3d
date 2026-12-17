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
  { id: 'port-side', name: 'Convés Principal', y: DECK_Y, minX: -108, maxX: 60, minZ: -20.0, maxZ: -15.2 },
  { id: 'starboard-side', name: 'Convés Principal', y: DECK_Y, minX: -108, maxX: 60, minZ: 15.2, maxZ: 20.0 },
].map((zone) => Object.freeze(zone)));

// Obstáculos AABB/círculo: projeções dos footprints no plano XZ.
// O clearance do avatar é aplicado separadamente por isWalkable().
export const NAV_OBSTACLES = Object.freeze([
  // Derrick e abertura do moonpool: envelope estrutural no nível do convés.
  { id: 'derrick-moonpool', minX: -5.5, maxX: 21.5, minZ: -14.5, maxZ: 14.5 },

  // Racks e cargas: limites ajustados às dimensões das malhas, sem folgas
  // artificiais que fechem a passagem lateral.
  { id: 'riser-rack', minX: -72.0, maxX: -44.0, minZ: -14.5, maxZ: -5.5 },
  { id: 'pipe-rack', minX: -95.5, maxX: -80.5, minZ: 5.83, maxZ: 8.69 },
  { id: 'container-aft-1', minX: -98.1, maxX: -85.9, minZ: -13.45, maxZ: -10.55 },
  { id: 'container-aft-2', minX: -98.1, maxX: -85.9, minZ: -6.45, maxZ: -3.55 },
  { id: 'container-aft-3', minX: -86.1, maxX: -73.9, minZ: -14.45, maxZ: -11.55 },
  { id: 'container-aft-4', minX: -110.1, maxX: -97.9, minZ: 6.55, maxZ: 9.45 },
  { id: 'container-aft-5', minX: -98.1, maxX: -85.9, minZ: 11.55, maxZ: 14.45 },
  { id: 'container-mid-1', minX: -46.1, maxX: -33.9, minZ: 13.55, maxZ: 16.45 },
  { id: 'container-mid-2', minX: -46.1, maxX: -33.9, minZ: -17.45, maxZ: -14.55 },

  // Silos Ø6,2 m: raio geométrico 3,1 m (sem margem duplicada).
  { id: 'mud-silo-port-a', x: -24, z: -13, r: 3.1 },
  { id: 'mud-silo-port-b', x: -24, z: -7, r: 3.1 },
  { id: 'mud-silo-starboard', x: -24, z: 13, r: 3.1 },

  // Pedestais AHC e pedestais de ship.js: círculos, não caixas envolventes.
  { id: 'crane-ahc-aft-port', x: -38, z: -18.5, r: 2.9 },
  { id: 'crane-ahc-aft-starboard', x: -38, z: 18.5, r: 2.9 },
  { id: 'crane-ahc-forward-port', x: 38, z: -18.5, r: 2.9 },
  { id: 'crane-ahc-forward-starboard', x: 38, z: 18.5, r: 2.9 },
  { id: 'crane-ship-aft', x: -38, z: 17, r: 3.2 },
  { id: 'crane-ship-forward', x: 38, z: -17, r: 3.2 },

  // Pipe deck: três baias 34 × 3,6 m, centros x=44 e z=-13/-8,6/-4,2.
  { id: 'pipe-deck', minX: 27, maxX: 61, minZ: -14.8, maxZ: -2.4 },
  // Estoque de risers: quatro fileiras 30 × 2,8 m, centros x=-66.
  { id: 'riser-storage', minX: -81, maxX: -51, minZ: 6.6, maxZ: 19.6 },
  // Skid de cimento 12 × 7 m e skid FGR 15 × 8 m.
  { id: 'cement-unit', minX: -78, maxX: -66, minZ: -3.5, maxZ: 3.5 },
  { id: 'fgr-skid', minX: -59.5, maxX: -44.5, minZ: -6, maxZ: 2 },

  // Peneiras e auxiliares de lama: projeções das caixas/cilindros modelados.
  { id: 'shakers', minX: -26.2, maxX: -2.2, minZ: -18.2, maxZ: -10.8 },
  { id: 'mud-degasser', x: -30, z: -15, r: 2.1 },
  { id: 'mud-centrifuge', x: -36.5, z: -14, r: 2.3 },
  { id: 'mud-lab', minX: -46.5, maxX: -39.5, minZ: -15.7, maxZ: -11.3 },

  // Skid de bombas de líquidos do flare e tanque de dreno real.
  { id: 'liquid-pump-skid', minX: -52.5, maxX: -45.5, minZ: 6.9, maxZ: 11.1 },
  { id: 'flare-drain-tank', minX: -48.5, maxX: -39.5, minZ: 6.2, maxZ: 9.8 },
  // Tanques de água produzida (separator-outlets.js): cilindros reais, não
  // AABB envolvente — a caixa fechava a passagem entre o skid FGR (maxX
  // -44,5) e o cone, fragmentando popa × centro.
  { id: 'water-tank', x: -37, z: 3.5, r: 2.3 },
  { id: 'water-cone', x: -42.5, z: 3.5, r: 1.7 },

  // Secador/skip em enchimento e pátio de skips: limites das lajes e skids.
  { id: 'cuttings-dryer-skip', minX: -29.4, maxX: -23.0, minZ: -20.6, maxZ: -16.2 },
  { id: 'cuttings-skip-yard', minX: -64.25, maxX: -46.75, minZ: -20.75, maxZ: -16.85 },

  // Pedestais dos dois flare booms, caixas de 6 × 6 m centradas em x=24.
  { id: 'flare-boom-pedestal-port', minX: 21, maxX: 27, minZ: -22.6, maxZ: -16.6 },
  { id: 'flare-boom-pedestal-starboard', minX: 21, maxX: 27, minZ: 16.6, maxZ: 22.6 },

  // Ventilações: caixas 2,15 × 2,15 m centradas em (30, ±16,2).
  { id: 'vent-plenum-port', minX: 28.925, maxX: 31.075, minZ: -17.275, maxZ: -15.125 },
  { id: 'vent-plenum-starboard', minX: 28.925, maxX: 31.075, minZ: 15.125, maxZ: 17.275 },

  // Guinchos de amarração: cilindros de raio 1,7 m, centros extraídos da planta.
  { id: 'mooring-winch-aft-port', x: -95.88, z: -13.8, r: 1.7 },
  { id: 'mooring-winch-aft-starboard', x: -95.88, z: 13.8, r: 1.7 },
  { id: 'mooring-winch-mid-port', x: 56.4, z: -18.4, r: 1.7 },
  { id: 'mooring-winch-mid-starboard', x: 56.4, z: 18.4, r: 1.7 },
  { id: 'mooring-winch-aft-mid-port', x: -56.4, z: -18.4, r: 1.7 },
  { id: 'mooring-winch-aft-mid-starboard', x: -56.4, z: 18.4, r: 1.7 },

  // Pacote de well test (flare.js): footprints individuais dos equipamentos.
  // Separador horizontal Ø3,8 × 11 m e acessórios montados no próprio skid.
  { id: 'test-separator', minX: -32.5, maxX: -21.5, minZ: 13.1, maxZ: 16.9 },
  // Desareiador vertical e HX horizontal: corpos separados, sem envelope do grupo.
  { id: 'sand-trap-vessel', x: -16, z: 16.5, r: 1.5 },
  { id: 'sand-trap-hx', minX: -26.25, maxX: -18.75, minZ: 15.35, maxZ: 17.65 },
  // KO drum e selo líquido: vasos verticais cilíndricos individuais.
  { id: 'ko-drum', x: -41, z: 15.8, r: 1.85 },
  { id: 'liquid-seal', x: -47, z: 16.5, r: 1.35 },
  // Filtros duplex: dois corpos cilíndricos, mais a base metálica real do skid.
  { id: 'duplex-filter-port', x: -45, z: 8.15, r: 0.58 },
  { id: 'duplex-filter-starboard', x: -45, z: 9.85, r: 0.58 },
  { id: 'duplex-filter-base', minX: -47.25, maxX: -42.75, minZ: 7.3, maxZ: 10.7 },
  // Painel local de líquidos: gabinete 1,5 × 1,8 × 0,5 m em (-40,5; 10,5).
  { id: 'liquid-burner-panel', minX: -41.25, maxX: -39.75, minZ: 10.25, maxZ: 10.75 },

  // Equipamentos de emergência e acomodações.
  { id: 'emergency-generator', minX: 44.7, maxX: 55.3, minZ: 10.85, maxZ: 16.75 },
  { id: 'emergency-board', minX: 56, maxX: 58.4, minZ: 8.5, maxZ: 15.6 },
  { id: 'foam-skid', minX: 49, maxX: 54.75, minZ: 2.9, maxZ: 6.1 },
  { id: 'life-rafts-port', minX: -93, maxX: -83, minZ: -19.65, maxZ: -17.55 },
  { id: 'life-rafts-starboard', minX: -93, maxX: -83, minZ: 17.55, maxZ: 19.65 },
  { id: 'flare-choke', minX: -20, maxX: -10, minZ: 12.5, maxZ: 19.2 },
  // Painel de ignição/controle do flare (flare.js): caixa 3,4 × 1 m em (19, 15,5).
  { id: 'flare-control-panel', minX: 17.3, maxX: 20.7, minZ: 15.0, maxZ: 16.0 },
  // Guarda-corpo interno da área de teste (flare.js): trilho longitudinal
  // z=19,8 (x=-52..4) e transversal x=-52 (z=10,5..19,8). Sem ele a faixa
  // lateral z≤20 cruzava o trilho para fora da área cercada.
  { id: 'flare-test-rail-long', minX: -52, maxX: 4, minZ: 19.65, maxZ: 20.2 },
  { id: 'flare-test-rail-cross', minX: -52.15, maxX: -51.85, minZ: 10.5, maxZ: 19.8 },
  // Amarração de popa (ship.js): tambores Ø3,4 m em (-106, ±14) e caixas
  // 4,6 × 3,4 m centradas em (-101, ±14) — removidos na correção anterior.
  { id: 'mooring-stern-drum-port', x: -106, z: -14, r: 1.7 },
  { id: 'mooring-stern-drum-starboard', x: -106, z: 14, r: 1.7 },
  { id: 'mooring-stern-box-port', minX: -103.3, maxX: -98.7, minZ: -15.7, maxZ: -12.3 },
  { id: 'mooring-stern-box-starboard', minX: -103.3, maxX: -98.7, minZ: 12.3, maxZ: 15.7 },
  { id: 'accommodation', minX: 59.5, maxX: 96.5, minZ: -19.5, maxZ: 19.5 },
].map((obstacle) => Object.freeze(obstacle)));

export const NAV_CONNECTORS = Object.freeze([]);
export const NAV_SPAWNS = Object.freeze([
  // Spawns em piso livre, todos no mesmo componente caminhável central
  // (BFS grade 0,5 m, raio 0,35). O arranjo atual do convés fragmenta o
  // restante: popa extrema (x<-50) só liga ao centro por frestas de
  // ~0,1–0,2 m de folga de centro entre skid FGR/cone do tanque de água e
  // entre pátio de skips/contêiner de bombordo — inviáveis p/ diâmetro
  // 0,70 m — e o convés de vante só liga pela faixa de bombordo z≈-16,
  // separada do centro por secador/shakers e painel/pedestal do flare.
  // Abrir rotas reais exige mexer no layout 3D, fora desta issue.
  // Padrão (índice 0) a boreste: corredor aberto olhando para a torre/
  // moonpool. O spawn de bombordo fica a 0,8 m da parede escura das
  // peneiras (z=-10,8) e a câmera de 3ª pessoa nasce colada nela,
  // escondendo torso/cabeça do avatar (teste geral v5.7.0, issue #31).
  { id: 'spawn-mid-starboard', name: 'Convés Principal', x: -15, y: DECK_Y, z: 10, yaw: 0, zoneId: 'aft-deck' },
  { id: 'spawn-mid-port', name: 'Convés Principal', x: -15, y: DECK_Y, z: -10, yaw: 0, zoneId: 'aft-deck' },
  { id: 'spawn-aft-mid', name: 'Convés Principal', x: -43, y: DECK_Y, z: 0.5, yaw: 0, zoneId: 'aft-deck' },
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

  // O círculo precisa caber em ALGUMA zona que contenha o centro. Testar só
  // a primeira zona da sobreposição (central × faixa lateral) criava uma
  // faixa morta intransitável em z≈±15.65..16.15.
  const fitsZone = NAV_ZONES.some((zone) =>
    x - radius >= zone.minX && x + radius <= zone.maxX &&
    z - radius >= zone.minZ && z + radius <= zone.maxZ);
  if (!fitsZone) return false;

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
  if (!isWalkable(pos.x, pos.z, 0)) return null;
  return zoneAt(pos.x, pos.z);
}

export function getZoneName(pos) {
  return getZone(pos)?.name ?? null;
}

export function createNavState(x, z, yaw = 0) {
  const zone = getZone({ x, z });
  return { x, y: zone?.y ?? DECK_Y, z, yaw: Number.isFinite(yaw) ? yaw : 0, zoneId: zone?.id ?? null };
}

export function resolveMove(state, dx, dz, radius = 0.35) {
  if (!state || !Number.isFinite(state.x) || !Number.isFinite(state.z)) {
    return { x: 0, y: DECK_Y, z: 0, yaw: 0, zoneId: null, blockedX: true, blockedZ: true };
  }
  // Componente não finita não move (NaN) ou satura (Infinity); o módulo é
  // limitado a 300 m por chamada — acima do comprimento do navio, o destino
  // bloqueado é o mesmo e o número de subpassos fica finito.
  let blockedX = !Number.isFinite(dx);
  let blockedZ = !Number.isFinite(dz);
  const clamp = (v) => (Number.isNaN(v) ? 0 : Math.max(-300, Math.min(300, v)));
  dx = clamp(dx);
  dz = clamp(dz);
  const distance = Math.hypot(dx, dz);
  const steps = Math.max(1, Math.ceil(distance / 0.25));
  const stepX = dx / steps;
  const stepZ = dz / steps;
  let x = state.x;
  let z = state.z;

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
    yaw: Number.isFinite(state.yaw) ? state.yaw : 0,
    zoneId: zone?.id ?? null,
    blockedX, blockedZ,
  };
}
