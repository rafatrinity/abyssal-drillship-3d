// Interior detalhado da ponte (issue #73) — zona LOD complementar às
// telas (bridge-screens): mobiliário e microdetalhe que só aparecem de
// perto, sem duplicar consoles/telas/cadeiras macro (js/ship.js).
//
// Coordenadas do navio (m): piso da ponte y=42,1; vidro frontal x≈96
// (face externa 96,14 / interna 95,96); teto y=46,7; núcleo interno
// x=83..88; consoles frontais x≈93,6, z=-13,75..13,75 (passo 5,5);
// cadeiras macro x≈92,2 (assento y=43,2, encosto até y≈44,4).
// Offsets anti-z-fighting (revisão Gemini do plano, v5.26.0): acessórios
// de cadeira só onde não coincidem com o macro (braços laterais, trilhos,
// apoio de cabeça acima do encosto); periféricos ≥8 mm sobre o tampo;
// wipers x≥96,2 (fora do vidro); sun blinds x≤95,9 (dentro).
//
// Arranjo REFERÊNCIA TÍPICA de ponte DP3 (joystick DP e painel EDS no
// console fixo das estações centrais, não no braço da cadeira; mesa ré é
// planning station paperless com ECDIS — a carta de papel é licença
// visual HIPÓTESE; coletes em baú estanque opaco, sem armário de vidro);
// quantidades/posições HIPÓTESE de projeto. Normas: SOLAS V (navegação/
// visibilidade), SOLAS IV (GMDSS), SOLAS II-2/10 (extintor),
// IMO MSC/Circ.982 (ergonomia da ponte), MSC.1/Circ.1580 (DP).
//
// Orçamento: repetidos instanciados por material — zona inteira em
// ≤32 draw calls (medido no teste). Sem PointLight nova: indicadores
// emissivos discretos legíveis à noite. Recursos próprios via ctx.own().

const STATIONS_Z = [-13.75, -8.25, -2.75, 2.75, 8.25, 13.75];
const FLOOR_Y = 42.1;

