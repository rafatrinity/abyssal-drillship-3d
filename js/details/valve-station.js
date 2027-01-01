// Estação de válvulas reutilizável (issue #74) — segunda zona-piloto do
// detail-loader, provando reuso fora da ponte.
//
// O construtor é parametrizável (posição/rotação no navio, sistema dono,
// tag base, nº de ramais, cor de serviço, geometria do skid macro) para
// ser reusado depois em lama/firewater/lastro/flare sem copiar código.
// A primeira instância enriquece o choke manifold macro (flare.js) dentro
// do footprint já bloqueado no nav-zones: de longe é só o macro; de perto
// aparecem flanges aparafusados, manômetros, tags, dreno fechado e a
// caixa de fim de curso da ESD. Nada aqui amplia o footprint nem bloqueia
// o avatar.
//
// Classificação: arranjo de manifold de teste REFERÊNCIA TÍPICA (API 6A /
// prática de well test); dimensões, tags e valores HIPÓTESE visual.
// Manômetro em linha HP usa bloco com snubber + válvula agulha (sem sifão
// pigtail, que é de vapor); dreno de processo é fechado para o manifold
// de dreno — contenção aberta é só drip tray sob o atuador hidráulico
// (ressalvas da revisão cruzada do plano, v5.25.0).
//
// Orçamento: microdetalhe instanciado (parafusos/porcas, anéis, suportes,
// tubulação fina) — a zona inteira fica em ~20 draw calls (medido no
// teste). Geometrias/materiais/texturas são próprios e registrados via
// ctx.own(); nada compartilhado com o macro é descartado ao sair.

const DEFAULTS = {
  position: [-14, 20, 16],       // choke manifold macro (flare.js)
  rotationY: 0,
  system: 'flare',
  partId: 'choke-esd',
  tagBase: 'XV',
  branches: 3,
  branchSpacing: 2.4,
  branchZ: -1.4,                 // ramais verticais do macro
  headerZ: 1.2,                  // header comum do macro
  headerY: 3.4,
  pipeRadius: .24,
  serviceColor: 0xb03a2e,        // vermelho hidrocarboneto
  gaugeLabel: 'PRESSÃO',
  gaugeUnit: 'psi ×100',
  gaugeMax: 150,
  stationName: 'CHOKE MANIFOLD',
};

const DEFAULT_META = {
  name: 'Choke manifold e válvula ESD',
  brief: 'Conjunto de válvulas e chokes ajustáveis que controla a vazão/pressão do teste; a ESD fecha tudo em emergência em segundos.',
  detail: '<p>O choke é uma restrição ajustável: abrindo e fechando, o engenheiro de teste controla a vazão do poço e mede pressão × vazão para estimar a produtividade do reservatório.</p><p>A válvula ESD (Emergency Shutdown), com atuador pneumático e acumuladores, isola o poço automaticamente em caso de fogo, gás detectado ou comando da sala de controle — fechamento típico em menos de 30 s.</p><p>De perto, o detalhe sob demanda mostra flanges aparafusados, manômetros com bloco e snubber, etiquetas de tag, dreno fechado e caixa de fim de curso da ESD: arranjo <b>REFERÊNCIA TÍPICA</b> de manifold de teste; tags e leituras são <b>HIPÓTESE</b> visual.</p>',
  material: 'Corpo forjado API 6A, internos de carboneto de tungstênio (erosão)',
  dimensions: 'Ø 4″ · 15.000 psi · skid 7,5 × 4,6 m',
  standard: 'API 6A · API 521 / API 537 · ABS Drilling Systems',
};

