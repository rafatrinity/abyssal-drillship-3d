import * as THREE from 'three';
import { registry } from './catalog.js?v=2.0.3';

// ---------- materiais base (PBR) ----------
export const M = {
  hull:      new THREE.MeshStandardMaterial({ color: 0x16324f, roughness: .55, metalness: .35 }),
  hullRed:   new THREE.MeshStandardMaterial({ color: 0x7a2418, roughness: .8, metalness: .1 }),
  deck:      new THREE.MeshStandardMaterial({ color: 0x3d4a52, roughness: .9, metalness: .15 }),
  white:     new THREE.MeshStandardMaterial({ color: 0xf2f5f7, roughness: .5, metalness: .1 }),
  steel:     new THREE.MeshStandardMaterial({ color: 0x9fb2c1, roughness: .35, metalness: .85 }),
  steelDark: new THREE.MeshStandardMaterial({ color: 0x46545f, roughness: .5, metalness: .7 }),
  pipe:      new THREE.MeshStandardMaterial({ color: 0xc7d3dd, roughness: .3, metalness: .9 }),
  pipeYellow:new THREE.MeshStandardMaterial({ color: 0xf2b705, roughness: .45, metalness: .4 }),
  pipeRed:   new THREE.MeshStandardMaterial({ color: 0xb3271e, roughness: .45, metalness: .4 }),
  orange:    new THREE.MeshStandardMaterial({ color: 0xff6a00, roughness: .5, metalness: .2 }),
  yellow:    new THREE.MeshStandardMaterial({ color: 0xffc400, roughness: .5, metalness: .25 }),
  blue:      new THREE.MeshStandardMaterial({ color: 0x1565c0, roughness: .5, metalness: .3 }),
  glass:     new THREE.MeshStandardMaterial({ color: 0x0d2b3d, roughness: .12, metalness: .9 }),
  rubber:    new THREE.MeshStandardMaterial({ color: 0x1b1f23, roughness: .95, metalness: 0 }),
  inconel:   new THREE.MeshStandardMaterial({ color: 0x8a6d4f, roughness: .38, metalness: .95 }),
  copper:    new THREE.MeshStandardMaterial({ color: 0xb87333, roughness: .35, metalness: .95 }),
  hivis:     new THREE.MeshStandardMaterial({ color: 0xd8ff3d, roughness: .8 }),
  skin:      new THREE.MeshStandardMaterial({ color: 0xc98d64, roughness: .8 }),
};

export function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}
export function cyl(rt, rb, h, mat, x = 0, y = 0, z = 0, seg = 20) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}
export function sphere(r, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), mat);
  m.position.set(x, y, z); m.castShadow = true;
  return m;
}

const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);

/** Tubo/viga cilíndrica entre dois pontos. */
export function pipeBetween(a, b, r, mat = M.pipe, seg = 12) {
  const va = V(a), vb = V(b);
  const dir = vb.clone().sub(va); const len = dir.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat);
  m.position.copy(va).add(vb).multiplyScalar(.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

/** Tubulação com curvas suaves (TubeGeometry) a partir de pontos de rota. */
export function tubePath(points, r, mat = M.pipe, seg = 64) {
  const curve = new THREE.CatmullRomCurve3(points.map(V), false, 'catmullrom', .08);
  const m = new THREE.Mesh(new THREE.TubeGeometry(curve, seg, r, 12, false), mat);
  m.castShadow = true; m.receiveShadow = true;
  m.userData.curve = curve;
  return m;
}

/** Flange: disco curto + parafusos ao redor. Eixo Y por padrão. */
export function flange(r, mat = M.steelDark) {
  const g = new THREE.Group();
  g.add(cyl(r, r, r * .55, mat, 0, 0, 0, 24));
  const n = Math.max(6, Math.round(r * 14));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    g.add(cyl(r * .09, r * .09, r * .8, M.steel, Math.cos(a) * r * .82, 0, Math.sin(a) * r * .82, 6));
  }
  return g;
}

