import * as THREE from 'three';
import { M, box, cyl, sphere, pipeBetween, label } from '../builders.js?v=5.21.0';
import { registerPart, registry } from '../catalog.js?v=5.21.0';
import { DECK_Y } from '../ship.js?v=5.21.0';

// =====================================================================
// DP3 — complemento (issue #3): MRU 3×, anemômetros 3×, radar relativo,
// joystick independente, vetores de empuxo e rosa de vento/corrente.
// Sala de controle/UPS/giros/laser/ADCP/grupos A-B-C ficam em power-dp.js
// (onda 2, v5.5.0); este arquivo NÃO duplica aquelas peças.
// Pesquisa Gemini (docs/research/gemini-dp3-v55.txt), arbitrada:
// - taut-wire NÃO é referência em 3.000 m+ (limite típico ~300–400 m);
//   o taut-wire modelado em power-dp.js é auxiliar/didático, nunca primário.
// - laser Fanbeam / radar RADius são referência RELATIVA (PSV/plataforma),
//   nunca posicionamento absoluto em mar aberto.
// - DP3: 3 giros, 3 MRU, 3 anemômetros, consoles redundantes + IJS + UPS.
// =====================================================================
const Y = DECK_Y;
const screenMat = new THREE.MeshStandardMaterial({ color: 0x06121f, emissive: 0x18c8e8, emissiveIntensity: 1.5, roughness: .4 });

