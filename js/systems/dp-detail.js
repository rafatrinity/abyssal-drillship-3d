import * as THREE from 'three';
import { M, box, cyl, sphere, pipeBetween, tubePath, label } from '../builders.js?v=5.5.0';
import { registerPart, registry } from '../catalog.js?v=5.5.0';
import { DECK_Y } from '../ship.js?v=5.5.0';

// =====================================================================
// DP3 DETALHADO (issue #3) — sala de controle, redundância tripla de
// sensores, referência relativa, ADCP, vetores de empuxo, rosa de
// vento/corrente e cenário de pior falha (WCF).
// Pesquisa Gemini (docs/research/gemini-dp3-v55.txt), arbitrada:
// - taut-wire NÃO é referência em 3.000 m+ (limite típico ~300–400 m);
//   por isso ele não é modelado como sistema ativo do NS Abissal.
// - laser Fanbeam / radar RADius são referência RELATIVA (PSV/plataforma),
//   nunca posicionamento absoluto em mar aberto.
// - DP3: 3 giros, 3 MRU, 3 anemômetros, consoles redundantes + IJS + UPS.
// =====================================================================
const Y = DECK_Y;
const screenMat = new THREE.MeshStandardMaterial({ color: 0x06121f, emissive: 0x18c8e8, emissiveIntensity: 1.5, roughness: .4 });
const screenMat2 = new THREE.MeshStandardMaterial({ color: 0x14061f, emissive: 0xff2fd6, emissiveIntensity: 1.2, roughness: .4 });

