// NS Abissal — tripulação procedural articulada (épico #22, Fase 1D).
// Origem nos pés, frente para +x, altura ~1,72 m. Sem asset externo:
// cápsulas/cilindros com pivôs nomeados para walk/idle procedural e
// perfis de EPI por função. Materiais e geometrias são compartilhados
// em cache entre membros; meshes levam userData.crewId (nunca partId,
// para não entrar no catálogo de peças nem em registry.pickables).
import * as THREE from 'three';

export const CREW_PROFILES = {
  driller: {
    label: 'Sondador (driller)', suit: 0xd84315, helmet: 0xf5f5f5,
    vest: null, harness: false, headset: false, visor: true,
    gloves: 0x4e342e, boots: 0x263238,
  },
  derrickman: {
    label: 'Torrista (derrickman)', suit: 0xc62828, helmet: 0xffd54f,
    vest: null, harness: true, headset: false, visor: false,
    gloves: 0x37474f, boots: 0x263238,
  },
  roustabout: {
    label: 'Roustabout', suit: 0x1565c0, helmet: 0xffeb3b,
    vest: 0xff8f00, harness: false, headset: false, visor: false,
    gloves: 0x37474f, boots: 0x263238,
  },
  'crane-operator': {
    label: 'Operador de guindaste', suit: 0x455a64, helmet: 0xffffff,
    vest: 0xd8ff3d, harness: false, headset: true, visor: false,
    gloves: 0x37474f, boots: 0x263238,
  },
  'dp-operator': {
    label: 'Operador de DP', suit: 0x1a237e, helmet: null,
    vest: null, harness: false, headset: true, visor: false,
    gloves: null, boots: 0x212121,
  },
};

const SKIN = 0xc68863, HAIR = 0x3e2723, REFLECTIVE = 0xe8f5e9;
const matCache = new Map(), geoCache = new Map();

function mat(color, rough = .85, metal = 0) {
  const key = `${color}|${rough}|${metal}`;
  if (!matCache.has(key))
    matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }));
  return matCache.get(key);
}
function capsule(r, len) {
  const key = `cap|${r}|${len}`;
  if (!geoCache.has(key)) geoCache.set(key, new THREE.CapsuleGeometry(r, len, 4, 10));
  return geoCache.get(key);
}
function boxGeo(x, y, z) {
  const key = `box|${x}|${y}|${z}`;
  if (!geoCache.has(key)) geoCache.set(key, new THREE.BoxGeometry(x, y, z));
  return geoCache.get(key);
}
function sphereGeo(r) {
  const key = `sph|${r}`;
  if (!geoCache.has(key)) geoCache.set(key, new THREE.SphereGeometry(r, 14, 10));
  return geoCache.get(key);
}
function cylGeo(rt, rb, h, seg = 12) {
  const key = `cyl|${rt}|${rb}|${h}|${seg}`;
  if (!geoCache.has(key)) geoCache.set(key, new THREE.CylinderGeometry(rt, rb, h, seg));
  return geoCache.get(key);
}
function torusGeo(r, tube) {
  const key = `tor|${r}|${tube}`;
  if (!geoCache.has(key)) geoCache.set(key, new THREE.TorusGeometry(r, tube, 6, 14, Math.PI));
  return geoCache.get(key);
}
function visorGeo() {
  if (!geoCache.has('visor'))
    geoCache.set('visor', new THREE.CylinderGeometry(.145, .145, .13, 12, 1, true, -0.9, 1.8));
  return geoCache.get('visor');
}
function visorMat() {
  if (!matCache.has('visor'))
    matCache.set('visor', new THREE.MeshStandardMaterial({
      color: 0xb3e5fc, transparent: true, opacity: .35, roughness: .15, side: THREE.DoubleSide }));
  return matCache.get('visor');
}
function mesh(geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}
function pivot(x, y, z, parent) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  if (parent) parent.add(g);
  return g;
}

