import * as THREE from 'three';
import { M, box, cyl, sphere, pipeBetween, tubePath, flange, valve, actuator, horizontalVessel, verticalVessel, lattice, railing, label } from '../builders.js?v=5.24.0';
import { registerPart, registry } from '../catalog.js?v=5.24.0';
import { DECK_Y } from '../ship.js?v=5.24.0';

// =====================================================================
// SISTEMA DE FLARE / QUEIMA — teste de poço (well test) em drillship
// Fluxo: poço/riser → choke manifold → ESD → separador de teste →
//        scrubber/KO drum → selo líquido → header → boom → queimador
//        (pilotos 24h + ignição) com cortina d'água/deluge de proteção.
// Referências: API 521/537, BP GIS 22-201, práticas Expro/SLB de well
// testing, datasheets de drillships de 7ª geração. Valores típicos,
// marcados como tal na interface — navio fictício, engenharia plausível.
// =====================================================================

const Y = DECK_Y;                 // convés principal
const TEST_X = -14;               // área de teste a ré da torre, boreste
const state = { flames: [], pilots: [], curtains: [], lights: [], smoke: null, panelLamps: [], tipLamps: [] };

// Falha/reacendimento de piloto DETERMINÍSTICO (sem Math.random): ciclo de
// 90 s por piloto, defasado de 15 s entre os 6 pilotos — um apaga por vez,
// o sensor UV/IR acusa, a ignição reacende com rampa tremulante. A janela
// de falha/reacendimento (3,4 s) é curta frente ao ciclo: o painel passa a
// maior parte do tempo em verde, como numa instalação saudável.
// Retorna intensidade 0..1 (0 = apagado, 0<k<1 = reacendendo).
function pilotIntensity(t, idx) {
  const phase = ((t + idx * 15) % 90 + 90) % 90;
  if (phase >= 84 && phase < 86.2) return 0;                       // falha
  if (phase >= 86.2 && phase < 87.4) {                             // reacendimento
    const k = (phase - 86.2) / 1.2;
    return k * (0.75 + 0.25 * Math.sin(t * 47 + idx * 9.1));
  }
  return 1;
}

function meta(id, name, brief, detail, material, dimensions, standard = 'API 521 / API 537 · ABS Drilling Systems') {
  return { id, system: 'flare', name, brief, detail, material, dimensions, standard };
}

