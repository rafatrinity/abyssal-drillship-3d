// Navegação 2.5D do convés principal — coordenadas locais do navio (m).
// Módulo puro: sem Three.js, DOM, câmera ou estado global mutável.
const DECK_Y = 20;
const AVATAR_GUARD = 0.9; // margem adicional para guarda-corpo além do raio do avatar.
const DEFAULT_MAX_DELTA_Y = 1.6;

// Zonas retangulares em whitelist. A abertura do moonpool e a sua borda
// (x=-5.5..21.5, z=-6.9..6.9) não pertencem a nenhuma zona.
// As faixas laterais avançam até z=±13.9 (face externa da subestrutura da
// torre em z=±13.05..±14.3) para não fechar o corredor real de 2,30 m a
// bombordo entre a torre e o pedestal do flare boom (z=-16.6).
export const NAV_ZONES = Object.freeze([
  { id: 'aft-deck', name: 'Convés Principal', y: DECK_Y, minX: -108, maxX: -7, minZ: -16.0, maxZ: 16.0 },
  { id: 'forward-deck', name: 'Convés Principal', y: DECK_Y, minX: 23, maxX: 61, minZ: -16.0, maxZ: 16.0 },
  // Faixas laterais de circulação; terminam na face real da superestrutura (x=61).
  { id: 'port-side', name: 'Convés Principal', y: DECK_Y, minX: -108, maxX: 61, minZ: -20.0, maxZ: -13.9 },
  { id: 'starboard-side', name: 'Convés Principal', y: DECK_Y, minX: -108, maxX: 61, minZ: 13.9, maxZ: 20.0 },
].map((zone) => Object.freeze(zone)));

// Escotilhas de acesso ao convés (issue #80, v5.19.0): abertura 1,0 × 1,0 m
// com gola (coaming) de 0,15 m — tampa flush de 0,03 m foi recusada na
// revisão Gemini (estanqueidade/tropeço). Posições medidas: folga ≥1,6 m
// de qualquer footprint e ≥2,2 m da borda das rotas de fuga. Fonte única:
// ship.js desenha, NAV_OBSTACLES bloqueia o avatar, o teste valida.
export const DECK_HATCHES = Object.freeze([
  { id: 'deck-hatch-aft-port', x: -60, z: -13, label: 'VOID P' },
  { id: 'deck-hatch-aft-mid', x: -70, z: -6, label: 'VOID C' },
  { id: 'deck-hatch-mid', x: -34, z: 6, label: 'TQ LASTRO' },
  { id: 'deck-hatch-fwd', x: 34, z: 8, label: 'VOID S' },
  { id: 'deck-hatch-stern', x: -96, z: 2, label: 'PAIOL' },
  { id: 'deck-hatch-fwd-port', x: 52, z: -18.5, label: 'VOID P' },
].map((h) => Object.freeze(h)));

