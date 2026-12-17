import * as THREE from 'three';
import { M, box, cyl, sphere, pipeBetween, tubePath, valve, label } from '../builders.js?v=5.11.2';
import { registerPart, registry } from '../catalog.js?v=5.11.2';
import { hullHalfBeamAt } from '../ship.js?v=5.11.2';

// LASTRO E ESTABILIDADE — módulo proposto/codificado pelo ChatGPT,
// avaliado pelo Gemini (aprovado com correções) e integrado pelo Muse.
const waterMat = new THREE.MeshStandardMaterial({ color: 0x168bd0, roughness: .2, transparent: true, opacity: .68, depthWrite: false });
export function buildBallast(scene) {
  const g = new THREE.Group(); scene.add(g);
  const add = (o, m) => { g.add(o); if (m) registerPart(o, m); return o; };
  const meta = (id, name, brief, detail, material, dimensions) =>
    ({ id, system: 'power', name, brief, detail, material, dimensions, standard: 'IMO MODU Code · SOLAS · DNV (referência)' });

  const tanks = new THREE.Group(); const anims = [];
  const specs = [];
  for (const x of [80, 55, -55, -80]) for (const s of [-1, 1]) specs.push({ x, z: s * 16, fill: .42 + ((x + 80) % 3) * .09 });
  specs.push({ x: 102, z: 0, fill: .5, peak: true }, { x: -102, z: 0, fill: .44, peak: true });
  for (const sp of specs) {
    const w = sp.peak ? 9 : 13.2, d = sp.peak ? 12 : 4.6;
    const tank = new THREE.Group(); tank.position.set(sp.x, -6.5, sp.z);
    tank.add(box(w, 7, d, M.steelDark, 0, 0, 0));
    tank.add(box(w - .5, 6.5, d - .4, M.steel, 0, 0, 0));
    for (const off of [-w / 6, w / 6]) tank.add(box(.22, 6.4, d - .3, M.steelDark, off, 0, 0)); // wash bulkheads
    const water = new THREE.Mesh(new THREE.BoxGeometry(w - .9, 6.1, d - .7), waterMat); water.userData.noBatch = true;
    water.renderOrder = 2; tank.add(water);
    anims.push({ water, fill: sp.fill, phase: anims.length * .85 });
    tanks.add(tank);
  }
  registry.animated.push((t) => {
    for (const a of anims) {
      const f = THREE.MathUtils.clamp(a.fill + Math.sin(t * .32 + a.phase) * .02, .08, .92);
      a.water.scale.y = f; a.water.position.y = -3.05 + 6.1 * f / 2;
    }
  });
  add(tanks, meta('ballast-tanks', 'Tanques de lastro (8 + piques)',
    'Tanques laterais e de pique com nível de água animado e anteparas contra superfície livre.',
    '<p>Controlam deslocamento, calado, trim e banda. Anteparas internas (wash bulkheads) reduzem o efeito de superfície livre de tanques parcialmente cheios. Níveis são representação visual, não cálculo hidrostático.</p>',
    'Aço naval com revestimento anticorrosivo', 'Laterais 13,2 × 7 × 4,6 m · piques nas extremidades (hipótese)'));
  g.add(label('Tanques de lastro', [0, -1.5, 19.2], '#66d9ff', .9));

  const pipes = new THREE.Group();
  for (const s of [-1, 1]) {
    pipes.add(tubePath([[-96, -5.8, s * 18.6], [0, -5.8, s * 18.6], [96, -5.8, s * 18.6]], .32, M.pipeRed, 24));
    for (const x of [-80, -55, 55, 80]) {
      pipes.add(pipeBetween([x, -5.8, s * 18.6], [x, -6.2, s * 16], .2, M.pipe));
      const v = valve(.24, M.pipeYellow); v.position.set(x, -5.8, s * 18.6); pipes.add(v);
    }
  }
  pipes.add(tubePath([[0, -5.8, -18.6], [0, -4.6, 0], [0, -5.8, 18.6]], .3, M.pipe, 24)); // crossover
  for (const x of [-94, 0, 94]) {
    pipes.add(box(6.4, 3, 4.4, M.blue, x, -7.6, 0));
    pipes.add(sphere(1.25, M.steel, x + 4.4, -7.4, 0));
    pipes.add(tubePath([[x, -6.2, 0], [x, -5.8, 12], [x, -5.8, 18.6]], .28, M.pipeRed, 20));
  }
  for (const x of [-99, 99]) for (const s of [-1, 1]) {
    pipes.add(box(2.6, 2.2, 1.2, M.steelDark, x, -9.1, s * 18.4));
    pipes.add(pipeBetween([x, -9.1, s * 17.8], [x, -7.2, s * 12], .3, M.pipe));
  }
  add(pipes, meta('ballast-system', 'Bombas, coletores e tomadas de mar do lastro',
    'Três praças de bombeamento (proa, meia-nau, popa), coletores por bordo com crossover e tomadas de mar.',
    '<p>Redundância para lastrear/deslastrar qualquer tanque mesmo com uma praça fora de serviço; crossover permite transferir entre bordos para corrigir banda (anti-heeling).</p>',
    'Bombas centrífugas, tubulação de aço naval', '3 praças · coletores Ø ~680 mm conceitual'));
  g.add(label('Bombas de lastro', [0, -2.4, 6], '#66d9ff', .85));

  // marcas de calado legíveis com numerais (10–22 m, 12 m = linha d'água y=0) projetadas sobre o costado real
  const makeDraftTex = () => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 1024;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
    const yMin = -2.5, yMax = 10.5;   // calado 9,5 a 22,5 m
    const toPy = (y) => (1 - (y - yMin) / (yMax - yMin)) * c.height;
    for (let m = 10; m <= 22; m++) {
      const py = toPy(m - 12);
      const major = m % 2 === 0;
      ctx.fillStyle = m === 12 ? '#ffd54f' : '#f5f7fa';
      ctx.fillRect(major ? 22 : 52, py - (major ? 5 : 3), major ? 76 : 46, major ? 10 : 6);
      if (major) {
        ctx.font = '800 58px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(m), 112, py);
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  const draftMat = new THREE.MeshStandardMaterial({
    map: makeDraftTex(), roughness: .75, metalness: .05, transparent: true, alphaTest: .4,
  });
  const hullNormalYaw = (x, y, s) => {
    const dx = 0.8;
    const dzdx = (s * hullHalfBeamAt(x + dx, y) - s * hullHalfBeamAt(x - dx, y)) / (2 * dx);
    const nx = s > 0 ? -dzdx : dzdx;
    const nz = s > 0 ? 1 : -1;
    return Math.atan2(nx, nz);
  };
  const draft = new THREE.Group();
  for (const x of [-96, -64, 0, 64, 96]) for (const s of [-1, 1]) {
    const yc = 4.0;
    const board = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 13.0), draftMat);
    board.position.set(x, yc, s * (hullHalfBeamAt(x, yc) + .14));
    board.rotation.y = hullNormalYaw(x, yc, s);
    draft.add(board);
    // sensor hidrostático submerso rente ao costado em y=-8.6
    const sens = box(.8, .95, .36, M.steelDark, x, -8.6, s * (hullHalfBeamAt(x, -8.6) + .08));
    sens.rotation.y = hullNormalYaw(x, -8.6, s);
    draft.add(sens);
  }
  add(draft, meta('draft-sensors', 'Sensores e réguas de calado',
    'Transmissores hidrostáticos e marcas de calado com numerais (10–22 m) projetadas sobre o costado real.',
    '<p>Leitura contínua de calado para o controle de lastro e estabilidade durante a perfuração. A cota 12 m coincide com a linha d’água operacional (y=0).</p>',
    'Transmissores submersíveis, marcas pintadas com numerais', '5 estações por bordo (proa, quartos, meia-nau, popa)'));

  const flow = (pts, speed = .8) => registry.flowPaths.push({
    curve: new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', .06),
    system: 'power', speed });
  flow([[-99, -9, 18], [-94, -6, 10], [-80, -5.8, 18.6], [-55, -6.2, 16]]);
  flow([[99, -9, -18], [94, -6, -10], [80, -5.8, -18.6], [55, -6.2, -16]]);
  flow([[0, -5.8, -18.6], [0, -4.6, 0], [0, -5.8, 18.6]], .7);
  return g;
}