export function buildFlare(scene) {
  const g = new THREE.Group(); scene.add(g);
  const add = (obj, m) => { g.add(obj); if (m) registerPart(obj, m); return obj; };

  // ---------- 1. Linha de fluxo do poço (flowline) ----------
  const flowline = new THREE.Group();
  flowline.add(tubePath([[8, Y + 10.5, 4], [2, Y + 10.5, 9], [-4, Y + 9, 13], [-9, Y + 6.5, 15.5], [TEST_X + 2, Y + 5.2, 16]], .30, M.pipe));
  flowline.add(tubePath([[8, Y + 10.5, -4], [2, Y + 10, -10], [-6, Y + 8, -14.5], [TEST_X + 2, Y + 5.2, -16]], .30, M.pipe));
  for (const s of [-1, 1]) {
    const f = flange(.48); f.position.set(-4, Y + 9, s * 13.2); f.rotation.x = Math.PI / 2.6 * s; flowline.add(f);
    flowline.add(box(1.4, 5.4, 1.4, M.steelDark, -4, Y + 2.7, s * 13.6));   // suporte
  }
  add(flowline, meta('flowline', 'Linha de fluxo do poço (flowline)',
    'Tubulação de alta pressão que traz o fluido do poço (óleo, gás e água) do riser/BOP até a área de teste.',
    '<p>Durante um teste de formação (DST/well test), o poço produz de forma controlada para a superfície. A flowline é a primeira tubulação de processo: pressão de trabalho de até 15.000 psi, com flanges API e suportes que absorvem vibração e expansão térmica.</p><p>Há linhas para os dois bordos, permitindo testar e queimar a favor do vento, longe das acomodações.</p>',
    'Aço carbono forjado / liga de alta resistência, flanges API 6A',
    'Ø 4″–6″ (114–168 mm) · 10.000–15.000 psi'));

  // sand trap + trocador de calor (well test completo)
  const sandTrap = new THREE.Group(); sandTrap.position.set(-16, Y, 16.5);
  sandTrap.add(cyl(1.5, 1.5, 5.6, M.steel, 0, 2.8, 0, 18));
  sandTrap.add(cyl(.5, 1.5, 1.6, M.steelDark, 0, -.4, 0, 18));
  const hx = cyl(1.15, 1.15, 7.5, M.pipeYellow, -6.5, 2.6, 0, 18); hx.rotation.z = Math.PI / 2; sandTrap.add(hx);
  sandTrap.add(pipeBetween([0, 5.2, 0], [-3.4, 4.4, 0], .26, M.pipe));
  sandTrap.add(pipeBetween([-10.2, 2.6, 0], [-13, 3.4, -1.5], .26, M.pipe));
  add(sandTrap, meta('sand-trap-hx', 'Desareiador e trocador de calor',
    'Antes do separador: o desareiador retira areia do poço e o trocador aquece o fluido após o choke.',
    '<p>A queda de pressão no choke resfria o fluido (efeito Joule-Thomson) e pode formar hidratos; o trocador a vapor mantém a temperatura. O desareiador protege válvulas e o separador da erosão por areia.</p>',
    'Vasos de pressão em aço carbono / liga',
    'Skid de well test típico · até 15.000 psi a montante',
    'API 14E (erosão) · ASME VIII'));
  g.add(label('Desareiador + HX', [-22, Y + 9.5, 16.5], '#ff8c1a', .85));

  // ---------- 2. Choke manifold + ESD ----------
  const choke = new THREE.Group();
  choke.position.set(TEST_X, Y, 16);
  choke.add(box(7.5, .5, 4.6, M.steelDark, 0, .25, 0));                    // skid
  for (const dx of [-2.4, 0, 2.4]) {
    choke.add(pipeBetween([dx, .5, -1.4], [dx, 3.4, -1.4], .24, M.pipe));
    choke.add(pipeBetween([dx, 3.4, -1.4], [dx, 3.4, 1.2], .24, M.pipe));
    const v = valve(.34); v.position.set(dx, 2.1, -1.4); choke.add(v);
    choke.add(cyl(.5, .5, 1.5, M.blue, dx, 4.4, .4));                      // choke ajustável
    choke.add(box(.9, .9, .5, M.steelDark, dx, 5.5, .4));                  // atuador do choke
  }
  choke.add(pipeBetween([-3.4, 3.4, 1.2], [3.4, 3.4, 1.2], .3, M.pipe));    // header comum
  const esdValve = valve(.5, M.pipeYellow); esdValve.position.set(3.4, 3.4, 1.2); choke.add(esdValve);
  const esdAct = actuator(.62); esdAct.position.set(3.4, 4.1, 1.2); choke.add(esdAct);
  choke.add(box(1.6, 2.2, .7, M.yellow, -3.9, 1.6, 1.6));                  // painel ESD local
  choke.add(sphere(.14, new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xaa0000 }), -3.9, 2.5, 1.98));
  add(choke, meta('choke-esd', 'Choke manifold e válvula ESD',
    'Conjunto de válvulas e chokes ajustáveis que controla a vazão/pressão do teste; a ESD fecha tudo em emergência em segundos.',
    '<p>O choke é uma restrição ajustável: abrindo e fechando, o engenheiro de teste controla a vazão do poço e mede pressão × vazão para estimar a produtividade do reservatório.</p><p>A válvula ESD (Emergency Shutdown), com atuador pneumático e acumuladores, isola o poço automaticamente em caso de fogo, gás detectado ou comando da sala de controle — fechamento típico em menos de 30 s.</p>',
    'Corpo forjado API 6A, internos de carboneto de tungstênio (erosão)',
    'Ø 4″ · 15.000 psi · skid 7,5 × 4,6 m'));
  g.add(label('Choke + ESD', [TEST_X, Y + 8.6, 16], '#ff7a1a'));

  // ---------- 3. Separador de teste (trifásico) ----------
  const sep = new THREE.Group(); sep.position.set(TEST_X - 13, Y + 3.4, 15);
  sep.add(horizontalVessel(11, 1.9, M.white));
  sep.add(tubePath([[5.5, 1.6, 0], [8.5, 2.4, .8], [11, 1.8, 1]], .3, M.pipe));   // entrada
  sep.add(cyl(.34, .34, 2.6, M.pipe, 3.2, 3.1, 0));                               // saída de gás
  const pcv = valve(.42, M.blue); pcv.position.set(3.2, 4.6, 0); sep.add(pcv);
  sep.add(cyl(.2, .2, 2.2, M.pipe, -3.4, -2.6, .8));                              // saída de óleo
  sep.add(cyl(.18, .18, 2.2, M.pipe, -4.6, -2.6, -.8));                           // saída de água
  for (const dx of [-4.4, 0, 4.4]) {                                              // visores de nível
    sep.add(cyl(.09, .09, 2.6, M.glass, dx, 0, 2.05, 10));
    sep.add(box(.3, .3, .3, M.steelDark, dx, 1.35, 2.05));
    sep.add(box(.3, .3, .3, M.steelDark, dx, -1.35, 2.05));
  }
  sep.add(box(2.2, 1.6, .6, M.steelDark, 0, .4, 2.3));                            // painel de instrumentos
  add(sep, meta('test-separator', 'Separador de teste trifásico',
    'Vaso de pressão que separa o fluido do poço em gás, óleo e água para medição durante o teste.',
    '<p>Por gravidade e tempo de residência, o gás sai pelo topo (e segue para o flare), o óleo pelo meio e a água pelo fundo. Medidores em cada saída quantificam a produção do poço — é o coração da medição do teste.</p><p>Internos: defletor de entrada, chicanas, extrator de névoa (demister) e vertedouro de óleo.</p>',
    'Aço carbono SA-516 Gr.70, internos em inox 316L',
    'Ø 3,8 m × 11 m · ~1.440 psi (99 bar) típico',
    'ASME VIII Div.1 · API 12J'));
  g.add(label('Separador de teste', [TEST_X - 13, Y + 10.6, 15], '#ff7a1a'));

  // tubulação separador -> scrubber (gás) e óleo -> tanque/queimador
  const gasLine = new THREE.Group();
  gasLine.add(tubePath([[TEST_X - 9.8, Y + 8, 15], [TEST_X - 16, Y + 9.4, 15.6], [TEST_X - 22, Y + 9.4, 15.8], [TEST_X - 25.5, Y + 8.2, 15.8]], .34, M.pipeYellow));
  gasLine.add(tubePath([[TEST_X - 16.4, Y + 1.2, 15.8], [TEST_X - 20, Y + 1, 17.6], [TEST_X - 27, Y + 1, 18.2]], .22, M.pipeRed));
  add(gasLine, meta('gas-line', 'Linha de gás do separador',
    'Leva o gás separado (amarelo) ao scrubber/KO drum e o óleo (vermelho) ao tanque de teste ou ao queimador de óleo.',
    '<p>Código de cores de tubulação offshore: amarelo para gás combustível/flare, vermelho para hidrocarboneto líquido. A linha de gás é dimensionada para a vazão máxima do teste sem arrastar líquido.</p>',
    'Aço carbono ASTM A106 Gr.B, pintura epóxi',
    'Ø 8″–12″ (gás) · Ø 4″–6″ (óleo)'));

  // ---------- 4. Scrubber / KO drum ----------
  const ko = new THREE.Group(); ko.position.set(TEST_X - 27, Y, 15.8);
  ko.add(verticalVessel(10.5, 1.85, M.white));
  ko.add(tubePath([[0, 12.2, 0], [-3, 12.6, .4], [-6, 10.4, .7], [-6, 8.2, .7]], .4, M.pipeYellow)); // saída do KO ligada fisicamente ao selo líquido
  // Internos do KO drum (filhos registrados ANTES do pai): vaso Ø3,7×10,5 m,
  // entrada lateral em (+2,04; 8,19), saída de gás no topo — tudo dentro do
  // raio interno 1,85 m, visível no raio-X.
  const koDeflector = new THREE.Group();
  koDeflector.add(box(.14, 2.3, 2.3, M.steel, .95, 8.19, 0));                      // placa defletora frente à entrada
  koDeflector.add(box(.6, .14, .14, M.steelDark, 1.3, 9.15, .8));                  // suportes à parede (canto r=1,82 < 1,85)
  koDeflector.add(box(.6, .14, .14, M.steelDark, 1.3, 7.23, -.8));
  const koInletNozzle = cyl(.34, .34, 1.1, M.pipe, 1.55, 8.19, 0, 14);
  koInletNozzle.rotation.z = Math.PI / 2; koDeflector.add(koInletNozzle);          // bocal interno da entrada
  ko.add(koDeflector);
  registerPart(koDeflector, meta('ko-inlet-deflector', 'Defletor de entrada do KO drum',
    'Placa interna que quebra o jato de entrada e força a primeira separação por impacto/gravidade.',
    '<p>O gás entra tangencialmente e bate no defletor: as gotas maiores escorrem para o fundo e o gás sobe desacelerado. Sem defletor, o jato atravessaria o vaso e arrastaria líquido direto ao demister.</p><p><b>REFERÊNCIA TÍPICA:</b> interno padrão de scrubber (API 12J); dimensões cenográficas dentro do vaso Ø 3,7 m.</p>',
    'Chapa de aço carbono / inox 316L', 'Placa 2,3 × 2,3 m frente ao bocal de entrada', 'API 12J · REFERÊNCIA TÍPICA'));
  const koDemister = new THREE.Group();
  koDemister.add(cyl(1.55, 1.55, .38, M.steel, 0, 9.72, 0, 28));                   // colchão de malha
  const koDemRing = new THREE.Mesh(new THREE.TorusGeometry(1.58, .07, 8, 36), M.steelDark);
  koDemRing.rotation.x = Math.PI / 2; koDemRing.position.y = 9.5; koDemRing.castShadow = true;
  koDemister.add(koDemRing);                                                       // anel de suporte
  for (let i = -2; i <= 2; i++) koDemister.add(box(2.9 - Math.abs(i) * .55, .07, .12, M.steelDark, 0, 9.47, i * .62)); // grade de apoio
  ko.add(koDemister);
  registerPart(koDemister, meta('ko-demister', 'Demister (extrator de névoa) do KO drum',
    'Colchão de malha metálica no topo que coalesce a névoa fina antes da saída de gás.',
    '<p>As microgotas colidem nos fios da malha, coalescem e gotejam de volta. É a última barreira contra líquido no queimador — demister entupido ou inundado é causa clássica de “chuva de óleo” no flare.</p><p><b>REFERÊNCIA TÍPICA:</b> malha de inox 316L sobre grade de apoio, abaixo da saída de gás.</p>',
    'Malha de arame inox 316L, grade e anel em aço carbono', 'Ø 3,1 m × 0,38 m de colchão', 'API 12J · REFERÊNCIA TÍPICA'));
  const koLiquidMat = new THREE.MeshStandardMaterial({ color: 0xd98a1f, transparent: true, opacity: .45, roughness: .25, depthWrite: false });
  const koInventory = new THREE.Group();
  const koLiquid = cyl(1.58, 1.58, 1.9, koLiquidMat, 0, 1.2, 0, 28);
  koLiquid.userData.noBatch = true; koLiquid.castShadow = false;
  koInventory.add(koLiquid);                                                       // inventário translúcido (nível ~2,15 m)
  ko.add(koInventory);
  registerPart(koInventory, meta('ko-liquid-inventory', 'Inventário líquido do KO drum',
    'Líquido coletado no fundo do vaso (translúcido no modelo), drenado por nível para o tanque de drenos.',
    '<p>Volume de retenção entre o nível baixo (selo contra passagem de gás) e o nível alto (alarme/trip). O nível exibido é <b>HIPÓTESE DE PROJETO</b> cenográfica — sem cálculo de tempo de residência.</p>',
    'Hidrocarboneto líquido / água produzida (representação)', 'Nível ~2,15 m · Ø interno 3,16 m', 'API 12J · HIPÓTESE DE PROJETO'));
  const koLevel = new THREE.Group();
  koLevel.add(cyl(.09, .09, 3.2, M.glass, 1.42, 2.7, 1.68, 10));                   // visor tubular externo
  koLevel.add(cyl(.055, .055, 2.5, koLiquidMat, 1.42, 1.55, 1.68, 8));             // coluna de líquido no visor
  koLevel.add(pipeBetween([1.42, 4.3, 1.68], [.95, 4.3, 1.12], .07, M.pipe));      // tomadas ao vaso
  koLevel.add(pipeBetween([1.42, 1.1, 1.68], [.95, 1.1, 1.12], .07, M.pipe));
  koLevel.add(box(.55, .8, .4, M.steelDark, 1.95, 2.7, 1.95));                     // transmissor LT
  koLevel.add(sphere(.09, new THREE.MeshStandardMaterial({ color: 0x22ff88, emissive: 0x0a6622 }), 1.95, 3.25, 2.17));
  koLevel.add(tubePath([[1.95, 2.3, 1.95], [2.3, 1.2, 2.3], [2.3, .35, 2.3]], .045, M.rubber)); // cabo de sinal
  ko.add(koLevel);
  registerPart(koLevel, meta('ko-level-transmitter', 'Nível do KO drum — visor e LT',
    'Visor tubular externo + transmissor de nível que comanda dreno automático e alarmes de nível alto/baixo.',
    '<p>Nível alto inunda o demister e arrasta líquido ao flare; nível baixo perde o selo e o gás escapa pelo dreno. O LT comanda a válvula de dreno e gera alarmes/trip no painel do flare.</p><p><b>REFERÊNCIA TÍPICA:</b> câmara externa (bridle) com visor e LT; faixa cenográfica.</p>',
    'Visor de vidro borossilicato, LT em inox 316', 'Faixa visual ~1,1–4,3 m', 'ISA 5.1 · REFERÊNCIA TÍPICA'));
  const koDrain = new THREE.Group();
  koDrain.add(pipeBetween([.75, .75, .95], [2.15, .75, 2.05], .15, M.pipeRed));    // saída do fundo/saia
  const koDrainValve = valve(.34); koDrainValve.position.set(2.3, .75, 2.2); koDrain.add(koDrainValve);
  const koDrainAct = actuator(.4); koDrainAct.position.set(2.3, 1.35, 2.2); koDrain.add(koDrainAct);
  koDrain.add(tubePath([[2.45, .75, 2.35], [3.1, .55, 2.9], [3.1, .3, 3.4]], .14, M.pipeRed)); // p/ tanque de drenos (sem furar o convés)
  const koDrainFlange = flange(.26); koDrainFlange.position.set(3.1, .3, 3.45); koDrainFlange.rotation.x = Math.PI / 2; koDrain.add(koDrainFlange);
  ko.add(koDrain);
  registerPart(koDrain, meta('ko-drain', 'Dreno automático do KO drum',
    'Válvula atuada por nível que escoa o líquido coletado para o tanque de drenos.',
    '<p>Abre por nível alto e fecha por nível baixo, mantendo o selo líquido do fundo. Falha fechada inunda o vaso; falha aberta manda gás para o tanque de drenos — por isso atuador com posição de falha definida.</p><p><b>REFERÊNCIA TÍPICA:</b> rota cenográfica até a área do tanque de drenos.</p>',
    'Aço carbono, válvula esfera atuada pneumaticamente', 'Ø visual 0,3 m', 'API 521 · REFERÊNCIA TÍPICA'));
  add(ko, meta('ko-drum', 'Scrubber / KO drum (vaso knockout)',
    'Vaso vertical que retira as últimas gotas de líquido do gás antes do queimador, protegendo a chama e o convés.',
    '<p>Líquido arrastado para o flare apaga a chama, gera fumaça e pode “chover” óleo queimando sobre o navio. O KO drum desacelera o gás, condensa e coleta esse líquido no fundo, com demister no topo e dreno automático por nível.</p><p>É item obrigatório do sistema de flare em qualquer instalação offshore.</p>',
    'Aço carbono SA-516, demister em malha de inox 316L',
    'Ø 3,7 m × 10,5 m de altura'));
  g.add(label('KO drum / scrubber', [TEST_X - 27, Y + 15.4, 15.8], '#ff7a1a'));

  // ---------- 5. Selo líquido + header do flare ----------
  const seal = new THREE.Group(); seal.position.set(TEST_X - 33, Y, 16.5);
  seal.add(verticalVessel(6.5, 1.35, M.blue));
  seal.add(tubePath([[2.6, 7.6, 0], [6, 9.8, .5], [9.5, 10.6, 1]], .42, M.pipeYellow));
  // Internos do selo (filhos antes do pai): vaso Ø2,7×6,5 m; a saída do KO
  // chega pelo topo no eixo (mundo -47, Y+8,2, 16,5) e o dip leg mergulha
  // no inventário — é esse mergulho que forma o sifão anti-flashback.
  const sealDipLeg = new THREE.Group();
  sealDipLeg.add(cyl(.34, .34, 6.6, M.pipeYellow, 0, 4.9, 0, 16));                 // dip leg y 1,6–8,2
  const sealSparger = new THREE.Mesh(new THREE.TorusGeometry(.52, .11, 10, 28), M.pipeYellow);
  sealSparger.rotation.x = Math.PI / 2; sealSparger.position.y = 1.72; sealSparger.castShadow = true;
  sealDipLeg.add(sealSparger);                                                     // anel sparger submerso
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    sealDipLeg.add(pipeBetween([Math.cos(a) * .3, 1.72, Math.sin(a) * .3], [Math.cos(a) * .72, 1.58, Math.sin(a) * .72], .055, M.steelDark));
  }
  seal.add(sealDipLeg);
  registerPart(sealDipLeg, meta('seal-dip-leg', 'Dip leg e sparger do selo líquido',
    'Tubo de mergulho com anel sparger: o gás borbulha pelo líquido e a chama não consegue retornar.',
    '<p>A profundidade de mergulho define a pressão que o selo suporta sem deixar o gás passar “a seco”. O sparger distribui o borbulhamento e evita golfadas. Se o nível cair abaixo da boca do dip leg, o selo se perde — daí o controle de nível e a reposição.</p><p><b>REFERÊNCIA TÍPICA:</b> arranjo clássico de liquid seal drum (API 521/537); mergulho cenográfico.</p>',
    'Aço carbono, sparger em inox 316', 'Dip leg Ø 0,68 m · mergulho ~1,0 m', 'API 521 / API 537 · REFERÊNCIA TÍPICA'));
  const sealLiquidMat = new THREE.MeshStandardMaterial({ color: 0x2e7fc2, transparent: true, opacity: .42, roughness: .2, depthWrite: false });
  const sealInventory = new THREE.Group();
  const sealLiquid = cyl(1.13, 1.13, 2.45, sealLiquidMat, 0, 1.48, 0, 28);
  sealLiquid.userData.noBatch = true; sealLiquid.castShadow = false;
  sealInventory.add(sealLiquid);                                                   // inventário translúcido (nível ~2,7 m)
  seal.add(sealInventory);
  registerPart(sealInventory, meta('seal-liquid-inventory', 'Inventário do selo líquido',
    'Coluna de líquido (translúcida no modelo) que forma a barreira anti-flashback e anti-entrada de ar.',
    '<p>Nível controlado automaticamente: evaporação e arraste são compensados pela reposição. Nível exibido é <b>HIPÓTESE DE PROJETO</b> cenográfica.</p>',
    'Água/glicol ou óleo de selo (representação)', 'Nível ~2,7 m · Ø interno 2,26 m', 'API 521 · HIPÓTESE DE PROJETO'));
  const sealLevel = new THREE.Group();
  sealLevel.add(cyl(.09, .09, 3.4, M.glass, 1.08, 2.5, 1.18, 10));                 // indicador externo
  sealLevel.add(cyl(.055, .055, 2.3, sealLiquidMat, 1.08, 1.55, 1.18, 8));
  sealLevel.add(pipeBetween([1.08, 4.2, 1.18], [.72, 4.2, .78], .07, M.pipe));
  sealLevel.add(pipeBetween([1.08, .85, 1.18], [.72, .85, .78], .07, M.pipe));
  sealLevel.add(box(.5, .75, .38, M.steelDark, 1.55, 2.5, 1.45));                  // LT do selo
  sealLevel.add(sphere(.085, new THREE.MeshStandardMaterial({ color: 0x22ff88, emissive: 0x0a6622 }), 1.55, 3.02, 1.66));
  seal.add(sealLevel);
  registerPart(sealLevel, meta('seal-level-indicator', 'Indicador e LT de nível do selo',
    'Visor externo + transmissor que vigiam o nível do selo e comandam a reposição.',
    '<p>Nível baixo = selo perdido (risco de flashback e entrada de ar no header); nível alto = contrapressão excessiva no header. Alarmes e reposição automática mantêm a faixa.</p><p><b>REFERÊNCIA TÍPICA:</b> câmara externa com visor e LT.</p>',
    'Vidro borossilicato, LT em inox 316', 'Faixa visual ~0,85–4,2 m', 'ISA 5.1 · REFERÊNCIA TÍPICA'));
  const sealMakeup = new THREE.Group();
  sealMakeup.add(tubePath([[.72, .85, .78], [1.6, .6, -.6], [2.6, .55, -4.2], [3.0, .8, -7.6], [3.0, 1.15, -8.1]], .1, M.blue)); // reposição vinda da área do tanque de drenos
  const sealMakeupValve = valve(.26, M.blue); sealMakeupValve.position.set(1.85, .62, -1.7); sealMakeup.add(sealMakeupValve);
  const sealCheck = cyl(.17, .24, .55, M.steelDark, 2.35, .58, -3.1, 12); sealCheck.rotation.x = Math.PI / 2.4; sealMakeup.add(sealCheck); // retenção
  seal.add(sealMakeup);
  registerPart(sealMakeup, meta('seal-makeup', 'Reposição (make-up) do selo líquido',
    'Linha com válvula de controle e retenção que repõe o líquido evaporado/arrastado do selo.',
    '<p>Alimentada a partir da área do tanque de drenos, abre por nível baixo e fecha na faixa normal. A retenção impede retorno de gás pela linha de reposição.</p><p><b>HIPÓTESE DE PROJETO:</b> rota cenográfica rente ao convés.</p>',
    'Aço carbono / Cu-Ni, válvula de controle', 'Ø visual 0,2 m', 'API 521 · HIPÓTESE DE PROJETO'));
  add(seal, meta('liquid-seal', 'Selo líquido (liquid seal drum)',
    'Barreira de líquido que impede o retorno de chama (flashback) e a entrada de ar no header do flare.',
    '<p>Um nível controlado de líquido forma um “sifão” industrial: o gás borbulha e passa, mas a chama não consegue voltar pela tubulação nem o ar entrar e formar mistura explosiva dentro do header. Junto com a purga contínua de gás inerte/combustível, mantém o sistema seguro 24h.</p>',
    'Aço carbono, nível com controle automático',
    'Ø 2,7 m × 6,5 m'));

  const header = new THREE.Group();
  // header principal ao longo do bordo, do selo até a base dos booms
  header.add(tubePath([
    [TEST_X - 33, Y + 8.6, 17.5], [TEST_X - 24, Y + 10.8, 18.6], [TEST_X - 8, Y + 11.2, 19],
    [2, Y + 11.2, 19.2], [16, Y + 11.6, 19.4], [24, Y + 12.4, 19.6],
  ], .46, M.pipeYellow, 96));
  for (const x of [-38, -26, -14, -2, 10, 20]) {
    header.add(box(1.1, 11.2, 1.1, M.steelDark, x, Y + 5.6, 19.1));               // suportes
    header.add(box(2.2, .5, 2.2, M.steelDark, x, Y + .25, 19.1));
  }
  // ramal para o boom de bombordo (cruza sob o drill floor)
  header.add(tubePath([[16, Y + 11.6, 19.4], [20, Y + 10.4, 8], [22, Y + 10.4, -8], [24, Y + 12.4, -19.6]], .4, M.pipeYellow, 64));
  add(header, meta('flare-header', 'Header do flare',
    'Tubulação principal (amarela) que coleta o gás e o leva aos queimadores dos dois bordos.',
    '<p>Dimensionado para a maior vazão de alívio/teste sem contrapressão excessiva, com inclinação para drenar líquidos de volta ao KO drum e sem “bolsões” onde líquido possa acumular. Suportes deslizantes absorvem a expansão térmica.</p>',
    'Aço carbono A106 Gr.B, pintura amarela de identificação',
    'Ø 18″–24″ (457–610 mm) típico · ~70 m de rota'));
  g.add(label('Header do flare', [-8, Y + 14.6, 19.2], '#ff7a1a'));

  // ---------- 6. Booms + queimadores (boreste e bombordo) ----------
  const boomTips = [];
  for (const s of [1, -1]) {
    const sideName = s > 0 ? 'boreste' : 'bombordo';
    const boom = new THREE.Group();
    const base = [24, Y + 12.4, s * 19.6];
    const tip = [30, Y + 24, s * 58];
    boom.add(box(6, 12.4, 6, M.steelDark, 24, Y + 6.2, s * 19.6));                // pedestal
    boom.add(lattice(base, tip, 3.6, 1.5, M.steel, 9));                            // treliça
    boom.add(pipeBetween([24, Y + 19, s * 19.6], [28.5, Y + 22.6, s * 47], .09, M.steelDark)); // tirantes
    boom.add(pipeBetween([20, Y + 12.4, s * 19.6], [28.5, Y + 22.6, s * 47], .09, M.steelDark));
    // Linhas de processo registradas separadamente para picking/metadados.
    const gasRun = new THREE.Group();
    gasRun.add(tubePath([[24, Y + 13.4, s * 19.6], [26.5, Y + 18.6, s * 38], [29.4, Y + 23.2, s * 55], tip], .42, M.pipeYellow, 48));
    boom.add(gasRun);
    registerPart(gasRun, meta(`flare-boom-gas-${sideName}`, `Linha de gás do boom — ${sideName}`,
      'Conduz gás combustível do header até o queimador.',
      '<p>Linha de gás do queimador, acompanhando a treliça do boom. A vazão exibida no FT correspondente é demonstrativa.</p><p><b>REFERÊNCIA TÍPICA:</b> geometria e material são conceituais; diâmetro e pressão de projeto dependem de cálculo hidráulico e de radiação.</p>',
      'Aço carbono com revestimento de identificação amarelo', 'Rota aproximada de 40 m · diâmetro visual 0,84 m (não dimensionamento)',
      'API 521 / API 537 · REFERÊNCIA TÍPICA'));
    const oilRun = new THREE.Group();
    oilRun.add(tubePath([[23, Y + 12.8, s * 19], [26, Y + 17.8, s * 38], [29, Y + 22.4, s * 54.5]], .17, M.pipeRed, 40));
    boom.add(oilRun);
    registerPart(oilRun, meta(`flare-boom-oil-${sideName}`, `Linha de óleo do queimador — ${sideName}`,
      'Alimenta o queimador de líquidos/óleo com combustível líquido.',
      '<p>Rota visual de alimentação do queimador de óleo. Não representa vazão, pressão ou capacidade de atomização especificadas.</p><p><b>HIPÓTESE DE PROJETO:</b> dimensões e arranjo cenográficos.</p>',
      'Aço carbono / liga compatível com hidrocarboneto líquido', 'Rota aproximada de 40 m · diâmetro visual 0,34 m',
      'API 521 / API 537 · HIPÓTESE DE PROJETO'));
    const atomRun = new THREE.Group();
    atomRun.add(tubePath([[25, Y + 12.8, s * 20.2], [27, Y + 18, s * 38], [29.8, Y + 22.6, s * 54.5]], .15, M.blue, 40));
    boom.add(atomRun);
    registerPart(atomRun, meta(`flare-boom-atomization-${sideName}`, `Linha de água de atomização — ${sideName}`,
      'Conduz água para atomização/resfriamento do queimador.',
      '<p>Rota conceitual de água associada ao queimador. Não é a tubulação da cortina d’água, que possui conjunto próprio.</p><p><b>HIPÓTESE DE PROJETO:</b> vazão e pressão não especificadas.</p>',
      'Cu-Ni/inox, referência típica para serviço com água do mar', 'Rota aproximada de 40 m · diâmetro visual 0,30 m',
      'NFPA 15 / API 537 · HIPÓTESE DE PROJETO'));
    // --- base, contraventamento, passarela apoiada e abraçadeiras ---
    // Eixo real do boom base->ponta; lateral horizontal p/ fora (+x nos dois bordos).
    const boomAxis = new THREE.Vector3(tip[0] - base[0], tip[1] - base[1], tip[2] - base[2]);
    const boomDir = boomAxis.clone().normalize();
    const boomSide = new THREE.Vector3(boomAxis.z, 0, -boomAxis.x).normalize();
    if (boomSide.x < 0) boomSide.negate();
    const boomPoint = (t, sideOff = 0, upOff = 0) => new THREE.Vector3(
      base[0] + boomAxis.x * t + boomSide.x * sideOff,
      base[1] + boomAxis.y * t + upOff,
      base[2] + boomAxis.z * t + boomSide.z * sideOff);
    const arr = (v) => [v.x, v.y, v.z];
    const boomBase = new THREE.Group();
    boomBase.add(box(7.2, .55, 7.2, M.steelDark, 24, Y + .28, s * 19.6));          // placa de base
    for (const dx of [-3.1, 3.1]) for (const dz of [-3.1, 3.1])
      boomBase.add(cyl(.17, .17, .85, M.steel, 24 + dx, Y + .75, s * 19.6 + dz, 10)); // chumbadores
    for (const dx of [-2.2, 2.2]) {                                                // enrijecedores do pedestal
      const gusset = box(.28, 4.6, 2.6, M.steelDark, 24 + dx, Y + 2.6, s * 19.6);
      gusset.rotation.x = s * .42; boomBase.add(gusset);
    }
    const slewRing = cyl(2.7, 2.9, .85, M.steel, 24, Y + 12.55, s * 19.6, 24);     // anel de giro sobre o pedestal
    boomBase.add(slewRing);
    for (const dx of [-1.55, 1.55])
      boomBase.add(box(.45, 2.5, 3.4, M.steelDark, 24 + dx, Y + 13.9, s * 19.6));  // bochechas da articulação
    const hingePin = cyl(.34, .34, 3.9, M.steel, 24, Y + 14.3, s * 19.6, 14);
    hingePin.rotation.z = Math.PI / 2; boomBase.add(hingePin);                     // pino de articulação (eixo x)
    boom.add(boomBase);
    registerPart(boomBase, meta(`flare-boom-base-${sideName}`, `Base e articulação do boom — ${sideName}`,
      'Placa de base com chumbadores, pedestal enrijecido, anel de giro e pino de articulação da lança.',
      '<p>A base transfere o momento de tombamento da lança de ~40 m (peso próprio + vento + empuxo da chama) para a estrutura do convés. O pino permite içar/abaixar o boom para manutenção do queimador.</p><p><b>HIPÓTESE DE PROJETO:</b> arranjo cenográfico sobre o pedestal existente.</p>',
      'Aço estrutural, pino em aço-liga', 'Placa 7,2 × 7,2 m · anel Ø 5,4 m', 'API 537 · HIPÓTESE DE PROJETO'));
    const boomBracing = new THREE.Group();
    boomBracing.add(box(2.4, .8, 2.4, M.steelDark, 17.8, Y + .4, s * 16.2));       // bloco de ancoragem no convés
    boomBracing.add(pipeBetween([17.8, Y + .8, s * 16.2], arr(boomPoint(.42, 0, -.6)), .11, M.steelDark)); // contraventamento principal
    boomBracing.add(pipeBetween([21.2, Y + .6, s * 16.8], arr(boomPoint(.3, -1.1, -.5)), .09, M.steelDark));
    boomBracing.add(pipeBetween([26.8, Y + .6, s * 22.4], arr(boomPoint(.3, 1.1, -.5)), .09, M.steelDark));
    boomBracing.add(pipeBetween(arr(boomPoint(.42, 0, -.6)), [24, Y + 19, s * 19.6], .09, M.steelDark)); // tirante ao mastro do pedestal
    boom.add(boomBracing);
    registerPart(boomBracing, meta(`flare-boom-bracing-${sideName}`, `Contraventamento do boom — ${sideName}`,
      'Tirantes e escoras que travam a lança contra vento, balanço do navio e vibração da chama.',
      '<p>Sem contraventamento, a lança treliçada oscilaria e fadigaria as tubulações de gás/óleo. As escoras ligam a treliça ao pedestal e a um bloco de ancoragem no convés.</p><p><b>HIPÓTESE DE PROJETO:</b> geometria cenográfica ancorada em pontos reais do convés/pedestal.</p>',
      'Cabos/barras de aço estrutural', 'Vãos de 12–20 m', 'API 537 · HIPÓTESE DE PROJETO'));
    const walkway = new THREE.Group();
    const bays = 9, deckPts = [], railTopPts = [], railMidPts = [];
    for (let i = 0; i <= bays; i++) {
      const t = i / bays;
      const halfW = (3.6 + (1.5 - 3.6) * t) / 2;                                   // meia-largura da treliça
      const deckC = boomPoint(t, halfW + .85, -.15);                               // centro da passarela
      deckPts.push(deckC);
      // suporte horizontal treliça->passarela + escora diagonal (nada flutuando)
      walkway.add(pipeBetween(arr(boomPoint(t, halfW * .55, -.1)), arr(boomPoint(t, halfW + 1.35, -.28)), .07, M.steelDark));
      walkway.add(pipeBetween(arr(boomPoint(t, halfW * .4, -halfW * .85)), arr(boomPoint(t, halfW + 1.3, -.3)), .06, M.steelDark));
      const postBase = boomPoint(t, halfW + 1.38, -.05);
      walkway.add(pipeBetween(arr(postBase), arr(postBase.clone().add(new THREE.Vector3(0, 1.1, 0))), .045, M.yellow));
      railTopPts.push(postBase.clone().add(new THREE.Vector3(0, 1.1, 0)));
      railMidPts.push(postBase.clone().add(new THREE.Vector3(0, .58, 0)));
      if (i < bays) {                                                              // piso segmentado seguindo a inclinação
        const t2 = (i + 1) / bays, halfW2 = (3.6 + (1.5 - 3.6) * t2) / 2;
        const deckC2 = boomPoint(t2, halfW2 + .85, -.15);
        const segLen = deckC.distanceTo(deckC2);
        const plank = box(segLen + .06, .12, 1.15, M.steelDark);
        plank.position.copy(deckC).add(deckC2).multiplyScalar(.5);
        plank.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), deckC2.clone().sub(deckC).normalize());
        walkway.add(plank);
        const toe = box(segLen + .06, .16, .05, M.yellow);
        toe.position.copy(plank.position).addScaledVector(boomSide, .58); toe.position.y += .1;
        toe.quaternion.copy(plank.quaternion); walkway.add(toe);                   // rodapé (toe plate)
      }
    }
    for (let i = 0; i < bays; i++) {
      walkway.add(pipeBetween(arr(railTopPts[i]), arr(railTopPts[i + 1]), .05, M.yellow));
      walkway.add(pipeBetween(arr(railMidPts[i]), arr(railMidPts[i + 1]), .04, M.yellow));
    }
    boom.add(walkway);
    registerPart(walkway, meta(`flare-boom-walkway-${sideName}`, `Passarela de manutenção do boom — ${sideName}`,
      'Passarela inclinada com piso segmentado, suportes/escoras à treliça, guarda-corpo e rodapé.',
      '<p>Permite acesso ao queimador para inspeção de pilotos, sensores e bocal sem guindaste. Cada vão é apoiado por suporte horizontal e escora diagonal ligados aos montantes da treliça.</p><p><b>HIPÓTESE DE PROJETO:</b> largura/arranjo cenográficos; guarda-corpo com trilhos superior/intermediário e toe plate.</p>',
      'Grade de aço galvanizado, guarda-corpo amarelo de segurança', 'Largura ~1,15 m · ~40 m inclinados', 'IMO MODU Code · HIPÓTESE DE PROJETO'));
    const clamps = new THREE.Group();
    for (const t of [.18, .38, .58, .78, .93]) {
      for (const [upOff, sideOff, r] of [[1.0, 0, .58], [.42, -.95, .3], [.42, .95, .28]]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(r, .065, 8, 24), M.steelDark);
        ring.position.copy(boomPoint(t, sideOff, upOff));
        ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), boomDir);
        ring.castShadow = true; clamps.add(ring);                                  // abraçadeira da linha
        clamps.add(pipeBetween(arr(boomPoint(t, sideOff, upOff - r)), arr(boomPoint(t, sideOff * .4, -.4)), .05, M.steelDark)); // cinta à treliça
      }
    }
    boom.add(clamps);
    registerPart(clamps, meta(`flare-boom-clamps-${sideName}`, `Abraçadeiras das linhas do boom — ${sideName}`,
      'Anéis e cintas que fixam as linhas de gás, óleo e atomização à treliça ao longo da lança.',
      '<p>Espaçamento regular para conter vibração induzida pela chama/vento e permitir expansão térmica axial sem flambar as linhas.</p><p><b>HIPÓTESE DE PROJETO:</b> posições cenográficas sobre as rotas reais das três linhas.</p>',
      'Aço carbono galvanizado', '5 estações × 3 linhas por boom', 'API 537 · HIPÓTESE DE PROJETO'));
    add(boom, meta(`flare-boom-${sideName}`, `Boom do queimador — ${sideName}`,
      `Lança treliçada de ~40 m que projeta o queimador para fora do casco, afastando chama e radiação do navio.`,
      `<p>O comprimento do boom é definido pelo cálculo de radiação térmica (API 521): na vazão máxima, o fluxo de calor no convés e nas acomodações deve ficar abaixo dos limites para pessoas e equipamentos. Por isso há um boom em cada bordo — queima-se sempre a sotavento.</p><p>Sobre a treliça correm três linhas: gás (amarela), óleo do queimador (vermelha) e água de atomização/cortina (azul).</p>`,
      'Treliça de aço estrutural, tubulações de aço carbono/inox',
      'Comprimento ~40 m · ponta a ~44 m sobre o mar'));
    g.add(label(`Boom ${sideName}`, [28, Y + 28.5, s * 46], '#ff7a1a'));

    // queimador (tip) + pilotos
    const burner = new THREE.Group(); burner.position.set(tip[0], tip[1], tip[2]);
    const tipBody = cyl(.62, .85, 3.6, M.inconel, 0, 1.2, 0, 20);
    tipBody.rotation.x = s * .5; burner.add(tipBody);
    const coanda = cyl(1.05, .62, 1.5, M.inconel, 0, 3.1, s * .9, 20);            // bocal Coanda
    coanda.rotation.x = s * .5; burner.add(coanda);
    // Manifold de gás piloto + 3 pilotos individuais (filhos antes do pai).
    const pilotManifold = new THREE.Group();
    const manifoldRing = new THREE.Mesh(new THREE.TorusGeometry(1.38, .13, 10, 32), M.copper);
    manifoldRing.rotation.x = Math.PI / 2; manifoldRing.position.y = -.95; manifoldRing.castShadow = true;
    pilotManifold.add(manifoldRing);
    pilotManifold.add(pipeBetween([-1.38, -.95, 0], [-2.6, -2.6, -s * 1.2], .11, M.copper)); // alimentação descendo o boom
    const pilotValve = valve(.2, M.copper); pilotValve.position.set(-1.9, -1.7, -s * .55); pilotManifold.add(pilotValve);
    burner.add(pilotManifold);
    registerPart(pilotManifold, meta(`flare-pilot-manifold-${sideName}`, `Manifold de gás piloto — ${sideName}`,
      'Anel distribuidor em cobre que alimenta os 3 pilotos a partir da linha de gás combustível do boom.',
      '<p>Gás combustível limpo e regulado, com válvula de isolamento. Piloto sem alimentação é a falha mais comum — por isso redundância de 3 pilotos por queimador.</p><p><b>REFERÊNCIA TÍPICA:</b> arranjo cenográfico; pressão/vazão não especificadas.</p>',
      'Cobre / inox 316', 'Anel Ø 2,76 m', 'API 537 · REFERÊNCIA TÍPICA'));
    for (let i = 0; i < 3; i++) {                                                  // 3 pilotos 24h individuais
      const a = (i / 3) * Math.PI * 2;
      const px = Math.cos(a) * 1.15, pz = Math.sin(a) * 1.15;
      const pilot = new THREE.Group();
      pilot.add(pipeBetween([px * 1.2, -.95, pz * 1.2], [px, -.6, pz], .07, M.copper));   // alimentação do manifold
      pilot.add(pipeBetween([px, -.6, pz], [px, 2.9, pz + s * .7], .09, M.copper));       // tubo do piloto
      pilot.add(cyl(.16, .2, .5, M.inconel, px, 2.95, pz + s * .72, 12));                 // bocal do piloto
      pilot.add(cyl(.06, .06, .85, M.white, px + .3, 2.55, pz + s * .62, 8));             // eletrodo cerâmico
      pilot.add(pipeBetween([px + .3, 2.95, pz + s * .62], [px + .08, 3.18, pz + s * .72], .025, M.steel)); // ponta do eletrodo
      pilot.add(tubePath([[px + .3, 2.15, pz + s * .62], [px + .55, .6, pz + s * .3], [px * 1.2, -.8, pz * 1.2]], .035, M.rubber)); // cabo de ignição
      const sensorMat = new THREE.MeshStandardMaterial({ color: 0x22ff88, emissive: 0x0a6622 });
      const sensorBody = cyl(.11, .13, .7, M.steelDark, px * 1.32, 2.45, pz * 1.32 + s * .55, 10);
      sensorBody.rotation.z = -.5; pilot.add(sensorBody);                                 // sensor UV/IR
      const sensorLens = sphere(.09, sensorMat, px * 1.22, 2.78, pz * 1.22 + s * .66);
      sensorLens.userData.noBatch = true; pilot.add(sensorLens);
      const pilotFlame = sphere(.3, new THREE.MeshBasicMaterial({ color: 0x66ccff, transparent: true, opacity: .9 }), px, 3.25, pz + s * .78);
      pilotFlame.userData.noBatch = true;
      pilotFlame.scale.set(.7, 1.7, .7);
      pilot.add(pilotFlame);
      burner.add(pilot);
      registerPart(pilot, meta(`flare-pilot-${sideName}-${i + 1}`, `Piloto ${i + 1} do queimador — ${sideName}`,
        'Piloto individual 24h com alimentação em cobre, eletrodo de ignição e sensor UV/IR próprio.',
        '<p>Chama azul permanente que acende o gás do teste instantaneamente. O sensor UV/IR confirma a chama; se apagar, o painel de ignição reacende pelo eletrodo automaticamente (animação determinística de falha/reacendimento no modelo).</p><p><b>REFERÊNCIA TÍPICA:</b> 3 pilotos por tip, tubo em cobre/inox e bocal em Inconel.</p>',
        'Tubo de cobre, bocal Inconel, eletrodo cerâmico', 'Altura ~3,9 m a partir da base do tip', 'API 537 · BP GIS 22-201 · REFERÊNCIA TÍPICA'));
      state.pilots.push({ mesh: pilotFlame, sensorMat, idx: state.pilots.length });
    }
    const tipPanel = new THREE.Group();
    tipPanel.add(box(1.5, 2.1, .8, M.yellow, -1.8, -.4, 0));                       // caixa de ignição no tip
    tipPanel.add(box(1.3, 1.7, .08, M.steelDark, -1.8, -.3, .44));                 // porta
    tipPanel.add(sphere(.09, new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xaa0000 }), -1.8, .28, .5)); // E-stop
    for (let i = 0; i < 3; i++) {                                                  // lâmpada por piloto deste bordo (animada)
      const tipLampMat = new THREE.MeshStandardMaterial({ color: 0x22ff88, emissive: 0x0a6622 });
      const tipLamp = sphere(.07, tipLampMat, -2.15 + i * .35, -.35, .5);
      tipLamp.userData.noBatch = true; tipPanel.add(tipLamp);
      state.tipLamps.push({ mat: tipLampMat, pilotIdx: state.pilots.length - 3 + i });
    }
    tipPanel.add(tubePath([[-1.8, -1.45, 0], [-2.4, -2.8, -s * 1.1]], .06, M.rubber)); // cabo descendo o boom
    burner.add(tipPanel);
    registerPart(tipPanel, meta(`flare-tip-ignition-box-${sideName}`, `Caixa de ignição do tip — ${sideName}`,
      'Caixa local com transformador de ignição, lâmpadas de status dos pilotos e parada de emergência.',
      '<p>Gera a faísca dos eletrodos e reporta o estado de cada piloto ao painel principal. Fica junto ao queimador para cabos de alta tensão curtos.</p><p><b>HIPÓTESE DE PROJETO:</b> arranjo cenográfico.</p>',
      'Gabinete inox 316L IP66', '1,5 × 2,1 m', 'API 537 · HIPÓTESE DE PROJETO'));
    add(burner, meta(`flare-tip-${sideName}`, `Queimador (flare tip) — ${sideName}`,
      'Ponta do queimador em Inconel com 3 pilotos acesos 24h, sensores UV/IR e ignição automática.',
      '<p>Os pilotos queimam gás combustível continuamente — são o “fósforo permanente” que acende o gás do teste instantaneamente. Sensores ultravioleta/infravermelho confirmam a chama e reacendem automaticamente se um piloto apagar.</p><p>O bocal tipo Coanda usa o efeito de arraste de ar para queima sem fumaça; água atomizada ajuda a queimar o óleo do teste com mínima emissão.</p><p>A chama modelada (camadas com ruído, núcleo branco-amarelado, línguas laranja/vermelhas, base azulada curta e fagulhas) é <b>REFERÊNCIA TÍPICA</b> visual de flare de teste; comprimento e inclinação pelo vento são <b>HIPÓTESE DE PROJETO</b> ligados ao controle de vazão, sem cálculo de radiação (API 521) por trás do desenho.</p>',
      'Inconel 625/800H (resiste a >1.000 °C e corrosão), pilotos em inox 316',
      'Ø ~1,2 m · 3 pilotos · chama de até ~25 m na vazão máxima',
      'API 537 · BP GIS 22-201'));
    boomTips.push({ pos: new THREE.Vector3(tip[0], tip[1] + 3.6, tip[2] + s * 1.2), side: s });

    // cortina d'água / deluge na base do boom e no bordo
    const curtain = new THREE.Group();
    const nozzles = [];
    for (let i = 0; i <= 10; i++) {
      const x = 12 + i * 2.6;
      curtain.add(pipeBetween([x, Y + 15.5, s * 20.6], [x, Y + 15.5, s * 21.4], .07, M.blue));
      nozzles.push(new THREE.Vector3(x, Y + 15.4, s * 21.5));
    }
    curtain.add(pipeBetween([11, Y + 15.5, s * 20.6], [39, Y + 15.5, s * 20.6], .16, M.blue));
    curtain.add(tubePath([[11, Y + 15.5, s * 20.6], [8, Y + 8, s * 19.8], [8, Y + 1.2, s * 18.6]], .2, M.blue));
    const delugeValve = valve(.4, M.pipeRed); delugeValve.position.set(8, Y + 1.6, s * 18.6); curtain.add(delugeValve);
    // jatos de água (cone translúcido animado)
    const sprayMat = new THREE.MeshBasicMaterial({ color: 0x9fdcff, transparent: true, opacity: .16, depthWrite: false });
    nozzles.forEach((p) => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(1.7, 13, 10, 1, true), sprayMat);
      cone.position.set(p.x, p.y - 5.4, p.z + s * 3.4);
      cone.rotation.x = s * 2.75;
      curtain.add(cone); state.curtains.push(cone);
    });
    add(curtain, meta(`water-curtain-${sideName}`, `Cortina d’água / deluge — ${sideName}`,
      'Anel de bicos que cria uma cortina de água do mar entre a chama e o navio, absorvendo radiação térmica.',
      '<p>Durante a queima, bombas de incêndio alimentam os bicos e a “parede” de água protege o costado, equipamentos e a tripulação do calor radiante. O mesmo sistema faz o resfriamento (deluge) da área de teste em caso de incêndio.</p>',
      'Tubulação em Cu-Ni/inox, bicos de bronze',
      '11 bicos por bordo · vazão típica 300–600 m³/h',
      'NFPA 15 · IMO MODU Code'));
  }


  // Instrumentos individuais: valores de demonstração, não telemetria/capacidade.
  const liveInstruments = [];
  const instrument = (id, tag, name, pos, kind, side=0) => {
    const p = new THREE.Group(); p.position.set(...pos);
    p.add(cyl(.2,.2,.4,M.steelDark,0,0,0,12));
    const c=document.createElement('canvas'); c.width=384; c.height=112;
    const x=c.getContext('2d'), tex=new THREE.CanvasTexture(c); tex.colorSpace=THREE.SRGBColorSpace;
    const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false}));
    sp.position.y=.8; sp.scale.set(4.2,1.25,1); sp.visible=false; p.add(sp);
    const draw=(v,u,on)=>{ const key=v.toFixed(1)+' '+u+' '+on; if(p.userData.lastDisplay===key)return; p.userData.lastDisplay=key; x.clearRect(0,0,384,112); x.fillStyle='rgba(4,18,32,.95)';x.fillRect(0,0,384,112);
      x.strokeStyle='#ffb347';x.lineWidth=4;x.strokeRect(2,2,380,108);
      x.fillStyle='#ffd28a';x.font='bold 25px sans-serif';x.fillText(tag+(on?' · RUN':' · STBY'),12,32);
      x.fillStyle='#fff';x.font='bold 42px monospace';x.fillText(v.toFixed(1)+' '+u,12,83);tex.needsUpdate=true; };
    draw(0,kind==='FT'?'t/h':kind==='PT'?'barg':'°C',false);
    add(p,meta(id,name,'Transmissor individual com indicação demonstrativa ao vivo.',
      '<p>Leitura cenográfica, sem conexão a sensores físicos ou cálculo de processo validado. Valores variam com flare ligado/desligado e bordo selecionado.</p><p><b>HIPÓTESE DE PROJETO:</b> números ilustrativos, não setpoints, capacidade ou limites de operação.</p>',
      'Invólucro inox / indicador digital','Dimensões cenográficas de instrumento de campo','ISA 5.1 · REFERÊNCIA TÍPICA'));
    liveInstruments.push({kind,side,draw,sprite:sp});
  };
  instrument('flare-ft-header','FT-101','FT-101 — vazão no header',[2,Y+12,19.2],'FT');
  instrument('flare-pt-header','PT-101','PT-101 — pressão no header',[8,Y+12,19.3],'PT');
  instrument('flare-tt-header','TT-101','TT-101 — temperatura no header',[14,Y+12,19.4],'TT');
  for(const side of [1,-1]) {
    const n=side>0?'boreste':'bombordo', k=side>0?'201':'202';
    instrument('flare-ft-'+n,'FT-'+k,'FT — vazão do boom '+n,[26.5,Y+18.8,side*40],'FT',side);
    instrument('flare-pt-'+n,'PT-'+k,'PT — pressão do boom '+n,[28,Y+21,side*49],'PT',side);
    instrument('flare-tt-'+n,'TT-'+k,'TT — temperatura do boom '+n,[29,Y+22.5,side*53],'TT',side);
  }

  // Mapa de radiação: bandas concêntricas ilustrativas no convés, não contornos calculados.
  // Overlay não participa do picking; só aparece em raio-X com flare ativo.
  const radiation = new THREE.Group(); radiation.name='FlareRadiationReferenceOverlay'; radiation.visible=false;
  radiation.userData.noBatchSubtree=true; radiation.raycast=()=>{};
  const radiationMeshes=[];
  for(const side of [1,-1]) for(const [r,color,opacity] of [[4,0xff3b20,.19],[7,0xffa020,.14],[10,0xffe05a,.10]]) {
    const m=new THREE.Mesh(new THREE.RingGeometry(r-1.1,r,64),
      new THREE.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2}));
    m.rotation.x=-Math.PI/2; m.position.set(24,Y+.075,side*25); m.renderOrder=18;
    m.userData.noBatch=true; radiation.add(m); radiationMeshes.push({mesh:m,side,baseOpacity:opacity});
  }
  const lc=document.createElement('canvas'); lc.width=1000; lc.height=220;
  const lx=lc.getContext('2d'); lx.fillStyle='rgba(4,18,32,.94)';lx.fillRect(0,0,1000,220);
  lx.strokeStyle='#ffb347';lx.lineWidth=4;lx.strokeRect(2,2,996,216);
  lx.fillStyle='#fff';lx.font='bold 28px sans-serif';lx.fillText('RADIAÇÃO TÉRMICA · REFERÊNCIA DIDÁTICA',18,38);
  lx.fillStyle='#ffca70';lx.font='25px sans-serif';lx.fillText('1,58 · 4,73 · 6,31 · 9,46 kW/m² — REFERÊNCIAS TÍPICAS API 521',18,82);
  lx.fillStyle='#d6e3ef';lx.font='19px sans-serif';lx.fillText('1,58: contínua · 4,73: 2–3 min · 6,31: até 30 s · 9,46: ação urgente.',18,126);
  lx.fillText('Os anéis não representam esses valores nem medição; não substituem estudo API 521.',18,164);
  const lt=new THREE.CanvasTexture(lc);lt.colorSpace=THREE.SRGBColorSpace;
  const legend=new THREE.Sprite(new THREE.SpriteMaterial({map:lt,transparent:true,depthWrite:false}));
  legend.position.set(24,Y+3.2,25);legend.scale.set(20,4.4,1);legend.renderOrder=42;radiation.add(legend);
  g.add(radiation);
  // válvulas de alívio (PSV) do separador e do KO drum para o header
  const psvs = new THREE.Group();
  for (const [x, z] of [[TEST_X - 16, 13.2], [TEST_X - 27, 13.9]]) {
    psvs.add(cyl(.34, .42, 1.7, M.pipeRed, x, Y + 8.6, z, 14));
    psvs.add(cyl(.5, .5, .5, M.steelDark, x, Y + 9.7, z, 14));
    psvs.add(tubePath([[x, Y + 9.9, z], [x + 2, Y + 11.4, z + 3.4], [x + 5, Y + 11.2, 19.1]], .24, M.pipeYellow));
  }
  add(psvs, meta('relief-psv', 'Válvulas de alívio (PSV) para o header',
    'Se a pressão do separador ou do KO drum passar do limite, a PSV abre e manda o gás direto ao flare.',
    '<p>É a última linha de defesa contra sobrepressão dos vasos: abertura automática por mola, sem depender de energia ou operador. O alívio vai para o header e é queimado nos booms — nunca ventado para a atmosfera.</p>',
    'Corpo em aço carbono, internos em inox 316, mola calibrada',
    'Ø 6″ × 8″ típico · ajuste ~110% da pressão de projeto',
    'API RP 520/521 · ASME VIII'));
  g.add(label('PSV de alívio', [TEST_X - 16, Y + 13.6, 14], '#ff7a1a', .85));

  // ---------- painel de ignição/controle + cabos ----------
  // Reposicionado para (17, Y, 17.5) para liberar corredor limpo de 2,30 m a boreste (issue #50).
  const panel = new THREE.Group(); panel.position.set(17, Y, 17.5);
  // Detalhe do painel (posição e cabos do PR #57 preservados): plinto até o
  // convés (antes flutuava 0,4 m), porta, mímico, seletores, E-stop, prensa-cabos.
  panel.add(box(3.6, .42, 1.25, M.steelDark, 0, .21, 0));                          // plinto apoiado no convés
  panel.add(box(3.4, 2.6, 1, M.steelDark, 0, 1.7, 0));
  panel.add(box(3.7, .14, 1.35, M.yellow, 0, 3.08, .08));                          // cobertura/sunshade
  panel.add(box(3.06, 2.34, .07, M.steel, 0, 1.72, .52));                          // porta
  panel.add(box(3, 1.7, .12, M.glass, 0, 1.95, .55));
  for (const hy of [.85, 2.55]) panel.add(cyl(.06, .06, .42, M.steelDark, -1.58, hy, .55, 8)); // dobradiças
  panel.add(pipeBetween([1.38, 1.45, .62], [1.38, 1.95, .62], .045, M.steelDark)); // maçaneta
  // mímico do processo na porta (linhas finas: header -> booms -> pilotos)
  panel.add(box(2.5, .05, .03, M.yellow, 0, 2.42, .62));
  panel.add(box(.05, .62, .03, M.yellow, -1.05, 2.12, .62));
  panel.add(box(.05, .62, .03, M.yellow, 1.05, 2.12, .62));
  panel.add(box(1.7, .3, .03, M.white, 0, 2.72, .62));                             // placa de identificação
  for (let i = 0; i < 5; i++) {                                                    // lâmpadas de status (animadas)
    const lampMat = new THREE.MeshStandardMaterial({ color: 0x22ff88, emissive: 0x0a6622 });
    const lamp = sphere(.09, lampMat, -1.2 + i * .6, 1.05, .6);
    lamp.userData.noBatch = true; panel.add(lamp); state.panelLamps.push(lampMat);
  }
  for (let i = 0; i < 3; i++) {                                                    // chaves seletoras boreste/bombordo/ignição
    const selector = cyl(.11, .11, .1, M.steelDark, -.85 + i * .85, .68, .58, 12);
    selector.rotation.x = Math.PI / 2; panel.add(selector);
    const knob = box(.07, .3, .07, M.yellow, -.85 + i * .85, .72, .66);
    knob.rotation.z = (i - 1) * .6; panel.add(knob);
  }
  panel.add(cyl(.16, .2, .14, M.pipeRed, 1.32, .68, .6, 14));                      // E-stop cogumelo
  for (let i = 0; i < 4; i++)
    panel.add(cyl(.09, .11, .3, M.rubber, -1.2 + i * .8, .42, .35, 10));           // prensa-cabos inferiores
  // Cabo de comando contorna por dentro (z<18) a base do suporte do header
  // (x 18,9–21,1, z 18,0–20,2, y Y–Y+0,5) e só sobe após x=21,1 — revisão PR #57.
  panel.add(tubePath([[0, .5, 0], [2.5, .35, -.1], [4.5, .6, 0], [6, 2.5, 1.6], [7, 11, 2.2]], .09, M.rubber));   // cabo de comando
  panel.add(tubePath([[.8, .5, 0], [-6, .3, -0.5], [-22, .3, -0.2], [-38, 1.2, -0.8]], .07, M.rubber)); // cabo p/ área de teste
  add(panel, meta('ignition-panel', 'Painel de ignição e controle do flare',
    'Comanda pilotos, ignição, válvulas do queimador e monitora chama, pressão e radiação.',
    '<p>Daqui (e da sala de controle) o operador acende/apaga pilotos, abre o gás do teste, acompanha sensores UV/IR e alarmes de radiação térmica. Cabos de comando e instrumentação correm em bandejas até a área de teste e os booms.</p>',
    'Gabinete inox 316L IP66, cabos armados offshore',
    '3,4 × 2,6 m'));
  g.add(label('Painel de ignição', [17, Y + 5.6, 17.5], '#ff7a1a'));

  // ---------- tanque de drenos / óleo de teste ----------
  // Deslocado +0,40 m em Z (8 → 8,4) para abrir 1,40 m até o water-cone na grade BFS 0,50 m (issue #50).
  const drain = new THREE.Group(); drain.position.set(TEST_X - 30, Y, 8.4);
  drain.add(horizontalVessel(8, 1.6, M.blue));
  drain.position.y = Y + 2.9;
  add(drain, meta('drain-tank', 'Tanque de drenos e óleo de teste',
    'Recebe líquidos drenados do KO drum, do selo e do separador para transferência ou queima controlada.',
    '<p>Fecha o balanço de líquidos do teste: nada é descartado ao mar. O óleo coletado pode ser transferido para um navio aliviador ou queimado no queimador de óleo do boom com atomização por água.</p>',
    'Aço carbono com revestimento interno',
    'Ø 3,2 m × 8 m'));

  // guarda-corpo da área de teste
  const rails = new THREE.Group();
  rails.add(railing([-52, Y, 19.8], [4, Y, 19.8], M.yellow));
  rails.add(railing([-52, Y, 10.5], [-52, Y, 19.8], M.yellow));
  g.add(rails);

  // ---------- chama principal (camadas FBM + fresnel + fagulhas) ----------
  // Avaliação v5.10 (docs/research/chamas-flare-v510.md): THREE.Fire
  // (ray-marching ~20 passos/pixel) e VolumetricFire (fatias orientadas à
  // câmera, geometria regenerada por frame) custam fill-rate/CPU demais
  // para uma chama de ~24 m que pode ocupar a tela no mobile. Três cones
  // concêntricos com ruído FBM 3D (sem costura UV), fade de fresnel na
  // silhueta e cor por "temperatura" dão línguas e núcleo quente com
  // custo de 3 draws aditivos. Classificação: forma/cor TÍPICO de flare
  // de teste de poço; dimensões HIPÓTESE (até ~25 m na vazão máxima).
  const flameGroup = new THREE.Group(); g.add(flameGroup);
  const flameMats = [];
  const makeFlameMat = (layer) => {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 }, uFlow: { value: .65 }, uLayer: { value: layer } },
      vertexShader: `
        uniform float uTime; uniform float uFlow;
        varying vec2 vUv; varying vec3 vPos; varying vec3 vNormalW; varying vec3 vWorldPos;
        void main(){ vUv=uv; vPos=position;
          vec3 p=position; float h=uv.y;
          p.x += sin(uTime*7.0 + h*9.0) * 0.7 * h * h;
          p.z += cos(uTime*5.3 + h*7.0) * 0.55 * h * h;
          p.x += h*h*7.0*uFlow;               // vento empurra a chama p/ fora
          vNormalW = normalize(mat3(modelMatrix) * normal);
          vec4 wp = modelMatrix * vec4(p,1.0); vWorldPos = wp.xyz;
          gl_Position = projectionMatrix*viewMatrix*wp; }`,
      fragmentShader: `
        uniform float uTime; uniform float uFlow; uniform float uLayer;
        varying vec2 vUv; varying vec3 vPos; varying vec3 vNormalW; varying vec3 vWorldPos;
        float hash(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5453); }
        float noise(vec3 p){ vec3 i=floor(p); vec3 f=fract(p); f=f*f*(3.0-2.0*f);
          return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),
                         mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
                     mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),
                         mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
        float fbm(vec3 p){ float v=0.0; float a=0.55;
          for(int i=0;i<3;i++){ v+=a*noise(p); p=p*2.03+vec3(11.3); a*=0.5; } return v; }
        void main(){
          float h = vUv.y;
          // ruído 3D na posição local: sem costura de UV; sobe com o tempo
          vec3 np = vPos*vec3(0.55,0.30,0.55) + uLayer*7.31;
          np.y -= uTime*2.4;
          float n = fbm(np + 0.6*fbm(np*1.7 - uTime*0.35));
          // línguas: limiar sobe com a altura, pontas se desprendem
          float tongue = smoothstep(0.02, 0.34, n - h*0.52 + 0.30);
          float body = (1.0-h)*(0.45+0.55*uFlow);
          // silhueta macia: centro do cone mais denso que a borda
          vec3 V = normalize(cameraPosition - vWorldPos);
          float facing = abs(dot(normalize(vNormalW), V));
          float edge = pow(facing, 0.65);
          float flicker = 0.86 + 0.14*sin(uTime*23.0 + h*28.0)*sin(uTime*17.0);
          float a = body * tongue * edge * flicker * (0.34 + 0.24*uLayer);
          if (a < 0.003) discard;
          float heat = clamp((1.0-h)*0.72 + n*0.38 + uLayer*0.22 - 0.12, 0.0, 1.0);
          vec3 col = mix(vec3(0.55,0.07,0.01), vec3(0.98,0.42,0.05), smoothstep(0.05,0.5,heat));
          col = mix(col, vec3(1.0,0.82,0.42), smoothstep(0.5,0.85,heat));
          col = mix(col, vec3(1.0,0.97,0.88), smoothstep(0.85,1.0,heat));
          // base azulada curta (gás premisturado junto ao bocal) — TÍPICO
          col = mix(vec3(0.25,0.45,1.0), col, smoothstep(0.0,0.07,h));
          gl_FragColor = vec4(col*1.25, a); }`,
    });
    flameMats.push(mat);
    return mat;
  };
  const flameLayers = [ // [raio, altura, camada]
    [2.6, 24, 0], [1.65, 19.5, 1], [0.95, 14.5, 2],
  ];
  const layerMats = flameLayers.map(([, , layer]) => makeFlameMat(layer));
  const sparkCount = 90;
  for (const t of boomTips) {
    const flame = new THREE.Group();
    for (const [r, hgt, layer] of flameLayers) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, hgt, 24, 16, true), layerMats[layer]);
      cone.userData.noBatch = true;
      cone.position.y = (hgt - 24) / 2;      // bases alinhadas
      cone.renderOrder = 2;
      flame.add(cone);
    }
    // fagulhas incandescentes subindo pela chama (determinísticas)
    const sparkPos = new Float32Array(sparkCount * 3);
    const sparkSeed = new Float32Array(sparkCount * 2);
    for (let i = 0; i < sparkCount; i++) {
      sparkSeed[i * 2] = Math.sin(i * 127.1) * .5 + .5;
      sparkSeed[i * 2 + 1] = Math.sin(i * 311.7) * .5 + .5;
    }
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3).setUsage(THREE.DynamicDrawUsage));
    const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({
      color: 0xffc266, size: .32, transparent: true, opacity: .85,
      blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
    }));
    sparks.userData.noBatch = true; sparks.renderOrder = 3; sparks.frustumCulled = false;
    flame.add(sparks);
    flame.position.copy(t.pos).add(new THREE.Vector3(0, 10.5, t.side * 4.5));
    flame.rotation.z = -.32; flame.rotation.x = t.side * .42;
    flame.visible = t.side > 0;                       // queima a boreste por padrão
    flameGroup.add(flame);
    state.flames.push({ mesh: flame, side: t.side, sparks, sparkPos, sparkSeed });
    const light = new THREE.PointLight(0xff8c3a, 0, 190, 1.6);
    light.position.copy(t.pos).add(new THREE.Vector3(2, 8, t.side * 6));
    flameGroup.add(light); state.lights.push({ light, side: t.side });
  }

  // fumaça contínua e suave (textura procedural em canvas + atributos por partícula)
  const smokeCount = 160;
  const createSmokeTexture = () => {
    const size = 128;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, size, size);
    const lobes = [
      [0.50, 0.50, 0.44, 0.62],
      [0.42, 0.46, 0.30, 0.38],
      [0.58, 0.48, 0.28, 0.34],
      [0.49, 0.58, 0.30, 0.32],
      [0.52, 0.40, 0.26, 0.28],
    ];
    for (const [cx, cy, r, a] of lobes) {
      const gx = cx * size;
      const gy = cy * size;
      const gr = r * size;
      const grad = ctx.createRadialGradient(gx, gy, gr * 0.08, gx, gy, gr);
      grad.addColorStop(0.0, `rgba(215, 220, 226, ${a})`);
      grad.addColorStop(0.42, `rgba(170, 177, 185, ${a * 0.62})`);
      grad.addColorStop(0.75, `rgba(120, 128, 136, ${a * 0.22})`);
      grad.addColorStop(1.0, 'rgba(95, 102, 110, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.needsUpdate = true;
    return tex;
  };
  const smokeHash = (n) => {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return s - Math.floor(s);
  };
  const smokeGeo = new THREE.BufferGeometry();
  const smokePos = new Float32Array(smokeCount * 3);
  const smokeSize = new Float32Array(smokeCount);
  const smokeAlpha = new Float32Array(smokeCount);
  const smokeAngle = new Float32Array(smokeCount);
  const smokeShade = new Float32Array(smokeCount);
  // Buffers internos determinísticos (sem alocações no loop animado)
  const smokeAge = new Float32Array(smokeCount);
  const smokeLife = new Float32Array(smokeCount);
  const smokePhase = new Float32Array(smokeCount);
  const smokeSpreadX = new Float32Array(smokeCount);
  const smokeSpreadZ = new Float32Array(smokeCount);
  const smokeSizeMul = new Float32Array(smokeCount);
  const smokeRot0 = new Float32Array(smokeCount);
  const smokeRotSpd = new Float32Array(smokeCount);
  const smokeTone = new Float32Array(smokeCount);
  const smokeDelay = new Float32Array(smokeCount);
  const smokeBorn = new Uint8Array(smokeCount);
  for (let i = 0; i < smokeCount; i++) {
    const h1 = smokeHash(i * 1.17 + 0.31);
    const h2 = smokeHash(i * 2.41 + 1.73);
    const h3 = smokeHash(i * 3.89 + 4.19);
    const h4 = smokeHash(i * 5.03 + 7.11);
    const h5 = smokeHash(i * 6.77 + 2.53);
    smokeLife[i] = 6.2 + h1 * 4.4;
    smokePhase[i] = h2 * Math.PI * 2;
    smokeSpreadX[i] = (h3 - 0.5) * 2.0;
    smokeSpreadZ[i] = (h4 - 0.5) * 2.0;
    smokeSizeMul[i] = 0.8 + h5 * 0.55;
    smokeRot0[i] = h1 * Math.PI * 2;
    smokeRotSpd[i] = (h3 - 0.5) * 0.24;
    smokeTone[i] = 0.3 + h4 * 0.45;
  }
  const posAttr = new THREE.BufferAttribute(smokePos, 3);
  const sizeAttr = new THREE.BufferAttribute(smokeSize, 1);
  const alphaAttr = new THREE.BufferAttribute(smokeAlpha, 1);
  const angleAttr = new THREE.BufferAttribute(smokeAngle, 1);
  const shadeAttr = new THREE.BufferAttribute(smokeShade, 1);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  sizeAttr.setUsage(THREE.DynamicDrawUsage);
  alphaAttr.setUsage(THREE.DynamicDrawUsage);
  angleAttr.setUsage(THREE.DynamicDrawUsage);
  shadeAttr.setUsage(THREE.DynamicDrawUsage);
  smokeGeo.setAttribute('position', posAttr);
  smokeGeo.setAttribute('aSize', sizeAttr);
  smokeGeo.setAttribute('aAlpha', alphaAttr);
  smokeGeo.setAttribute('aAngle', angleAttr);
  smokeGeo.setAttribute('aShade', shadeAttr);
  smokeGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(46, Y + 48, 66), 72);

  const smokeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.NormalBlending,
    uniforms: {
      uMap: { value: createSmokeTexture() },
      uPixelRatio: { value: Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, 1.5) },
      uOpacity: { value: 0.28 },
    },
    vertexShader: `
      attribute float aSize;
      attribute float aAlpha;
      attribute float aAngle;
      attribute float aShade;
      uniform float uPixelRatio;
      varying float vAlpha;
      varying float vAngle;
      varying float vShade;
      void main() {
        vAlpha = aAlpha;
        vAngle = aAngle;
        vShade = aShade;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float dist = max(1.0, -mvPosition.z);
        gl_PointSize = clamp(aSize * uPixelRatio * 290.0 / dist, 1.0, 220.0);
        gl_Position = projectionMatrix * mvPosition;
      }`,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform float uOpacity;
      varying float vAlpha;
      varying float vAngle;
      varying float vShade;
      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float ca = cos(vAngle);
        float sa = sin(vAngle);
        vec2 ruv = vec2(uv.x * ca - uv.y * sa, uv.x * sa + uv.y * ca) + 0.5;
        float radial = smoothstep(0.5, 0.14, length(uv));
        vec4 tex = texture2D(uMap, ruv);
        float alpha = tex.a * radial * vAlpha * uOpacity;
        if (alpha < 0.004) discard;
        vec3 soot = vec3(0.20, 0.19, 0.19);
        vec3 haze = vec3(0.46, 0.49, 0.52);
        vec3 col = mix(soot, haze, clamp(vShade, 0.0, 1.0));
        gl_FragColor = vec4(col, alpha);
      }`,
  });

  const smoke = new THREE.Points(smokeGeo, smokeMat);
  smoke.name = 'FlareSmokePlume';
  smoke.userData.noBatch = true;
  smoke.frustumCulled = true;
  smoke.renderOrder = -1;
  flameGroup.add(smoke);
  state.smoke = {
    points: smoke,
    geo: smokeGeo,
    mat: smokeMat,
    tips: boomTips,
    pos: smokePos,
    size: smokeSize,
    alpha: smokeAlpha,
    angle: smokeAngle,
    shade: smokeShade,
    posAttr,
    sizeAttr,
    alphaAttr,
    angleAttr,
    shadeAttr,
    age: smokeAge,
    life: smokeLife,
    phase: smokePhase,
    spreadX: smokeSpreadX,
    spreadZ: smokeSpreadZ,
    sizeMul: smokeSizeMul,
    rot0: smokeRot0,
    rotSpd: smokeRotSpd,
    tone: smokeTone,
    delay: smokeDelay,
    born: smokeBorn,
    initialized: false,
    lastSide: null,
    wasOn: false,
  };

  // ---------- caminhos de fluxo animado ----------
  const flow = (points, speed = 1, side = 0) => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', .08);
    registry.flowPaths.push({ curve, system: 'flare', speed, side });
  };
  flow([[8, Y + 10.5, 4], [-4, Y + 9, 13], [TEST_X, Y + 5.6, 16], [TEST_X - 7, Y + 5, 16], [TEST_X - 10, Y + 5, 15]]);           // poço→separador
  flow([[TEST_X - 9.8, Y + 8, 15], [TEST_X - 20, Y + 9.4, 15.8], [TEST_X - 27, Y + 8.4, 15.8]]);                                     // gás→KO
  flow([[TEST_X - 27, Y + 12.2, 15.8], [TEST_X - 33, Y + 9.5, 16.8], [TEST_X - 20, Y + 11, 18.8], [2, Y + 11.2, 19.2], [24, Y + 12.4, 19.6]]); // KO→header
  // Fluxos demonstrativos para as linhas de óleo/atomização e o ramal do bordo oposto.
  flow([[16, Y + 11.6, 19.4], [20, Y + 10.4, 8], [22, Y + 10.4, -8], [24, Y + 12.4, -19.6]], 1, -1);
  for (const side of [1, -1]) {
    flow([[24, Y + 13.4, side * 19.6], [26.5, Y + 18.6, side * 38], [29.4, Y + 23.2, side * 55], [30, Y + 27.6, side * 59.2]], 1.25, side);
    flow([[23, Y + 12.8, side * 19], [26, Y + 17.8, side * 38], [29, Y + 22.4, side * 54.5]], .85, side);
    flow([[25, Y + 12.8, side * 20.2], [27, Y + 18, side * 38], [29.8, Y + 22.6, side * 54.5]], .7, side);
  }                              // boom→chama

  // animação do sistema
  registry.animated.push((t, dt, app) => {
    const on = app.flareOn, f = app.flowRate;
    for (const m of flameMats) { m.uniforms.uTime.value = t; m.uniforms.uFlow.value = f; }
    for (const fl of state.flames) {
      const { mesh, side } = fl;
      mesh.visible = on && side === app.burnSide;
      const s = .35 + f * 1.05;
      mesh.scale.set(s, .4 + f * 1.15, s);
      if (mesh.visible) {                     // fagulhas: sobem e reciclam
        const pos = fl.sparkPos, seed = fl.sparkSeed;
        for (let i = 0; i < pos.length / 3; i++) {
          const life = (t * (.14 + seed[i * 2] * .12) + seed[i * 2 + 1]) % 1;
          const ang = seed[i * 2] * 6.283 + life * 2.2;
          const rad = (1 - life) * 1.5 * seed[i * 2 + 1];
          pos[i * 3] = Math.cos(ang) * rad + life * life * 6.5 * f;
          pos[i * 3 + 1] = -11 + life * 23;
          pos[i * 3 + 2] = Math.sin(ang) * rad;
        }
        fl.sparks.geometry.attributes.position.needsUpdate = true;
      }
    }
    for (const { light, side } of state.lights)
      light.intensity = on && side === app.burnSide ? (2600 + Math.sin(t * 19) * 500 + Math.sin(t * 31) * 300) * (.3 + f) : 0;
    // pilotos: tremulação + falha/reacendimento determinístico; sensor e
    // lâmpada do painel acompanham (verde=aceso, âmbar=reacendendo, vermelho=apagado)
    let anyPilotOut = false, anyPilotRelight = false;
    for (const p of state.pilots) {
      const k = pilotIntensity(t, p.idx); p.k = k;
      if (k === 0) anyPilotOut = true; else if (k < 1) anyPilotRelight = true;
      const flick = .9 + Math.sin(t * 13 + p.idx * 2.1) * .18;
      p.mesh.visible = k > 0;
      p.mesh.scale.set(.7 * flick * Math.max(k, .001), 1.7 * flick * Math.max(k, .001), .7 * flick * Math.max(k, .001));
      const c = k === 0 ? 0xff2222 : k < 1 ? 0xffaa00 : 0x22ff88;
      p.sensorMat.color.setHex(c); p.sensorMat.emissive.setHex(k === 0 ? 0xaa0000 : k < 1 ? 0x664400 : 0x0a6622);
    }
    state.panelLamps.forEach((m, i) => {
      if (i === 0) { const c = anyPilotOut ? 0xff2222 : anyPilotRelight ? 0xffaa00 : 0x22ff88;
        m.color.setHex(c); m.emissive.setHex(anyPilotOut ? 0xaa0000 : anyPilotRelight ? 0x664400 : 0x0a6622); }
    });
    for (const { mat, pilotIdx } of state.tipLamps) {                              // lâmpada individual de cada piloto no tip
      const k = state.pilots[pilotIdx]?.k ?? 1;
      mat.color.setHex(k === 0 ? 0xff2222 : k < 1 ? 0xffaa00 : 0x22ff88);
      mat.emissive.setHex(k === 0 ? 0xaa0000 : k < 1 ? 0x664400 : 0x0a6622);
    }
    state.curtains.forEach((c) => { c.visible = on; c.material.opacity = .1 + f * .1; });

    const showInstruments=app.mode==='xray' && app.activeSystems?.has('flare');
    for(const v of liveInstruments) {
      v.sprite.visible=showInstruments;
      const active=on && (!v.side || v.side===app.burnSide), rate=Math.max(0,Math.min(1,Number(f)||0));
      const value=v.kind==='FT'?(active?18+82*rate:0):v.kind==='PT'?(active?7+18*rate:0):(active?28+92*rate:24);
      v.draw(value,v.kind==='FT'?'t/h':v.kind==='PT'?'barg':'°C',active);
    }
    const showRadiation=on && app.mode==='xray' && app.activeSystems?.has('flare');
    radiationMeshes.forEach(v=>{
      v.mesh.visible=showRadiation && v.side===app.burnSide;
      const scale=.55+.65*Math.sqrt(Math.max(0,Math.min(1,Number(f)||0)));
      v.mesh.scale.setScalar(scale); v.mesh.material.opacity=v.baseOpacity*(.35+.65*Math.max(0,Math.min(1,Number(f)||0)));
    });
    legend.visible=showRadiation; legend.position.z=25*app.burnSide; radiation.visible=showRadiation;
    // fumaça contínua e suave (sem alocações por frame, sem teleporte ao trocar bordo)
    const sm = state.smoke;
    const side = app.burnSide >= 0 ? 1 : -1;
    const flow = Math.max(0, Math.min(1, Number(f) || 0));
    const tipEntry = sm.tips.find((x) => x.side === side) || sm.tips[0];
    const tip = tipEntry.pos;
    const stepDt = Math.min(Math.max(Number(dt) || 0, 0), 0.08);
    sm.mat.uniforms.uPixelRatio.value = Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, 1.5);
    sm.points.visible = !!on;
    if (!on) {
      sm.wasOn = false;
      sm.initialized = false;
    } else {
      const sideChanged = sm.initialized && sm.lastSide !== side;
      if (!sm.initialized) {
        // Primeira ativação: pré-aquece a pluma com idades estratificadas (sem pulsos)
        sm.initialized = true;
        sm.lastSide = side;
        for (let i = 0; i < smokeCount; i++) {
          const stratified = (i + smokeHash(i * 4.31 + 0.77)) / smokeCount;
          sm.age[i] = stratified * sm.life[i];
          sm.delay[i] = 0;
          sm.born[i] = 1;
        }
      } else if (sideChanged) {
        // Troca de bordo: limpa imediatamente o bordo apagado e reemite progressivamente na ponta nova
        sm.lastSide = side;
        for (let i = 0; i < smokeCount; i++) {
          sm.age[i] = 0;
          sm.delay[i] = ((i + smokeHash(i * 3.17 + 0.21)) / smokeCount) * 3.2;
          sm.born[i] = 0;
          sm.alpha[i] = 0;
          sm.pos[i * 3] = tip.x;
          sm.pos[i * 3 + 1] = tip.y + 10.5;
          sm.pos[i * 3 + 2] = tip.z + side * 4.5;
        }
      }
      sm.wasOn = true;

      const emitterX = tip.x + 2.8 + flow * 5.2;
      const emitterY = tip.y + 11.5 + flow * 8.5;
      const emitterZ = tip.z + side * (5.2 + flow * 3.6);
      const driftX = 32.0 + flow * 24.0;
      const riseY = 28.0 + flow * 20.0;
      const driftZ = (11.0 + flow * 12.0) * side;
      const speedMul = 0.75 + flow * 0.65;
      const sizeScale = 0.72 + flow * 0.55;
      const basePos = sm.pos;

      for (let i = 0; i < smokeCount; i++) {
        if (!sm.born[i]) {
          sm.delay[i] -= stepDt;
          if (sm.delay[i] <= 0) {
            sm.born[i] = 1;
            sm.age[i] = -sm.delay[i];
            sm.delay[i] = 0;
          } else {
            sm.alpha[i] = 0;
            continue;
          }
        } else {
          sm.age[i] += stepDt * speedMul;
          if (sm.age[i] >= sm.life[i]) {
            sm.age[i] %= sm.life[i];
          }
        }

        const u = sm.age[i] / sm.life[i];
        const curve = u * u * 0.35 + u * 0.65;
        const spread = 1.4 + u * (10.5 + flow * 5.5);
        const phase = sm.phase[i];
        const turbX = Math.sin(t * 0.55 + phase + u * 3.6) * (0.5 + u * 2.8);
        const turbY = Math.sin(t * 0.42 + phase * 1.3 + u * 2.8) * (0.35 + u * 1.6);
        const turbZ = Math.cos(t * 0.48 + phase * 0.9 + u * 3.2) * (0.5 + u * 3.0);

        basePos[i * 3] = emitterX + curve * driftX + sm.spreadX[i] * spread * 0.65 + turbX;
        basePos[i * 3 + 1] = emitterY + Math.pow(u, 0.86) * riseY + turbY;
        basePos[i * 3 + 2] = emitterZ + curve * driftZ + sm.spreadZ[i] * spread + turbZ;

        // Expansão gradual, fade-in curto e fade-out suave
        const grow = 0.28 + Math.pow(u, 0.72) * 0.95;
        sm.size[i] = (5.2 + grow * 17.5) * sm.sizeMul[i] * sizeScale;
        const fadeIn = Math.min(1, u / 0.14);
        const fadeOut = Math.pow(Math.max(0, 1 - u), 1.45);
        sm.alpha[i] = fadeIn * fadeIn * (3 - 2 * fadeIn) * fadeOut;
        sm.angle[i] = sm.rot0[i] + sm.age[i] * sm.rotSpd[i];
        sm.shade[i] = sm.tone[i] * 0.55 + u * 0.45;
      }

      sm.mat.uniforms.uOpacity.value = 0.14 + flow * 0.24;
      sm.posAttr.needsUpdate = true;
      sm.sizeAttr.needsUpdate = true;
      sm.alphaAttr.needsUpdate = true;
      sm.angleAttr.needsUpdate = true;
      sm.shadeAttr.needsUpdate = true;
      sm.geo.boundingSphere.center.set(
        emitterX + driftX * 0.48,
        emitterY + riseY * 0.52,
        emitterZ + driftZ * 0.48
      );
      sm.geo.boundingSphere.radius = 38.0 + flow * 24.0;
    }
  });

  return g;
}

// Etapas do fluxo para a barra inferior (clique foca a câmera)
export const FLARE_FLOW_STEPS = [
  { part: 'flowline', label: '1 · Poço', cam: [26, 42, 52], target: [-2, 30, 12] },
  { part: 'choke-esd', label: '2 · Choke/ESD', cam: [4, 34, 44], target: [-14, 25, 16] },
  { part: 'test-separator', label: '3 · Separador', cam: [-8, 36, 48], target: [-27, 25, 15] },
  { part: 'ko-drum', label: '4 · KO drum', cam: [-24, 40, 50], target: [-41, 27, 16] },
  { part: 'flare-header', label: '5 · Header', cam: [2, 44, 66], target: [-6, 30, 19] },
  { part: 'flare-boom-boreste', label: '6 · Boom', cam: [58, 52, 96], target: [27, 38, 40] },
  { part: 'flare-tip-boreste', label: '7 · Queimador 🔥', cam: [56, 58, 104], target: [30, 46, 59] },
];
