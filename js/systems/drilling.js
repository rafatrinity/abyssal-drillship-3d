import * as THREE from 'three';
import { M, box, cyl, sphere, pipeBetween, tubePath, flange, valve, lattice, label, person } from '../builders.js?v=5.24.0';
import { registerPart, registry } from '../catalog.js?v=5.24.0';
import { DECK_Y } from '../ship.js?v=5.24.0';
import { seabedHeight, sedimentTone, rockLayout, snowLayout, mulberry32, smoothstep01 }
  from '../seafloor-math.js?v=5.24.0';

// =====================================================================
// SISTEMA DE PERFURAÇÃO — drill floor, riser, tensionadores, BOP/LMRP,
// fundo do mar e ROV. Lâmina d'água comprimida para visualização
// (fundo a -175 m no modelo; operação real até ~3.600 m).
// =====================================================================
const Y = DECK_Y, DX = 8, FLOOR = Y + 10.4, SEABED = -175;

function meta(id, name, brief, detail, material, dimensions, standard = 'API 16A / 16Q / 4F · ABS Drilling Systems') {
  return { id, system: 'drilling', name, brief, detail, material, dimensions, standard };
}

export function buildDrilling(scene) {
  const g = new THREE.Group(); scene.add(g);
  const add = (obj, m) => { g.add(obj); if (m) registerPart(obj, m); return obj; };

  // cabos dos tensionadores atualizáveis (recoil do EDS) sem alocação por frame
  const tensionerCables = [];
  const _ca = new THREE.Vector3(), _cb = new THREE.Vector3(), _cd = new THREE.Vector3();
  const _up = new THREE.Vector3(0, 1, 0);
  function setCable(c, lift) {
    _ca.set(c.base[0], c.base[1], c.base[2]);
    _cb.set(c.top[0], c.top[1] + lift, c.top[2]);
    _cd.subVectors(_cb, _ca);
    c.mesh.position.copy(_ca).add(_cb).multiplyScalar(.5);
    c.mesh.scale.set(1, _cd.length(), 1);
    c.mesh.quaternion.setFromUnitVectors(_up, _cd.normalize());
  }

  // ---------- drill floor equipado ----------
  const floor = new THREE.Group();
  const rotary = cyl(1.9, 2.2, 1.1, M.steelDark, DX, FLOOR + .55, 0, 24); floor.add(rotary);
  floor.add(cyl(.55, .55, 1.6, M.steel, DX, FLOOR + 1.2, 0, 16));                 // kelly bushing
  // iron roughneck (braço que rosqueia tubos)
  const rough = new THREE.Group(); rough.userData.noBatchSubtree = true; rough.position.set(DX + 4.6, FLOOR, 3.4);
  rough.add(cyl(1.1, 1.3, 2.6, M.blue, 0, 1.3, 0, 16));
  rough.add(pipeBetween([0, 2.4, 0], [-3.4, 3.1, -2.2], .42, M.blue));
  rough.add(box(1.7, 1.5, 1.7, M.yellow, -3.9, 3.2, -2.6));
  floor.add(rough);
  registry.animated.push((t) => { rough.rotation.y = Math.sin(t * .3) * .35; });
  // pipe handler / catwalk
  floor.add(box(16, 1, 2.6, M.steelDark, DX - 15, FLOOR - 4.6, 7));
  const catPipe = cyl(.24, .24, 13, M.steel, DX - 15, FLOOR - 3.7, 7, 12); catPipe.rotation.z = Math.PI / 2; floor.add(catPipe);
  const pipeHandler = new THREE.Group();
  pipeHandler.position.set(DX - 8, FLOOR - 4, 7);
  // lattice local: [0,0,0]->[6.5,5.5,-4.5] equivale ao trecho original
  // [DX-8,FLOOR-4,7]->[DX-1.5,FLOOR+1.5,2.5]
  pipeHandler.add(lattice([0, 0, 0], [6.5, 5.5, -4.5], 1.6, 1.1, M.yellow, 5));
  pipeHandler.add(box(1.4, .8, 1.4, M.steelDark, 6.5, 5.5, -4.5));              // garra do handler
  pipeHandler.add(cyl(.5, .6, 1.6, M.blue, 0, .7, 0, 14));                       // pedestal giratório (base no topo do catwalk)
  floor.add(pipeHandler);
  registerPart(pipeHandler, meta('pipe-handler', 'Pipe handler / catwalk',
    'Braço que levanta tubos do catwalk e os entrega ao centro do drill floor.',
    '<p>O catwalk recebe os tubos do convés de tubos e o handler os eleva até a posição vertical sobre a mesa rotativa, reduzindo trabalho manual na zona de risco.</p><p><b>Classificação: REFERÊNCIA TÍPICA</b> de manuseio mecanizado de tubos.</p>',
    'Aço estrutural, atuadores hidráulicos', 'Lança ~9,6 m · catwalk 16 × 2,6 m'));
  // stands de tubo no fingerboard
  for (let i = 0; i < 9; i++) {
    const x = DX - 6.4 + (i % 3) * 1.1, z = -6.6 + Math.floor(i / 3) * 1.1;
    floor.add(cyl(.21, .21, 27, M.steelDark, x, FLOOR + 13.5, z, 10));
    floor.add(cyl(.26, .26, .8, M.orange, x, FLOOR + 27.2, z, 10));               // protetor de rosca
  }
  floor.add(box(4.6, .5, 4.6, M.steelDark, DX - 5.3, FLOOR + 24, -5.5));          // fingerboard
  // drawworks com tambor e cabo
  const dw = new THREE.Group(); dw.position.set(DX - 15, FLOOR, -6);
  dw.add(box(9, 4.6, 6.4, M.blue, 0, 2.3, 0));
  const drum = cyl(1.5, 1.5, 4.6, M.steelDark, 0, 3.4, 0, 20); drum.userData.noBatch = true; drum.rotation.x = Math.PI / 2; dw.add(drum);
  for (let i = 0; i < 7; i++) {
    const wrap = new THREE.Mesh(new THREE.TorusGeometry(1.52, .09, 6, 24), M.rubber);
    wrap.position.set(0, 3.4, -1.8 + i * .6); dw.add(wrap);
  }
  floor.add(dw);
  registry.animated.push((t, dt) => { drum.rotation.y += dt * .8; });
  floor.add(person(DX + 3.4, FLOOR, -3.6, -2.2, 0xd8ff3d));
  floor.add(person(DX - 3.8, FLOOR, 4.4, .8, 0xff6a00));
  // mesa rotativa detalhada: bucha mestra, slips e guarda do acionamento
  const rotaryAssembly = new THREE.Group();
  rotaryAssembly.position.set(DX, FLOOR, 0);
  // Segmentos/slips no perímetro da mesa (r=2,45): dentro do diverter
  // (r<=2,1) e do anel tensionador (r=2,9, y>=FLOOR+1,9) ficariam ocluídos.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const seg = box(.55, .5, .9, M.steel, Math.cos(a) * 2.45, .8, Math.sin(a) * 2.45);
    seg.rotation.y = -a; rotaryAssembly.add(seg);                                // segmentos da bucha
    // suporte radial: apoia o segmento (base y=.55) na guarda (topo y=.355)
    // e encosta no cone da mesa (r~2,08 em y=.45), sem vão vertical/radial
    const bracket = box(.75, .2, .5, M.steelDark, Math.cos(a) * 2.38, .45, Math.sin(a) * 2.38);
    bracket.rotation.y = -a; rotaryAssembly.add(bracket);
  }
  const slips = new THREE.Mesh(new THREE.TorusGeometry(2.45, .14, 8, 32), M.orange);
  slips.rotation.x = Math.PI / 2; slips.position.y = 1.15;
  slips.castShadow = true; slips.receiveShadow = true; rotaryAssembly.add(slips);
  rotaryAssembly.add(cyl(2.35, 2.5, .35, M.yellow, 0, .18, 0, 24));              // guarda perimetral
  floor.add(rotaryAssembly);
  registerPart(rotaryAssembly, meta('rotary-table', 'Mesa rotativa',
    'Mesa que gira a coluna de perfuração e sustenta os slips que seguram o tubo.',
    '<p>Com top drive, a mesa atua principalmente como suporte dos slips durante conexões; a bucha mestra segmentada acomoda o conjunto de cunhas que trava a coluna.</p><p><b>Classificação: REFERÊNCIA TÍPICA.</b></p>',
    'Aço fundido/forjado de alta resistência', 'Abertura ~1,5 m · Ø externo ~4,7 m'));
  // iron roughneck: mordentes e rolos do spinner na cabeça existente
  for (const sx of [-.45, .45]) rough.add(box(.5, 1.1, 1.5, M.steelDark, -3.9 + sx, 3.2, -2.6));
  for (const sz of [-.4, .4]) {
    const roller = cyl(.22, .22, .9, M.rubber, -3.9, 4.15, -2.6 + sz, 12);
    roller.rotation.z = Math.PI / 2; rough.add(roller);
  }
  registerPart(rough, meta('iron-roughneck', 'Iron roughneck',
    'Braço mecanizado que rosqueia e desrosqueia conexões com torque controlado.',
    '<p>Os mordentes travam a conexão enquanto o spinner gira o tubo; o torque final é aplicado hidraulicamente, longe das mãos da equipe.</p><p><b>Classificação: REFERÊNCIA TÍPICA.</b></p>',
    'Aço estrutural, mordentes de liga dura', 'Alcance ~4,5 m · torque típico até ~100 kN·m'));
  // fingerboard: dedos que separam os stands
  const fingerboard = new THREE.Group();
  for (let i = 0; i < 4; i++)
    fingerboard.add(box(.18, .35, 4.6, M.yellow, DX - 7.1 + i * 1.2, FLOOR + 24.425, -5.5));
  for (let i = 0; i < 4; i++)
    fingerboard.add(box(4.6, .35, .18, M.yellow, DX - 5.3, FLOOR + 24.425, -7.3 + i * 1.2));
  floor.add(fingerboard);
  registerPart(fingerboard, meta('fingerboard', 'Fingerboard',
    'Grade no alto da torre que organiza os stands de tubo encostados.',
    '<p>Os dedos separam os stands para o pipe handler/derrickman retirar um de cada vez sem emaranhar as colunas.</p><p><b>Classificação: REFERÊNCIA TÍPICA.</b></p>',
    'Aço estrutural pintado', 'Grade ~4,6 × 4,6 m a ~24 m do drill floor'));
  // cabine do sondador (driller's cabin) a vante-bombordo do drill floor,
  // fora da perna da torre (15,5,-7,5) e do roughneck (12,6,3,4)
  const cabin = new THREE.Group();
  // Centro recuado p/ corpo/teto dentro da laje da subestrutura (x<=20);
  // saia de 1,30 m apoia de FLOOR-1,30 (topo da laje) até o piso da cabine.
  cabin.position.set(DX + 10.2, FLOOR, -5.8);
  cabin.add(box(3.6, 1.3, 3.4, M.steelDark, 0, -.65, 0));                        // saia de apoio
  cabin.add(box(3.6, .12, 3.4, M.steelDark, 0, .06, 0));                         // piso
  // Paredes reais com aberturas (sem volume maciço): fundo (+x) e lateral -z
  // fechadas; frente (-x, p/ mesa) e lateral +z com faixa envidraçada.
  cabin.add(box(.12, 2.9, 3.4, M.white, 1.74, 1.45, 0));                         // parede de fundo
  cabin.add(box(3.6, 2.9, .12, M.white, 0, 1.45, -1.64));                        // parede lateral -z
  cabin.add(box(.12, 1.1, 3.4, M.white, -1.74, .55, 0));                         // peitoril frontal
  cabin.add(box(.12, .35, 3.4, M.white, -1.74, 2.725, 0));                       // verga frontal
  cabin.add(box(2.15, 1.1, .12, M.white, -.725, .55, 1.64));                     // peitoril lateral
  cabin.add(box(.55, 2.9, .12, M.white, 1.525, 1.45, 1.64));                     // trecho lateral pós-porta
  cabin.add(box(3.6, .35, .12, M.white, 0, 2.725, 1.64));                        // verga lateral
  cabin.add(box(.1, 1.45, .12, M.steelDark, .3, 1.825, 1.64));                   // montante vidro/porta
  const cabinGlass = new THREE.MeshPhysicalMaterial({ color: 0x9fd4e8, roughness: .08,
    metalness: .1, transparent: true, opacity: .38, depthWrite: false });
  const glassFront = box(.06, 1.45, 3.16, cabinGlass, -1.74, 1.825, 0);          // vidro p/ mesa
  const glassSide = box(2.05, 1.45, .06, cabinGlass, -.775, 1.825, 1.64);        // vidro lateral (termina antes da porta)
  glassFront.castShadow = glassSide.castShadow = false;
  cabin.add(glassFront, glassSide);
  cabin.add(box(3.6, .25, 3.4, M.steelDark, 0, 3.02, 0));                        // teto
  cabin.add(box(1.4, .38, .6, M.steelDark, -.92, .31, 0));                       // pedestal do console (piso y=.12 até base y=.50)
  cabin.add(box(1.6, .9, .7, M.steelDark, -.92, .95, 0));                        // console
  cabin.add(box(.7, 1.1, .7, M.blue, -.2, .55, .8));                             // cadeira do sondador
  cabin.add(box(.9, 2.1, .08, M.steel, .8, 1.05, 1.66));                         // porta
  cabin.add(box(.9, .45, .1, M.white, .8, 2.325, 1.64));                         // bandeira sobre a porta (y 2,10–2,55)
  floor.add(cabin);
  registerPart(cabin, meta('drillers-cabin', 'Cabine do sondador',
    'Cabine envidraçada de onde o sondador comanda perfuração, guincho e top drive.',
    '<p>Visão direta da mesa rotativa e dos stands, com console de controles e telas de parâmetros de perfuração; pressurização protege contra gás e ruído.</p><p><b>Classificação: REFERÊNCIA TÍPICA.</b></p>',
    'Aço, vidro laminado de segurança', 'Cabine ~3,6 × 3,4 × 3,1 m'));
  add(floor, meta('drill-floor', 'Drill floor equipado',
    'Piso de perfuração: mesa rotativa, iron roughneck, pipe handler, stands de tubo e drawworks.',
    '<p>É onde a coluna de perfuração é montada tubo a tubo. O iron roughneck rosqueia/desrosqueia as conexões com torque controlado, o pipe handler traz os tubos do convés e o drawworks (guincho principal) iça o bloco viajante com o cabo de perfuração.</p><p><b>Classificação: REFERÊNCIA TÍPICA</b> de drillships de 7ª geração com atividade simples.</p>',
    'Aço estrutural e ligas de alta resistência; cabos de aço',
    'Drill floor ~20 × 22 m · drawworks ~4.500 hp típico'));
  g.add(label('Drill floor', [DX, FLOOR + 8, 9], '#00e5ff', .9));

  // ---------- tensionadores de riser ----------
  const tensioners = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    for (const off of [-.09, .09]) {                                                // unidade dupla (dual)
      const bx = DX + Math.cos(a + off) * 11.5, bz = Math.sin(a + off) * 7.6;
      const tx = DX + Math.cos(a + off) * 2.4, tz = Math.sin(a + off) * 2.4;
      tensioners.add(cyl(.82, .98, 4.4, M.yellow, bx, Y + 2.2, bz, 14));
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(.14, .14, 1, 8), M.steel);
      cable.castShadow = true; tensioners.add(cable);
      const c = { mesh: cable, base: [bx, Y + 4.2, bz], top: [tx, FLOOR + 3.4, tz] };
      setCable(c, 0); tensionerCables.push(c);
    }
    tensioners.add(sphere(.62, M.steelDark, DX + Math.cos(a) * 13.6, Y + 1.1, Math.sin(a) * 9.2));
  }
  const tensionerRing = cyl(2.9, 2.9, 2.6, M.steelDark, DX, FLOOR + 3.2, 0, 24); // anel tensionador
  tensionerRing.userData.noBatch = true; // deslocado durante o recoil/EDS
  tensioners.add(tensionerRing);
  add(tensioners, meta('riser-tensioners', 'Tensionadores de riser',
    'Oito unidades duplas (16 cilindros) que mantêm o riser tracionado enquanto o navio balança nas ondas.',
    '<p>Sem tensionamento, o riser flambaria com o movimento do navio. Os tensionadores compensam o heave mantendo tração quase constante no topo do riser.</p><p><b>DOCUMENTADO:</b> no Deepwater Aquila são 8 tensionadores duplos NOV WRT225 de 225 kips cada, 3.600 kips combinados, curso de 15,24 m.</p>',
    'Cilindros hidráulicos, hastes cromadas, acumuladores de nitrogênio',
    '8 × 225 kips · curso 15,24 m (Aquila)'));
  g.add(label('Tensionadores', [DX + 13, Y + 9, 8], '#00e5ff', .9));

  // ---------- riser marinho + linhas auxiliares ----------
  const riser = new THREE.Group(); riser.userData.noBatchSubtree = true;
  const riserTop = FLOOR + 2, riserBottom = SEABED + 17;
  const joints = 13, jointLen = (riserTop - riserBottom) / joints;
  for (let i = 0; i < joints; i++) {
    const y = riserBottom + jointLen * (i + .5);
    riser.add(cyl(.62, .62, jointLen - .5, M.pipe, DX, y, 0, 18));
    if (i > 1 && i < joints - 4) riser.add(cyl(1.02, 1.02, jointLen - 2.4, M.pipeYellow, DX, y, 0, 18)); // flutuador
    const f = flange(1.5, M.steelDark)   // disco além do flutuador (r=1,02): junta legível (HIPÓTESE visual); f.position.set(DX, riserBottom + jointLen * i, 0); riser.add(f);
  }
  for (const [ox, oz, mat] of [[1.15, 0, M.pipeRed], [-1.15, 0, M.blue], [0, 1.15, M.steel]]) {
    riser.add(pipeBetween([DX + ox, riserTop, oz], [DX + ox, riserBottom, oz], .17, mat)); // choke/kill/boost
  }
  // junta telescópica + diverter no topo
  riser.add(cyl(.85, .85, 7, M.steel, DX, FLOOR - 1, 0, 18));
  riser.add(cyl(1.7, 2.1, 2.2, M.yellow, DX, FLOOR + 1.2, 0, 20));                // diverter
  riser.add(tubePath([[DX + 1.8, FLOOR + 1.2, 0], [DX + 7, FLOOR + .4, 6], [DX + 12, Y + 6, 12]], .34, M.pipeYellow));
  add(riser, meta('marine-riser', 'Riser marinho 21″',
    'Tubulação que conecta o navio ao BOP no fundo do mar: por dentro desce a coluna e sobe a lama com cascalho.',
    '<p>Juntas flangeadas com flutuadores de espuma sintática que aliviam o peso submerso, mais linhas auxiliares de choke, kill e boost presas ao redor. No topo, a junta telescópica absorve o balanço e o diverter desvia gás raso para longe do drill floor.</p><p><b>DOCUMENTADO:</b> riser de 21″ OD no Aquila. Lâmina d’água comprimida no modelo.</p>',
    'Aço de alta resistência, flutuadores de espuma sintática',
    'Ø 21″ (533 mm) · juntas de ~27 m (real)'));
  g.add(label('Riser 21″', [DX + 7, -70, 0], '#00e5ff'));

  // ---------- BOP + LMRP submarino ----------
  const bop = new THREE.Group(); bop.userData.noBatchSubtree = true; bop.position.set(DX, SEABED, 0);
  const lmrp = new THREE.Group(); lmrp.userData.noBatchSubtree = true; bop.add(lmrp);   // parte que desconecta no EDS e sobe com o riser
  bop.add(box(11, 1.6, 11, M.steelDark, 0, .8, 0));                               // template/guia
  bop.add(cyl(2.5, 2.9, 2.4, M.steelDark, 0, 2.8, 0, 20));                        // wellhead
  const ramColors = [M.pipeRed, M.steelDark, M.pipeRed, M.steelDark];
  ramColors.forEach((mat, i) => {
    const y = 5.4 + i * 2.5;
    bop.add(box(5.6, 2.3, 4.4, mat, 0, y, 0));                                    // gaveta (ram)
    for (const s of [-1, 1]) {
      bop.add(cyl(.95, .95, 2.6, M.yellow, s * 4.1, y, 0, 14)).children;
      const bonnet = bop.children[bop.children.length - 1]; bonnet.rotation.z = Math.PI / 2;
    }
  });
  bop.add(cyl(2.6, 2.6, 3, M.blue, 0, 16.6, 0, 22));                              // annular preventer
  lmrp.add(cyl(2.2, 2.5, 2.4, M.steel, 0, 19.2, 0, 20));                          // LMRP connector
  lmrp.add(cyl(2.4, 2.4, 2.6, M.yellow, 0, 21.6, 0, 22));                         // annular do LMRP
  for (const s of [-1, 1]) {                                                       // acumuladores + pods
    for (let i = 0; i < 4; i++) bop.add(sphere(.85, M.yellow, s * 5.6, 3.4 + i * 1.9, -3.4));
    lmrp.add(box(2.2, 4.6, 2.2, s < 0 ? M.blue : M.yellow, s * 5.8, 15.5, 3.2));  // control pod azul/amarelo no LMRP
    const v = valve(.5); v.position.set(s * 3.4, 7.5, 2.6); bop.add(v);           // choke/kill outlet
  }
  lmrp.add(pipeBetween([3.4, 7.5, 2.6], [1.15, 17, 0], .2, M.pipeRed));           // sobem com o LMRP no EDS
  lmrp.add(pipeBetween([-3.4, 7.5, 2.6], [-1.15, 17, 0], .2, M.blue));
  // indicadores do EDS: blocos da gaveta cisalhante (esquemáticos, na face da gaveta),
  // farol de estado e anel no plano de desconexão LMRP×BOP
  const shearBlocks = [-1, 1].map((s) => {
    const blk = box(2.1, 1.05, .55, M.pipeRed, s * 2.7, 10.4, 2.45); bop.add(blk); return blk;
  });
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0x550000, emissive: 0xff2211, emissiveIntensity: .25 });
  bop.add(pipeBetween([5.2, 12.8, 3.4], [5.2, 14.3, 3.4], .09, M.steelDark));
  bop.add(sphere(.42, beaconMat, 5.2, 14.7, 3.4));
  const disconnectRing = new THREE.Mesh(new THREE.TorusGeometry(2.85, .15, 10, 36),
    new THREE.MeshBasicMaterial({ color: 0xff3344, transparent: true, opacity: 0 }));
  disconnectRing.rotation.x = Math.PI / 2; disconnectRing.position.y = 18.1;
  disconnectRing.visible = false; bop.add(disconnectRing);
  for (const [cx, cz] of [[-6.4, -5], [6.4, -5], [-6.4, 5], [6.4, 5]])
    bop.add(pipeBetween([cx, 1.6, cz], [cx, 14, cz], .22, M.yellow));             // gaiola de proteção
  bop.add(pipeBetween([-6.4, 14, -5], [6.4, 14, -5], .22, M.yellow));
  bop.add(pipeBetween([-6.4, 14, 5], [6.4, 14, 5], .22, M.yellow));
  lmrp.add(cyl(1.5, 2.1, 2.2, M.steelDark, 0, 24.2, 0, 18));                      // flex joint inferior
  registerPart(lmrp, meta('eds-lmrp', 'LMRP + recoil anti-recoil (EDS)',
    'Parte superior do BOP que se desconecta em emergência e sobe com o riser, com a subida freada pelos tensionadores.',
    '<p>Na sequência de desconexão de emergência (EDS), as gavetas cisalhantes cortam e vedam a coluna, o conector do LMRP se abre e a tração armazenada nos tensionadores puxa o riser para cima — o <i>recoil</i>. Sem freio, o riser saltaria e bateria na junta telescópica/diverter; o sistema <i>anti-recoil</i> estrangula o retorno dos tensionadores para uma subida controlada e amortecida, como na animação (botão EDS no modo operacional).</p><p><b>DOCUMENTADO:</b> curso dos tensionadores de 15,24 m (Aquila). <b>HIPÓTESE DE PROJETO:</b> subida de 8 m e tempos da animação (~6 s) são didáticos/comprimidos, como a lâmina d’água do modelo; sair do modo EDS é um reset didático, não o procedimento real de reconexão. Posição da gaveta cisalhante é esquemática.</p>',
    'Aço forjado, conector hidráulico, pods de controle azul/amarelo',
    'Recoil de 8 m no modelo · curso do tensionador 15,24 m'));
  add(bop, meta('bop-lmrp', 'BOP + LMRP submarino',
    'Conjunto de válvulas de segurança no fundo do mar que fecha o poço em emergência: gavetas, anulares e acumuladores.',
    '<p>De baixo para cima: wellhead, gavetas (rams) que cortam/vedam a coluna, preventor anular que veda ao redor de qualquer tubo, e o LMRP que pode se desconectar do BOP em emergência deixando o poço fechado. Acumuladores guardam energia hidráulica para fechar tudo mesmo sem o navio.</p><p><b>DOCUMENTADO:</b> BOP 18¾″ × 15.000 psi no Aquila, com trolley de movimentação de 650 t.</p>',
    'Aço forjado de alta resistência, elastômeros, acumuladores de nitrogênio',
    '18¾″ × 15.000 psi · conjunto ~23 m de altura no modelo'));
  g.add(label('BOP + LMRP', [DX + 12, SEABED + 14, 0], '#00e5ff'));

  // ---------- EDS: cisalhamento → desconexão → recoil amortecido ----------
  // Linha do tempo reversível (sair do EDS = reset didático acelerado):
  // 0–1,6 s gaveta cisalhante fecha · 1,6–2,2 s conector abre ·
  // 2,2–6,2 s recoil subamortecido (anti-recoil) até 8 m no modelo.
  const edsLabel = label('EDS · LMRP desconectado', [DX + 15, SEABED + 22, 0], '#ff3355', .9);
  edsLabel.visible = false; g.add(edsLabel);
  const EDS_LIFT = 8, EDS_TOTAL = 6.2;
  let edsT = 0, lastLift = -1, lastT = null;
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  registry.animated.push((t, dt, app) => {
    // tempo real (dt global é limitado a 0,05; em fps baixo a sequência atrasaria)
    const rdt = lastT === null ? dt : Math.min(t - lastT, .5); lastT = t;
    edsT = THREE.MathUtils.clamp(edsT + (app.opMode === 'eds' ? rdt : -rdt * 1.5), 0, EDS_TOTAL);
    const shear = clamp01(edsT / 1.6), shearEase = shear * shear * (3 - 2 * shear);
    shearBlocks.forEach((blk, i) => { blk.position.x = (i ? 1 : -1) * (2.7 - 1.65 * shearEase); });
    beaconMat.emissiveIntensity = edsT <= 0 ? .25
      : edsT < EDS_TOTAL ? (Math.sin(t * 9) > 0 ? 3.4 : .4) : 1.7;
    disconnectRing.visible = edsT > 1.6;   // só após o cisalhamento completo (interlock)
    if (disconnectRing.visible)
      disconnectRing.material.opacity = edsT < 2.2 ? .45 + .4 * Math.sin(t * 10) : .55;
    const u = clamp01((edsT - 2.2) / 4);
    // resposta ao degrau subamortecida: subida rápida, overshoot ~9%, assentamento
    const f = u <= 0 ? 0 : u >= 1 ? 1
      : 1 - Math.exp(-3.5 * u) * (Math.cos(4.5 * u) + .778 * Math.sin(4.5 * u));
    const lift = EDS_LIFT * f;
    if (Math.abs(lift - lastLift) > .0005) {
      lastLift = lift;
      riser.position.y = lift;                 // riser inteiro sobe junto
      lmrp.position.y = lift;                  // LMRP desconectado idem
      tensionerRing.position.y = FLOOR + 3.2 + lift * .82;
      for (const c of tensionerCables) setCable(c, lift * .82);
    }
    edsLabel.visible = app.labels && u > .4;
    edsLabel.position.y = SEABED + 22 + lift;
    registry.edsActive = edsT > .05;           // main.js para o fluxo de lama/perfuração
  });

  // ---------- fundo do mar, manifold e ROV (issue #88) ----------
  // Leito com relevo/sedimento determinísticos (seafloor-math.js),
  // rochas semeadas em material de rocha e borda dissolvida na cor do
  // fog fundo. Relevo/sedimento: HIPÓTESE visual; marine snow:
  // REFERÊNCIA TÍPICA. Malha 64×64 (revisão Gemini: custo mobile).
  const seabed = new THREE.Group();
  const sandGeo = new THREE.PlaneGeometry(1280, 1280, 64, 64);
  sandGeo.rotateX(-Math.PI / 2);
  {
    const pos = sandGeo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cLow = new THREE.Color(0x3d382c), cHigh = new THREE.Color(0x6a5f49);
    const cEdge = new THREE.Color(0x041a2a), cTmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const h = seabedHeight(x, z);
      pos.setY(i, h);
      cTmp.copy(cLow).lerp(cHigh, sedimentTone(x, z));
      // borda some na cor do fog de fundo (sem corte seco do disco)
      cTmp.lerp(cEdge, smoothstep01((Math.hypot(x - DX, z) - 440) / 190));
      colors.set([cTmp.r, cTmp.g, cTmp.b], i * 3);
    }
    sandGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    sandGeo.computeVertexNormals();
  }
  const sand = new THREE.Mesh(sandGeo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }));
  sand.position.y = SEABED - .4; sand.receiveShadow = true;
  seabed.add(sand);
  // 3 geometrias de rocha deformadas com seed, reutilizadas nas 64
  const rockGeos = [0, 1, 2].map((gi) => {
    const geo = new THREE.IcosahedronGeometry(1, 0);
    const rnd = mulberry32(0x20c0 + gi);
    const p = geo.attributes.position;
    const seen = new Map();
    for (let i = 0; i < p.count; i++) {
      const key = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join(',');
      if (!seen.has(key)) seen.set(key, .72 + rnd() * .55);
      const s = seen.get(key);
      p.setXYZ(i, p.getX(i) * s, p.getY(i) * s, p.getZ(i) * s);
    }
    geo.computeVertexNormals();
    return geo;
  });
  const rockMat = new THREE.MeshStandardMaterial(
    { color: 0x5a554c, roughness: .95, metalness: 0, flatShading: true });
  for (const rk of rockLayout()) {
    const rock = new THREE.Mesh(rockGeos[rk.geo], rockMat);
    rock.position.set(rk.x, rk.y, rk.z);
    rock.scale.set(rk.r * rk.sx, rk.r * rk.sy, rk.r * rk.sz);
    rock.rotation.y = rk.rotY;
    rock.castShadow = true; rock.receiveShadow = true;
    seabed.add(rock);
  }
  // Marine snow + superfície vista de baixo: fora do grupo clicável e
  // sem raycast (não podem bloquear a inspeção do manifold/BOP).
  const snowPts = snowLayout();
  const snowPos = new Float32Array(snowPts.length * 3);
  snowPts.forEach((p, i) => snowPos.set([p.x, p.y, p.z], i * 3));
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({
    color: 0xcfe4ee, size: .55, sizeAttenuation: true, transparent: true,
    opacity: .5, depthWrite: false }));
  snow.raycast = () => {}; snow.visible = false; snow.frustumCulled = false;
  g.add(snow);
  // Superfície de baixo (cáustica simples): BackSide só aparece de
  // baixo; y=-1,5 e visível só com a câmera submersa (revisão Gemini).
  const causticUniforms = { uTime: { value: 0 }, uAlpha: { value: 0 } };
  const caustic = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600),
    new THREE.ShaderMaterial({
      uniforms: causticUniforms, transparent: true, depthWrite: false,
      side: THREE.BackSide, fog: false,
      vertexShader: `varying vec2 vW;
        void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xz;
          gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `varying vec2 vW; uniform float uTime; uniform float uAlpha;
        void main(){
          vec2 p = vW * 0.055;
          float c = sin(p.x + sin(p.y*1.3 + uTime*.7) + uTime*.45)
                  * sin(p.y - sin(p.x*1.1 - uTime*.6) - uTime*.38);
          c = pow(max(c, 0.0), 3.0);
          float d = length(vW - vec2(8.0, 0.0));
          float fade = smoothstep(780.0, 260.0, d);
          gl_FragColor = vec4(vec3(0.45, 0.72, 0.82), (0.10 + c * 0.85) * uAlpha * fade);
        }`,
    }));
  caustic.rotation.x = -Math.PI / 2; caustic.position.y = -1.5;
  caustic.raycast = () => {}; caustic.visible = false;
  g.add(caustic);
  registry.animated.push((t, dt, app) => {
    const camY = registry.cameraY ?? 999;
    const underReal = app.mode === 'real' && camY < 2;
    snow.visible = underReal;
    caustic.visible = app.mode === 'real' && camY < 0.5;
    if (caustic.visible) {
      causticUniforms.uTime.value = t;
      const depthFade = Math.min(1, Math.max(.3, 1 + camY / 170));
      causticUniforms.uAlpha.value = (app.night ? .10 : .34) * depthFade;
    }
    if (!snow.visible) return;
    const pos = snowGeo.attributes.position;
    for (let i = 0; i < snowPts.length; i++) {
      const p = snowPts[i];
      p.y -= p.fall * dt;
      if (p.y < SEABED + 1) p.y = -8;
      pos.setXYZ(i, p.x + Math.sin(t * .25 + p.phase) * 1.6, p.y,
        p.z + Math.cos(t * .19 + p.phase) * 1.6);
    }
    pos.needsUpdate = true;
  });
  // manifold: skid aberto + headers + válvulas (não bloco)
  seabed.add(box(16, .6, 9, M.steelDark, DX + 34, SEABED + .3, -18));
  for (const mx of [27,31,35,39]) for (const mz of [-21.5,-14.5])
    seabed.add(box(.7, 3.2, .7, M.steel, DX+mx, SEABED+2.2, mz));
  seabed.add(box(16, .7, 9, M.steelDark, DX + 34, SEABED + 4, -18));
  for (const mz of [-20,-18,-16]) {
    const hdr=cyl(.45,.45,14,M.pipeYellow,DX+34,SEABED+2.2,mz,12); hdr.rotation.z=Math.PI/2; seabed.add(hdr);
  }
  for (let i=0;i<6;i++){ seabed.add(cyl(.28,.28,1.6,M.pipeRed,DX+28.5+i*2.2,SEABED+3.1,-18,10));
    seabed.add(cyl(.55,.55,.18,M.pipeRed,DX+28.5+i*2.2,SEABED+3.95,-18,14)); }
  for (let i = 0; i < 4; i++) seabed.add(cyl(.8, .8, 3.4, M.pipeYellow, DX + 28 + i * 4, SEABED + 5, -18, 12));
  seabed.add(tubePath([[DX + 8, SEABED + 1.4, -6], [DX + 20, SEABED + 1.2, -13], [DX + 27, SEABED + 2.4, -18]], .42, M.pipe));
  add(seabed, { ...meta('seabed', 'Fundo do mar e manifold submarino',
    'Leito marinho com o poço, manifold de produção e linhas de escoamento.',
    '<p>Depois de perfurado e completado, o poço produz pelo manifold submarino para o sistema de escoamento. No modelo a lâmina d’água está comprimida; na operação real são até ~3.600 m de profundidade.</p><p><b>HIPÓTESE visual:</b> relevo suave do leito (amplitude ~2 m, achatado junto ao poço/manifold), sedimento e rochas em posições fixas semeadas. <b>REFERÊNCIA TÍPICA:</b> marine snow — partículas orgânicas em suspensão caindo lentamente pela coluna d’água — e a superfície vista de baixo com brilho de cáustica.</p>',
    'Aço carbono com proteção catódica, concreto; leito de sedimento e rocha',
    'Manifold ~16 × 9 m (hipótese) · leito modelado Ø ~1.280 m'), system: 'estrutura' });

  const rov = new THREE.Group(); rov.userData.noBatchSubtree = true; rov.position.set(DX + 17, SEABED + 9, 13); rov.rotation.y = -2.2;
  rov.add(box(3.4, .35, 2.4, M.yellow, 0, -1, 0));
  for (const rx of [-1.55,1.55]) for (const rz of [-1.05,1.05]) rov.add(box(.28,2.2,.28,M.yellow,rx,0,rz));
  rov.add(box(2.2,1.3,1.7,M.steelDark,0,-.15,0));
  rov.add(box(3.8, .5, 2.8, M.steelDark, 0, 1.35, 0));
  for (const s of [-1, 1]) {
    rov.add(cyl(.55, .55, .8, M.steelDark, -1.2, .4, s * 1.45, 12)).children;
    rov.children[rov.children.length - 1].rotation.x = Math.PI / 2;
    const arm = pipeBetween([1.7, -.6, s * .8], [3.6, -1.5, s * 1.1], .17, M.steel); rov.add(arm);
    rov.add(sphere(.3, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2cc, emissiveIntensity: 3 }), 1.85, .7, s * .75));
  }
  const rovLight = new THREE.PointLight(0xcfe8ff, 900, 70, 1.8); rovLight.position.set(4, 0, 0); rov.add(rovLight);
  rov.add(tubePath([[0, 1.6, 0], [-6, 26, -8], [-12, 70, -14], [-15, 150, -13]], .09, M.rubber, 40)); // umbilical
  registry.animated.push((t) => {
    rov.position.y = SEABED + 9 + Math.sin(t * .7) * .8;
    rov.position.x = DX + 17 + Math.sin(t * .23) * 2.4;
    rov.rotation.y = -2.2 + Math.sin(t * .23) * .3;
  });
  add(rov, meta('rov', 'ROV de trabalho',
    'Veículo submarino operado remotamente que inspeciona o BOP, opera válvulas e filma o fundo do mar.',
    '<p>Com braços manipuladores, câmeras e luzes, o ROV é os olhos e as mãos da tripulação no fundo do mar — inclusive para acionar o BOP manualmente em emergência.</p>',
    'Estrutura de alumínio, flutuação sintática, umbilical de fibra/energia',
    '~3,4 × 2,4 m · classe work-class típica'));
  g.add(label('ROV', [DX + 17, SEABED + 15, 13], '#00e5ff', .85));

  // fluxo da lama: desce pela coluna, sobe pelo riser
  const flow = (points, speed = 1) => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', .05);
    registry.flowPaths.push({ curve, system: 'drilling', speed });
  };
  flow([[DX - 30, Y + 4, -14], [DX - 12, FLOOR + 2, -6], [DX, FLOOR + 30, 0], [DX, FLOOR, 0]], .8);       // bombas→top drive
  flow([[DX, FLOOR, 0], [DX, -60, 0], [DX, SEABED + 24, 0]], 1.1);                                          // coluna abaixo
  flow([[DX + 1.5, SEABED + 24, 0], [DX + 1.5, -60, 0], [DX + 1.5, FLOOR, 0], [DX + 10, Y + 7, 12], [DX + 4, Y + 10.5, 4]], 1); // retorno pelo riser

  flow([[DX + 12, Y + 8, -8], [DX, FLOOR + 2, 1.15], [DX, -60, 1.15], [DX, SEABED + 26, 1.15]], .9); // boost desce e injeta na base
  // ---------- CMC (coroa): hastes, acumulador, circuito ----------
  // Fatia da issue #2. Inventário em c29c14d: a compensação de heave v0.4 e o
  // top drive já estão em ship.js (bloco/top drive seguem
  //   y = baseY+34+sin(t·0,22)·7−sin(t·0,5)·0,9
  // e o casco heaveia sin(t·0,5)·0,9 em main.js). O CMC lá é só
  //   cyl(1.1, 1.1, 9) em (DX±5,6, topY−3, 0), topY = DECK_Y+78.
  // Não redesenhar esses barris nem o top drive. Serviço/loop do top drive
  // fica para outra fatia: o mesh animado não é alcançável daqui.
  {
    const topY = Y + 78;                 // 98 — igual a ship.js
    const cylX = [DX - 5.6, DX + 5.6];   // 2,4 e 13,6
    const cylTop = (topY - 3) + 4.5;     // 99,5
    const ROD_BASE = cylTop + 0.12;      // 99,62 — acima do barril, no furo da gaxeta
    const TOP0 = 103.7;                  // ponta da haste com stroke 0 (placa ≥0,33 m acima da coroa)
    const HEAVE = 0.9;                   // main.js / termo −sin do bloco
    const RACK_Z = -8.15;
    const HYD_Y = 92.2;
    const HX = 14.15, HZ = -9.55;
    const chrome = new THREE.MeshStandardMaterial({ color: 0xd5dde4, roughness: .2, metalness: .94 });
    const oilMat = new THREE.MeshStandardMaterial({
      color: 0xffb15a, emissive: 0xff7a18, emissiveIntensity: .9, roughness: .4, metalness: .12,
    });
    const cmc = new THREE.Group();

    const glandGeo = new THREE.TorusGeometry(.62, .12, 8, 24);
    const bandGeo = new THREE.TorusGeometry(.39, .03, 6, 18);
    cylX.forEach((cx) => {
      const gland = new THREE.Mesh(glandGeo, M.steelDark);
      gland.rotation.x = Math.PI / 2; gland.position.set(cx, cylTop + .2, 0);
      gland.castShadow = true; gland.receiveShadow = true; cmc.add(gland);
      // face lateral da caixa da coroa (box 9×4,5×9 em DX, y 97,95..102,45)
      const crownFaceX = cx < DX ? DX - 4.35 : DX + 4.35; // penetra 0,15 na caixa
      for (const sz of [-1, 1]) {
        // trilho estrutural — não conduz fluido (não entra no circuito)
        cmc.add(pipeBetween([cx, 100.1, sz * 1.52], [cx, 105.6, sz * 1.52], .075, M.steel));
        // travessas horizontais trilho → caixa da coroa (sem elas o trilho
        // flutuava ~0,42 m em z do barril). Em z=±1,52 ficam fora da placa
        // (z ±1,25; folga 0,21 já descontado o raio) em todo o curso ±0,9,
        // e abaixo do fundo mínimo da placa (y 102,78).
        for (const ty of [100.1, 102.3]) {
          cmc.add(pipeBetween([cx, ty, sz * 1.52], [crownFaceX, ty, sz * 1.52], .06, M.steel));
        }
      }
      const pad = box(.62, .5, .42, M.steelDark, cx, HYD_Y, -1.46);
      cmc.add(pad);
      cmc.add(pipeBetween([cx, HYD_Y, -1.25], [cx, HYD_Y, -1.02], .09, M.pipeYellow)); // penetra a parede do barril (z=-1,1)
    });

    const rods = cylX.map((cx) => {
      const rod = cyl(.42, .42, 1, chrome, cx, 101.5, 0, 20);
      rod.userData.noBatch = true; cmc.add(rod); return rod;
    });
    const plates = cylX.map((cx) => {
      const plate = box(.95, .32, 2.5, M.steelDark, cx, TOP0, 0);
      plate.userData.noBatch = true; cmc.add(plate); return plate;
    });

    const rackX0 = DX - 2.5 * 1.05;
    cmc.add(box(7.15, .3, 1.5, M.steelDark, DX, 91.22, RACK_Z));
    cmc.add(box(7.15, .14, 1.5, M.steelDark, DX, 94.95, RACK_Z));
    for (const px of [4.55, 11.45]) for (const pz of [-8.77, -7.53]) {
      cmc.add(pipeBetween([px, 91.37, pz], [px, 94.9, pz], .055, M.steel));
    }
    // apoio do rack nas pernas da treliça (a y≈91,4/94,8 as pernas de ré estão
    // em x≈4,6/11,4, z≈-3,4/-3,2) — sem isto o rack flutuava ao lado da torre
    for (const px of [4.55, 11.45]) {
      cmc.add(pipeBetween([px, 91.4, -7.53], [px, 91.4, -3.44], .07, M.steel));
      cmc.add(pipeBetween([px, 94.8, -7.53], [px, 94.8, -3.22], .07, M.steel));
    }
    for (let i = 0; i < 6; i++) {
      const x = rackX0 + i * 1.05;
      cmc.add(cyl(.34, .34, 3.05, M.steel, x, 92.895, RACK_Z, 16));
      const cap = sphere(.34, M.steel, x, 94.52, RACK_Z); cap.scale.y = .48; cmc.add(cap);
      const band = new THREE.Mesh(bandGeo, M.yellow);
      band.rotation.x = Math.PI / 2; band.position.set(x, 93.55, RACK_Z);
      band.castShadow = true; cmc.add(band);
      cmc.add(pipeBetween([x, HYD_Y, RACK_Z + .34], [x, HYD_Y, -6.96], .07, M.pipeYellow));
    }
    cmc.add(pipeBetween([cylX[0], HYD_Y, -6.85], [cylX[1], HYD_Y, -6.85], .11, M.pipeYellow));
    cylX.forEach((cx) => {
      cmc.add(pipeBetween([cx, HYD_Y, -6.85], [cx, HYD_Y, -1.67], .11, M.pipeYellow));
      const v = valve(.28); v.position.set(cx, HYD_Y, -4.35); cmc.add(v);
    });

    // unidade de fluido no drill floor (entrega NOV: bombas no nível do convés),
    // a ré da torre e fora do moonpool 26×12,5 (z do skid ≤ −8,85; boca |z|≤6,25)
    cmc.add(box(2.75, .16, 1.4, M.steelDark, HX, FLOOR + .08, HZ));
    const tank = cyl(.46, .46, 1.65, M.white, HX - .15, FLOOR + .78, HZ, 18);
    tank.rotation.z = Math.PI / 2; cmc.add(tank);
    for (const sz of [-.28, .28]) {
      cmc.add(cyl(.22, .22, .5, M.blue, HX + .95, FLOOR + .4, HZ + sz, 12));
    }
    const hv = valve(.26); hv.position.set(HX - 1.32, FLOOR + .78, HZ); cmc.add(hv);
    cmc.add(pipeBetween([HX, FLOOR + .9, HZ], [HX, HYD_Y, HZ], .1, M.pipeYellow)); // desce até dentro do tanque do skid
    cmc.add(pipeBetween([HX, HYD_Y, HZ], [HX, HYD_Y, -6.85], .1, M.pipeYellow));
    cmc.add(pipeBetween([HX, HYD_Y, -6.85], [cylX[1], HYD_Y, -6.85], .1, M.pipeYellow));

    const _q = new THREE.Vector3();
    const asPoly = (raw) => {
      const pts = raw.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
      const cum = [0];
      for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
      return { pts, cum };
    };
    const yS = HYD_Y + .28;
    const loopPort = asPoly([[cylX[0], yS, -1.55], [cylX[0], yS, -6.85], [DX, yS, -6.85]]);
    const loopStb = asPoly([[cylX[1], yS, -1.55], [cylX[1], yS, -6.85], [DX, yS, -6.85]]);
    const charge = asPoly([
      [HX + .22, FLOOR + 1.5, HZ], [HX + .22, yS, HZ], [HX + .22, yS, -6.85], [cylX[1], yS, -6.85],
    ]);
    const slug = () => {
      const m = sphere(.14, oilMat, HX, FLOOR, HZ);
      m.userData.noBatch = true; cmc.add(m); return m;
    };
    const slugs = { port: slug(), stb: slug(), up: [slug(), slug()] };
    const slugAt = (mesh, poly, u) => {
      const total = poly.cum[poly.cum.length - 1];
      let d = Math.min(Math.max(u, 0), 1) * total;
      if (d >= total) d = total - 1e-4;
      let i = 0;
      while (i < poly.pts.length - 2 && d > poly.cum[i + 1]) i++;
      const span = poly.cum[i + 1] - poly.cum[i];
      const f = span < 1e-8 ? 0 : (d - poly.cum[i]) / span;
      _q.copy(poly.pts[i]).lerp(poly.pts[i + 1], f);
      mesh.position.copy(_q);
    };
    // Circuito fechado: o óleo oscila. registry.flowPaths é sentido único e,
    // no modo realista, só desenha o flare — não representa este vai-e-vem.
    const tick = (t, dt, app) => {
      // slugs só onde os demais fluxos de perfuração aparecem: raio-X com o
      // sistema ativo e fluxo ligado (no realista só o flare tem partículas)
      const slugsVisible = !!app && app.flow && app.mode === 'xray'
        && app.activeSystems?.has('drilling') && !registry.edsActive;
      for (const s of [slugs.port, slugs.stb, ...slugs.up]) s.visible = slugsVisible;
      const stroke = -Math.sin(t * .5) * HEAVE;     // recolhe quando o casco sobe
      const top = TOP0 + stroke;
      const len = top - ROD_BASE;
      for (const rod of rods) { rod.scale.y = len; rod.position.y = ROD_BASE + len * .5; }
      for (const plate of plates) plate.position.y = top + .14;
      const u = .5 + .5 * Math.sin(t * .5);         // rumo às garrafas na recolhida
      slugAt(slugs.port, loopPort, u);
      slugAt(slugs.stb, loopStb, u);
      const cu = (t * .12) % 1;                     // bomba de carga: skid → acumulador
      slugAt(slugs.up[0], charge, cu);
      slugAt(slugs.up[1], charge, (cu + .47) % 1);
    };
    tick(0);
    registry.animated.push(tick);

    add(cmc, meta('cmc', 'Compensador de coroa (CMC)',
      'Cilindros no topo da torre, com hastes, acumulador de nitrogênio e unidade de fluido no drill floor, para isolar o gancho do heave.',
      '<p>Quando o navio sobe na onda, as hastes recolhem e o óleo sai do cilindro para o acumulador; na descida o gás devolve o óleo. A ideia é manter o gancho quase parado em relação ao fundo enquanto a torre sobe e desce.</p>'
      + '<p><b>DOCUMENTADO</b> — catálogo NOV de Crown Mounted Compensation, escopo de entrega: dois cilindros compensadores, acumulador de fluido/gás, unidade de fluido com bombas no nível do convés e gabinete de controle em zona segura. O gabinete não está modelado.</p>'
      + '<p><b>REFERÊNCIA TÍPICA</b> — folheto Shaffer de CMC: dois cilindros verticais de compressão e curso de 25 ft na faixa de 600 mil libras de compensação. Não é a capacidade do NS Abissal. Nenhum rating em kips foi escolhido para este navio.</p>'
      + '<p><b>HIPÓTESE DE PROJETO</b> — os barris amarelos já na torre (centros em x = 8±5,6 m, y = 95 m, Ø 2,2 × 9 m) continuam sendo os cilindros; esta peça acrescenta haste, gaxeta, placa de topo, trilhos, seis garrafas e o skid. O curso animado é ±0,9 m, o mesmo seno do heave do casco e do termo de compensação do bloco viajante: mar calmo do modelo, não o curso de catálogo. Contagem, diâmetro e a faixa amarela das garrafas não vêm de folheto. Os dois trilhos por cilindro, travados à caixa da coroa, são leitura visual da coluna guia; o eixo da torre já está ocupado pela coroa e pela coluna de perfuração.</p>'
      + '<p><b>PENDENTE DE VALIDAÇÃO</b> — modelo e carga dinâmica; pré-carga de nitrogênio; se o bloco de coroa (caixa vermelha, fixa na torre) deveria deslocar com as hastes; rota real da tubulação.</p>'
      + '<p>As esferas do circuito fechado (ciano no raio-X, como o restante do sistema) vão ao acumulador quando a haste recolhe e voltam quando ela estende. Na linha do skid sobem sempre, no sentido da bomba de carga.</p>',
      'Cilindros hidráulicos, hastes de aço cromado, garrafas de aço, tubulação de alta pressão',
      '2 cilindros já na torre · curso animado ±0,9 m · 6 garrafas Ø 0,68 × 3,05 m (hipótese visual)',
      'API Spec 4F (torre) — norma de produto do CMC pendente de validação'));
    g.add(label('Compensador CMC', [DX + 9, 97, -12], '#00e5ff', .85));
  }

  return g;
}
