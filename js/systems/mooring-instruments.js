import * as THREE from 'three';
import { M, box, cyl, sphere, pipeBetween, tubePath, label } from '../builders.js?v=5.20.0';
import { registerPart, registry } from '../catalog.js?v=5.20.0';
import { DECK_Y } from '../ship.js?v=5.20.0';
// =====================================================================
// ANCORAGEM AUXILIAR + INSTRUMENTAÇÃO DO WELL TEST (issue #4)
// Em ultraprofundo quem segura posição é o DP3 — ancoragem é auxiliar
// (porto, águas rasas, espera, contingência). Não duplica o bloco
// simplificado de ship.js (id 'mooring'); aqui as peças ganham detalhe
// e metadados próprios para o raio-X do sistema 'mooring'. O bloco
// antigo de ship.js é duplicidade a remover na integração (fora do
// escopo desta fatia); as peças novas evitam sobrepor a geometria dele.
// =====================================================================

const Y = DECK_Y;
export function buildMooringInstruments(scene) {
  const g = new THREE.Group(); scene.add(g);
  const add = (o, m) => { g.add(o); if (m) registerPart(o, m); return o; };
  const meta = (id, name, brief, detail, material, dimensions, standard = 'API RP 2SK · IMO MODU Code · OCIMF MEG4') =>
    ({ id, system: 'mooring', name, brief, detail, material, dimensions, standard });

  // ---------- Guinchos de amarração (4 cantos + 4 meia-nau) ----------
  // Em drillship DP3 os winches de âncora/amarração existem, mas as linhas
  // só são usadas fora de ultraprofundo. Tambor horizontal + base + motor.
  const winches = new THREE.Group();
  // Arbitragem Muse: posições explícitas conferidas contra o casco
  // (meia-boca por estação em ship.js), acomodação (x 61..95, z ±18),
  // contêineres de popa e estoque de riser — o escalonamento 0,96/0,94
  // do Grok punha os guinchos de proa dentro da acomodação.
  // Revisão Gemini (PR #54): guinchos de popa recuados de (-100, ±17)
  // para (-94, ±17,5) — a base sobrepunha a caixa azul do bloco antigo
  // de ship.js (-101, ±14) e os cabeços existentes em (-100, ±19,6).
  const winchSpots = [
    [106, 9], [106, -9], [-94, 17.5], [-94, -17.5],
    // (-49,5 a boreste: o motor em -48,5 sobrepunha o contêiner (-40, -16);
    // a bombordo -48,5 fica, pois -49,5 encostaria no estoque de riser)
    [56, 18], [56, -18], [-48.5, 18], [-49.5, -18],
  ];
  winchSpots.forEach(([x, z], i) => {
    const wx = x, wz = z;
    // base / fundação
    winches.add(box(4.2, 0.55, 3.4, M.steelDark, wx, Y + 0.28, wz));
    // corpo do guincho
    winches.add(box(3.4, 1.6, 2.6, M.steelDark, wx, Y + 1.15, wz));
    // motor / redutor lateral
    winches.add(box(1.3, 1.15, 1.5, M.blue, wx - Math.sign(x || 1) * 2.1, Y + 1.05, wz));
    // tambor (eixo transversal)
    const drum = cyl(0.95, 0.95, 2.35, M.yellow, wx, Y + 2.55, wz, 16);
    drum.rotation.x = Math.PI / 2;
    winches.add(drum);
    // flanges do tambor
    for (const oz of [-1.25, 1.25]) {
      const flange = cyl(1.25, 1.25, 0.18, M.steelDark, wx, Y + 2.55, wz + oz, 16);
      flange.rotation.x = Math.PI / 2;
      winches.add(flange);
    }
    // amarra/cabo enrolado no tambor (sempre visível: linha estivada
    // no modo realista; o trecho de convés só aparece no raio-X mooring)
    for (let k = 0; k < 5; k++) {
      const wrap = new THREE.Mesh(new THREE.TorusGeometry(1.0, .07, 8, 28), M.steelDark);
      wrap.position.set(wx, Y + 2.55, wz - .8 + k * .4);
      wrap.castShadow = true; wrap.receiveShadow = true;
      winches.add(wrap);
    }
    // poste de controle local
    winches.add(box(0.45, 1.5, 0.35, M.orange, wx + Math.sign(x || 1) * 1.9, Y + 1.0, wz + 1.35));
  });
  add(winches, meta(
    'mooring-winches',
    'Guinchos de amarração (8×)',
    'Oito guinchos de amarração/âncora nos cantos e meia-nau — base, tambor, motor e posto local.',
    '<p>Em ultraprofundo o navio trabalha em DP3 e <b>não ancora</b>: os guinchos ficam disponíveis para porto, águas rasas, espera e contingência. Cada unidade tem tambor horizontal, redutor e controle local; a tração e o freio suportam amarras grau R3/R4 ou cabo de aço.</p><p>As linhas em catenária só são visíveis no raio-X do sistema de ancoragem auxiliar.</p>',
    'Aço estrutural, tambor fundido, pintura amarela de convés',
    '8 unidades · SWL típico 80–150 t · tambor Ø ~1,9 m',
  ));
  g.add(label('Guinchos', [106, Y + 7.5, 9], '#ffe600', 0.85));

  // ---------- Fairleads (buzinas) — guiam a amarra pelo costado ----------
  const fairleads = new THREE.Group();
  // Revisão Gemini (PR #54): fairleads de proa/popa fora dos cilindros
  // do bloco antigo de ship.js ((104, ±14) e (-106, ±14), r=1,7);
  // meia-nau de vante fora dos cabeços existentes (70..71,3, ±19,6);
  // meia-nau de ré em x=-82 (v5.18.1, issue #82): o ponto antigo
  // (-88, ±19,2) caía dentro da fileira de balsas (x -92..-84,2,
  // z ±18,6, safety.js) — fairlead e amarra cruzavam os canisters.
  const flSpots = [
    [108, 11.5], [108, -11.5], [-109.5, 10.5], [-109.5, -10.5],
    [74, 19.2], [74, -19.2], [-82, 19.2], [-82, -19.2],
  ];
  flSpots.forEach(([x, z]) => {
    const fx = x, fz = z; // arbitragem: sem escalonamento, posição = convés real
    // pedestal
    fairleads.add(cyl(0.55, 0.7, 1.1, M.steelDark, fx, Y + 0.55, fz, 12));
    // buzina / chifre (dois cilindros inclinados formando o “V” de guia)
    for (const s of [-1, 1]) {
      const horn = cyl(0.22, 0.32, 1.6, M.steel, fx + s * 0.55, Y + 1.55, fz, 10);
      horn.rotation.z = s * 0.55;
      fairleads.add(horn);
    }
    // roldana / roller horizontal
    const roller = cyl(0.35, 0.35, 0.9, M.steelDark, fx, Y + 1.35, fz, 12);
    roller.rotation.x = Math.PI / 2;
    fairleads.add(roller);
  });
  // Roletes guia de convés das linhas longas de meia-nau (issue #82,
  // revisão Gemini: deflexão tambor→fairlead sem apoio em 18–40 m
  // arrastaria no convés). Fora das rotas de fuga (corredor muster
  // x 61..72 z ±18,7; ramal de ré z ±17,9) e com footprint em
  // NAV_OBSTACLES (nav-zones.js).
  for (const [x, z] of [[60, 19.7], [60, -19.7], [-68, 19.6], [-68, -19.6]]) {
    fairleads.add(box(1.1, .25, 1.1, M.steelDark, x, Y + .12, z));
    fairleads.add(cyl(.16, .2, .75, M.steelDark, x, Y + .6, z, 10));
    const gr = cyl(.34, .34, .8, M.steel, x, Y + 1.1, z, 12);
    gr.rotation.x = Math.PI / 2;
    fairleads.add(gr);
    for (const oz of [-.45, .45])
      fairleads.add(box(.12, .9, .12, M.steelDark, x, Y + .7, z + oz));
  }
  add(fairleads, meta(
    'mooring-fairleads',
    'Fairleads / buzinas (8×) + roletes guia (4×)',
    'Buzinas e roldanas que guiam a amarra ou o cabo do guincho até o costado, reduzindo atrito e ângulo de saída.',
    '<p>Fairleads de pedestal com roller evitam que a linha corte a borda do convés. Em fundeio auxiliar a linha passa pelo fairlead, pelo stopper e chega ao tambor do guincho. Em ultraprofundo permanecem instalados, mas fora de serviço operacional contínuo.</p>',
    'Aço fundido / forjado, roller de aço endurecido',
    '8 fairleads · pedestal ~1,1 m · 4 roletes guia de convés',
  ));

  // ---------- Stoppers de amarra (chain stoppers) ----------
  const stoppers = new THREE.Group();
  // Um stopper por linha, próximo ao fairlead de proa/popa
  // Proa em (107, ±10,4) (v5.18.1, issue #82): o ponto antigo
  // (100, ±10,5) ficava a ré do guincho (106, ±9) — a amarra teria de
  // voltar para trás até o stopper e cruzar o guincho p/ o fairlead
  // (108, ±11,5). Agora stopper entre tambor e fairlead, alinhado à
  // linha. Meia-nau é cabo de aço direto ao tambor (sem stopper;
  // stopper é peça de amarra — proa/popa).
  const stSpots = [
    [107, 10.4, 108, 11.5], [107, -10.4, 108, -11.5],
    [-104, 17.5, -109.5, 10.5], [-104, -17.5, -109.5, -10.5],
  ];
  stSpots.forEach(([x, z, tx, tz]) => {
    const st = new THREE.Group();
    st.position.set(x, Y, z);
    st.rotation.y = -Math.atan2(tz - z, tx - x); // eixo local +X = rumo ao fairlead
    // corpo do stopper (garra / barrete)
    st.add(box(2.4, 1.1, 1.4, M.steelDark, 0, 0.7, 0));
    // mandíbula superior (articulada visualmente)
    st.add(box(2.0, 0.45, 1.15, M.yellow, 0, 1.45, 0));
    // pino / eixo
    const pin = cyl(0.12, 0.12, 1.5, M.steel, 0, 1.2, 0, 8);
    pin.rotation.x = Math.PI / 2;
    st.add(pin);
    // base de fixação ao convés
    st.add(box(2.8, 0.25, 1.7, M.steelDark, 0, 0.12, 0));
    stoppers.add(st);
  });
  add(stoppers, meta(
    'mooring-stoppers',
    'Stoppers de amarra (4×)',
    'Garras que travam a amarra sob carga, aliviando o guincho após o fundeio ou durante a espera.',
    '<p>O chain stopper (ou devil’s claw / barrete) segura a amarra entre o fairlead e o tambor. Em operação de fundeio auxiliar trava a linha depois do tensionamento; em DP3 ultraprofundo fica em stand-by. Capacidade alinhada à SWL dos guinchos e à amarra R3/R4.</p>',
    'Aço fundido de alta resistência, pino forjado',
    '4 unidades · SWL compatível com amarra Ø 76–84 mm típico',
  ));

  // ---------- Cabeços de amarração (bollards) — detalhe do sistema mooring ----------
  // ship.js já tem bollards simples no costado (estrutura); aqui registramos
  // cabeços duplos de proa/popa e de ponto de amarração a PSV, no sistema mooring.
  const bollards = new THREE.Group();
  const bolSpots = [
    // proa / popa — pares para amarras de porto
    [110, 5], [110, -5], [-112, 12], [-112, -12],
    // pontos de amarração a PSV (bordo de bombordo, z positivo)
    // (-44 em vez de -52: a base sobrepunha a fileira 3 do riser store
    // e o guincho de meia-nau em (-48,5, 18) — revisão Gemini PR #54;
    // -80 em vez de -84 na v5.18.1: -84 caía na fileira de balsas)
    [-80, 19.4], [-44, 19.4], [-20, 19.4], [20, 19.4],
  ];
  // Consolidação v5.18.1 (issue #82): os pares simples de ship.js
  // (x -100..70, z ±19,6, sem base/cap) entram na mesma família
  // visual e na mesma ficha. O par de x=100 foi removido: meia-boca
  // do convés em x=100 é ~18,0 m — os postes em z=±19,6 flutuavam
  // fora do casco afilado da proa (HULL_SECTIONS em ship.js).
  for (const bx of [-100, -70, -35, 0, 35, 70]) for (const sd of [-1, 1])
    bolSpots.push([bx, sd * 19.6]);
  // placa SWL compartilhada (canvas, padrão das placas de guindaste)
  const swlCanvas = document.createElement('canvas');
  swlCanvas.width = 256; swlCanvas.height = 96;
  const sctx = swlCanvas.getContext('2d');
  sctx.fillStyle = '#f2f5f7'; sctx.fillRect(0, 0, 256, 96);
  sctx.strokeStyle = '#b3271e'; sctx.lineWidth = 8; sctx.strokeRect(4, 4, 248, 88);
  sctx.fillStyle = '#16324f'; sctx.font = 'bold 44px system-ui, sans-serif';
  sctx.textAlign = 'center'; sctx.textBaseline = 'middle';
  sctx.fillText('SWL 100 t', 128, 50);
  const swlTex = new THREE.CanvasTexture(swlCanvas);
  swlTex.anisotropy = 8; swlTex.colorSpace = THREE.SRGBColorSpace;
  const swlMat = new THREE.MeshStandardMaterial({ map: swlTex, roughness: .6 });
  bolSpots.forEach(([x, z]) => {
    // base
    bollards.add(box(2.2, 0.2, 1.15, M.steelDark, x, Y + 0.1, z));
    // dois postes (double bollard)
    for (const ox of [-0.55, 0.55]) {
      bollards.add(cyl(0.38, 0.42, 1.05, M.steelDark, x + ox, Y + 0.65, z, 12));
      // chapéu
      bollards.add(cyl(0.48, 0.42, 0.18, M.steel, x + ox, Y + 1.25, z, 12));
    }
    // barra transversal de união
    const bar = cyl(0.1, 0.1, 1.35, M.steel, x, Y + 0.95, z, 8);
    bar.rotation.z = Math.PI / 2;
    bollards.add(bar);
    // placa SWL na face interna (legível do convés)
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.4, .52), swlMat);
    plate.position.set(x, Y + 0.68, z - Math.sign(z) * 0.6);
    plate.rotation.y = z > 0 ? Math.PI : 0;
    bollards.add(plate);
  });
  add(bollards, meta(
    'mooring-bollards',
    'Cabeços de amarração (20× pares)',
    'Cabeços duplos de proa, popa e bordo de amarração a PSV — pontos de fixação de cabos e amarras em porto ou apoio.',
    '<p>Cabeços (bollards) recebem voltas de cabo de amarração a cais ou a embarcação de apoio. Os de proa/popa servem ao atracamento; os do bordo de bombordo alinham-se aos pontos de transferência com o PSV; os de costado (z=±19,6) são os pontos de amarração a cais ao longo do navio. Em ultraprofundo o posicionamento continua a cargo do DP; os cabeços são infraestrutura de porto e logística.</p><p><b>Classificação:</b> família/arranjo REFERÊNCIA TÍPICA (OCIMF MEG4); SWL 100 t é HIPÓTESE de projeto (faixa típica offshore 100–200 t — revisão Gemini v5.18.1 recusou 64 t de mercante convencional).</p>',
    'Aço fundido, base soldada ao convés',
    '20 pares · Ø poste ~0,8 m · altura útil ~1,1 m · SWL 100 t (hipótese)',
    'OCIMF MEG4 · ABS/DNV Mooring',
  ));

  // ---------- Paiol de amarras (chain locker) — abaixo do convés, proa ----------
  // Visível no raio-X: caixas de estiva das amarras sob o convés de proa.
  const locker = new THREE.Group();
  for (const s of [-1, 1]) {
    // compartimento do paiol (casco interno)
    locker.add(box(10, 8, 5, M.steelDark, 100, 6, s * 7)); // arbitragem: à vante da acomodação, dentro do afilamento do casco
    // abertura / porta de visita no topo (nível de convés)
    locker.add(box(3.2, 0.35, 2.4, M.yellow, 100, Y + 0.15, s * 7));
    // amarras estivadas (bobinas empilhadas — hipótese visual)
    for (let k = 0; k < 3; k++) {
      const coil = cyl(1.6, 1.6, 2.8, M.steel, 100 - 3 + k * 3.2, 4.2 + (k % 2) * 1.4, s * 7, 14);
      coil.rotation.z = Math.PI / 2;
      locker.add(coil);
    }
    // guia de saída da amarra para o convés
    locker.add(pipeBetween([100, 10, s * 7], [108, Y + 0.4, s * 11.5], 0.22, M.steelDark, 10));
  }
  add(locker, meta(
    'chain-locker',
    'Paiol de amarras (proa)',
    'Dois compartimentos sob o convés de proa que estivam as amarras das linhas de fundeio auxiliar.',
    '<p>O paiol (chain locker) guarda a amarra quando recolhida. Em drillship DP3 ultraprofundo o volume de amarra é dimensionado para uso ocasional (porto/águas rasas), não para station-keeping permanente. A saída sobe por tubos-guia até fairleads e stoppers no convés.</p><p><b>HIPÓTESE VISUAL:</b> bobinas empilhadas ilustram o volume estivado; geometria real de stowage varia por estaleiro.</p>',
    'Aço naval, revestimento interno antiabrasivo',
    '2 compartimentos · ~10 × 8 × 5 m (modelo)',
  ));
  g.add(label('Paiol', [100, Y + 4, 7], '#ffe600', 0.8));

  // ---------- Caminho da amarra + linhas em catenária + âncoras HHP ----------
  // Issue #82 (v5.18.1): caminho contínuo tambor → (stopper) →
  // (rolete guia) → fairlead → catenária → manilha → âncora, sem
  // desconexões. O trecho de convés só existe no raio-X do sistema
  // (linha lançada em fundeio auxiliar); no realista a linha fica
  // estivada no tambor (anéis no grupo dos guinchos) — por isso o
  // cruzamento da borda externa do corredor muster pela linha de
  // meia-nau de vante não obstrui a rota em operação normal.
  // Proa/popa: amarra com stopper. Meia-nau: cabo de aço direto ao
  // tambor com rolete guia (stopper é peça de amarra).
  const lines = new THREE.Group();
  const lineDefs = [
    // [guincho, stopper|null, rolete|null, fairlead, é amarra]
    [[106, 9], [107, 10.4], null, [108, 11.5], true],
    [[106, -9], [107, -10.4], null, [108, -11.5], true],
    [[-94, 17.5], [-104, 17.5], null, [-109.5, 10.5], true],
    [[-94, -17.5], [-104, -17.5], null, [-109.5, -10.5], true],
    [[56, 18], null, [60, 19.7], [74, 19.2], false],
    [[56, -18], null, [60, -19.7], [74, -19.2], false],
    [[-48.5, 18], null, [-68, 19.6], [-82, 19.2], false],
    [[-49.5, -18], null, [-68, -19.6], [-82, -19.2], false],
  ];
  // Elos de amarra instanciados (1 draw call): torus R=0,13 m, tubo
  // 0,04 m, alongado 1,45× no sentido da linha — elo de amarra
  // Ø80 mm tem ~0,48 × 0,29 m (6d × 3,6d; revisão Gemini v5.18.1
  // recusou R=0,16). Só nas extremidades visíveis: ~3 m antes do
  // fairlead (linhas de amarra) e ~3 m antes do olhal da âncora.
  const linkXforms = [];
  const addLinks = (from, to) => {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
    const dir = b.clone().sub(a); const len = dir.length(); dir.normalize();
    const n = Math.max(2, Math.floor(len / .34));
    for (let i = 0; i < n; i++) {
      const pos = a.clone().addScaledVector(dir, (i + .5) * (len / n));
      // elo alterna o plano 90° a cada passo, como amarra real
      const up = Math.abs(dir.y) > .9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
      const side = new THREE.Vector3().crossVectors(dir, up).normalize();
      const norm = new THREE.Vector3().crossVectors(side, dir).normalize();
      const yAxis = i % 2 ? side : norm, zAxis = i % 2 ? norm : side;
      const m4 = new THREE.Matrix4().makeBasis(
        dir.clone().multiplyScalar(1.45), yAxis, zAxis);
      m4.setPosition(pos);
      linkXforms.push(m4);
    }
  };
  // Manilha (shackle): arco + pino, alinhada ao sentido da linha.
  const addShackle = (pos, dirXZ) => {
    const sh = new THREE.Group();
    sh.position.set(...pos);
    sh.rotation.y = -Math.atan2(dirXZ[1], dirXZ[0]);
    const bow = new THREE.Mesh(new THREE.TorusGeometry(.24, .065, 8, 18, 4.4), M.steel);
    bow.rotation.z = -1.25; bow.castShadow = true;
    sh.add(bow);
    const pin = cyl(.07, .07, .5, M.steelDark, -.2, 0, 0, 8);
    pin.rotation.x = Math.PI / 2;
    sh.add(pin);
    lines.add(sh);
  };
  // Âncora de arrasto HHP tipo Stevpris Mk6 15 t (tabela Viking/
  // Vryhof: B=6,68 m, largura da unha ≈4,26 m, H=2,61 m —
  // REFERÊNCIA TÍPICA; pose enterrada HIPÓTESE). Local +X = para
  // fora do navio: unha enterrada a vante, haste subindo p/ ré até
  // o olhal onde a catenária chega tangente ao fundo.
  const buildAnchor = (ax, az) => {
    const anch = new THREE.Group();
    anch.position.set(ax, 0, az);
    anch.rotation.y = -Math.atan2(az, ax);
    const sand = new THREE.MeshStandardMaterial({ color: 0x6f6250, roughness: 1 });
    const mound = sphere(1, sand, 1.4, -175.15, 0);
    mound.scale.set(4.6, .75, 3.1); mound.castShadow = false;
    anch.add(mound);
    // unha (fluke) larga em V raso, ponta (toe) enterrada
    const fluke = new THREE.Group();
    fluke.position.set(1.1, -174.75, 0); fluke.rotation.z = -.52;
    for (const sd of [-1, 1]) {
      const plate = box(3.6, .3, 2.13, M.steelDark, 0, 0, sd * 1.04);
      plate.rotation.x = sd * .16;
      fluke.add(plate);
      // estabilizador lateral vertical
      fluke.add(box(2.3, 1.15, .18, M.steelDark, -.5, .55, sd * 2.02));
    }
    fluke.add(box(1.3, .55, 4.26, M.steelDark, 1.95, -.1, 0)); // toe
    anch.add(fluke);
    // haste (shank): duas chapas paralelas da coroa ao olhal
    for (const sd of [-1, 1]) {
      const shank = box(5.4, .95, .22, M.steelDark, -.55, -173.55, sd * .58);
      shank.rotation.z = .27;
      anch.add(shank);
    }
    const crownPin = cyl(.17, .17, 1.5, M.steel, 1.75, -174.25, 0, 10);
    crownPin.rotation.x = Math.PI / 2;
    anch.add(crownPin);
    // olhal de conexão (ponto da manilha/catenária)
    const eye = new THREE.Mesh(new THREE.TorusGeometry(.36, .1, 8, 20), M.steel);
    eye.position.set(-3.05, -172.75, 0); eye.castShadow = true;
    anch.add(eye);
    // faixa amarela de identificação na haste
    const band = box(.7, 1.02, 1.42, M.yellow, -1.9, -173.15, 0);
    band.rotation.z = .27;
    anch.add(band);
    return anch;
  };
  for (const [winch, stopper, guide, fairlead, isChain] of lineDefs) {
    const [fx, fz] = fairlead;
    // trecho de convés: sai tangente à lateral do tambor (centro
    // Y+2,55, r=0,95) rumo ao primeiro apoio e desce aos apoios
    const first = stopper || guide || fairlead;
    const d0 = [first[0] - winch[0], first[1] - winch[1]];
    const l0 = Math.hypot(...d0) || 1;
    const deckPts = [[winch[0] + d0[0] / l0 * .92, Y + 2.62, winch[1] + d0[1] / l0 * .92]];
    if (stopper) deckPts.push([stopper[0], Y + 1.5, stopper[1]]);
    if (guide) deckPts.push([guide[0], Y + 1.28, guide[1]]);
    deckPts.push([fx, Y + 1.38, fz]);
    lines.add(tubePath(deckPts, isChain ? .09 : .07, M.steelDark, 32));
    if (isChain) {
      // elos nos ~3 m finais antes do fairlead + manilha no fairlead
      const prev = deckPts[deckPts.length - 2];
      const seg = [fx - prev[0], Y + 1.38 - prev[1], fz - prev[2]];
      const sl = Math.hypot(...seg);
      const back = Math.min(3, sl * .85);
      addLinks([fx - seg[0] / sl * back, Y + 1.38 - seg[1] / sl * back, fz - seg[2] / sl * back],
               [fx, Y + 1.38, fz]);
    }
    addShackle([fx, Y + 1.38, fz], [fx - deckPts[deckPts.length - 2][0], fz - deckPts[deckPts.length - 2][2]]);
    // catenária até o olhal da âncora, tangente ao fundo no fim
    const ax = fx * 2.15, az = fz * 4.6;
    const dl = Math.hypot(ax, az), dx = ax / dl, dz = az / dl;
    const eyeW = [ax - 3.05 * dx, -172.75, az - 3.05 * dz];
    // ponto intermediário a 38 m do olhal (v5.18.1): sem ele a
    // catenária quebrava em ângulo junto à âncora no QA visual
    lines.add(tubePath(
      [[fx, Y + 1.38, fz], [fx * 1.45, -40, fz * 2.5], [fx * 1.85, -130, fz * 3.9],
       [eyeW[0] - 38 * dx, -158, eyeW[2] - 38 * dz],
       [eyeW[0] - 16 * dx, -174.3, eyeW[2] - 16 * dz], eyeW],
      0.16, M.steelDark, 48,
    ));
    addLinks([eyeW[0] - 3 * dx, -173.05, eyeW[2] - 3 * dz], eyeW);
    addShackle(eyeW, [dx, dz]);
    lines.add(buildAnchor(ax, az));
  }
  const links = new THREE.InstancedMesh(
    new THREE.TorusGeometry(.13, .04, 7, 14), M.steelDark, linkXforms.length);
  linkXforms.forEach((m4, i) => links.setMatrixAt(i, m4));
  links.instanceMatrix.needsUpdate = true;
  links.computeBoundingBox(); links.computeBoundingSphere();
  links.castShadow = true; links.receiveShadow = true;
  lines.add(links);
  registry.mooringGroup = lines;
  add(lines, meta(
    'mooring-system',
    'Ancoragem auxiliar (8 linhas em catenária)',
    'Sistema auxiliar/opcional: drillship DP3 ultraprofundo NÃO ancora — linhas só aparecem no raio-X ao ativar o sistema.',
    '<p>Em ultraprofundo o navio trabalha em DP3 sem âncoras; o sistema de amarração serve para locações rasas, espera e contingência. Caminho contínuo por linha: tambor do guincho → stopper (proa/popa, amarra) ou rolete guia (meia-nau, cabo de aço) → fairlead com manilha → catenária → manilha → olhal da âncora HHP enterrada, com elos de amarra Ø80 mm modelados nas extremidades.</p><p><b>Classificação:</b> âncora tipo Stevpris Mk6 15 t REFERÊNCIA TÍPICA (tabela Viking/Vryhof: 6,68 × 4,26 × 2,61 m); arranjo das linhas e pose enterrada HIPÓTESE de projeto.</p>',
    'Amarra grau R3–R4 Ø76–84 mm (proa/popa), cabo de aço (meia-nau), âncoras HHP',
    '8 linhas · âncoras HHP ~15 t (tipo Stevpris Mk6)',
  ));
  g.add(label('Ancoragem', [108, Y + 9.5, 11.5], '#ffd60a', 0.9));
  // ---------- Cabos de amarração ao PSV (bordo de bombordo) ----------
  // ship.js já tem defensas pneumáticas; aqui os cabos tensionados entre
  // cabeços do sonda e o PSV (posição aproximada do PSV em ship.js).
  const psvLines = new THREE.Group();
  // Revisão Gemini (PR #54): extremos calculados nos cabeços REAIS do
  // PSV — ship.js põe o PSV em (-52, 0, 78) com rotation.y = 0,04 e
  // pares de cabeços locais (bx, 7,18, -8,7) e (bx + 0,85, 7,18, -8,7),
  // bx ∈ [-34, -20, -6, 8, 18]. Aplicamos a transformada (rotação Y +
  // translação) ao centro de cada par escolhido: bx -34 → mundo
  // (-85,90, 7,18, 70,65); bx -6 → (-57,92, 7,18, 69,53);
  // bx 18 → (-33,94, 7,18, 68,57). O PSV oscila em y/rotação z
  // (ship.js), então o cabo estático casa com a posição de repouso.
  const psvBollardWorld = (bx) => {
    const lx = bx + 0.425, lz = -8.7, th = 0.04;
    return [
      -52 + lx * Math.cos(th) + lz * Math.sin(th),
      7.18,
      78 - lx * Math.sin(th) + lz * Math.cos(th),
    ];
  };
  // [cabeço do sonda (bolSpots, z=19,4), bx do cabeço do PSV]
  for (const [x, bx] of [[-80, -34], [-44, -6], [-20, 18]]) {
    const end = psvBollardWorld(bx);
    psvLines.add(tubePath(
      [
        [x, Y + 1.1, 19.5],
        [x + (end[0] - x) * 0.25, Y - 2, 32],
        [x + (end[0] - x) * 0.65, 4.5, 55],
        end,
      ],
      0.08, M.rubber, 24,
    ));
    // olhal / manilha no extremo do sonda
    psvLines.add(sphere(0.22, M.steel, x, Y + 1.1, 19.5));
    // olhal no cabeço do PSV
    psvLines.add(sphere(0.22, M.steel, end[0], end[1], end[2]));
  }
  add(psvLines, meta(
    'psv-mooring-lines',
    'Cabos de amarração ao PSV',
    'Três cabos de amarração entre cabeços do bordo de bombordo e a embarcação de apoio (PSV).',
    '<p>Em transferência de carga o PSV opera em DP2 ao lado do sonda; cabos de amarração (ou “ship-to-ship lines”) limitam o afastamento relativo e complementam o posicionamento dinâmico. As defensas pneumáticas (já modeladas no costado) absorvem o contato residual. Em ultraprofundo o sonda permanece em DP3 — a amarração a PSV é logística, não station-keeping do poço.</p>',
    'Cabo de fibra (HMPE/poliéster) ou aço com capa',
    '3 linhas · Ø nominal ~48–64 mm (modelo)',
    'OCIMF MEG4 · IMCA (operações ship-to-ship)',
  ));
  // ---------- Instrumentação do well test (mantida — sistema flare) ----------
  const instruments = new THREE.Group();
  const spots = [
    ['PT-101', -8, Y + 8.6, 15.5, 'Pressão HP antes do choke'],
    ['PT-102', -19, Y + 6.4, 14.5, 'Pressão após o choke (LP)'],
    ['TT-101', -23, Y + 6.8, 13.5, 'Temperatura de entrada do separador'],
    ['PT-103', -27, Y + 9.6, 12, 'Pressão interna do separador'],
    ['LT-101', -31.5, Y + 5.4, 15.8, 'Nível de óleo do separador'],
    ['LT-102', -31.5, Y + 3.2, 15.8, 'Interface óleo/água'],
    ['PT-104', -41, Y + 9.4, 4, 'Pressão na sucção do KO drum'],
    ['PT-105', -6, Y + 5.6, 19.4, 'Pressão do header de flare'],
  ];
  for (const [tag, x, y, z, desc] of spots) {
    instruments.add(box(.62, .8, .42, M.white, x, y, z));
    instruments.add(sphere(.13, new THREE.MeshStandardMaterial({ color: 0x33ff88, emissive: 0x11aa55, emissiveIntensity: 2 }), x, y + .18, z + .26));
    instruments.add(pipeBetween([x, y - .4, z], [x, y - 1.7, z], .06, M.steel));
    g.add(label(tag, [x, y + 1.15, z], '#ffffff', .5));
    const holder = new THREE.Group(); holder.position.set(x, y, z);
    add(holder, {
      id: 'inst-' + tag.toLowerCase(), system: 'flare', name: tag + ' — instrumento',
      brief: desc + '.',
      detail: '<p>Instrumento do pacote de well test com tag de modelagem (não é tag de P&ID real). Fronteira HP/LP: choke de 15.000 psi a montante, separador ~1.440 psi a jusante, com alívio por PSVs.</p>',
      material: 'Transmissor eletrônico IP66, conexão de processo em aço inoxidável',
      dimensions: 'Tag de modelagem',
      standard: 'ISA 5.1 (tags) · API 14C (segurança de processo)',
    });
  }
  const panel = new THREE.Group(); panel.position.set(-18, Y, 19.6);
  panel.add(box(4.6, 3.2, .7, M.steelDark, 0, 2.2, 0));
  for (let i = 0; i < 6; i++)
    panel.add(box(1.15, .72, .12, new THREE.MeshStandardMaterial({ color: 0x0a2a1a, emissive: 0x18ff9a, emissiveIntensity: .55 }),
      -1.5 + (i % 3) * 1.5, 2.9 - Math.floor(i / 3) * 1.15, .42));
  instruments.add(panel);
  add(instruments, {
    id: 'welltest-instruments', system: 'flare', name: 'Instrumentação do well test (PT/TT/LT)',
    brief: 'Transmissores de pressão, temperatura e nível/ninterface ao longo do processo, com painel local.',
    detail: '<p>Marca a fronteira de pressão HP→LP no choke e vigia o separador trifásico: nível de óleo e interface óleo/água controlam as saídas de cada fase.</p>',
    material: 'Transmissores eletrônicos, painel local IP66',
    dimensions: '8 instrumentos + painel',
    standard: 'ISA 5.1 · API 14C',
  });
  return g;
}