export async function buildValveStation(ctx, params = {}) {
  const THREE = ctx.THREE;
  if (!THREE) throw new Error('valve-station: ctx.THREE é obrigatório');
  const p = { ...DEFAULTS, ...params };
  const { makeGaugeTexture, makeLabelTexture } =
    await import(`./screen-textures.js${ctx.versionQuery || ''}`);
  const anisotropy = Math.min(8, ctx.renderer?.capabilities?.getMaxAnisotropy?.() || 1);
  const textureOpts = { THREE, anisotropy, createCanvas: ctx.createCanvas };

  const group = new THREE.Group();
  group.name = `valve-station-${p.partId}`;
  group.position.set(...p.position);
  group.rotation.y = p.rotationY;

  // Materiais próprios (descartáveis via ctx.own).
  const mat = (color, roughness = .55, metalness = .65) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness, metalness });
    ctx.own(m);
    return m;
  };
  const steel = mat(0x9aa7b1, .38, .85);
  const darkSteel = mat(0x3c4650, .5, .7);
  const service = mat(p.serviceColor, .48, .35);
  const yellow = mat(0xe8b71c, .5, .3);
  const aluminium = mat(0xc8ccd0, .32, .9);
  const black = mat(0x181c20, .7, .2);

  // Geometrias unitárias próprias, escaladas por instância/malha.
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const unitCyl = new THREE.CylinderGeometry(1, 1, 1, 14);
  const hexCyl = new THREE.CylinderGeometry(1, 1, 1, 6);
  const unitPlane = new THREE.PlaneGeometry(1, 1);
  for (const g of [unitBox, unitCyl, hexCyl, unitPlane]) ctx.own(g);

  const branchXs = Array.from({ length: p.branches },
    (_, i) => (i - (p.branches - 1) / 2) * p.branchSpacing);
  const R = p.pipeRadius;

  // Coletores de instâncias: [x,y,z, rx,ry,rz, sx,sy,sz]
  const rings = [];      // anéis de flange
  const bolts = [];      // parafusos + porcas (hex)
  const thinPipes = [];  // dreno fechado, linhas de impulso, hastes
  const supports = [];   // berços/postes
  const chevrons = [];   // setas de fluxo pintadas (duas barras por seta)

  const flangeAt = (x, y, z, axis) => {
    // Anel com folga radial sobre o tubo macro (sem z-fighting): raio
    // externo 1,9R, espessura .55R ao longo do eixo.
    const rot = axis === 'y' ? [0, 0, 0] : axis === 'z' ? [Math.PI / 2, 0, 0] : [0, 0, Math.PI / 2];
    rings.push([x, y, z, ...rot, R * 1.9, R * .55, R * 1.9]);
    const n = 8;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.PI / n;
      const ca = Math.cos(a) * R * 1.55, sa = Math.sin(a) * R * 1.55;
      // parafuso atravessando o par de flanges + porca hex em cada face
      if (axis === 'y') {
        bolts.push([x + ca, y, z + sa, 0, 0, 0, R * .17, R * 1.5, R * .17]);
        bolts.push([x + ca, y + R * .85, z + sa, 0, 0, 0, R * .3, R * .34, R * .3]);
        bolts.push([x + ca, y - R * .85, z + sa, 0, 0, 0, R * .3, R * .34, R * .3]);
      } else { // eixo z (junção ramal→header)
        bolts.push([x + ca, y + sa, z, Math.PI / 2, 0, 0, R * .17, R * 1.5, R * .17]);
        bolts.push([x + ca, y + sa, z + R * .85, Math.PI / 2, 0, 0, R * .3, R * .34, R * .3]);
        bolts.push([x + ca, y + sa, z - R * .85, Math.PI / 2, 0, 0, R * .3, R * .34, R * .3]);
      }
    }
  };

  for (const x of branchXs) {
    flangeAt(x, .78, p.branchZ, 'y');                       // pé do ramal
    flangeAt(x, p.headerY, p.headerZ - .62, 'z');           // entrada do header
    // haste roscada reforçada sobre a válvula macro (y≈2,1) + porca de trava
    thinPipes.push([x, 2.62, p.branchZ, 0, 0, 0, .055, .62, .055]);
    bolts.push([x, 2.42, p.branchZ, 0, 0, 0, .11, .12, .11]);
    // suporte/berço sob o trecho horizontal ramal→header
    supports.push([x, p.headerY / 2 - .1, -.1, 0, 0, 0, .16, p.headerY - .2, .16]);
    supports.push([x, p.headerY - R - .09, -.1, 0, 0, 0, .7, .12, .5]);
    supports.push([x, .56, -.1, 0, 0, 0, .8, .12, .8]);
    // seta de fluxo no header, voltada ao corredor (+z), offset físico
    const az = p.headerZ + R * 1.28 + .012;
    chevrons.push([x - .16, p.headerY + .13, az, 0, 0, -.7, .42, .11, .02]);
    chevrons.push([x - .16, p.headerY - .13, az, 0, 0, .7, .42, .11, .02]);
  }

  // Dreno fechado frontal: coletor baixo ligando os pés dos ramais e
  // saindo pela lateral do skid para o manifold de dreno (sem balde em
  // linha HP). Válvula de dreno com volante no trecho de saída.
  const drainY = .72, drainZ = p.headerZ + .95;
  const x0 = branchXs[0], x1 = branchXs[branchXs.length - 1];
  thinPipes.push([(x0 + x1) / 2, drainY, drainZ, 0, 0, Math.PI / 2, .09, (x1 - x0) + 1.6, .09]);
  for (const x of branchXs) {
    thinPipes.push([x, drainY, (p.branchZ + drainZ) / 2, Math.PI / 2, 0, 0, .07, drainZ - p.branchZ, .07]);
  }
  thinPipes.push([x1 + 1.35, drainY - .28, drainZ, 0, 0, 0, .09, .56, .09]); // descida p/ manifold fechado

  // Linhas de impulso dos manômetros (header → bloco com snubber → agulha)
  const gaugeY = p.headerY + .95, gaugeZ = p.headerZ + .55;
  for (const x of branchXs) {
    thinPipes.push([x, (p.headerY + gaugeY) / 2, p.headerZ + .3, .5, 0, 0, .035, 1.15, .035]);
  }

  const instanced = (geometry, material, list, { shadow = false } = {}) => {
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
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  instanced(unitCyl, darkSteel, rings, { shadow: true });
  instanced(hexCyl, steel, bolts);
  instanced(unitCyl, service, thinPipes);
  instanced(unitBox, darkSteel, supports);
  instanced(unitBox, yellow, chevrons);

  const mesh = (geometry, material, x, y, z, sx = 1, sy = 1, sz = 1, shadow = false) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.castShadow = shadow;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };

  // Manômetros: caixa instanciada + mostrador canvas compartilhado +
  // ponteiro em malha fina (sem redesenhar canvas), bloco/snubber e
  // válvula agulha sob cada instrumento.
  const gaugeHandle = makeGaugeTexture({
    ...textureOpts, size: 256, label: p.gaugeLabel, unit: p.gaugeUnit, max: p.gaugeMax,
  });
  ctx.own(gaugeHandle.texture);
  const gaugeMat = new THREE.MeshBasicMaterial({ map: gaugeHandle.texture, toneMapped: false });
  ctx.own(gaugeMat);
  const cases = [], faces = [], needles = [], snubbers = [];
  branchXs.forEach((x, i) => {
    cases.push([x, gaugeY, gaugeZ, Math.PI / 2, 0, 0, .34, .16, .34]);
    faces.push([x, gaugeY, gaugeZ + .085, 0, 0, 0, .62, .62, 1]);
    const a = -.7 + i * .55; // ponteiros em leituras distintas (HIPÓTESE)
    needles.push([x + Math.sin(a) * .11, gaugeY + Math.cos(a) * .11, gaugeZ + .1,
      0, 0, -a, .035, .24, .012]);
    snubbers.push([x, gaugeY - .52, gaugeZ - .12, 0, 0, 0, .13, .3, .13]);   // bloco+snubber
    snubbers.push([x + .22, gaugeY - .52, gaugeZ - .12, 0, 0, Math.PI / 2, .05, .3, .05]); // agulha
  });
  instanced(unitCyl, black, cases);
  instanced(unitPlane, gaugeMat, faces);
  instanced(unitBox, black, needles);
  instanced(unitBox, steel, snubbers);

  // Etiquetas de tag por válvula + placa da estação (texturas próprias).
  const tagPlane = (text, x, y, z, w, h, bg) => {
    const handle = makeLabelTexture(text, { ...textureOpts, size: 256, bg });
    ctx.own(handle.texture);
    const m = new THREE.MeshBasicMaterial({ map: handle.texture, toneMapped: false });
    ctx.own(m);
    return mesh(unitPlane, m, x, y, z, w, h, 1);
  };
  branchXs.forEach((x, i) => {
    tagPlane(`${p.tagBase}-${101 + i}`, x, 1.62, p.branchZ + R * 1.3 + .02, .78, .39, '#f2c230');
  });
  tagPlane(p.stationName, (x0 + x1) / 2, 1.05, drainZ + .14, 1.7, .85, '#e8edf0');

  // Isolamento térmico parcial num ramal (revestimento de alumínio com
  // cintas), com folga radial sobre o tubo macro.
  const insX = branchXs[branchXs.length - 1];
  mesh(unitCyl, aluminium, insX, 1.45, p.branchZ, R * 1.45, 1.5, R * 1.45, true);
  const straps = [0.85, 1.45, 2.05].map((y) => [insX, y, p.branchZ, 0, 0, 0, R * 1.52, .07, R * 1.52]);
  instanced(unitCyl, darkSteel, straps);

  // Válvula de dreno (corpo + volante de raios simplificado) na saída.
  mesh(unitCyl, service, x1 + .95, drainY, drainZ, .17, .34, .17, true)
    .rotation.z = Math.PI / 2;
  const drainWheel = mesh(unitCyl, service, x1 + .95, drainY + .42, drainZ, .3, .05, .3);
  drainWheel.castShadow = false;
  mesh(unitCyl, steel, x1 + .95, drainY + .2, drainZ, .05, .3, .05);

  // ESD: caixa de fim de curso + solenóide sobre o atuador macro
  // (3,4; 4,1; 1,2 no arranjo do choke) e drip tray sob o atuador.
  const esdX = x1 + 1.0;
  mesh(unitBox, yellow, esdX, p.headerY + 1.55, p.headerZ, .62, .42, .5, true);
  mesh(unitCyl, black, esdX + .45, p.headerY + 1.5, p.headerZ, .14, .5, .14);
  mesh(unitBox, darkSteel, esdX, .58, p.headerZ, 1.7, .1, 1.5);          // drip tray
  mesh(unitBox, darkSteel, esdX, .66, p.headerZ + .72, 1.7, .18, .06);  // borda da bandeja

  const meta = { ...DEFAULT_META, ...(params.meta || {}) };
  ctx.registerPart(group, {
    id: p.partId,
    system: p.system,
    name: meta.name,
    brief: meta.brief,
    detail: meta.detail,
    material: meta.material,
    dimensions: meta.dimensions,
    standard: meta.standard,
  });

  let meshes = 0;
  group.traverse((o) => { if (o.isMesh) meshes++; });
  return { group, stats: { meshes, bolts: bolts.length, branches: p.branches } };
}