export function buildCrewMember(profileId, opts = {}) {
  const profile = CREW_PROFILES[profileId] || CREW_PROFILES.roustabout;
  const crewId = opts.id || `crew-${profileId}`;
  const suit = mat(profile.suit), skin = mat(SKIN, .7);

  const group = new THREE.Group();
  group.name = crewId;
  const body = pivot(0, 0, 0, group); // bob da marcha sem mover a origem

  // quadris + tronco (pivô na cintura, y=0,94)
  const torso = pivot(0, .94, 0, body);
  const pelvis = mesh(capsule(.13, .1), suit, 0, .02, 0);
  pelvis.scale.set(.85, 1, 1.25); torso.add(pelvis);
  const chest = mesh(capsule(.155, .3), suit, 0, .3, 0);
  chest.scale.set(.78, 1, 1.18); torso.add(chest);
  // faixa refletiva no tronco e nas pernas (macacão offshore)
  const band = mesh(cylGeo(.175, .185, .055, 14), mat(REFLECTIVE, .4), 0, .34, 0);
  band.scale.set(.8, 1, 1.12); torso.add(band);
  const shoulders = mesh(capsule(.09, .3), suit, 0, .47, 0);
  shoulders.rotation.x = Math.PI / 2; torso.add(shoulders);

  if (profile.vest) { // colete salva-vidas inflável / hi-vis
    const vestMat = mat(profile.vest, .8);
    const front = mesh(boxGeo(.07, .34, .3), vestMat, .13, .3, 0);
    const back = mesh(boxGeo(.07, .34, .3), vestMat, -.13, .3, 0);
    const strap = mesh(boxGeo(.3, .05, .32), mat(0x263238), 0, .16, 0);
    torso.add(front, back, strap);
  }
  if (profile.harness) { // cinturão de altura + talabarte dorsal
    const strapMat = mat(0xffd54f, .8);
    for (const s of [-1, 1]) {
      const strap = mesh(boxGeo(.26, .4, .045), strapMat, 0, .3, s * .09);
      torso.add(strap);
    }
    torso.add(mesh(boxGeo(.28, .05, .3), strapMat, 0, .1, 0));
    const lanyard = mesh(cylGeo(.018, .018, .55, 6), mat(0x37474f), -.17, .18, 0);
    lanyard.rotation.z = .25; torso.add(lanyard);
    torso.add(mesh(boxGeo(.06, .1, .04), mat(0x90a4ae, .35, .7), -.24, -.08, 0)); // gancho
  }

  // cabeça (pivô no pescoço) + capacete/acessórios
  const head = pivot(0, 1.47, 0, body);
  head.add(mesh(cylGeo(.05, .06, .1), skin, 0, .02, 0)); // pescoço
  const skull = mesh(sphereGeo(.115), skin, .01, .14, 0);
  skull.scale.set(1.05, 1.12, .92); head.add(skull);
  const helmet = new THREE.Group(); head.add(helmet);
  if (profile.helmet) {
    const dome = mesh(sphereGeo(.135), mat(profile.helmet, .45), 0, .172, 0);
    dome.scale.set(1.05, .78, 1); helmet.add(dome);
    const brim = mesh(cylGeo(.16, .165, .025, 16), mat(profile.helmet, .45), .015, .145, 0);
    brim.scale.set(1.1, 1, 1); helmet.add(brim);
    if (profile.visor) { // viseira transparente à frente (+x)
      const visor = new THREE.Mesh(visorGeo(), visorMat());
      visor.position.set(.01, .1, 0); visor.rotation.y = Math.PI / 2;
      helmet.add(visor);
    }
    // óculos de proteção + proteção auricular
    const goggles = mesh(boxGeo(.05, .045, .17), mat(0x263238, .3), .1, .14, 0);
    helmet.add(goggles);
    if (!profile.headset) for (const s of [-1, 1]) { // com headset, as conchas dele fazem o papel
      const muff = mesh(cylGeo(.05, .05, .04, 10), mat(0xff8f00, .7), 0, .13, s * .125);
      muff.rotation.x = Math.PI / 2; helmet.add(muff);
    }
  } else { // ponte: sem capacete, cabelo curto
    const hair = mesh(sphereGeo(.12), mat(HAIR, .9), -.012, .165, 0);
    hair.scale.set(1.02, .82, .95); helmet.add(hair);
  }
  if (profile.headset) {
    if (!profile.helmet) { // arco só sem capacete; com capacete o headset é montado nele
      const bandTop = mesh(torusGeo(.12, .016), mat(0x212121, .6), 0, .14, 0);
      bandTop.rotation.y = Math.PI / 2; helmet.add(bandTop);
    }
    for (const s of [-1, 1]) {
      const cup = mesh(cylGeo(.045, .045, .035, 10), mat(0x212121, .6), 0, .13, s * .12);
      cup.rotation.x = Math.PI / 2; helmet.add(cup);
    }
    const mic = mesh(cylGeo(.008, .008, .16, 6), mat(0x212121, .6), .09, .05, .1);
    mic.rotation.z = 1.1; mic.rotation.x = -.5; helmet.add(mic);
    helmet.add(mesh(sphereGeo(.02), mat(0x212121, .6), .145, .015, .055));
  }

  // braços: pivô no ombro, antebraço no cotovelo
  function arm(side) {
    const upper = pivot(0, 1.4, side * .235, body);
    upper.add(mesh(capsule(.055, .2), suit, 0, -.15, 0));
    const fore = pivot(0, -.31, 0, upper);
    fore.add(mesh(capsule(.047, .18), suit, 0, -.13, 0));
    const gloveMat = profile.gloves ? mat(profile.gloves, .9) : skin;
    const hand = mesh(sphereGeo(profile.gloves ? .058 : .045), gloveMat, 0, -.3, 0);
    hand.scale.set(1, 1.25, .8); fore.add(hand);
    return [upper, fore];
  }
  const [armL, forearmL] = arm(1), [armR, forearmR] = arm(-1);

  // pernas: pivô no quadril, canela no joelho, bota para +x
  function leg(side) {
    const thigh = pivot(0, .94, side * .105, body);
    thigh.add(mesh(capsule(.075, .3), suit, 0, -.22, 0));
    const shin = pivot(0, -.44, 0, thigh);
    shin.add(mesh(capsule(.06, .3), suit, 0, -.2, 0));
    const shinBand = mesh(cylGeo(.068, .068, .05, 12), mat(REFLECTIVE, .4), 0, -.34, 0);
    shin.add(shinBand);
    const boot = mesh(boxGeo(.26, .09, .11), mat(profile.boots, .75), .05, -.455, 0);
    shin.add(boot);
    return [thigh, shin];
  }
  const [legL, shinL] = leg(1), [legR, shinR] = leg(-1);

  group.traverse((o) => { if (o.isMesh) o.userData.crewId = crewId; });

  let idleTime = 0;
  group.userData = {
    crewId, profileId, role: opts.role || profile.label, name: opts.name || profile.label,
    parts: { head, helmet, torso, armL, armR, forearmL, forearmR, legL, legR, shinL, shinR },
    setFirstPerson(hidden) { head.visible = !hidden; },
    setPose(pose) {
      const { speed = 0, phase = 0, dt = 0 } = pose || {};
      const v = Number.isFinite(speed) ? Math.max(0, Math.min(speed, 6)) : 0;
      const ph = Number.isFinite(phase) ? phase : 0;
      idleTime += Number.isFinite(dt) ? Math.max(0, Math.min(dt, .25)) : 0;
      const amp = Math.min(1, v / 1.4);           // 0 parado → 1 marcha normal+
      const swing = Math.sin(ph) * .55 * amp;
      legL.rotation.z = swing; legR.rotation.z = -swing;      // oposição de fase
      armL.rotation.z = -swing * .75; armR.rotation.z = swing * .75;
      const knee = Math.max(0, -Math.cos(ph)) * .7 * amp;
      const kneeR = Math.max(0, Math.cos(ph)) * .7 * amp;
      shinL.rotation.z = -knee; shinR.rotation.z = -kneeR;    // joelho dobra p/ trás
      forearmL.rotation.z = .25 * amp + Math.max(0, Math.sin(ph)) * .3 * amp;
      forearmR.rotation.z = .25 * amp + Math.max(0, -Math.sin(ph)) * .3 * amp;
      body.position.y = Math.abs(Math.cos(ph)) * .035 * amp;
      // rotação +z inclina o topo p/ -x; marcha inclina p/ frente (+x) => sinal negativo
      torso.rotation.z = -.07 * amp + Math.sin(idleTime * 1.6 + ph) * .012 * (1 - amp); // respiração idle
      head.rotation.z = .05 * amp; // compensa a inclinação do tronco
      armL.rotation.x = Math.sin(idleTime * 1.6) * .02 * (1 - amp);
      armR.rotation.x = -Math.sin(idleTime * 1.6) * .02 * (1 - amp);
    },
  };
  group.userData.noBatchSubtree = true;
  return group;
}