// Obstáculos AABB/círculo: projeções dos footprints reais das malhas no plano XZ.
// O clearance do avatar é aplicado separadamente por isWalkable().
export const NAV_OBSTACLES = Object.freeze([
  // Moonpool (ship.js): borda estrutural 27 × 13,8 m centrada em (8, 0).
  // Abertura interna 26 × 12,5 m (x=-5..21, z=-6,25..6,25) permanece bloqueada.
  { id: 'moonpool', minX: -5.5, maxX: 21.5, minZ: -6.9, maxZ: 6.9 },
  // Subestrutura da torre (ship.js): 8 pilares 1,6 × 1,6 m em z=±13,5 e
  // vigas horizontais a y=DECK_Y+1,2 m que fecham o perímetro no convés.
  // Dividida em membros reais (em vez de um único envelope z=±14,5) para
  // preservar a passagem lateral real a bombordo (2,30 m até o pedestal do flare).
  { id: 'derrick-substructure-port', minX: -5.0, maxX: 21.0, minZ: -14.3, maxZ: -13.05 },
  { id: 'derrick-substructure-starboard', minX: -5.0, maxX: 21.0, minZ: 13.05, maxZ: 14.3 },
  { id: 'derrick-substructure-aft-port', minX: -3.8, maxX: -2.2, minZ: -13.05, maxZ: -6.9 },
  { id: 'derrick-substructure-aft-starboard', minX: -3.8, maxX: -2.2, minZ: 6.9, maxZ: 13.05 },
  { id: 'derrick-substructure-fwd-port', minX: 18.2, maxX: 19.8, minZ: -13.05, maxZ: -6.9 },
  { id: 'derrick-substructure-fwd-starboard', minX: 18.2, maxX: 19.8, minZ: 6.9, maxZ: 13.05 },

  // Racks e cargas: limites ajustados às dimensões das malhas, sem folgas
  // artificiais que fechem a passagem lateral.
  { id: 'pipe-rack', minX: -95.5, maxX: -80.5, minZ: 5.83, maxZ: 8.69 },
  // Contêineres DNV 20 pés 6,06 × 2,44 m e cestas 6,0 × 2,4 m (issue #80,
  // v5.18.1): footprints reais, fora de guinchos/KO drum/rotas de fuga.
  { id: 'container-aft-1', minX: -93.53, maxX: -87.47, minZ: -12.72, maxZ: -10.28 },
  { id: 'container-aft-2', minX: -95.03, maxX: -88.97, minZ: -6.22, maxZ: -3.78 },
  { id: 'container-aft-3', minX: -83.03, maxX: -76.97, minZ: -14.22, maxZ: -11.78 },
  { id: 'container-aft-4', minX: -107.03, maxX: -100.97, minZ: 6.78, maxZ: 9.22 },
  { id: 'container-aft-5', minX: -93.53, maxX: -87.47, minZ: 10.28, maxZ: 12.72 },
  { id: 'container-mid-1', minX: -41.53, maxX: -35.47, minZ: 10.98, maxZ: 13.42 },
  { id: 'cargo-basket-1', minX: -103, maxX: -97, minZ: -9.7, maxZ: -7.3 },
  { id: 'cargo-basket-2', minX: -89, maxX: -83, minZ: -2.2, maxZ: 0.2 },

  // Silos Ø6,2 m: raio geométrico 3,1 m (sem margem duplicada).
  { id: 'mud-silo-port-a', x: -24, z: -13, r: 3.1 },
  { id: 'mud-silo-port-b', x: -24, z: -7, r: 3.1 },
  { id: 'mud-silo-starboard', x: -24, z: 13, r: 3.1 },

  // Pedestais dos 4 guindastes knuckle boom (issue #77, conjunto único em
  // deck-logistics.js): AHC de vante/boreste r=2,4, demais r=2,0.
  { id: 'crane-aft-port', x: -38, z: -17.2, r: 2.0 },
  { id: 'crane-aft-starboard', x: -38, z: 17.2, r: 2.0 },
  { id: 'crane-forward-port', x: 38, z: -17.2, r: 2.0 },
  { id: 'crane-ahc-forward-starboard', x: 38, z: 17.2, r: 2.4 },

  // Pipe deck: três baias 34 × 3,6 m, centros x=44 e z=-13/-8,6/-4,2.
  { id: 'pipe-deck', minX: 27, maxX: 61, minZ: -14.8, maxZ: -2.4 },
  // Estoque de risers (issue #79): pilha piramidal 4+3+2, juntas de 27,4 m
  // centradas em x=-66, footprint z=7,3..14,7 + berços até z=6,6..15,4.
  // Corredor lateral de fuga (z≈17,6) livre. Pernas do pórtico em z=5,5/16,5.
  { id: 'riser-storage', minX: -81, maxX: -51, minZ: 6.6, maxZ: 15.4 },
  { id: 'riser-gantry-leg-inboard', minX: -69, maxX: -63, minZ: 5.0, maxZ: 6.0 },
  { id: 'riser-gantry-leg-outboard', minX: -69, maxX: -63, minZ: 16.0, maxZ: 17.0 },
  // Skid de cimento 12 × 7 m e skid FGR 15 × 8 m.
  { id: 'cement-unit', minX: -78, maxX: -66, minZ: -3.5, maxZ: 3.5 },
  { id: 'fgr-skid', minX: -59.5, maxX: -44.5, minZ: -6, maxZ: 2 },

  // Peneiras e auxiliares de lama: projeções das caixas/cilindros modelados.
  { id: 'shakers', minX: -26.2, maxX: -2.2, minZ: -18.2, maxZ: -10.8 },
  { id: 'mud-degasser', x: -30, z: -15, r: 2.1 },
  { id: 'mud-centrifuge', x: -36.5, z: -14, r: 2.3 },
  { id: 'mud-lab', minX: -46.5, maxX: -39.5, minZ: -15.7, maxZ: -11.3 },

  // Skid de bombas de líquidos do flare (flare-liquids.js) e tanque de dreno (flare.js).
  { id: 'liquid-pump-skid', minX: -52.5, maxX: -45.5, minZ: 6.9, maxZ: 11.1 },
  { id: 'flare-drain-tank', minX: -48.5, maxX: -39.5, minZ: 6.6, maxZ: 10.2 },
  // Tanques de água produzida (separator-outlets.js): cilindros reais.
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
  // Roletes guia das linhas de meia-nau (issue #82, v5.18.1): fora
  // das rotas de fuga (muster x 61..72 z ±18,7; ramal ré z ±17,9).
  { id: 'mooring-guide-roller-fwd-starboard', x: 60, z: 19.7, r: 0.55 },
  { id: 'mooring-guide-roller-fwd-port', x: 60, z: -19.7, r: 0.55 },
  { id: 'mooring-guide-roller-aft-starboard', x: -68, z: 19.6, r: 0.55 },
  { id: 'mooring-guide-roller-aft-port', x: -68, z: -19.6, r: 0.55 },

  // Pacote de well test (flare.js): footprints individuais dos equipamentos.
  // Separador horizontal Ø3,8 × 11 m e acessórios montados no próprio skid.
  { id: 'test-separator', minX: -32.5, maxX: -21.5, minZ: 13.1, maxZ: 16.9 },
  // Desareiador vertical e HX horizontal: corpos separados, sem envelope do grupo.
  { id: 'sand-trap-vessel', x: -16, z: 16.5, r: 1.5 },
  { id: 'sand-trap-hx', minX: -26.25, maxX: -18.75, minZ: 15.35, maxZ: 17.65 },
  // KO drum e selo líquido: vasos verticais cilíndricos individuais.
  { id: 'ko-drum', x: -41, z: 15.8, r: 1.85 },
  { id: 'liquid-seal', x: -47, z: 16.5, r: 1.35 },
  // Base metálica dos filtros duplex (flare-liquids.js). Os dois cilindros
  // internos foram removidos por estarem 100% contidos nesta base (redundantes).
  { id: 'duplex-filter-base', minX: -47.25, maxX: -42.75, minZ: 7.3, maxZ: 10.7 },
  // Painel local de líquidos: gabinete 1,5 × 1,8 × 0,5 m em (-40,5; 10,5).
  { id: 'liquid-burner-panel', minX: -41.25, maxX: -39.75, minZ: 10.25, maxZ: 10.75 },

  // Equipamentos de emergência e acomodações.
  { id: 'emergency-generator', minX: 44.7, maxX: 55.3, minZ: 10.85, maxZ: 16.75 },
  { id: 'emergency-board', minX: 56, maxX: 58.4, minZ: 8.5, maxZ: 15.6 },
  { id: 'foam-skid', minX: 49, maxX: 54.75, minZ: 2.9, maxZ: 6.1 },
  { id: 'life-rafts-port', minX: -93, maxX: -83, minZ: -19.65, maxZ: -17.55 },
  { id: 'life-rafts-starboard', minX: -93, maxX: -83, minZ: 17.55, maxZ: 19.65 },
  // Estação de válvulas de firewater (issue #96): footprint bombordo x=48.
  { id: 'valve-station-firewater', minX: 45.4, maxX: 50.6, minZ: -19.7, maxZ: -15.7 },
  // Choke manifold (flare.js): skid 7,5 × 4,6 m em (-14, 16) + painel ESD
  // local 1,6 × 0,7 m em (-17,9, 17,6) — porção externa ao skid sem sobrepor.
  { id: 'flare-choke', minX: -17.75, maxX: -10.25, minZ: 13.7, maxZ: 18.3 },
  { id: 'flare-choke-esd-panel', minX: -18.7, maxX: -17.75, minZ: 17.25, maxZ: 17.95 },
  // Painel de ignição/controle do flare (flare.js): caixa 3,4 × 1 m em (17, 17.5) — issue #50.
  { id: 'flare-control-panel', minX: 15.3, maxX: 18.7, minZ: 17.0, maxZ: 18.0 },
  // Guarda-corpo interno da área de teste (flare.js): trilho longitudinal
  // z=19,8 (x=-52..4) e transversal x=-52 (z=10,5..19,8).
  { id: 'flare-test-rail-long', minX: -52, maxX: 4, minZ: 19.65, maxZ: 20.2 },
  { id: 'flare-test-rail-cross', minX: -52.15, maxX: -51.85, minZ: 10.5, maxZ: 19.8 },
  // Amarração de popa (ship.js): tambores Ø3,4 m em (-106, ±14) e caixas
  // 4,6 × 3,4 m centradas em (-101, ±14).
  { id: 'mooring-stern-drum-port', x: -106, z: -14, r: 1.7 },
  { id: 'mooring-stern-drum-starboard', x: -106, z: 14, r: 1.7 },
  { id: 'mooring-stern-box-port', minX: -103.3, maxX: -98.7, minZ: -15.7, maxZ: -12.3 },
  { id: 'mooring-stern-box-starboard', minX: -103.3, maxX: -98.7, minZ: 12.3, maxZ: 15.7 },
  // Acomodações (ship.js): accom.position.x = -10, prisma 34 × 36 m em x=88
  // => x=61..95, z=-18..18 (antes inflado para x=59,5..96,5, z=±19,5).
  { id: 'accommodation', minX: 61, maxX: 95, minZ: -18, maxZ: 18 },
  // Escotilhas com gola de 0,15 m (issue #80): footprint 1,1 × 1,1 m.
  ...DECK_HATCHES.map((h) => ({ id: h.id, minX: h.x - .55, maxX: h.x + .55, minZ: h.z - .55, maxZ: h.z + .55 })),
].map((obstacle) => Object.freeze(obstacle)));