/** Válvula gaveta/esfera com volante. */
export function valve(r = .35, mat = M.pipeRed) {
  const g = new THREE.Group();
  g.add(sphere(r * 1.25, mat));
  g.add(cyl(r * .45, r * .45, r * 1.6, M.steelDark, 0, r * 1.2, 0));
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(r * 1.15, r * .16, 8, 24), mat);
  wheel.rotation.x = Math.PI / 2; wheel.position.y = r * 2.1; wheel.castShadow = true;
  g.add(wheel);
  for (let i = 0; i < 3; i++) {
    const spoke = box(r * 2.2, r * .14, r * .14, mat, 0, r * 2.1, 0);
    spoke.rotation.y = (i / 3) * Math.PI; g.add(spoke);
  }
  return g;
}

/** Atuador pneumático/hidráulico de válvula ESD (cilindro + garrafa). */
export function actuator(r = .5) {
  const g = new THREE.Group();
  g.add(cyl(r, r, r * 2.6, M.yellow, 0, r * 1.6, 0));
  g.add(cyl(r * .55, r * .55, r * 2.2, M.steel, r * 1.5, r * 1.4, 0));
  g.add(box(r * 1.2, r * .8, r * .8, M.steelDark, 0, r * .3, 0));
  return g;
}

/** Vaso de pressão horizontal com tampos elipsoidais, bocais e selas. */
export function horizontalVessel(len, r, mat = M.white) {
  const g = new THREE.Group();
  const body = cyl(r, r, len, mat, 0, 0, 0, 28); body.rotation.z = Math.PI / 2; g.add(body);
  for (const s of [-1, 1]) {
    const cap = sphere(r, mat, s * len / 2, 0, 0); cap.scale.x = .45; g.add(cap);
    const saddle = box(r * .7, r * 1.15, r * 1.7, M.steelDark, s * len * .32, -r * 1.35, 0); g.add(saddle);
  }
  g.add(cyl(r * .22, r * .22, r * .9, M.pipe, -len * .28, r * 1.05, 0));       // bocal entrada
  g.add(cyl(r * .18, r * .18, r * .9, M.pipe, len * .3, r * 1.05, 0));        // bocal gás
  const manway = cyl(r * .42, r * .42, r * .3, M.steelDark, len / 2 + r * .42, 0, 0, 20);
  manway.rotation.z = Math.PI / 2; g.add(manway);
  return g;
}

/** Vaso vertical (scrubber/KO drum) com saia, tampos e bocais. */
export function verticalVessel(h, r, mat = M.white) {
  const g = new THREE.Group();
  g.add(cyl(r, r, h, mat, 0, h / 2, 0, 28));
  const top = sphere(r, mat, 0, h, 0); top.scale.y = .5; g.add(top);
  g.add(cyl(r * 1.02, r * 1.05, h * .22, M.steelDark, 0, h * .11, 0, 28));    // saia
  g.add(cyl(r * .3, r * .3, r * 1.4, M.pipe, 0, h + r * .8, 0));              // saída gás topo
  const inlet = cyl(r * .28, r * .28, r * 1.6, M.pipe, r * 1.1, h * .78, 0);
  inlet.rotation.z = Math.PI / 2; g.add(inlet);
  const manway = cyl(r * .4, r * .4, r * .3, M.steelDark, 0, h * .3, r * 1.02, 20);
  manway.rotation.x = Math.PI / 2; g.add(manway);
  // escada + plataforma
  for (let i = 0; i < Math.floor(h / .55); i++)
    g.add(box(.55, .06, .22, M.steelDark, -r - .35, .4 + i * .55, 0));
  g.add(box(1.4, .1, 1.4, M.steelDark, -r - .4, h * .82, 0));
  return g;
}

