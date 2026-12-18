import * as THREE from 'three';
import { M, box, cyl, sphere, pipeBetween, tubePath, label, person, glowSprite } from '../builders.js?v=5.22.0';
import { registerPart, registry } from '../catalog.js?v=5.22.0';
import { DECK_Y } from '../ship.js?v=5.22.0';

// LOGÍSTICA DE CONVÉS — pipe deck, estoque de riser, guindastes AHC, ANM vizinha
const Y = DECK_Y;
export function buildDeckLogistics(scene) {
  const g = new THREE.Group(); scene.add(g);
  const add = (o, m) => { g.add(o); if (m) registerPart(o, m); return o; };
  const meta = (id, name, brief, detail, material, dimensions) =>
    ({ id, system: 'drilling', name, brief, detail, material, dimensions, standard: 'API 5DP/5CT · ABS/DNV Lifting' });

  const pipeDeck = new THREE.Group();
  for (let row = 0; row < 3; row++) {
    const z = -13 + row * 4.4;
    pipeDeck.add(box(34, .8, 3.6, M.steelDark, 44, Y + .4, z));
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
      const pipe = cyl(.24, .24, 31, row === 1 ? M.steelDark : M.steel, 44, Y + 1.15 + j * .46, z - 1 + i * .5, 10);
      pipe.rotation.z = Math.PI / 2; pipeDeck.add(pipe);
      pipeDeck.add(cyl(.29, .29, .7, [M.orange, M.blue, M.yellow][row], 59.8, Y + 1.15 + j * .46, z - 1 + i * .5, 10)).children;
      pipeDeck.children[pipeDeck.children.length - 1].rotation.z = Math.PI / 2;
    }
  }
  pipeDeck.add(person(30, Y, -6, 1.2, 0xd8ff3d));
  add(pipeDeck, meta('pipe-deck-bays', 'Pipe deck — baias de tubos',
    'Feixes de drill pipe e casing estocados no convés, com protetores de rosca coloridos por tipo.',
    '<p>Drill pipe 5⅞″/6⅝″ S-135 e casing 13⅜″/9⅝″/7″ P110 alimentam o drill floor pelo catwalk. Cores dos protetores identificam o tipo de conexão.</p>',
    'Aço S-135 / P110', 'Juntas de ~9,5–12 m'));

  // Estoque ÚNICO de risers (issue #79): o segundo estoque de bombordo em
  // ship.js foi removido. Junta de 27,4 m (90 ft), núcleo 21" (Ø 0,533 m),
  // flutuador sintático Ø 1,37 m em 4 módulos com vãos p/ as cintas,
  // flanges de conector nas extremidades e 3 linhas auxiliares
  // (choke/kill/boost) ao longo da junta. Pilha piramidal 4+3+2 sobre
  // berços individuais (sem laje maciça), footprint z=7,3..14,7 — o
  // corredor lateral de fuga (z≈17,6) fica livre. 9 juntas modeladas
  // representam o estoque; a contagem total a bordo não é 1:1.
  const riserStore = new THREE.Group();
  const JOINT_X = -66, JOINT_LEN = 27.4, BUOY_R = .685;
  const auxMats = [M.steel, M.blue, M.pipeRed];
  const buildJoint = (y, z) => {
    const j = new THREE.Group();
    const core = cyl(.267, .267, JOINT_LEN, M.pipe, JOINT_X, y, z, 14);
    core.rotation.z = Math.PI / 2; j.add(core);
    for (const off of [-9.9, -3.3, 3.3, 9.9]) {
      const buoy = cyl(BUOY_R, BUOY_R, 5.8, M.pipeYellow, JOINT_X + off, y, z, 18);
      buoy.rotation.z = Math.PI / 2; j.add(buoy);
    }
    for (const s of [-1, 1]) {
      const flange = cyl(.45, .45, .5, M.steelDark, JOINT_X + s * (JOINT_LEN / 2 - .25), y, z, 16);
      flange.rotation.z = Math.PI / 2; j.add(flange);
      const hub = cyl(.34, .4, .35, M.steel, JOINT_X + s * (JOINT_LEN / 2 + .12), y, z, 14);
      hub.rotation.z = Math.PI / 2; j.add(hub);
    }
    // linhas auxiliares nos sulcos entre módulos de flutuador
    [[.72, 0], [.36, .62], [.36, -.62]].forEach(([dy, dz], i) => {
      const aux = cyl(.075, .075, JOINT_LEN - .8, auxMats[i], JOINT_X, y + dy, z + dz, 8);
      aux.rotation.z = Math.PI / 2; j.add(aux);
    });
    for (const off of [-6.6, 0, 6.6]) {
      const strap = new THREE.Mesh(new THREE.TorusGeometry(BUOY_R + .03, .05, 6, 24), M.rubber);
      strap.position.set(JOINT_X + off, y, z); strap.rotation.y = Math.PI / 2;
      strap.castShadow = true; j.add(strap);
    }
    return j;
  };
  const LAYER_Y = Y + 1.05, LAYER_DY = .94; // dy p/ dz=1 m entre centros (Ø1,37)
  const layers = [[8, 10, 12, 14], [9, 11, 13], [10, 12]];
  layers.forEach((row, li) => row.forEach((z) =>
    riserStore.add(buildJoint(LAYER_Y + li * LAYER_DY, z))));
  // berços: vigas transversais + selas sob a camada inferior, calços
  // laterais (chocks) e separadores entre camadas nos vãos das cintas
  for (const bx of [-76, -66, -56]) {
    riserStore.add(box(.55, .32, 8.8, M.steelDark, bx, Y + .16, 11));
    for (const z of layers[0]) {
      riserStore.add(box(.7, .62, 1.05, M.steelDark, bx, Y + .55, z));
      for (const s of [-1, 1]) {
        const chock = box(.7, .8, .28, M.yellow, bx, Y + .62, z + s * .78);
        chock.rotation.x = -s * .5; riserStore.add(chock);
      }
    }
    for (const z of [9, 11, 13])
      riserStore.add(box(.5, .22, 1.7, M.rubber, bx, LAYER_Y + LAYER_DY - BUOY_R - .08, z));
  }
  // batentes de extremidade (a junta não desliza com o balanço)
  for (const s of [-1, 1]) for (const z of layers[0])
    riserStore.add(box(.35, 1.5, .9, M.steelDark, JOINT_X + s * (JOINT_LEN / 2 + .55), Y + .75, z));
  add(riserStore, meta('riser-storage', 'Estoque de juntas de riser',
    'Estoque único a boreste de popa: juntas de 27,4 m com flutuadores sintáticos em pilha piramidal 4+3+2 sobre berços, sob o pórtico.',
    '<p>Cada junta tem núcleo de 21″ (Ø 0,533 m), flutuador sintático Ø 1,37 m em quatro módulos com cintas nos vãos, flanges de conector nas extremidades e três linhas auxiliares (choke, kill e boost) ao longo do corpo. A pilha piramidal sobre berços com calços e batentes ocupa z=7,3–14,7 m, deixando livre o corredor lateral de fuga. São <b>9 juntas modeladas</b> representando o estoque — a contagem total a bordo para lâmina ultraprofunda (da ordem de uma centena) não é modelada 1:1.</p><p><b>Classificação:</b> TÍPICO (junta 90 ft/27,4 m, riser 21″, flutuador ~Ø1,37 m, linhas auxiliares); arranjo da pilha e berços são HIPÓTESE de projeto.</p>',
    'Aço X-80, espuma sintática, cintas de Kevlar', '9 juntas modeladas · 27,4 m · flutuador Ø 1,37 m · pilha 4+3+2'));
  g.add(label('Estoque de riser', [-66, Y + 5.6, 11], '#00e5ff', .9));

  // ---------- Guindastes de pedestal knuckle boom (issue #77, v5.14.0) ----------
  // Conjunto ÚNICO: os 2 guindastes amarelos duplicados de ship.js foram
  // removidos. Configuração DOCUMENTADA da classe (Deepwater Pontus,
  // DSME 12000, spec sheet Transocean 2018): 3 guindastes knuckle boom
  // de 100 t (25 t a 45 m de raio) + 1 guindaste submarino AHC de 165 t.
  // HIPÓTESE p/ o NS Abissal: AHC a vante/boreste (alcance ao moonpool e
  // ao bordo do PSV), posições (±38, ±17,2) e lança articulada geométrica
  // de ~35 m (main boom ~20,5 m + jib ~14,6 m) — o alcance de 45 m da
  // ficha da classe é com a lança estendida, não a pose modelada.
  const beamBetween = (a, b, w, h, mat) => {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
    const len = va.distanceTo(vb);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, len), mat);
    m.position.copy(va).add(vb).multiplyScalar(.5);
    m.lookAt(vb); m.castShadow = true; m.receiveShadow = true;
    return m;
  };
  const swlTexCache = new Map();
  const swlPlate = (text) => {
    if (!swlTexCache.has(text)) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 96;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f2f5f7'; ctx.fillRect(0, 0, 256, 96);
    ctx.strokeStyle = '#b3271e'; ctx.lineWidth = 8; ctx.strokeRect(4, 4, 248, 88);
    ctx.fillStyle = '#16324f'; ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 50);
    const tex = new THREE.CanvasTexture(c); tex.anisotropy = 8;
    tex.colorSpace = THREE.SRGBColorSpace;
    swlTexCache.set(text, tex);
    }
    return new THREE.Mesh(new THREE.PlaneGeometry(2.6, .98),
      new THREE.MeshStandardMaterial({ map: swlTexCache.get(text), roughness: .6 }));
  };
  const cranes = new THREE.Group();
  // [x, z, dxBoom, ahc] — boom aponta p/ fora do bordo, levemente p/ vante
  // nos de vante e p/ ré nos de ré (longe da torre).
  for (const [x, z, dx, ahc] of [[38, 17.2, .35, true], [38, -17.2, .35, false],
                                 [-38, 17.2, -.35, false], [-38, -17.2, -.35, false]]) {
    const dir = Math.sign(z), pr = ahc ? 2.4 : 2.0; // raio do pedestal
    const fixed = new THREE.Group(); fixed.position.set(x, Y, z);
    // anel de raio de giro pintado no convés (não gira com a casa)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(pr + 1.6, .09, 6, 40), M.yellow);
    ring.rotation.x = Math.PI / 2; ring.position.y = .07; ring.receiveShadow = true;
    fixed.add(ring);
    fixed.add(cyl(pr + .35, pr + .55, .8, M.steelDark, 0, .4, 0, 20));       // base/flange
    fixed.add(cyl(pr * .92, pr, 12.2, M.white, 0, 6.9, 0, 20));              // pedestal
    fixed.add(cyl(pr + 1.1, pr + 1.1, .18, M.steelDark, 0, 12.6, 0, 24));    // plataforma
    const rail = new THREE.Mesh(new THREE.TorusGeometry(pr + 1.05, .045, 6, 36), M.yellow);
    rail.rotation.x = Math.PI / 2; rail.position.y = 13.65; rail.castShadow = true;
    fixed.add(rail);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      fixed.add(pipeBetween([Math.cos(a) * (pr + 1.05), 12.7, Math.sin(a) * (pr + 1.05)],
                            [Math.cos(a) * (pr + 1.05), 13.65, Math.sin(a) * (pr + 1.05)], .04, M.yellow, 6));
    }
    // escada de acesso pelo lado interno (gaiola simplificada: trilhos+degraus)
    for (const sx of [-.28, .28])
      fixed.add(pipeBetween([sx, .2, -(pr + .35)], [sx, 12.6, -(pr + .35)], .045, M.yellow, 6));
    for (let i = 0; i < 16; i++)
      fixed.add(pipeBetween([-.28, .8 + i * .74, -(pr + .35)], [.28, .8 + i * .74, -(pr + .35)], .035, M.yellow, 6));
    cranes.add(fixed);

    // casa + lança giram (slew lento); frame local: +Z = p/ fora do bordo
    const slew = new THREE.Group(); slew.userData.noBatchSubtree = true;
    slew.position.set(x, Y, z);
    const baseYaw = Math.atan2(dx, dir);
    slew.add(cyl(pr + .25, pr + .25, 1.0, M.steelDark, 0, 13.4, 0, 20));     // anel de giro
    slew.add(box(4.8, 4.0, 5.6, M.pipeRed, 0, 15.9, -.4));                   // casa de máquinas
    slew.add(box(2.0, 2.1, 2.2, M.glass, 1.9, 16.3, 2.2));                   // cabine envidraçada
    slew.add(box(2.1, .18, 2.3, M.steelDark, 1.9, 17.45, 2.2));              // teto da cabine
    slew.add(pipeBetween([1.15, 15.4, 3.32], [2.65, 17.1, 3.32], .035, M.rubber, 6)); // limpa-vidro
    // tambores/enroladores na traseira da casa (main + auxiliar)
    for (const [wy, wr] of [[15.2, 1.05], [16.9, .8]]) {
      const drum = cyl(wr, wr, 2.6, M.steelDark, 0, wy, -3.6, 16);
      drum.rotation.z = Math.PI / 2; slew.add(drum);
      for (const fx of [-1.35, 1.35]) {
        const fl = cyl(wr + .22, wr + .22, .14, M.pipeRed, fx, wy, -3.6, 16);
        fl.rotation.z = Math.PI / 2; slew.add(fl);
      }
      const wrap = cyl(wr * .92, wr * .92, 2.3, M.rubber, 0, wy, -3.6, 16);
      wrap.rotation.z = Math.PI / 2; slew.add(wrap);
    }
    // A-frame + pendentes
    const apex = [0, 23.5, -2.6];
    for (const sx of [-1.9, 1.9])
      slew.add(pipeBetween([sx, 17.6, -2.8], apex, .17, M.pipeRed, 10));
    slew.add(pipeBetween([-1.9, 17.6, -2.8], [1.9, 17.6, -2.8], .12, M.pipeRed, 8));
    // lança articulada (knuckle boom): main boom + jib em seção caixão
    const foot = [0, 17.2, 2.0], knuckle = [0, 31.5, 16.5], tip = [0, 35.5, 30.5];
    slew.add(beamBetween(foot, knuckle, 1.5, 1.9, M.pipeRed));
    slew.add(beamBetween(knuckle, tip, 1.05, 1.3, M.pipeRed));
    const hingePin = cyl(1.05, 1.05, 1.9, M.steelDark, knuckle[0], knuckle[1], knuckle[2], 14);
    hingePin.rotation.z = Math.PI / 2; // eixo Y do cilindro -> X (transversal à lança)
    slew.add(hingePin);
    // cilindros hidráulicos: elevação do main boom e da articulação
    slew.add(pipeBetween([0, 14.6, 2.6], [0, 25.5, 10.6], .34, M.steelDark, 12));
    slew.add(pipeBetween([0, 14.6, 2.6], [0, 21.5, 7.2], .22, M.pipe, 10));  // haste cromada
    slew.add(pipeBetween([0, 29.2, 12.2], [0, 34.6, 23.5], .26, M.steelDark, 12));
    slew.add(pipeBetween([0, 29.2, 12.2], [0, 32.6, 18.6], .17, M.pipe, 10));
    // pendentes do A-frame à articulação e à ponta
    for (const sx of [-.55, .55]) {
      slew.add(pipeBetween([apex[0] + sx * .4, apex[1], apex[2]], [sx, knuckle[1] + .6, knuckle[2]], .06, M.steelDark, 6));
      slew.add(pipeBetween([sx, knuckle[1] + .6, knuckle[2]], [sx * .6, tip[1] + .4, tip[2] - .8], .05, M.steelDark, 6));
    }
    // içamento: 2 quedas da ponta ao moitão, gancho e lingas vazias (sem carga)
    const blockY = 13.5;
    for (const sx of [-.32, .32])
      slew.add(pipeBetween([sx, tip[1], tip[2]], [sx, blockY + 1.1, tip[2]], .055, M.rubber, 6));
    slew.add(box(.95, 2.0, .55, M.yellow, 0, blockY, tip[2]));               // moitão
    slew.add(box(1.0, .5, .6, M.steelDark, 0, blockY - .55, tip[2]));        // faixa do moitão
    const hook = new THREE.Mesh(new THREE.TorusGeometry(.42, .11, 8, 18, Math.PI * 1.45), M.steelDark);
    hook.position.set(0, blockY - 1.55, tip[2]); hook.rotation.z = Math.PI * .78;
    hook.castShadow = true; slew.add(hook);
    for (const sx of [-.7, .7])                                              // lingas penduradas
      slew.add(pipeBetween([0, blockY - 1.8, tip[2]], [sx, blockY - 3.6, tip[2]], .045, M.steelDark, 6));
    // placa SWL nas laterais da casa + luzes de obstrução (ápice e ponta)
    for (const sx of [-1, 1]) {
      const plate = swlPlate(ahc ? 'SWL 165 t' : 'SWL 100 t');
      plate.position.set(sx * 2.42, 16.1, -.4); plate.rotation.y = sx * Math.PI / 2;
      slew.add(plate);
    }
    const lampMat = new THREE.MeshStandardMaterial({ color: 0x550000, emissive: 0xff2211, emissiveIntensity: 1.6 });
    slew.add(sphere(.17, lampMat, apex[0], apex[1] + .35, apex[2]));
    slew.add(sphere(.15, lampMat, tip[0], tip[1] + .75, tip[2] - .8));
    const glow = glowSprite(0xff4433, 3.2); glow.position.set(apex[0], apex[1] + .35, apex[2]);
    slew.add(glow);
    cranes.add(slew);
    const phase = x * .07 + (dir > 0 ? 0 : 2.1);
    registry.animated.push((t) => { slew.rotation.y = baseYaw + Math.sin(t * .07 + phase) * .16; });
  }
  add(cranes, meta('deck-cranes', 'Guindastes de pedestal knuckle boom (3×100 t + 1 AHC 165 t)',
    'Quatro guindastes de lança articulada: três de convés de 100 t e um submarino com compensação ativa de heave (AHC) de 165 t a vante/boreste.',
    '<p><b>DOCUMENTADO (classe):</b> a spec sheet do Deepwater Pontus (DSME 12000, Transocean 2018) lista três guindastes knuckle boom de 100 t (25 t a 45 m de raio) e um guindaste submarino AHC de 165 t. <b>HIPÓTESE (NS Abissal):</b> posições (±38 m, ±17,2 m), AHC a vante/boreste pelo alcance ao moonpool e ao bordo do PSV, e a pose modelada da lança (~35 m geométricos; o alcance de 45 m é com a lança estendida). Movimentam cargas do PSV, risers e equipamentos submarinos; o AHC compensa o heave para içamentos pela splash zone. Rigging modelado: A-frame e pendentes, cilindros hidráulicos da articulação, tambores, moitão com duas quedas, gancho e lingas, cabine envidraçada, plataforma/escada do pedestal, placa SWL, luz de obstrução e anel de raio de giro no convés.</p>',
    'Aço de alta resistência, lança articulada seção caixão, cabos de aço galvanizado',
    '3× SWL 100 t + 1× AHC 165 t · lança ~35 m na pose (45 m estendida, classe) · pedestal Ø 4,0–4,8 m'));

  const anm = new THREE.Group(); anm.position.set(58, -175, -52);
  anm.add(box(9, 1.4, 9, M.steelDark, 0, .7, 0));
  anm.add(box(4.6, 4.6, 4.6, M.yellow, 0, 3.7, 0));
  anm.add(cyl(1.1, 1.1, 2.4, M.steel, 0, 7.2, 0, 14));
  for (const s of [-1, 1]) {
    anm.add(cyl(.55, .55, 2.6, M.pipeRed, s * 3.2, 3.4, 0, 12)).children;
    anm.children[anm.children.length - 1].rotation.z = Math.PI / 2;
  }
  anm.add(box(2.4, 1.8, .5, M.white, 0, 4.4, 2.55));
  anm.add(tubePath([[4.5, 2.4, 0], [18, 1.6, 14], [30, 2.2, 30]], .4, M.pipe, 24));
  add(anm, meta('christmas-tree', 'Árvore de natal molhada (poço vizinho)',
    'Poço já completado com ANM conectada ao manifold — destino das missões do ROV.',
    '<p>Válvulas master/wing controlam a produção do poço completado; painel de intervenção permite ao ROV operar válvulas. Diferente do BOP, que é equipamento temporário de perfuração.</p>',
    'Aço forjado F22, pintura amarela submarina', '~4,5 m de altura típica'));
  g.add(label('Árvore de natal', [58, -164, -52], '#00e5ff', .9));

  // ---------- Defensas pneumáticas Yokohama (issue #82, v5.18.1) ----------
  // Consolidadas aqui (as esferas simples de ship.js saíram): 6
  // defensas Ø3,3 × 6,5 m (ISO 17357, REFERÊNCIA TÍPICA — revisão
  // Gemini recusou o envelope antigo de 8,3 × 4,4 m) penduradas no
  // costado de bombordo, prontas p/ contrabordo. O PSV opera em DP
  // a ~47 m do costado: defensa flutuando no meio do vão (z=44,
  // como antes) não encostava em nenhum dos dois cascos.
  const fenders = new THREE.Group();
  for (const fx of [-84, -68, -52, -36, -28, -20]) {
    const fz = 23.2, fy = 3.4;
    const f = sphere(1.65, M.rubber, fx, fy, fz);
    f.scale.set(1.97, 1, 1); // 6,5 m de comprimento × Ø3,3 m
    fenders.add(f);
    // rede de correntes/pneus: anéis no raio do elipsoide em cada x
    for (const ox of [-2.6, -1.3, 0, 1.3, 2.6]) {
      const rr = 1.65 * Math.sqrt(Math.max(.05, 1 - (ox / 3.25) ** 2)) + .04;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(rr, .07, 7, 24), M.steelDark);
      ring.position.set(fx + ox, fy, fz);
      ring.rotation.y = Math.PI / 2;
      ring.castShadow = true;
      fenders.add(ring);
    }
    for (const oz of [-1.15, 1.15])
      fenders.add(pipeBetween([fx - 2.9, fy + 1.18, fz + oz], [fx + 2.9, fy + 1.18, fz + oz], .05, M.steelDark));
    // olhais de içamento/retenção no topo + válvula de ar na ponta
    for (const ox of [-2.2, 2.2]) {
      const eye = new THREE.Mesh(new THREE.TorusGeometry(.27, .06, 7, 16), M.steel);
      eye.position.set(fx + ox, fy + 1.72, fz);
      eye.castShadow = true;
      fenders.add(eye);
      // retenção curta em V: ao convés e a padeye do costado
      fenders.add(pipeBetween([fx + ox, fy + 1.85, fz], [fx + ox, Y + .3, 20.55], .055, M.steelDark));
      fenders.add(pipeBetween([fx + ox, fy + 1.7, fz - .4], [fx + ox * 1.4, 8.2, 20.95], .05, M.steelDark));
    }
    const valve = cyl(.09, .09, .4, M.steel, fx + 3.28, fy + .5, fz, 8);
    valve.rotation.z = Math.PI / 2;
    fenders.add(valve);
  }
  add(fenders, {
    id: 'psv-fenders',
    system: 'mooring',
    name: 'Defensas pneumáticas Yokohama (bordo PSV)',
    brief: 'Seis defensas pneumáticas Ø3,3 × 6,5 m penduradas no costado de bombordo, prontas para operação contrabordo com o PSV.',
    detail: '<p>Absorvem o contato durante transferência de carga contrabordo; com o PSV em DP2 afastado (~47 m do costado) ficam penduradas por correntes de retenção em V (convés + padeye do costado), com rede de correntes, olhais e válvula de ar. Complementam os cabos ship-to-ship (mooring-instruments); o sonda permanece em DP3.</p><p><b>Classificação:</b> dimensões REFERÊNCIA TÍPICA (Yokohama/ISO 17357); arranjo pendurado HIPÓTESE de projeto.</p>',
    material: 'Borracha reforçada com cordas sintéticas, rede de correntes, válvula de ar',
    dimensions: '6 unidades · Ø3,3 × 6,5 m',
    standard: 'ISO 17357 · OCIMF MEG4',
  });

  // carretéis de cabo de amarração sobressalente no convés (logística)
  const reels = new THREE.Group();
  // arbitragem Muse: fora do estoque de riser (x -81..-51) e do contêiner (-40,15)
  for (const [rx, rz] of [[-30, 18], [28, 18]]) {
    reels.add(box(3.6, 0.35, 2.4, M.steelDark, rx, Y + 0.18, rz));          // base
    const reel = cyl(1.35, 1.35, 2.0, M.yellow, rx, Y + 1.55, rz, 16);
    reel.rotation.x = Math.PI / 2;
    reels.add(reel);
    for (const oz of [-1.1, 1.1]) {
      const fl = cyl(1.55, 1.55, 0.16, M.steelDark, rx, Y + 1.55, rz + oz, 14);
      fl.rotation.x = Math.PI / 2;
      reels.add(fl);
    }
    // cabo enrolado (hipótese visual — anéis)
    for (let k = 0; k < 4; k++) {
      const coil = cyl(1.05 - k * 0.08, 1.05 - k * 0.08, 1.7, M.rubber, rx, Y + 1.55, rz, 12);
      coil.rotation.x = Math.PI / 2;
      reels.add(coil);
    }
  }
  add(reels, {
    id: 'mooring-line-reels',
    system: 'mooring',
    name: 'Carretéis de cabo de amarração',
    brief: 'Dois carretéis de cabo sobressalente no convés de bombordo para amarração a PSV e cais.',
    detail: '<p>Cabos de fibra (HMPE/poliéster) estocados em carretéis próximos aos pontos de amarração a PSV. Complementam as linhas já lançadas (psv-mooring-lines) e os cabeços do sistema de ancoragem auxiliar. Em ultraprofundo o station-keeping do poço é DP3; estes carretéis servem à logística ship-to-ship e a atracação.</p>',
    material: 'Estrutura de aço, cabo de fibra de alto módulo',
    dimensions: '2 carretéis · Ø tambor ~2,7 m · cabo Ø 48–64 mm',
    standard: 'OCIMF MEG4 · IMCA',
  });
  g.add(label('Defensas · cabos PSV', [-52, Y + 6, 22], '#ffe600', 0.75));

  return g;
}