export function buildDpDetail(scene) {
  const g = new THREE.Group(); scene.add(g);
  const add = (obj, m) => { g.add(obj); if (m) registerPart(obj, m); return obj; };
  const flow = (points, speed = .8) => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', .06);
    registry.flowPaths.push({ curve, system: 'dp', speed });
  };

  // ---------- sala de controle DP na ponte ----------
  const control = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const z = -9 + i * 9;
    control.add(box(1.6, 1.15, 3.4, M.steelDark, 102.5, Y + 22.7, z));            // console
    for (let s = 0; s < 3; s++) {
      const scr = box(.12, 1.05, 1.05, s === 1 ? screenMat2 : screenMat, 103.15, Y + 23.85, z - 1.15 + s * 1.15);
      scr.rotation.z = -.28; control.add(scr);
    }
    control.add(box(.9, .18, .9, M.rubber, 101.2, Y + 22.75, z));                 // cadeira do operador
    control.add(cyl(.09, .09, .65, M.steel, 101.2, Y + 22.35, z, 8));
    control.add(box(1.1, 2.2, 1.6, M.blue, 96.5, Y + 23.2, z));                   // gabinete do computador DP
  }
  // joystick independente (IJS) em pedestal separado, hardware próprio
  control.add(box(1.1, 1.25, 1.1, M.yellow, 100.5, Y + 22.75, 15.5));
  control.add(pipeBetween([100.5, Y + 23.35, 15.5], [100.9, Y + 23.95, 15.5], .07, M.steelDark));
  control.add(sphere(.22, M.pipeRed, 100.95, Y + 24.05, 15.5));
  for (let i = 0; i < 3; i++)                                                     // UPS dedicadas
    control.add(box(1.4, 2.4, 1.8, M.steelDark, 94.5, Y + 23.3, -13 + i * 2.4));
  add(control, {
    id: 'dp-control-room', system: 'dp', name: 'Sala de controle DP (ponte)',
    brief: 'Três consoles DP redundantes, joystick independente e UPS dedicadas comandam os propulsores a partir da ponte.',
    detail: '<p>O operador DP (DPO) supervisiona posição, rumo e consumo nos consoles; o modelo matemático funde DGPS, acústica, giros, MRU e vento e distribui o empuxo entre os seis azimutais. Se os computadores principais falharem, o joystick independente (IJS), em hardware e rotas separados, ainda comanda os propulsores manualmente.</p><p><b>DOCUMENTADO/REFERÊNCIA TÍPICA:</b> DP classe 3 exige computadores redundantes, IJS e UPS dedicadas (autonomia típica de 30 min) — IMO MSC.1/Circ.1580, DNV DYNPOS-AUTRO, IMCA M103/M166. <b>HIPÓTESE DE PROJETO:</b> arranjo dos consoles dentro da ponte do NS Abissal.</p>',
    material: 'Consoles de aço com telas, computadores DP redundantes, UPS e baterias',
    dimensions: '3 consoles + IJS + 3 UPS (hipótese de arranjo)',
    standard: 'IMO MSC.1/Circ.1580 · DNV DYNPOS-AUTRO · IMCA M103/M166',
  });
  g.add(label('Controle DP', [100, Y + 28.5, 0], '#ff2fd6', .85));

  // ---------- giroscópios e MRU triplicados, fisicamente separados ----------
  const gyroMru = new THREE.Group();
  for (const [x, y, z] of [[78, Y + 2.2, -14], [88, Y + 2.2, 14], [64, 4.2, 0]]) {
    gyroMru.add(box(2.6, .5, 2.6, M.steelDark, x, y - 1.1, z));                   // base
    gyroMru.add(sphere(.85, M.yellow, x - .7, y, z));                             // giroscópio (FOG/RLG)
    gyroMru.add(box(1.15, 1.15, 1.15, M.blue, x + .85, y - .25, z));             // MRU/VRS
    gyroMru.add(cyl(.16, .16, 1.5, M.steel, x, y + 1.1, z, 8));                  // antena/cabo
  }
  add(gyroMru, {
    id: 'dp-gyro-mru', system: 'dp', name: 'Giroscópios e MRU (3×)',
    brief: 'Três giroscópios de rumo e três unidades de referência de movimento, separados fisicamente, alimentam o modelo DP.',
    detail: '<p>Sem rumo e movimento confiáveis o DP não sabe para onde empurrar: os giros medem o rumo e as MRU medem pitch, roll e heave, compensando também as antenas DGPS e os transdutores acústicos. A votação entre os três descarta um sensor defeituoso sem perder a operação.</p><p><b>DOCUMENTADO:</b> DP3 exige no mínimo 3 sensores de rumo e 3 MRU/VRS independentes. <b>HIPÓTESE DE PROJETO:</b> posições dos conjuntos no NS Abissal.</p>',
    material: 'Giros de fibra óptica (FOG) ou laser (RLG), MRU inercial',
    dimensions: '3 conjuntos separados (boreste/bombordo/centro)',
    standard: 'IMO MSC.1/Circ.1580 · DNV DYNPOS-AUTRO',
  });

  // ---------- anemômetros ultrassônicos (3×) + ADCP de corrente ----------
  const windCurrent = new THREE.Group();
  for (const [x, y, z] of [[94, Y + 39.2, 0], [72, Y + 30, -18.5], [72, Y + 30, 18.5]]) {
    windCurrent.add(pipeBetween([x, y - 3.2, z], [x, y, z], .08, M.steel));
    windCurrent.add(cyl(.34, .34, .5, M.white, x, y + .25, z, 12));               // cabeça ultrassônica
    for (let i = 0; i < 3; i++)
      windCurrent.add(sphere(.13, M.steelDark, x + Math.cos(i * 2.1) * .42, y + .55, z + Math.sin(i * 2.1) * .42));
  }
  // ADCP no fundo do casco: feixes acústicos medem o perfil de corrente
  windCurrent.add(cyl(1.1, 1.3, 1.4, M.steelDark, 55, -12.4, 0, 16));
  const beamMat = new THREE.MeshBasicMaterial({ color: 0x2fd6c8, transparent: true, opacity: .16, depthWrite: false, side: THREE.DoubleSide });
  for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const beam = new THREE.Mesh(new THREE.ConeGeometry(7, 46, 14, 1, true), beamMat);
    beam.position.set(55 + Math.cos(a) * 8, -36, Math.sin(a) * 8);
    beam.rotation.z = Math.cos(a) * .34; beam.rotation.x = -Math.sin(a) * .34;
    windCurrent.add(beam);
  }
  registry.animated.push((t) => { beamMat.opacity = .11 + Math.abs(Math.sin(t * 1.1)) * .09; });
  add(windCurrent, {
    id: 'dp-wind-current', system: 'dp', name: 'Vento e corrente (anemômetros + ADCP)',
    brief: 'Três anemômetros ultrassônicos e um perfilador acústico de corrente (ADCP) antecipam as forças do ambiente.',
    detail: '<p>O DP usa feed-forward: em vez de só reagir ao desvio, ele prevê o empurrão do vento (anemômetros longe da esteira da torre) e da corrente (ADCP no casco mede velocidade por profundidade com efeito Doppler) e já posiciona os propulsores.</p><p><b>DOCUMENTADO:</b> mínimo de 3 anemômetros em DP3. <b>REFERÊNCIA TÍPICA:</b> 1–2 ADCP de casco. <b>HIPÓTESE DE PROJETO:</b> posições e feixes ilustrativos.</p>',
    material: 'Anemômetros ultrassônicos sem partes móveis, transdutor ADCP piezoelétrico',
    dimensions: '3 anemômetros · ADCP com feixes a ~20° (típico)',
    standard: 'IMO MSC.1/Circ.1580 · IMCA M103',
  });
  g.add(label('Vento/corrente', [72, Y + 35, 18.5], '#ff2fd6', .8));

  // ---------- referência relativa: laser Fanbeam + radar RADius ----------
  const relative = new THREE.Group();
  relative.add(box(1.3, 1.1, 1.3, M.white, 100, Y + 25.6, 20.6));                 // cabeça Fanbeam (asa da ponte)
  const lens = cyl(.34, .34, .3, screenMat2, 99.4, Y + 25.6, 21.35, 14);
  lens.rotation.x = Math.PI / 2; relative.add(lens);
  relative.add(sphere(.95, M.white, 96, Y + 27.6, 19.5));                         // antena RADius (domo)
  relative.add(cyl(.14, .14, 1.6, M.steel, 96, Y + 26.4, 19.5, 8));
  // refletor no PSV ao lado + feixe laser ilustrativo até ele
  relative.add(box(.7, .7, .7, M.yellow, -22, 23.5, 78));
  const beamLine = tubePath([[99.4, Y + 25.6, 21.5], [38, 38, 50], [-22, 23.5, 78]], .07,
    new THREE.MeshBasicMaterial({ color: 0xff3355, transparent: true, opacity: .55 }), 32);
  relative.add(beamLine);
  registry.animated.push((t) => { beamLine.material.opacity = .35 + Math.abs(Math.sin(t * 2.2)) * .35; });
  add(relative, {
    id: 'dp-relative-ref', system: 'dp', name: 'Referência relativa (laser/radar)',
    brief: 'Laser Fanbeam e radar RADius medem distância/rumo até o PSV ao lado — referência relativa, não absoluta.',
    detail: '<p>Durante transferência de carga com um PSV (ou aproximação de uma plataforma), o DP também usa referências relativas: o laser varre refletores no outro navio e o radar mede o alvo, dando posição relativa precisa em metros/centímetros.</p><p><b>REFERÊNCIA TÍPICA:</b> Fanbeam/CyScan e RADius servem só onde há alvo fixo próximo. Em mar aberto a 3.000 m quem manda é DGPS + acústica. <b>Correção registrada:</b> taut-wire (cabo tencionado) tem limite típico de ~300–400 m e NÃO é usado como referência primária em drillship ultraprofundo — por isso não aparece como sistema ativo aqui.</p>',
    material: 'Cabeça laser com varredura, antena radar, refletores prismáticos',
    dimensions: 'Alcance relativo típico de dezenas a centenas de metros',
    standard: 'IMCA M103/M166 (referências relativas)',
  });

  // ---------- vetores de empuxo por propulsor (alocação DP) ----------
  const vectors = new THREE.Group(); vectors.userData.noBatchSubtree = true;
  const arrowMat = new THREE.MeshBasicMaterial({ color: 0xff2fd6, transparent: true, opacity: .85 });
  const arrows = [];
  for (const x of [-88, 0, 88]) for (const s of [-1, 1]) {
    const a = new THREE.Group(); a.position.set(x, -19.5, s * 13);
    const shaft = box(9, .55, .55, arrowMat, 4.5, 0, 0); a.add(shaft);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(1.5, 3.6, 12), arrowMat);
    tip.rotation.z = -Math.PI / 2; tip.position.set(10.6, 0, 0); a.add(tip);
    vectors.add(a); arrows.push(a);
  }
  registry.animated.push((t) => arrows.forEach((a, i) => {
    a.rotation.y = Math.sin(t * .35 + i * 1.7) * .9 + (i % 2 ? .5 : -.5);         // azimute varia
    const k = .65 + Math.abs(Math.sin(t * .6 + i * 2.3)) * .6;                    // módulo varia
    a.scale.set(k, 1, 1);
  }));
  add(vectors, {
    id: 'dp-thrust-vectors', system: 'dp', name: 'Vetores de empuxo (alocação)',
    brief: 'Cada seta é o empuxo instantâneo de um azimutal: o DP otimiza direção e módulo dos seis ao mesmo tempo.',
    detail: '<p>A lógica de alocação resolve, várias vezes por segundo, quanto de força longitudinal, transversal e momento de guinada cada propulsor entrega, minimizando consumo e desgaste. Usa bias (pré-carga antagonista, para o azimute não passar pelo zero) e zonas proibidas, para o jato de um propulsor não bater no casco, no moonpool ou no vizinho.</p><p><b>DOCUMENTADO:</b> alocação otimizada com bias e setores proibidos é prática padrão de DP. <b>HIPÓTESE VISUAL:</b> setas e variação ilustrativas, sem modelo hidrodinâmico.</p>',
    material: '— (visualização)',
    dimensions: '6 vetores · 6 × 5.500 kW (Aquila, documentado)',
    standard: 'IMO MSC.1/Circ.1580 · IMCA M103',
  });

  // ---------- rosa de vento/corrente/rumo ----------
  const rose = new THREE.Group(); rose.userData.noBatchSubtree = true;
  rose.position.set(138, .7, -58);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xff2fd6, transparent: true, opacity: .5, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.RingGeometry(11.4, 12, 48), ringMat);
  ring.rotation.x = -Math.PI / 2; rose.add(ring);
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    rose.add(box(1.6, .18, .35, ringMat, Math.cos(a) * 10.6, 0, Math.sin(a) * 10.6)).children;
    rose.children[rose.children.length - 1].rotation.y = -a;
  }
  const mkArrow = (color, len) => {
    const a = new THREE.Group();
    const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .9 });
    a.add(box(len, .3, .7, m, len / 2, 0, 0));
    const tip = new THREE.Mesh(new THREE.ConeGeometry(1.1, 2.6, 10), m);
    tip.rotation.z = -Math.PI / 2; tip.position.set(len + 1.2, 0, 0); a.add(tip);
    rose.add(a); return a;
  };
  const windArrow = mkArrow(0x33bbff, 8);                                         // vento
  const currentArrow = mkArrow(0x2fd6c8, 6);                                      // corrente
  const headingArrow = mkArrow(0xffffff, 9.5);                                    // rumo da proa
  registry.animated.push((t) => {
    windArrow.rotation.y = .8 + Math.sin(t * .18) * .35;
    currentArrow.rotation.y = -.6 + Math.sin(t * .1 + 2) * .2;
    headingArrow.rotation.y = Math.sin(t * .07) * .06;
  });
  add(rose, {
    id: 'dp-env-rose', system: 'dp', name: 'Rosa de vento, corrente e rumo',
    brief: 'Azul: vento. Verde-água: corrente. Branco: rumo da proa. O DP gira o navio para a proa encarar o ambiente.',
    detail: '<p>Manter a proa voltada para a resultante de vento/onda/corrente (weather-vaning) reduz o empuxo necessário e o movimento do riser. A rosa resume o que os anemômetros, o ADCP e os giros estão medindo.</p><p><b>HIPÓTESE VISUAL:</b> direções ilustrativas animadas, sem dados reais.</p>',
    material: '— (visualização)',
    dimensions: 'Rosa Ø 24 m (modelo)',
    standard: 'IMCA M103 (operação DP)',
  });
  g.add(label('Vento · corrente · rumo', [138, 6, -58], '#ff2fd6', .8));

  // ---------- pior falha (WCF): grupos segregados ----------
  const wcf = new THREE.Group();
  const groupColors = [0xff3355, 0xffaa00, 0x33bbff];
  [-88, 0, 88].forEach((x, i) => {
    const m = new THREE.MeshBasicMaterial({ color: groupColors[i], transparent: true, opacity: .4, side: THREE.DoubleSide });
    const r = new THREE.Mesh(new THREE.RingGeometry(16.5, 17.4, 48), m);
    r.rotation.x = -Math.PI / 2; r.position.set(x, -21, 0); wcf.add(r);
    registry.animated.push((t) => { m.opacity = .3 + Math.abs(Math.sin(t * 1.3 + i)) * .22; });
  });
  add(wcf, {
    id: 'dp-wcf', system: 'dp', name: 'Pior falha DP3 (WCF)',
    brief: 'Os três anéis são grupos segregados de propulsores: perder um compartimento inteiro ainda mantém a posição.',
    detail: '<p>DP3 é definido pela pior falha única (Worst Case Failure): incêndio ou alagamento de um compartimento, com perda dos geradores, quadros e propulsores daquele grupo. Os grupos restantes têm de manter posição e rumo — ou permitir a desconexão segura do LMRP — dentro dos limites do ASOG da operação. Isso é provado por FMEA e gráficos de capacidade (footprint/CAP) em 360°.</p><p><b>DOCUMENTADO:</b> conceito WCF/FMEA/ASOG (IMO MSC.1/Circ.1580, IMCA M166). <b>HIPÓTESE DE PROJETO:</b> agrupamento popa/meio/proa ilustrado pelos anéis; a segregação real depende do arranjo elétrico final.</p>',
    material: '— (visualização dos grupos)',
    dimensions: '3 grupos segregados (hipótese)',
    standard: 'IMO MSC.1/Circ.1580 · IMCA M166 · DNV DYNPOS-AUTRO',
  });

  // ---------- fluxos de sinal ----------
  flow([[94, Y + 28, 6], [96, Y + 25, 4], [98, Y + 23.6, 2]], .8);                // DGPS -> controle
  flow([[78, Y + 3.4, -14], [86, Y + 12, -10], [95, Y + 22.8, -6]], .8);          // giro/MRU -> controle
  flow([[72, Y + 30.6, 18.5], [84, Y + 28, 14], [97, Y + 23.8, 8]], .8);          // vento -> controle
  flow([[55, -13, 0], [70, 4, 6], [92, Y + 20, 6], [98, Y + 23.4, 4]], .7);       // ADCP -> controle
  flow([[100, Y + 25.6, 20.6], [99, Y + 23.8, 12]], .9);                          // referência relativa -> controle
  for (const x of [-88, 0, 88]) for (const s of [-1, 1])
    flow([[98, Y + 23, s * 6], [60, 14, s * 12], [x * .6, 2, s * 13], [x, -10, s * 13]], 1); // controle -> propulsores

  return g;
}
