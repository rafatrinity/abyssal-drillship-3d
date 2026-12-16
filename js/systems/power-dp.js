import * as THREE from 'three';
import { M, box, cyl, sphere, pipeBetween, tubePath, label } from '../builders.js?v=4.7.0';
import { registerPart, registry } from '../catalog.js?v=4.7.0';
import { DECK_Y } from '../ship.js?v=4.7.0';

// =====================================================================
// ENERGIA + POSICIONAMENTO DINÂMICO (DP3)
// Geradores e quadros dentro do casco (visíveis no raio-X), sensores de
// referência DP e fluxo de potência até os propulsores.
// =====================================================================
const Y = DECK_Y;

export function buildPowerDp(scene) {
  const g = new THREE.Group(); scene.add(g);
  const add = (obj, m) => { g.add(obj); if (m) registerPart(obj, m); return obj; };

  // ---------- praça de geradores (dentro do casco) ----------
  const gens = new THREE.Group();
  const genPos = [];
  for (let i = 0; i < 6; i++) {
    const x = 38 + (i % 3) * 17, z = i < 3 ? -10.5 : 10.5;
    genPos.push([x, z]);
    const gen = new THREE.Group(); gen.position.set(x, 1.5, z);
    gen.add(box(11, 4.6, 4.6, M.blue, 0, 2.3, 0));                                  // motor diesel
    gen.add(cyl(1.9, 1.9, 4.4, M.steelDark, 7.6, 2.5, 0, 18)).children;            // alternador
    gen.children[gen.children.length - 1].rotation.z = Math.PI / 2;
    gen.add(box(2.6, 3.4, 3.8, M.steelDark, -6.8, 1.7, 0));                        // radiador/turbo
    gen.add(pipeBetween([-3, 4.6, 0], [-3, 16.5, z > 0 ? 2.5 : -2.5], .42, M.steelDark)); // exaustão
    for (let k = 0; k < 5; k++) gen.add(box(.28, 3.6, 4.75, M.steelDark, -4 + k * 2, 2.3, 0)); // aletas
    gens.add(gen);
  }
  gens.add(box(58, .8, 30, M.steelDark, 55, .6, 0));                               // piso da praça
  add(gens, {
    id: 'generators', system: 'power', name: 'Geradores principais (6×)',
    brief: 'Seis geradores diesel-elétricos em duas praças redundantes alimentam propulsores, torre e todo o navio.',
    detail: '<p>Arquitetura diesel-elétrica: os motores não giram hélice direto; geram eletricidade em 11 kV que alimenta propulsores, drawworks, bombas e hotelaria. Duas praças separadas garantem que uma falha não apague o navio (DP3).</p><p><b>DOCUMENTADO:</b> no Deepwater Aquila são 6 motores STX-MAN 16V32/40 acionando geradores de 7.650 kW × 11 kV.</p>',
    material: 'Motor diesel marítimo, alternador síncrono 11 kV',
    dimensions: '6 × 7.650 kW × 11 kV (Aquila) · conjunto ~15 × 4,6 m',
    standard: 'ABS/DNV Machinery · IMO Tier III (emissões)',
  });
  g.add(label('Geradores 11 kV', [55, 12, 0], '#7cfc00'));

  // quadros principais + VFDs
  const boards = new THREE.Group();
  for (const s of [-1, 1]) {
    boards.add(box(22, 5.4, 1.6, M.steelDark, 55, 4.2, s * 16.5));
    for (let i = 0; i < 8; i++)
      boards.add(box(2.2, 4.6, .25, i % 2 ? M.blue : M.yellow, 45.5 + i * 2.7, 4.2, s * 15.6));
    boards.add(box(16, 4.4, 2.2, M.blue, 20, 3.7, s * 14));                        // VFDs dos propulsores
  }
  add(boards, {
    id: 'switchboards', system: 'power', name: 'Quadros principais e VFDs',
    brief: 'Quadros de 11 kV distribuem a energia; conversores (VFD) controlam velocidade dos propulsores e do drawworks.',
    detail: '<p>Barramentos separados por bordo com disjuntores de interligação: em falha, o barramento sadio assume as cargas essenciais e o DP redistribui o empuxo.</p>',
    material: 'Quadros metálicos com arco interno testado, eletrônica de potência',
    dimensions: '11 kV · VFDs de MW por propulsor',
    standard: 'IEC 61439 · ABS/DNV Electrical',
  });

  // cabos de potência geradores -> quadros -> propulsores
  const cables = new THREE.Group();
  for (const [x, z] of genPos)
    cables.add(tubePath([[x + 8, 5, z], [55, 6.4, z > 0 ? 15 : -15]], .17, M.rubber));
  for (const x of [-88, 0, 88]) for (const s of [-1, 1])
    cables.add(tubePath([[20, 4.5, s * 14], [x * .55, 2.5, s * 13.4], [x, -4, s * 13]], .2, M.rubber, 40));
  add(cables, {
    id: 'power-cables', system: 'power', name: 'Cabos de potência',
    brief: 'Rotas de cabos de 11 kV dos geradores aos quadros e dos VFDs aos seis propulsores.',
    detail: '<p>Rotas redundantes separadas fisicamente por bordo: um incêndio ou alagamento de um lado não corta a energia do outro.</p>',
    material: 'Cobre com isolamento XLPE, armadura de aço, retardante de chama',
    dimensions: '11 kV · bandejas ao longo do casco',
    standard: 'IEC 60092 · ABS/DNV',
  });

  // ---------- sensores e referências DP ----------
  const sensors = new THREE.Group();
  for (const [x, z] of [[94, -6], [94, 6], [70, 0]]) {                            // antenas DGPS
    sensors.add(pipeBetween([x, Y + 22, z], [x, Y + 27, z], .09, M.steel));
    sensors.add(sphere(.55, M.white, x, Y + 27.6, z));
  }
  sensors.add(box(1.6, 1, 1.6, M.yellow, 8, 2, 0));                                // MRU (centro de movimento)
  for (const s of [-1, 1]) {                                                       // anemômetros
    sensors.add(pipeBetween([88, Y + 27, s * 17], [88, Y + 30.5, s * 17], .07, M.steel));
    for (let i = 0; i < 3; i++) {
      const cup = sphere(.3, M.white, 88 + Math.cos(i * 2.1) * .55, Y + 30.7, s * 17 + Math.sin(i * 2.1) * .55);
      sensors.add(cup);
    }
  }
  // transdutores acústicos no fundo do casco + alvos no leito
  for (const [x, z] of [[-30, -8], [30, 8], [0, -12]]) {
    sensors.add(cyl(.7, .9, 1.6, M.steelDark, x, -12.6, z, 12));
  }
  for (const [x, z] of [[-46, -34], [52, 30], [8, -58]]) {
    sensors.add(cyl(1.1, 1.4, 2.6, M.orange, x, -173.4, z, 10));                   // transponder no fundo
    sensors.add(sphere(.5, new THREE.MeshStandardMaterial({ color: 0xffaa00, emissive: 0xcc7700, emissiveIntensity: 1.6 }), x, -171.6, z));
  }
  add(sensors, {
    id: 'dp-sensors', system: 'dp', name: 'Sensores e referências DP',
    brief: 'DGPS, transdutores acústicos, MRU e anemômetros dizem ao DP onde o navio está e para onde o ambiente empurra.',
    detail: '<p>Redundância de referências independentes: satélite (DGPS), acústica submarina (transponders no fundo), inercial/giroscópios e sensores de vento. O computador DP funde tudo e comanda os propulsores.</p>',
    material: 'Eletrônica marinha, transdutores piezoelétricos',
    dimensions: 'Precisão de posição de poucos metros em 3.600 m',
    standard: 'IMO MSC/Circ.645 · DNV DYNPOS-AUTRO (DP3)',
  });
  g.add(label('Sensores DP', [88, Y + 34, 0], '#ff2fd6', .9));

  // footprint de posição no fundo do mar
  const footprint = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.RingGeometry(16, 17.2, 64),
    new THREE.MeshBasicMaterial({ color: 0xff2fd6, transparent: true, opacity: .5, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(8, -174.4, 0); footprint.add(ring);
  const ring2 = ring.clone(); ring2.scale.setScalar(1.9); ring2.material = ring.material.clone();
  ring2.material.opacity = .22; footprint.add(ring2);
  registry.animated.push((t) => { ring.material.opacity = .38 + Math.sin(t * 1.6) * .16; });
  add(footprint, {
    id: 'dp-footprint', system: 'dp', name: 'Footprint de posição DP',
    brief: 'Círculos de tolerância sobre o poço: o DP mantém o navio dentro deles, mesmo com vento, onda e corrente.',
    detail: '<p>Se o navio sair do círculo interno, alarmes sobem de nível e a operação de perfuração pode ser suspensa com desconexão de emergência do LMRP.</p>',
    material: '— (visualização)',
    dimensions: 'Raio operacional típico de poucos metros (modelo ampliado)',
    standard: 'IMO MSC/Circ.645',
  });

  // fluxo de potência e sinais
  const flow = (points, system, speed = 1) => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', .06);
    registry.flowPaths.push({ curve, system, speed });
  };
  for (const x of [-88, 0, 88]) for (const s of [-1, 1])
    flow([[55, 6, s * 15], [20, 4.5, s * 14], [x * .55, 2.5, s * 13.4], [x, -6, s * 13]], 'power', 1.2);
  flow([[94, Y + 28, 6], [94, Y + 24, 0], [88, Y + 24, -10]], 'dp', .7);
  flow([[0, -13, -12], [4, -80, -30], [8, -171, -58]], 'dp', .8);
  flow([[30, -13, 8], [44, -90, 22], [52, -171, 30]], 'dp', .8);

  const wash = new THREE.Group();
  for (const x of [-88, 0, 88]) for (const sd of [-1, 1]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(3.2, 16, 18, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x66d9ff, transparent: true, opacity: .3, depthWrite: false }));
    cone.position.set(x - 9, -13.5, sd * 13); cone.rotation.z = Math.PI / 2.25;
    wash.add(cone);
    registry.animated.push((t) => { cone.material.opacity = .2 + Math.abs(Math.sin(t * .8 + x)) * .18; });
  }
  add(wash, {
    id: 'thruster-wash', system: 'dp', name: 'Vetores de empuxo DP3',
    brief: 'Jatos dos seis propulsores azimutais reagindo a vento, onda e corrente para manter posição.',
    detail: '<p>O computador DP distribui empuxo e direção entre os propulsores. É assim — sem âncoras — que um drillship ultraprofundo fica parado sobre o poço e pode girar a proa para o vento.</p>',
    material: '— (visualização do jato)',
    dimensions: '6 × 5.500 kW (Aquila, documentado)',
    standard: 'IMO MSC/Circ.645 · DNV DYNPOS-AUTRO',
  });
  return g;
}