/** Treliça (lattice) entre dois pontos — torre, boom do flare, lança de guindaste. */
export function lattice(a, b, w0, w1, mat = M.steel, bays = 8) {
  const g = new THREE.Group();
  const va = V(a), vb = V(b);
  const axis = vb.clone().sub(va).normalize();
  const up = Math.abs(axis.y) > .9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const side = new THREE.Vector3().crossVectors(axis, up).normalize();
  const upv = new THREE.Vector3().crossVectors(side, axis).normalize();
  const corner = (t, sx, sy) => {
    const w = (w0 + (w1 - w0) * t) / 2;
    return va.clone().lerp(vb, t).addScaledVector(side, sx * w).addScaledVector(upv, sy * w);
  };
  const signs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (const [sx, sy] of signs)
    g.add(pipeBetween(corner(0, sx, sy).toArray(), corner(1, sx, sy).toArray(), .14, mat, 8));
  for (let i = 0; i <= bays; i++) {
    const t = i / bays;
    for (let k = 0; k < 4; k++) {
      const [sx, sy] = signs[k], [tx, ty] = signs[(k + 1) % 4];
      g.add(pipeBetween(corner(t, sx, sy).toArray(), corner(t, tx, ty).toArray(), .07, mat, 6));
      if (i < bays) {
        const t2 = (i + 1) / bays;
        g.add(pipeBetween(corner(t, sx, sy).toArray(), corner(t2, tx, ty).toArray(), .055, mat, 6));
      }
    }
  }
  return g;
}

/** Guarda-corpo ao longo de um segmento reto. */
export function railing(a, b, mat = M.yellow) {
  const g = new THREE.Group();
  const va = V(a), vb = V(b); const len = va.distanceTo(vb);
  const n = Math.max(2, Math.round(len / 2.2));
  for (let i = 0; i <= n; i++) {
    const p = va.clone().lerp(vb, i / n);
    g.add(pipeBetween(p.toArray(), [p.x, p.y + 1.1, p.z], .035, mat, 6));
  }
  for (const h of [1.1, .6])
    g.add(pipeBetween([va.x, va.y + h, va.z], [vb.x, vb.y + h, vb.z], .04, mat, 6));
  return g;
}

/** Rótulo flutuante (sprite) com o nome da peça. */
export function label(text, pos, color = '#ffffff', scale = 1) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(4,18,32,.78)';
  const w = Math.min(500, 30 + text.length * 21);
  ctx.beginPath(); ctx.roundRect((512 - w) / 2, 14, w, 66, 16); ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 48);
  const tex = new THREE.CanvasTexture(c); tex.anisotropy = 4;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sp.position.set(pos[0], pos[1], pos[2]);
  sp.scale.set(16.5 * scale, 3.1 * scale, 1);
  sp.renderOrder = 40;
  registry.labels.push(sp);
  return sp;
}

/** Tripulante low-poly com macacão hi-vis e capacete. */
export function person(x, y, z, rotY = 0, suit = 0xff6a00) {
  const g = new THREE.Group();
  const suitMat = new THREE.MeshStandardMaterial({ color: suit, roughness: .85 });
  g.add(box(.34, .78, .2, suitMat, 0, .95, 0));                 // tronco
  g.add(box(.15, .62, .17, suitMat, -.11, .31, 0));             // pernas
  g.add(box(.15, .62, .17, suitMat, .11, .31, 0));
  g.add(box(.11, .58, .13, suitMat, -.27, 1.0, 0));             // braços
  g.add(box(.11, .58, .13, suitMat, .27, 1.0, 0));
  g.add(box(.36, .1, .22, M.hivis, 0, 1.08, 0));                // faixa refletiva
  g.add(sphere(.14, M.skin, 0, 1.52, 0));                       // cabeça
  const helmet = sphere(.165, M.white, 0, 1.58, 0); helmet.scale.y = .72; g.add(helmet);
  g.position.set(x, y, z); g.rotation.y = rotY;
  return g;
}

/** Peixe simples (corpo + cauda) para a vida marinha. */
export function fish(scale = 1) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x7fb6c9, roughness: .4, metalness: .5, transparent: true, opacity: .85 });
  const body = sphere(.5, mat); body.scale.set(1.9, .62, .34); g.add(body);
  const tail = box(.5, .62, .06, mat, -1.05, 0, 0); tail.rotation.z = .0; g.add(tail);
  const fin = box(.5, .34, .05, mat, -.05, .34, 0); fin.rotation.z = -.4; g.add(fin);
  g.scale.setScalar(scale);
  return g;
}