// Rotas de fuga pintadas (issue #78) — fonte única consumida pela pintura
// amarela/LLL (realism.js) e pela linha verde (safety.js). Cada trecho foi
// medido contra NAV_OBSTACLES: a faixa inteira (width) está livre de
// footprints (scripts/test-escape-routes.mjs). Rota primária contínua
// ≥1,2 m: bombordo de ré → centro (z=-2) → transversal x=-8 (a ré do
// moonpool) → boreste interno de vante (z=15,45) → contorno interno do AHC
// → boreste externo → corredor do muster. Ramais de boreste de ré e da
// área de teste terminam em estrangulamentos declarados (ESCAPE_PINCHES),
// sem pintura sob equipamento. lllSide: lado da tira fotoluminescente
// (normal esquerda do sentido dos pontos × lllSide); faixa <2 m leva LLL
// em um só lado (ISO 15370, referência típica).
export const ESCAPE_ROUTES = Object.freeze([
  // Primária — bombordo de ré até o centro.
  { id: 'port-aft', width: 1.4, lllSide: 1, points: [[-101, -16.4], [-82, -16.4], [-80, -17.9], [-67, -17.9]] },
  { id: 'port-skip-inboard', width: 1.4, lllSide: 1, points: [[-67, -17.9], [-65, -15.9], [-47.5, -15.9]] },
  { id: 'port-center', width: 1.4, lllSide: 1, points: [[-47.5, -15.9], [-48, -10.5], [-30, -10.5], [-28, -2], [-8, -2]] },
  // Transversal livre a ré do moonpool (substitui as travessias antigas
  // x=-70/-30/+20/+60, que cruzavam estoque/separador/moonpool).
  { id: 'transversal-aft-moonpool', width: 1.4, lllSide: 1, points: [[-8, -10], [-8, 18.95]] },
  // Primária — boreste de vante por dentro do pedestal do flare/AHC.
  { id: 'starboard-forward-inboard', width: 1.4, lllSide: -1, points: [[-8, 15.45], [26, 15.45], [28, 13.8], [42, 13.8]] },
  { id: 'starboard-forward-out', width: 1.4, lllSide: -1, points: [[42, 13.8], [43, 16.9], [44, 17.6], [53.5, 17.6]] },
  { id: 'transversal-forward-starboard', width: 1.4, lllSide: 1, points: [[28.5, 13.8], [28.5, 2]] },
  // Corredores do muster de vante (fora da parede das acomodações).
  { id: 'muster-corridor-starboard', width: 1.2, lllSide: -1, points: [[61, 18.7], [72, 18.7]] },
  { id: 'muster-corridor-port', width: 1.2, lllSide: 1, points: [[61, -18.7], [72, -18.7]] },
  // Ramal boreste de ré (termina no estrangulamento do guindaste de ré).
  { id: 'starboard-aft', width: 1.4, lllSide: -1, points: [[-101, 16.4], [-82, 16.4], [-80, 17.9], [-61, 17.9]] },
  { id: 'starboard-winch-detour', width: 1.2, lllSide: -1, points: [[-61, 17.9], [-59.5, 16], [-53.5, 16], [-52.9, 17]] },
  { id: 'starboard-test-outboard', width: 1.4, lllSide: -1, points: [[-51.4, 17.9], [-49, 18.9], [-41.5, 18.9]] },
  // Ramal leste da área de teste, ligando na transversal x=-8.
  { id: 'starboard-test-east', width: 1.3, lllSide: -1, points: [[-35, 18.95], [-8, 18.95]] },
].map((route) => Object.freeze({ ...route, points: Object.freeze(route.points.map((p) => Object.freeze(p))) })));