export function buildDpDetail(scene) {
  const g = new THREE.Group(); scene.add(g);
  const add = (obj, m) => { g.add(obj); if (m) registerPart(obj, m); return obj; };
  const flow = (points, speed = .8) => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', .06);
    registry.flowPaths.push({ curve, system: 'dp', speed });
  };

  // ---------- MRU triplicadas, fisicamente separadas (giros em power-dp.js) ----------
  const gyroMru = new THREE.Group();
  for (const [x, y, z] of [[78, Y + 1.35, -14], [88, Y + 1.35, 14], [64, 4.2, 0]]) {
    gyroMru.add(box(2.6, .5, 2.6, M.steelDark, x, y - 1.1, z));                   // base
    gyroMru.add(box(1.15, 1.15, 1.15, M.blue, x, y - .25, z));             // MRU/VRS
  }
  add(gyroMru, {
    id: 'dp-mru', system: 'dp', name: 'MRU — referência de movimento (3×)',
    brief: 'Três unidades de referência de movimento (MRU/VRS), separadas fisicamente, medem pitch, roll e heave para o modelo DP.',
    detail: '<p>As MRU medem pitch, roll e heave e compensam o movimento das antenas DGPS e dos transdutores acústicos (o rumo vem dos giroscópios, peça própria). A votação entre as três descarta uma defeituosa sem perder a operação.</p><p><b>DOCUMENTADO:</b> DP3 exige no mínimo 3 sensores de rumo e 3 MRU/VRS independentes. <b>HIPÓTESE DE PROJETO:</b> posições dos conjuntos no NS Abissal.</p>',
    material: 'MRU inercial (acelerômetros/giros MEMS ou FOG)',
    dimensions: '3 conjuntos separados (boreste/bombordo/centro)',
    standard: 'IMO MSC.1/Circ.1580 · DNV DYNPOS-AUTRO',
  });

  // ---------- anemômetros ultrassônicos (3×) ----------
  const windCurrent = new THREE.Group();
  for (const [x, y, z] of [[94, Y + 39.2, 0], [72, Y + 30, -18.5], [72, Y + 30, 18.5]]) {
    windCurrent.add(pipeBetween([x, x === 94 ? y - 3.2 : Y + 21, z], [x, y, z], .08, M.steel)); // mastro desde o teto das acomodações (y=41)
    windCurrent.add(cyl(.34, .34, .5, M.white, x, y + .25, z, 12));               // cabeça ultrassônica
    for (let i = 0; i < 3; i++)
      windCurrent.add(sphere(.13, M.steelDark, x + Math.cos(i * 2.1) * .42, y + .55, z + Math.sin(i * 2.1) * .42));
  }
  add(windCurrent, {
    id: 'dp-anemometers', system: 'dp', name: 'Anemômetros ultrassônicos (3×)',
    brief: 'Três anemômetros ultrassônicos, longe da esteira da torre, antecipam a força do vento no modelo DP.',
    detail: '<p>O DP usa feed-forward: em vez de só reagir ao desvio, ele prevê o empurrão do vento e já posiciona os propulsores. Sensores ultrassônicos não têm partes móveis e ficam longe da esteira aerodinâmica da torre; a votação entre os três descarta um defeituoso.</p><p><b>DOCUMENTADO:</b> mínimo de 3 anemômetros em DP3. <b>HIPÓTESE DE PROJETO:</b> posições no mastro e no teto das acomodações.</p>',
    material: 'Anemômetros ultrassônicos sem partes móveis',
    dimensions: '3 cabeças ultrassônicas em mastros',
    standard: 'IMO MSC.1/Circ.1580 · IMCA M103',
  });
  g.add(label('Anemômetros DP', [72, Y + 35, 18.5], '#ff2fd6', .8));

  // ---------- referência relativa por radar (RADius; laser é peça em power-dp.js) ----------
  const relative = new THREE.Group();
  relative.add(sphere(.95, M.white, 94.5, Y + 28, 18));                         // antena RADius (domo)
  relative.add(cyl(.14, .14, .8, M.steel, 94.5, Y + 27.1, 18, 8)); // pedestal sobre o teto da ponte (y=46,7)
  add(relative, {
    id: 'dp-radar-reference', system: 'dp', name: 'Referência relativa por radar (RADius)',
    brief: 'Radar tipo RADius mede distância/rumo até alvos no PSV ao lado — referência relativa, não absoluta (o laser Fanbeam é peça própria).',
    detail: '<p>Durante transferência de carga com um PSV (ou aproximação de uma plataforma), o DP também usa referências relativas: o radar mede distância e rumo até transponders/alvos no outro navio, complementando o laser Fanbeam. Em mar aberto a 3.000 m, sem alvo próximo, quem manda é DGPS + acústica.</p><p><b>REFERÊNCIA TÍPICA:</b> RADius/Fanbeam servem só onde há alvo fixo próximo. <b>Correção registrada (pesquisa Gemini):</b> taut-wire tem limite típico de ~300–400 m e NÃO é referência primária em drillship ultraprofundo.</p>',
    material: 'Antena radar em domo, transponders no alvo',
    dimensions: 'Alcance relativo típico de dezenas a centenas de metros',
    standard: 'IMCA M103 (referências relativas)',
  });

  // ---------- joystick independente (IJS) na ponte ----------
  const ijs = new THREE.Group();
  ijs.add(box(1.1, 1.25, 1.1, M.yellow, 90.5, 42.725, 14.5));                       // pedestal (ponte x=83..96/z=±20)
  ijs.add(pipeBetween([90.5, 43.45, 14.5], [90.9, 44.05, 14.5], .07, M.steelDark));
  ijs.add(sphere(.22, M.pipeRed, 90.95, 44.15, 14.5));
  ijs.add(box(.1, .55, .85, screenMat, 91.08, 43.62, 14.5));                        // mini-display apoiado no pedestal, fora da haste
  add(ijs, {
    id: 'dp-ijs', system: 'dp', name: 'Joystick independente (IJS)',
    brief: 'Joystick em hardware e rotas separados: se os computadores DP caírem, o operador ainda comanda os propulsores.',
    detail: '<p>O IJS é a última linha manual do DP3: processador, alimentação e cabos próprios, sem passar pelos computadores A/B/C. Com ele o DPO mantém posição grosseira ou afasta o navio do poço enquanto o sistema principal é recuperado.</p><p><b>DOCUMENTADO:</b> joystick independente é exigência de DP classe 3 (IMO MSC.1/Circ.1580, DNV DYNPOS-AUTRO). <b>HIPÓTESE DE PROJETO:</b> pedestal em x=90,5/z=14,5 na ponte.</p>',
    material: 'Pedestal de aço, joystick com retorno por mola, eletrônica dedicada',
    dimensions: 'Pedestal ~1,1 × 1,1 × 1,25 m (hipótese)',
    standard: 'IMO MSC.1/Circ.1580 · DNV DYNPOS-AUTRO · IMCA M103',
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
  add(rose, {
    id: 'dp-env-rose', system: 'dp', name: 'Rosa de vento, corrente e rumo',
    brief: 'Azul: vento. Verde-água: corrente. Branco: rumo da proa. O DP gira o navio para a proa encarar o ambiente.',
    detail: '<p>Manter a proa voltada para a resultante de vento/onda/corrente (weather-vaning) reduz o empuxo necessário e o movimento do riser. A rosa resume o que os anemômetros, o ADCP e os giros estão medindo.</p><p><b>HIPÓTESE VISUAL:</b> direções ilustrativas animadas, sem dados reais.</p>',
    material: '— (visualização)',
    dimensions: 'Rosa Ø 24 m (modelo)',
    standard: 'IMCA M103 (operação DP)',
  });
  const roseLabel = label('Vento · corrente · rumo', [138, 6, -58], '#ff2fd6', .8);
  g.add(roseLabel);
  const roseMeshes = [];
  rose.traverse((o) => { if (o.isMesh) roseMeshes.push(o); });
  const setRoseVisible = (visible) => {
    rose.visible = visible;
    for (const m of roseMeshes) m.visible = visible;
  };
  let lastRoseVisible = false;
  setRoseVisible(false);
  roseLabel.visible = false;
  registry.animated.push((t, _dt, app) => {
    const show = Boolean(app && app.mode === 'xray' && app.activeSystems?.has('dp'));
    if (show !== lastRoseVisible) {
      lastRoseVisible = show;
      setRoseVisible(show);
    }
    // Reimpõe a visibilidade a cada frame para que updateLabels() em main.js não reexiba o rótulo fora do raio-X/DP.
    roseLabel.visible = show && Boolean(app?.labels);
    if (!show) return;
    windArrow.rotation.y = .8 + Math.sin(t * .18) * .35;
    currentArrow.rotation.y = -.6 + Math.sin(t * .1 + 2) * .2;
    headingArrow.rotation.y = Math.sin(t * .07) * .06;
  });

  // ---------- footprint de posição DP (issue #3) ----------
  // Complementa o footprint no fundo do mar (dp-footprint, power-dp.js),
  // sem duplicá-lo: aqui os limites normal/alerta/alarme + excursão.
  // Diagrama no plano d'água ao lado da rosa (138, -58), espelhado em
  // z=+58: anéis centrados no navio (raio 30 m) ficariam sob o casco
  // (228 m). Raios esquemáticos de excursão do ponto de referência.
  const footprint = new THREE.Group(); footprint.userData.noBatchSubtree = true;
  footprint.position.set(138, .7, 58);
  const flatRing = (r, color, opacity) => {
    const m = new THREE.Mesh(new THREE.RingGeometry(r - .45, r, 64),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.castShadow = false; m.receiveShadow = false;
    footprint.add(m); return m;
  };
  flatRing(12, 0x22c55e, .95);                                                  // normal
  flatRing(22, 0xfacc15, .9);                                                   // alerta
  flatRing(30, 0xef4444, .95);                                                  // alarme
  const sector = new THREE.Mesh(new THREE.CircleGeometry(30, 48, -Math.PI / 3, 2 * Math.PI / 3),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: .1, side: THREE.DoubleSide, depthWrite: false }));
  sector.rotation.x = -Math.PI / 2; sector.castShadow = false; sector.receiveShadow = false;
  footprint.add(sector);                                                        // setor de proa (+x)
  const excursion = sphere(.9, new THREE.MeshBasicMaterial({ color: 0xffffff }), 8, .5, 0);
  excursion.castShadow = false; excursion.receiveShadow = false;
  footprint.add(excursion);
  add(footprint, {
    id: 'dp-footprint-limits', system: 'dp', name: 'Footprint DP — limites de excursão',
    brief: 'Anéis de excursão do ponto de referência: verde normal (12 m), amarelo alerta (22 m), vermelho alarme (30 m), com setor de proa e ponto de excursão animado.',
    detail: '<p>O footprint resume quanto o navio pode sair do ponto sem comprometer a operação: dentro do anel verde a perfuração segue; no amarelo a tripulação prepara desconexão; no vermelho, desconecta-se o riser antes de danificá-lo. O setor azul marca a faixa de rumo preferencial com a proa ao mar e o ponto branco percorre uma excursão típica dentro do limite normal.</p><p><b>REFERÊNCIA TÍPICA:</b> limites de excursão/alerta/alarme por operação (ASOG) em DP. <b>HIPÓTESE VISUAL:</b> raios de 12/22/30 m e diagrama deslocado ao lado do navio para leitura; os limites reais dependem de lâmina d\'água, riser e estudo de capacidade DP.</p>',
    material: '— (visualização no plano d\'água)',
    dimensions: 'Raios esquemáticos 12/22/30 m · setor de proa 120°',
    standard: 'IMO MSC.1/Circ.1580 · IMCA M103',
  });
  const footprintLabel = label('Footprint DP · 12/22/30 m', [138, 6, 58], '#38bdf8', .85);
  g.add(footprintLabel);

  // ---------- cenário de falha DP3: perda de uma praça (issue #3) ----------
  // Praças reais (power-dp.js): geradores x=38/55/72 em z=±10,5 — uma
  // praça por bordo, separadas pela antepara longitudinal z=0. Volumes
  // translúcidos sobre cada praça; a perdida (vermelho) e a remanescente
  // (verde) alternam a cada 6 s pela fase de t (sincronizado com o
  // overlay em power-dp.js, mesma fórmula).
  const failure = new THREE.Group(); failure.userData.noBatchSubtree = true;
  const lostMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, emissive: 0xef4444, emissiveIntensity: .55, transparent: true, opacity: .38, depthWrite: false });
  const keptMat = new THREE.MeshStandardMaterial({ color: 0x14532d, emissive: 0x22c55e, emissiveIntensity: .45, transparent: true, opacity: .34, depthWrite: false });
  const roomVolumes = [-1, 1].map((s) => {
    const v = box(52, 7, 11, keptMat, 55, 4.5, s * 10.5);
    v.castShadow = false; v.receiveShadow = false; failure.add(v); return v;
  });
  const bulkhead = box(54, 8, .6, new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xfacc15, emissiveIntensity: .35, transparent: true, opacity: .28, depthWrite: false }), 55, 4.5, 0);
  bulkhead.castShadow = false; bulkhead.receiveShadow = false; failure.add(bulkhead);
  const banner = box(52, 2, 1, new THREE.MeshStandardMaterial({ color: 0x111827, emissive: 0x38bdf8, emissiveIntensity: .4, transparent: true, opacity: .88 }), 55, 10.5, 0);
  banner.castShadow = false; banner.receiveShadow = false; failure.add(banner);
  add(failure, {
    id: 'dp3-failure-scenario', system: 'dp', name: 'Cenário de falha DP3 — perda de uma praça',
    brief: 'Uma praça de máquinas perdida (vermelho) e a outra mantendo posição (verde), separadas pela antepara A-60; os lados alternam a cada 6 s.',
    detail: '<p>DP3 exige que nem incêndio nem alagamento de uma praça tirem o navio de posição: as duas praças (bombordo e boreste, geradores em z=±10,5) são separadas por antepara classe A-60 e rotas independentes, e a remanescente assume geração e propulsão dentro do footprint, com alarme e possível suspensão da perfuração.</p><p><b>DOCUMENTADO:</b> separação física e redundância após pior falha simples são o coração da classe DP3. <b>HIPÓTESE VISUAL:</b> volumes translúcidos e alternância de 6 s são didáticos; capacidade pós-falha real exige estudo WCF.</p>',
    material: '— (visualização sobre as praças reais)',
    dimensions: 'Volumes 52 × 7 × 11 m sobre geradores x=38..72, z=±10,5',
    standard: 'IMO MSC.1/Circ.1580 · DNV DYNPOS-AUTRO (DP3) · SOLAS II-2 (A-60)',
  });
  const failureLabel = label('Falha DP3 — praça perdida', [55, 14.5, 0], '#ff3355', .85);
  g.add(failureLabel);
  const vizMeshes = [];
  for (const grp of [footprint, failure]) grp.traverse((o) => { if (o.isMesh) vizMeshes.push(o); });
  footprint.visible = false; failure.visible = false;
  footprintLabel.visible = false; failureLabel.visible = false;
  registry.animated.push((t, _dt, app) => {
    const show = Boolean(app && app.mode === 'xray' && app.activeSystems?.has('dp'));
    footprint.visible = show; failure.visible = show;
    footprintLabel.visible = show && Boolean(app?.labels);
    failureLabel.visible = show && Boolean(app?.labels);
    if (!show) return;
    // applyMode() troca materiais por fluorescente/fantasma; a semântica
    // verde/amarelo/vermelho desta visualização é reimposta a cada frame.
    for (const m of vizMeshes) if (m.userData.origMaterial) m.material = m.userData.origMaterial;
    excursion.position.set(Math.cos(t * .35) * 8, .5, Math.sin(t * .7) * 4);
    const lostSide = Math.floor(t / 6) % 2;                                     // 0: bombordo perdida · 1: boreste
    roomVolumes[0].material = lostSide === 0 ? lostMat : keptMat;
    roomVolumes[1].material = lostSide === 1 ? lostMat : keptMat;
    banner.material.emissiveIntensity = .35 + Math.abs(Math.sin(t * 2.2)) * .45;
  });

  // ---------- fluxos de sinal (para a sala de controle em power-dp.js) ----------
  flow([[78, Y + 3.4, -14], [84, Y + 14, -8], [86.4, 44, -10]], .8);              // MRU -> computador A
  flow([[72, Y + 30.6, 18.5], [82, Y + 27, 12], [86.4, 44.5, 10]], .8);           // vento -> computador C
  flow([[94.5, Y + 28, 18], [92, Y + 25, 14], [88, 44.8, 8]], .8);              // RADius -> controle
  flow([[88, Y + 2.2, 14], [87, Y + 14, 10], [86.4, 44, 10]], .8);                 // MRU boreste -> computador C
  flow([[94, Y + 39.6, 0], [90, Y + 30, 2], [86.4, 44.5, 0]], .8);                 // anemômetro do mastro -> computador B
  flow([[90.5, 43.6, 14.5], [68, 28, 12], [40, 9, 14], [20, 4.5, 14]], 1);         // IJS -> VFDs (rota separada)

  return g;
}