export async function buildBridgeInterior(ctx) {
  const THREE = ctx.THREE;
  if (!THREE) throw new Error('bridge-interior: ctx.THREE é obrigatório');
  const { makeScreenTexture, makeLabelTexture } =
    await import(`./screen-textures.js${ctx.versionQuery || ''}`);
  const anisotropy = Math.min(8, ctx.renderer?.capabilities?.getMaxAnisotropy?.() || 1);
  const textureOpts = { THREE, anisotropy, createCanvas: ctx.createCanvas };

  const group = new THREE.Group();
  group.name = 'bridge-interior-detail';

  const mat = (color, roughness = .6, metalness = .3, extra = {}) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
    ctx.own(m);
    return m;
  };
  const basic = (color) => {
    const m = new THREE.MeshBasicMaterial({ color, toneMapped: false });
    ctx.own(m);
    return m;
  };
  const black = mat(0x181c20, .75, .15);
  const darkSteel = mat(0x3c4650, .5, .6);
  const steel = mat(0x9aa7b1, .4, .8);
  const leather = mat(0x2b3440, .85, .05);
  const red = mat(0xb03a2e, .5, .3);
  const yellow = mat(0xe8b71c, .55, .25);
  const orange = mat(0xd96c1e, .6, .2);
  const white = mat(0xe8edf0, .7, .05);
  const blindMat = mat(0x8a7a5c, .9, 0, { transparent: true, opacity: .55, side: 2 });
  const lampGreen = basic(0x2ee66b);
  const lampAmber = basic(0xffb02e);
  const lampRed = basic(0xff4030);
  const ceilingLamp = basic(0xfff2d8);

  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const unitCyl = new THREE.CylinderGeometry(1, 1, 1, 14);
  const unitSphere = new THREE.SphereGeometry(1, 14, 10);
  const unitPlane = new THREE.PlaneGeometry(1, 1);
  for (const g of [unitBox, unitCyl, unitSphere, unitPlane]) ctx.own(g);

  // Coletores de instâncias por material: [x,y,z, rx,ry,rz, sx,sy,sz]
  const collectors = new Map();
  const materialIds = new WeakMap();
  let nextMaterialId = 0;
  const put = (material, geometry, entry) => {
    if (!materialIds.has(material)) materialIds.set(material, nextMaterialId++);
    const key = `${materialIds.get(material)}:${geometry === unitBox ? 'b' : geometry === unitCyl ? 'c' : 's'}`;
    if (!collectors.has(key)) collectors.set(key, { material, geometry, list: [] });
    collectors.get(key).list.push(entry);
  };
  const box = (material, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) =>
    put(material, unitBox, [x, y, z, rx, ry, rz, sx, sy, sz]);
  const cyl = (material, x, y, z, r, h, rx = 0, ry = 0, rz = 0) =>
    put(material, unitCyl, [x, y, z, rx, ry, rz, r, h, r]);
  const ball = (material, x, y, z, r) =>
    put(material, unitSphere, [x, y, z, 0, 0, 0, r, r, r]);

  // --- cadeiras frontais: só acessórios fora do volume macro ---
  for (const cz of STATIONS_Z) {
    box(black, 92.2, FLOOR_Y + .02, cz, 1.5, .04, 3.0);            // tapete antifadiga
    for (const s of [-1, 1]) {
      box(steel, 92.2, FLOOR_Y + .07, cz + s * .35, 1.3, .05, .09); // trilho de piso
      box(leather, 92.25, 43.78, cz + s * .57, .85, .07, .15);      // apoio de braço
      box(darkSteel, 91.95, 43.5, cz + s * .57, .06, .5, .06);      // suporte do braço
      box(darkSteel, 92.55, 43.5, cz + s * .57, .06, .5, .06);
    }
    box(leather, 91.7, 44.66, cz, .15, .34, .52);                   // apoio de cabeça
    box(darkSteel, 91.74, 44.42, cz, .05, .18, .08);                // haste do apoio
    cyl(darkSteel, 92.2, 42.32, cz, .42, .07);                       // base giratória
  }
  // Cadeiras das asas: mesmo acessório, transformado pelo chanfro macro
  // (grupo em x=91,8, z=±17,2, rotY=(2-s)·π/4; cadeira local z=-1,15).
  for (const s of [-1, 1]) {
    const th = (2 - s) * Math.PI / 4;
    const cos = Math.cos(th), sin = Math.sin(th);
    const w = (lx, y, lz) => [91.8 + lx * cos + lz * sin, y, s * 17.2 - lx * sin + lz * cos];
    for (const a of [-1, 1]) {
      let [x, y, z] = w(a * .57, 43.78, -1.15);
      box(leather, x, y, z, .15, .07, .85, 0, th, 0);
      [x, y, z] = w(a * .35, FLOOR_Y + .07, -1.15);
      box(steel, x, y, z, .09, .05, 1.3, 0, th, 0);
    }
    const [hx, hy, hz] = w(0, 44.66, -1.62);
    box(leather, hx, hy, hz, .52, .34, .15, 0, th, 0);
  }

  // --- periféricos sobre os tampos (tampo inclinado -.22, centro
  // x=93,6 y=43,5; periféricos ≥8 mm acima da superfície) ---
  for (const cz of STATIONS_Z) {
    box(black, 93.3, 43.64, cz - .55, .4, .045, 1.05, 0, 0, -.22);  // teclado
    box(darkSteel, 93.3, 43.63, cz + .72, .3, .05, .3, 0, 0, -.22); // base trackball
    ball(red, 93.3, 43.72, cz + .72, .075);                          // trackball
    box(black, 93.12, 43.78, cz + 1.42, .13, .34, .2);               // handset VHF
    box(darkSteel, 93.12, 43.58, cz + 1.42, .18, .08, .26);          // berço do handset
  }
  // Joystick DP + dial de aproamento + painel EDS nas estações centrais
  // (console fixo — revisão Gemini; cadeira só tem trackball).
  for (const cz of [-2.75, 2.75]) {
    box(darkSteel, 93.58, 43.68, cz + 1.18, .36, .12, .36);          // base do joystick
    cyl(black, 93.58, 43.86, cz + 1.18, .035, .26, 0, 0, -.18);      // haste 3 eixos
    ball(black, 93.6, 44.0, cz + 1.18, .07);                         // manopla
    cyl(steel, 93.58, 43.66, cz + .82, .11, .05);                    // dial de aproamento
    box(yellow, 93.58, 43.66, cz - 1.28, .42, .1, .52);              // painel EDS
    cyl(red, 93.58, 43.74, cz - 1.4, .055, .06);                     // botão protegido
    cyl(red, 93.58, 43.74, cz - 1.16, .055, .06);
  }
  // Toque humano mínimo: caneca + prancheta numa estação.
  cyl(white, 93.25, 43.72, 10.6, .055, .12);
  box(white, 93.3, 43.63, -10.9, .34, .02, .46, 0, .3, -.22);

  // --- painel overhead frontal + indicadores + BNWAS/GMDSS ---
  box(darkSteel, 94.85, 46.42, 0, .9, .45, 22);
  const lampMats = [lampGreen, lampAmber, lampGreen, lampRed];
  for (let i = 0; i < 28; i++) {
    const z = -10.1 + i * .75;
    box(lampMats[i % 4], 94.38, 46.5, z, .04, .09, .16);             // fileira superior
    if (i % 2 === 0) box(lampMats[(i + 1) % 4], 94.38, 46.32, z, .04, .09, .16);
  }
  for (const s of [-1, 1])
    cyl(black, 94.36, 46.42, s * 8.6, .17, .08, 0, 0, Math.PI / 2);  // alto-falantes
  box(black, 94.34, 46.05, 0, .22, .3, .7);                          // unidade BNWAS
  cyl(lampGreen, 94.2, 46.05, 0, .06, .05, 0, 0, Math.PI / 2);       // botão de reset
  box(red, 94.34, 46.05, 5.2, .22, .3, .6);                           // caixa DSC/GMDSS
  // Luminárias de teto (emissivas, sem luz nova)
  for (const lx of [90.5, 93.5]) for (const lz of [-12, -6, 0, 6, 12])
    box(ceilingLamp, lx, 46.66, lz, 1.6, .04, .35);

  // --- wipers (fora do vidro) e sun blinds (dentro) ---
  for (let i = 0; i < 8; i++) {
    const gz = -12.25 + i * 3.5;
    box(black, 96.24, 44.95, gz - 1.52, .045, 2.15, .08);            // palheta estacionada
    box(darkSteel, 96.22, 44.25, gz - 1.28, .035, 1.15, .05, .42);   // braço
    cyl(darkSteel, 96.2, 43.82, gz - 1.02, .09, .1, 0, 0, Math.PI / 2); // pivô
  }
  for (const i of [1, 4, 6]) {
    const gz = -12.25 + i * 3.5;
    box(blindMat, 95.88, 45.95, gz, .03, 1.45, 3.2);                 // cortina solar
    box(darkSteel, 95.88, 45.2, gz, .05, .07, 3.2);                  // barra inferior
    cyl(darkSteel, 95.88, 46.72, gz, .06, 3.2, Math.PI / 2);         // rolo
  }

  // --- planning station à ré (paperless; carta = licença visual) ---
  box(darkSteel, 89.6, 43.02, -8, 1.15, .08, 3.3);                   // tampo
  for (const dx of [-.45, .45]) for (const dz of [-1.45, 1.45])
    box(darkSteel, 89.6 + dx, 42.56, -8 + dz, .08, .86, .08);        // pernas
  box(white, 89.55, 43.075, -8.75, .85, .015, 1.3);                  // carta (HIPÓTESE visual)
  box(steel, 89.55, 43.1, -8.95, .7, .02, .07);                      // régua paralela
  box(steel, 89.55, 43.1, -8.68, .7, .02, .07);
  box(black, 89.45, 43.09, -7.15, .38, .04, 1.0);                    // teclado da estação
  // Binóculo sobre a mesa
  cyl(black, 89.85, 43.14, -6.75, .055, .22, 0, 0, Math.PI / 2);
  cyl(black, 89.85, 43.14, -6.58, .055, .22, 0, 0, Math.PI / 2);
  box(black, 89.85, 43.14, -6.66, .12, .05, .1);

  // --- parede do núcleo (x=88): inclinômetro, repetidora de giro,
  // extintor CO2 e baú de coletes ---
  box(white, 88.07, 44.85, 4, .05, .55, 1.1);                        // placa do inclinômetro
  box(red, 88.12, 44.78, 4, .03, .42, .05, .1);                      // agulha/pêndulo
  cyl(darkSteel, 88.45, 43.35, 0, .3, .18);                          // repetidora de giro
  cyl(white, 88.45, 43.46, 0, .26, .04);                             // rosa da repetidora
  box(darkSteel, 88.2, 43.05, 0, .45, .07, .12);                     // suporte
  cyl(red, 88.5, 42.52, 10, .115, .62);                              // extintor CO2
  cyl(black, 88.5, 42.92, 10, .05, .18);                             // válvula
  cyl(black, 88.68, 42.78, 10, .09, .3, 0, 0, -.7);                  // difusor
  box(orange, 88.55, 42.68, -12.5, .75, 1.05, 2.3);                  // baú de coletes
  box(darkSteel, 88.55, 43.24, -12.5, .8, .08, 2.36);                // tampa do baú

  // Instancia os coletores
  for (const { material, geometry, list } of collectors.values()) {
    const mesh = new THREE.InstancedMesh(geometry, material, list.length);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const pos = new THREE.Vector3();
    const scl = new THREE.Vector3();
    list.forEach(([x, y, z, rx, ry, rz, sx, sy, sz], i) => {
      e.set(rx, ry, rz); q.setFromEuler(e);
      pos.set(x, y, z); scl.set(sx, sy, sz);
      mesh.setMatrixAt(i, m4.compose(pos, q, scl));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingBox?.();
    mesh.computeBoundingSphere?.();
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    ctx.own(mesh); // InstancedMesh.dispose() libera os buffers de instância
    group.add(mesh);
  }

  // Telas/etiquetas canvas (texturas próprias, reusando screen-textures)
  const plane = (handle, x, y, z, w, h, ry = 0, rx = 0) => {
    ctx.own(handle.texture);
    const m = new THREE.MeshBasicMaterial({ map: handle.texture, toneMapped: false });
    ctx.own(m);
    const mesh = new THREE.Mesh(unitPlane, m);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, 1);
    mesh.rotation.y = ry;
    mesh.rotation.x = rx;
    mesh.castShadow = false;
    group.add(mesh);
    return mesh;
  };
  // Quadro de alarmes/status na parede do núcleo, voltado a vante (+x)
  plane(makeScreenTexture('alarm', { ...textureOpts, size: 512 }),
    88.09, 44.75, -4, 2.6, 1.3, Math.PI / 2);
  // ECDIS da planning station, inclinado sobre a mesa, voltado a ré (-x)
  plane(makeScreenTexture('ecdis', { ...textureOpts, size: 512 }),
    90.02, 43.55, -7.15, 1.15, .8, -Math.PI / 2, -.18);
  const ecdisStand = new THREE.Mesh(unitBox, darkSteel);
  ecdisStand.position.set(90.08, 43.25, -7.15);
  ecdisStand.scale.set(.09, .42, .5);
  ecdisStand.castShadow = false;
  group.add(ecdisStand);
  // Etiquetas: relógio UTC e BNWAS no overhead (voltadas a ré, -x),
  // EDS nos painéis centrais (para cima), coletes no baú (+x)
  plane(makeLabelTexture('UTC 12:00', { ...textureOpts, bg: '#101820', fg: '#7fe8a8' }),
    94.38, 46.42, -5.2, 1.5, .42, -Math.PI / 2);
  plane(makeLabelTexture('BNWAS', { ...textureOpts, bg: '#e8edf0' }),
    94.21, 46.05, 0, .62, .2, -Math.PI / 2);
  for (const cz of [-2.75, 2.75])
    plane(makeLabelTexture('EDS', { ...textureOpts, bg: '#e8b71c' }),
      93.58, 43.72, cz - 1.28, .4, .2, 0, -Math.PI / 2);
  plane(makeLabelTexture('COLETES · LIFEJACKETS', { ...textureOpts, bg: '#e8edf0' }),
    88.94, 42.75, -12.5, 1.9, .45, Math.PI / 2);

  ctx.registerPart(group, {
    id: 'bridge-interior',
    system: 'dp',
    name: 'Interior do passadiço (mobiliário e painéis)',
    brief: 'Cadeiras de operador sobre trilhos, joysticks DP e painéis EDS nas estações centrais, overhead com indicadores/BNWAS/GMDSS, planning station, wipers e cortinas solares.',
    detail: '<p>De perto, o interior ganha o mobiliário de uma ponte DP3: cadeiras com apoios de braço, apoio de cabeça e trilhos de piso; teclados, trackballs e handsets VHF nos consoles; joystick DP de 3 eixos, dial de aproamento e painel EDS (desconexão de emergência do riser, botões protegidos) embutidos no console fixo das estações centrais; painel overhead com indicadores, relógio UTC, BNWAS e caixa DSC/GMDSS; luminárias de teto; limpadores de para-brisa e cortinas solares; planning station à ré com ECDIS (operação paperless — a carta de papel é licença visual), binóculo, quadro de alarmes, inclinômetro, repetidora de giro, extintor de CO₂ e baú estanque de coletes.</p><p>Classificação: arranjo <b>REFERÊNCIA TÍPICA</b> de ponte DP3; quantidades e posições <b>HIPÓTESE</b> de projeto.</p>',
    material: 'Cadeiras de couro sintético, consoles de aço, baú de PRFV',
    dimensions: '6 estações frontais + 2 de asa · overhead 22 m · planning station 3,3 m',
    standard: 'SOLAS V · SOLAS IV (GMDSS) · IMO MSC/Circ.982 · MSC.1/Circ.1580 (DP)',
  });

  let meshes = 0;
  group.traverse((o) => { if (o.isMesh) meshes++; });
  return { group, stats: { meshes } };
}