// Estrangulamentos onde NÃO há vão livre ≥1,2 m no layout atual: a pintura
// interrompe com chevron em vez de passar sob equipamento. Resolver exige
// mover equipamento (fora da fatia da issue #78, que segue aberta).
export const ESCAPE_PINCHES = Object.freeze([
  { x: -38, z: 19.4, note: 'pedestal do guindaste de ré/boreste (r=2,0, borda z=19,2) × guarda-corpo da área de teste (z=19,65): vão de ~0,45 m' },
  { x: 56.4, z: 17.6, note: 'guincho de amarração de vante/boreste × quadro de emergência: sem vão ≥1,2 m entre x=53,5 e o corredor do muster (x=61)' },
  { x: 28, z: -16.6, note: 'entrada de bombordo de vante fechada por pedestal do flare, ventilação e pipe deck; muster de bombordo acessado pelo boat deck das acomodações' },
  { x: -52, z: 17.6, note: 'portão no guarda-corpo da área de teste (x=-52): interrupção de pintura de ~1,5 m no cruzamento do trilho' },
].map((pinch) => Object.freeze(pinch)));

// Setas direcionais sobre trechos livres, apontando à saída mais próxima
// ao longo da rede (angle: radianos no plano XZ, 0 = +x/vante).
export const ESCAPE_ARROWS = Object.freeze([
  { x: -90, z: -16.4, angle: Math.PI }, { x: -72, z: -17.9, angle: Math.PI },
  { x: -56, z: -15.9, angle: 0 }, { x: -18, z: -2, angle: 0 },
  { x: -8, z: 4, angle: Math.PI / 2 }, { x: -8, z: 12, angle: Math.PI / 2 },
  { x: 8, z: 15.45, angle: 0 }, { x: 36, z: 13.8, angle: 0 },
  { x: 49, z: 17.6, angle: 0 }, { x: 66, z: 18.7, angle: 0 },
  { x: -90, z: 16.4, angle: Math.PI }, { x: -70, z: 17.9, angle: Math.PI },
  { x: -20, z: 18.95, angle: 0 }, { x: 66, z: -18.7, angle: 0 },
].map((arrow) => Object.freeze(arrow)));

