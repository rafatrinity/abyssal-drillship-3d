// Primeira zona real do detail-loader: faces detalhadas das telas da ponte.
//
// O macro (js/ship.js) já tem consoles, cadeiras e telas emissivas lisas.
// Esta zona só acrescenta a face legível de cada tela quando a câmera se
// aproxima; não duplica mobiliário nem esconde o macro. As faces reusam o
// partId `bridge-consoles` para raio-X/corte/ficha, mas têm raycast
// desativado: o clique atravessa para o console macro/batch subjacente.

const FRONT_KINDS = [
  ['ecdis', 'radar', 'dp'],
  ['radar', 'conning', 'ecdis'],
  ['dp', 'alarm', 'conning'],
  ['conning', 'dp', 'radar'],
  ['ecdis', 'alarm', 'dp'],
  ['radar', 'ecdis', 'cctv'],
];

const META = {
  id: 'bridge-consoles',
  system: 'dp',
  name: 'Consoles do passadiço (DP/navegação)',
  brief: 'Fileira de consoles com telas de DP, ECDIS, radar e comunicações atrás dos vidros inclinados da ponte.',
  detail: '<p>Seis estações frontais e uma em cada asa de ponte, com telas inclinadas legíveis através do vidro. Arranjo típico de ponte DP3 com visão para o helideck à vante e para as asas sobre os costados (HIPÓTESE de arranjo; equipamentos reais variam por unidade).</p><p>De perto, as faces das telas são carregadas sob demanda (DP, ECDIS, radar, conning, CCTV e status): conteúdo REFERÊNCIA TÍPICA/HIPÓTESE visual; DP3 e os seis azimutais são características do projeto.</p>',
  material: 'Consoles de aço, telas LCD, cadeiras de operador',
  dimensions: '6 estações frontais + 2 de asa, recuadas atrás do envidraçado',
  standard: 'IMO MSC/Circ.645 (DP) · SOLAS V',
};

function orientedPlane(THREE, geometry, material, position, widthAxis, heightAxis) {
  // Base ortonormal do plano: widthAxis é o +x local (largura da textura),
  // heightAxis é o +y local (topo da tela) e width × height dá a normal
  // voltada ao operador. Isso evita Euler ambíguo nas telas inclinadas.
  const width = new THREE.Vector3(...widthAxis).normalize();
  const height = new THREE.Vector3(...heightAxis).normalize();
  const normal = new THREE.Vector3().crossVectors(width, height).normalize();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(width, height, normal));
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.raycast = () => {};
  return mesh;
}

export async function buildBridgeScreens(ctx) {
  const THREE = ctx.THREE;
  if (!THREE) throw new Error('bridge-screens: ctx.THREE é obrigatório');
  const { makeScreenTexture } = await import(`./screen-textures.js${ctx.versionQuery || ''}`);
  const anisotropy = Math.min(8, ctx.renderer?.capabilities?.getMaxAnisotropy?.() || 1);

  const group = new THREE.Group();
  group.name = 'bridge-screens-detail';

  const handles = new Map();
  const materials = new Map();
  const materialFor = (kind) => {
    if (!materials.has(kind)) {
      const handle = makeScreenTexture(kind, { THREE, size: 512, anisotropy });
      handles.set(kind, handle);
      ctx.own(handle.texture);
      const material = new THREE.MeshBasicMaterial({
        map: handle.texture,
        color: 0xdfefff,
        toneMapped: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      materials.set(kind, material);
      ctx.own(material);
    }
    return materials.get(kind);
  };

  const frontGeometry = new THREE.PlaneGeometry(.88, .88);
  const wingGeometry = new THREE.PlaneGeometry(1.28, .8);
  ctx.own(frontGeometry);
  ctx.own(wingGeometry);

  // Coordenadas do navio: a acomodação macro fica em x=-10; as telas
  // frontais macro estão em x=104,25 local da acomodação (94,25 no navio),
  // y=44,15. A face detalhada fica 6,5 cm à ré do centro, voltada aos
  // operadores (normal -x, inclinada para cima como a caixa macro).
  const tilt = .28;
  const frontHeight = [Math.sin(tilt), Math.cos(tilt), 0];
  for (let station = 0; station < 6; station++) {
    const cz = -13.75 + station * 5.5;
    for (let screen = 0; screen < 3; screen++) {
      const kind = FRONT_KINDS[station][screen];
      group.add(orientedPlane(
        THREE,
        frontGeometry,
        materialFor(kind),
        [94.188, 44.168, cz + [-1.05, 0, 1.05][screen]],
        [0, 0, 1],
        frontHeight,
      ));
    }
  }

  // Asas: reproduz a transformação dos consoles macro (grupo em
  // x=91,8 no navio, z=±17,2, girado para o chanfro) e coloca a face
  // 6,5 cm para dentro da tela macro, voltada à cadeira da asa.
  for (const side of [-1, 1]) {
    const wing = new THREE.Group();
    wing.position.set(91.8, 0, side * 17.2);
    wing.rotation.y = (2 - side) * Math.PI / 4;
    wing.add(orientedPlane(
      THREE,
      wingGeometry,
      materialFor(side < 0 ? 'dp' : 'conning'),
      [0, 44.166, .457],
      [-1, 0, 0],
      [0, Math.cos(.25), Math.sin(.25)],
    ));
    group.add(wing);
  }

  ctx.registerPart(group, META);
  return { group };
}