// Grade de tie-downs flush do convés de carga de popa (issue #80, v5.19.0):
// malha 3,0 × 2,44 m (módulo do contêiner DNV 20 pés — revisão Gemini
// recusou 6 × 4 m), filtrada contra footprints (folga 0,45 m), borda das
// rotas de fuga (folga 0,35 m além da faixa) e retângulos de laydown já
// demarcados (que têm tie-downs próprios). Função pura: ship.js instancia,
// scripts/test-deck-fittings.mjs valida as mesmas posições.
const LAYDOWN_RECTS = [
  [-90.5, -11.5], [-92, -5], [-80, -13], [-104, 8], [-90.5, 11.5], [-38.5, 12.2],
  [-100, -8.5], [-86, -1],
];
export function deckTieDownPoints() {
  const segDist = (x, z, a, b) => {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - (a[0] + t * dx), z - (a[1] + t * dz));
  };
  const obsClear = (x, z) => Math.min(...NAV_OBSTACLES.map((o) => 'r' in o
    ? Math.hypot(x - o.x, z - o.z) - o.r
    : Math.max(o.minX - x, x - o.maxX, o.minZ - z, z - o.maxZ,
        -Math.min(x - o.minX, o.maxX - x, z - o.minZ, o.maxZ - z))));
  const routeClear = (x, z) => Math.min(...ESCAPE_ROUTES.flatMap((r) =>
    r.points.slice(0, -1).map((pt, i) => segDist(x, z, pt, r.points[i + 1]) - r.width / 2)));
  const pts = [];
  for (let x = -106.5; x <= -61.5; x += 3.0) for (let z = -15.86; z <= 15.87; z += 2.44) {
    if (obsClear(x, z) < 0.45 || routeClear(x, z) < 0.35) continue;
    if (LAYDOWN_RECTS.some(([lx, lz]) => Math.abs(x - lx) < 3.9 && Math.abs(z - lz) < 2.1)) continue;
    pts.push([Math.round(x * 100) / 100, Math.round(z * 100) / 100]);
  }
  return pts;
}

// Sobreposições reais da geometria 3D em master (não são bugs de nav-zones).
// Mantidas com colisão integral para não abrir passagem através de equipamento.
export const NAV_DOCUMENTED_OVERLAPS = Object.freeze([
  ['derrick-substructure-port', 'shakers', 'malha das peneiras cruza viga/pilar de bombordo da torre'],
  ['derrick-substructure-aft-port', 'shakers', 'malha das peneiras cruza pilar traseiro de bombordo da torre'],
  ['pipe-rack', 'riser-storage', 'rack de tubos em ship.js intersecta berço do estoque de riser (deck-logistics.js)'],
  ['mud-silo-port-a', 'mud-silo-port-b', 'silos Ø6,2 m espaçados 6,0 m (ship.js) — interseção real de 0,2 m'],
  ['mud-silo-port-a', 'shakers', 'silo de lama de bombordo intersecta base das peneiras (mud.js)'],
  ['mud-silo-starboard', 'test-separator', 'silo de boreste intersecta separador de teste (flare.js)'],
  ['mud-silo-starboard', 'sand-trap-hx', 'silo de boreste intersecta trocador de calor do desareiador (flare.js)'],
  ['crane-aft-port', 'mud-centrifuge', 'pedestal do guindaste de ré/bombordo intersecta centrífuga (mud.js)'],
  ['crane-aft-starboard', 'ko-drum', 'pedestal do guindaste de ré/boreste sobrepõe KO drum (flare.js)'],
  ['riser-storage', 'liquid-pump-skid', 'estoque de risers e skid de bombas de líquidos intersectam'],
  ['riser-storage', 'flare-test-rail-cross', 'trilho transversal do flare cruza estoque de risers'],
  ['shakers', 'cuttings-dryer-skip', 'peneiras (mud.js) e laje do secador/skip (cuttings.js) sobrepostas'],
  ['mud-degasser', 'cuttings-dryer-skip', 'desgaseificador (mud.js) e laje do secador/skip (cuttings.js) sobrepostos'],
  ['liquid-pump-skid', 'flare-drain-tank', 'skid de bombas (flare-liquids.js) e tanque de dreno (flare.js) sobrepostos'],
  ['liquid-pump-skid', 'duplex-filter-base', 'skid de bombas e base dos filtros duplex (flare-liquids.js) sobrepostos'],
  ['liquid-pump-skid', 'flare-test-rail-cross', 'trilho transversal do flare cruza skid de bombas'],
  ['flare-drain-tank', 'duplex-filter-base', 'tanque de dreno e base dos filtros duplex sobrepostos'],
  ['cuttings-skip-yard', 'mooring-winch-aft-mid-port', 'guincho intermediário de bombordo dentro da laje de skips'],
  ['test-separator', 'sand-trap-hx', 'trocador de calor do desareiador intersecta separador de teste (flare.js)'],
  ['sand-trap-vessel', 'flare-choke', 'desareiador vertical (-16, 16,5) intersecta skid do choke (-14, 16)'],
  ['flare-test-rail-long', 'flare-test-rail-cross', 'canto unido dos dois trilhos do guarda-corpo da área de teste'],
].map(([a, b, reason]) => Object.freeze({ a, b, reason })));

// Conectores verticais (rampas/escadas).
// Schema: { id, kind: 'ramp'|'stairs', from: { x, y, z, zoneId }, to: { x, y, z, zoneId }, halfWidth, name? }
// Vazio intencionalmente: não há geometria de escada no convés principal
// conectando ao drill floor (y=29..30,4) ou à superestrutura/ponte (y=42,2).
export const NAV_CONNECTORS = Object.freeze([]);

export const NAV_SPAWNS = Object.freeze([
  // Padrão (índice 0) a boreste: corredor aberto olhando para a torre/moonpool.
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

function normalizeOptions(options) {
  if (typeof options === 'number') {
    return { y: Number.isFinite(options) ? options : null, connectors: NAV_CONNECTORS, maxDeltaY: DEFAULT_MAX_DELTA_Y };
  }
  return {
    y: Number.isFinite(options?.y) ? options.y : null,
    connectors: Array.isArray(options?.connectors) ? options.connectors : NAV_CONNECTORS,
    maxDeltaY: Number.isFinite(options?.maxDeltaY) && options.maxDeltaY > 0
      ? options.maxDeltaY : DEFAULT_MAX_DELTA_Y,
  };
}

function sampleConnector(connector, x, z, radius = 0) {
  if (!connector?.from || !connector?.to) return null;
  const ax = connector.from.x;
  const az = connector.from.z;
  const bx = connector.to.x;
  const bz = connector.to.z;
  const halfWidth = Number(connector.halfWidth) || 0;
  if (halfWidth <= radius) return null;
  const abx = bx - ax;
  const abz = bz - az;
  const len2 = abx * abx + abz * abz;
  if (len2 < 1e-8) return null;
  const t = ((x - ax) * abx + (z - az) * abz) / len2;
  if (t < 0 || t > 1) return null;
  const px = ax + abx * t;
  const pz = az + abz * t;
  const perpDist = Math.hypot(x - px, z - pz);
  if (perpDist + radius > halfWidth) return null;
  const y = connector.from.y + (connector.to.y - connector.from.y) * t;
  return { connector, t, y, perpDist, length: Math.sqrt(len2) };
}

function connectorAt(x, z, radius, connectors, y, maxDeltaY) {
  if (!connectors || connectors.length === 0) return null;
  let best = null;
  let bestDiff = Infinity;
  for (const connector of connectors) {
    const sample = sampleConnector(connector, x, z, radius);
    if (!sample) continue;
    if (y !== null) {
      const diff = Math.abs(sample.y - y);
      if (diff <= maxDeltaY && diff < bestDiff) {
        best = sample;
        bestDiff = diff;
      }
    } else if (best === null) {
      best = sample;
    }
  }
  return best;
}

function zoneAt(x, z, y = null, maxDeltaY = DEFAULT_MAX_DELTA_Y) {
  return NAV_ZONES.find((zone) =>
    x >= zone.minX && x <= zone.maxX && z >= zone.minZ && z <= zone.maxZ &&
    (y === null || Math.abs(zone.y - y) <= maxDeltaY)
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

function fitsHull(x, z, radius) {
  const safeBeam = Math.min(halfBeamAt(x - radius), halfBeamAt(x + radius)) - AVATAR_GUARD;
  return Math.abs(z) + radius <= safeBeam;
}

export function isWalkable(x, z, radius = 0.35, options = undefined) {
  if (![x, z, radius].every(Number.isFinite) || radius < 0) return false;
  if (!fitsHull(x, z, radius)) return false;

  const { y, connectors, maxDeltaY } = normalizeOptions(options);
  if (connectors.length > 0 && connectorAt(x, z, radius, connectors, y, maxDeltaY)) {
    return true;
  }

  if (y !== null && Math.abs(y - DECK_Y) > maxDeltaY) return false;

  // O círculo precisa caber em ALGUMA zona que contenha o centro.
  const fitsZone = NAV_ZONES.some((zone) =>
    x - radius >= zone.minX && x + radius <= zone.maxX &&
    z - radius >= zone.minZ && z + radius <= zone.maxZ &&
    (y === null || Math.abs(zone.y - y) <= maxDeltaY));
  if (!fitsZone) return false;

  return !hitsObstacle(x, z, radius);
}

export function getZone(pos, options = undefined) {
  if (!pos || !Number.isFinite(pos.x) || !Number.isFinite(pos.z)) return null;
  const opts = normalizeOptions(options);
  const y = Number.isFinite(pos.y) ? pos.y : opts.y;
  const conn = connectorAt(pos.x, pos.z, 0, opts.connectors, y, opts.maxDeltaY);
  if (conn) {
    return {
      id: conn.connector.id,
      name: conn.connector.name || (conn.connector.kind === 'stairs' ? 'Escada' : 'Rampa'),
      y: conn.y,
      kind: conn.connector.kind,
      connectorId: conn.connector.id,
      t: conn.t,
    };
  }
  if (!isWalkable(pos.x, pos.z, 0, { y, connectors: opts.connectors, maxDeltaY: opts.maxDeltaY })) return null;
  return zoneAt(pos.x, pos.z, y, opts.maxDeltaY);
}

export function getZoneName(pos, options = undefined) {
  return getZone(pos, options)?.name ?? null;
}

export function createNavState(x, z, yaw = 0, y = undefined, options = undefined) {
  const zone = getZone(Number.isFinite(y) ? { x, y, z } : { x, z }, options);
  return {
    x,
    y: zone?.y ?? (Number.isFinite(y) ? y : DECK_Y),
    z,
    yaw: Number.isFinite(yaw) ? yaw : 0,
    zoneId: zone?.id ?? null,
  };
}

export function resolveMove(state, dx, dz, radius = 0.35, options = undefined) {
  if (!state || !Number.isFinite(state.x) || !Number.isFinite(state.z)) {
    return { x: 0, y: DECK_Y, z: 0, yaw: 0, zoneId: null, blockedX: true, blockedZ: true };
  }
  const opts = normalizeOptions(options);
  let y = Number.isFinite(state.y) ? state.y : (opts.y ?? DECK_Y);
  // Componente não finita não move (NaN) ou satura (Infinity); módulo limitado a 300 m.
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
    const stepOpts = { y, connectors: opts.connectors, maxDeltaY: opts.maxDeltaY };
    const nextX = x + stepX;
    if (isWalkable(nextX, z, radius, stepOpts)) {
      x = nextX;
      const conn = connectorAt(x, z, radius, opts.connectors, y, opts.maxDeltaY);
      if (conn) y = conn.y;
      else if (zoneAt(x, z, y, opts.maxDeltaY)) y = DECK_Y;
    } else blockedX = true;

    const stepOptsZ = { y, connectors: opts.connectors, maxDeltaY: opts.maxDeltaY };
    const nextZ = z + stepZ;
    if (isWalkable(x, nextZ, radius, stepOptsZ)) {
      z = nextZ;
      const conn = connectorAt(x, z, radius, opts.connectors, y, opts.maxDeltaY);
      if (conn) y = conn.y;
      else if (zoneAt(x, z, y, opts.maxDeltaY)) y = DECK_Y;
    } else blockedZ = true;
  }

  const zone = getZone({ x, y, z }, { connectors: opts.connectors, maxDeltaY: opts.maxDeltaY });
  return {
    x, y: zone?.y ?? y, z,
    yaw: Number.isFinite(state.yaw) ? state.yaw : 0,
    zoneId: zone?.id ?? null,
    blockedX, blockedZ,
  };
}
