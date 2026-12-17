import * as THREE from 'three';
import { M, box, cyl, sphere, pipeBetween, tubePath, valve, actuator, label } from '../builders.js?v=5.12.1';
import { registerPart, registry } from '../catalog.js?v=5.12.1';
import { DECK_Y } from '../ship.js?v=5.12.1';

// FGR — recuperação de gás de flare (referência Zeeco): derivação paralela
// do header, compressor de anel líquido, separador de descarga, resfriador.
// Sistema OPCIONAL/DIDÁTICO em drillship: em teste de poço o gás é
// normalmente queimado nos booms, que seguem sendo a rota normal e de
// segurança; o FGR só capturaria o gás residual de baixa vazão.
// Tie-in conectado à rota real do header em flare.js (selo líquido em
// x=-47, z=16,5; header subindo de (-47, Y+8,6, 17,5) a (-38, Y+10,8, 18,6)).
const Y = DECK_Y;
export function buildFgr(scene) {
  const g = new THREE.Group(); scene.add(g);
  const add = (o, m) => { g.add(o); if (m) registerPart(o, m); return o; };
  const meta = (id, name, brief, detail, material, dimensions, standard = 'API 521/537 · prática Zeeco FGR') =>
    ({ id, system: 'flare', name, brief, detail, material, dimensions, standard });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x9fd8e8, roughness: .12, metalness: .1, transparent: true, opacity: .45, depthWrite: false });
  const liquidMat = new THREE.MeshStandardMaterial({
    color: 0xd98a1f, roughness: .3, metalness: .1, transparent: true, opacity: .85 });

  const skid = new THREE.Group(); skid.position.set(-52, Y, -2);
  skid.userData.noBatchSubtree = true;
  const sub = (o, m) => { skid.add(o); registerPart(o, m); return o; };

  // ---------- plataforma/estrutura do skid ----------
  const platform = new THREE.Group();
  platform.add(box(15, .7, 8, M.steelDark, 0, .35, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    platform.add(box(.5, 1.1, .5, M.yellow, sx * 7.1, .55, sz * 3.6));          // olhais de içamento
    platform.add(box(.34, .7, .34, M.steelDark, sx * 7.2, .35, sz * 3.7));      // pés
  }
  for (const sz of [-1, 1]) platform.add(box(15, .22, .22, M.yellow, 0, .82, sz * 3.9)); // vigas de borda
  sub(platform, meta('fgr-platform', 'Plataforma do skid FGR',
    'Base estrutural içável que sustenta compressor, separador, resfriador e tubulações do FGR.',
    '<p><b>HIPÓTESE DE ARRANJO:</b> skid modular de convés com olhais de içamento, como os pacotes comerciais de recuperação de gás. Em drillship seria equipamento opcional de campanha, não parte permanente do sistema de flare.</p>',
    'Aço estrutural pintado', '15 × 8 m (hipótese de arranjo)'));

  // ---------- scrubber de sucção ----------
  const scrubber = new THREE.Group();
  scrubber.add(cyl(1.15, 1.15, 5.6, M.steel, -5.6, 3.4, -1.8, 18));
  scrubber.add(sphere(1.15, M.steel, -5.6, 6.2, -1.8));
  scrubber.add(cyl(1.25, 1.35, .9, M.steelDark, -5.6, 1.05, -1.8, 18));         // saia
  const scrubGlass = cyl(.09, .09, 2.6, glassMat, -4.32, 3.2, -1.8, 10); scrubGlass.castShadow = false;
  scrubber.add(scrubGlass);
  scrubber.add(cyl(.065, .065, 1.5, liquidMat, -4.32, 2.65, -1.8, 8));          // coluna de nível
  const scrubValve = valve(.34, M.pipeYellow); scrubValve.position.set(-5.6, 8.2, -1.8); scrubber.add(scrubValve);
  sub(scrubber, meta('fgr-suction-scrubber', 'Scrubber de sucção do FGR',
    'Retira líquido arrastado do gás derivado do header antes do compressor de anel líquido.',
    '<p><b>REFERÊNCIA TÍPICA:</b> vaso vertical com demister e visor de nível na sucção do compressor. Protege o anel líquido de slugs e devolve o condensado ao sistema de drenos.</p>',
    'Aço carbono, demister inox, visor de vidro borossilicato', 'Ø 2,3 m × ~7,4 m (hipótese)'));

  // ---------- compressor de anel líquido + motor + acoplamento ----------
  const compressor = new THREE.Group();
  const comp = cyl(1.35, 1.35, 3.6, M.blue, -1.2, 2.1, -1.6, 20); comp.userData.noBatch = true; comp.rotation.z = Math.PI / 2; compressor.add(comp);
  for (const dx of [-2.6, .2]) {
    const ring = cyl(1.45, 1.45, .28, M.steelDark, dx, 2.1, -1.6, 20); ring.rotation.z = Math.PI / 2; compressor.add(ring);
  }
  compressor.add(box(3.4, 1.1, 2.2, M.steelDark, -1.2, .95, -1.6));             // berço
  const coupling = cyl(.42, .42, 1.1, M.yellow, 1.15, 2.0, -1.6, 14); coupling.userData.noBatch = true; coupling.rotation.z = Math.PI / 2; compressor.add(coupling);
  compressor.add(box(1.3, .14, 1.1, M.orange, 1.15, 2.62, -1.6));               // guarda do acoplamento
  const motor = cyl(1.05, 1.05, 3.2, M.steelDark, 3.4, 1.9, -1.6, 18); motor.userData.noBatch = true; motor.rotation.z = Math.PI / 2; compressor.add(motor);
  for (let i = 0; i < 6; i++) {
    const fin = cyl(1.14, 1.14, .12, M.steel, 2.2 + i * .48, 1.9, -1.6, 18); fin.rotation.z = Math.PI / 2; compressor.add(fin);
  }
  compressor.add(box(1.1, .8, .9, M.blue, 3.4, 3.25, -1.6));                    // caixa de bornes
  compressor.add(box(3.2, .9, 2.0, M.steelDark, 3.4, .85, -1.6));               // berço do motor
  registry.animated.push((t, dt) => { motor.rotation.x += dt * 9; comp.rotation.x += dt * 9; coupling.rotation.x += dt * 9; });
  sub(compressor, meta('fgr-compressor', 'Compressor de anel líquido e motor',
    'Comprime o gás recuperado usando um anel de líquido de serviço como pistão rotativo, acionado por motor elétrico.',
    '<p><b>REFERÊNCIA TÍPICA (Zeeco):</b> compressor de anel líquido tolera gás úmido e variações de vazão, típico de FGR. O líquido de serviço absorve o calor de compressão e é recirculado pelo resfriador. Acoplamento com guarda entre compressor e motor.</p><p>Em drillship é arranjo opcional/didático: no teste de poço o gás segue para queima nos booms.</p>',
    'Ferro fundido/aço, rotor inox, motor elétrico TEFC', 'Conjunto ~8,6 m no skid (hipótese)',
    'API 681 (compressores de anel líquido) · API 521/537'));

  // ---------- separador de descarga com visores ----------
  const separator = new THREE.Group();
  const sep = cyl(1.4, 1.4, 6.4, M.steel, .6, 3.1, 2.2, 20); sep.rotation.z = Math.PI / 2; separator.add(sep);
  for (const sx of [-1, 1]) {
    const cap = sphere(1.4, M.steel, .6 + sx * 3.2, 3.1, 2.2); cap.scale.x = .45; separator.add(cap);
    separator.add(box(.7, 1.9, 2.2, M.steelDark, .6 + sx * 2.0, 1.35, 2.2));    // selas
  }
  for (const dx of [-1.9, 1.9]) {                                               // visores de nível
    const vg = cyl(.1, .1, 1.9, glassMat, .6 + dx, 2.7, 3.72, 10); vg.castShadow = false; separator.add(vg);
    separator.add(cyl(.07, .07, 1.1, liquidMat, .6 + dx, 2.3, 3.72, 8));
    separator.add(pipeBetween([.6 + dx, 3.65, 3.72], [.6 + dx, 3.65, 3.3], .07, M.steel));
    separator.add(pipeBetween([.6 + dx, 1.75, 3.72], [.6 + dx, 1.75, 3.3], .07, M.steel));
  }
  separator.add(cyl(.3, .3, .9, M.pipe, 2.6, 4.75, 2.2));                       // bocal de gás
  sub(separator, meta('fgr-separator', 'Separador de descarga do FGR',
    'Separa o líquido de serviço do gás comprimido, com visores de nível nos dois extremos.',
    '<p><b>REFERÊNCIA TÍPICA:</b> vaso horizontal onde o gás sai pelo topo para o resfriador/recuperação e o líquido de serviço retorna ao circuito de recirculação. Visores externos mostram o nível de operação.</p>',
    'Aço carbono, visores de vidro borossilicato com válvulas de bloqueio', 'Ø 2,8 m × 6,4 m (hipótese)',
    'ASME VIII · API 521/537'));

  // ---------- resfriador ----------
  const cooler = new THREE.Group();
  cooler.add(box(3.6, 2.6, 1.6, M.pipeYellow, 5.8, 1.9, 2.2));
  for (let i = 0; i < 5; i++) cooler.add(box(3.7, .12, 1.7, M.steelDark, 5.8, .95 + i * .48, 2.2)); // aletas
  const fan = cyl(.85, .85, .5, M.steelDark, 5.8, 3.55, 2.2, 18); fan.userData.noBatch = true; cooler.add(fan);
  cooler.add(cyl(.16, .16, .7, M.steel, 5.8, 3.3, 2.2));
  registry.animated.push((t, dt) => { fan.rotation.y += dt * 7; });
  sub(cooler, meta('fgr-cooler', 'Resfriador do líquido de serviço',
    'Trocador a ar que remove o calor de compressão do líquido de serviço antes da recirculação.',
    '<p><b>REFERÊNCIA TÍPICA:</b> air cooler com ventilador sobre o feixe aletado. Sem resfriamento o anel líquido vaporiza e o compressor perde capacidade.</p>',
    'Feixe aletado aço/alumínio, ventilador elétrico', '3,6 × 2,6 × 1,6 m (hipótese)',
    'API 661 (air coolers) · API 521/537'));

  // ---------- tanque + bomba de recirculação ----------
  const recircPump = new THREE.Group();
  recircPump.add(cyl(.8, .8, 3.4, M.yellow, -5.8, 2.2, 2.4, 14));               // tanque líquido de serviço
  recircPump.add(sphere(.8, M.yellow, -5.8, 3.9, 2.4));
  recircPump.add(box(1.7, .5, 1.2, M.steelDark, -3.9, .95, 3.25));              // base da bomba
  const volute = cyl(.52, .52, .7, M.blue, -4.35, 1.55, 3.25, 16); volute.rotation.x = Math.PI / 2; recircPump.add(volute);
  const pumpMotor = cyl(.4, .4, 1.1, M.steelDark, -3.35, 1.55, 3.25, 14); pumpMotor.userData.noBatch = true; pumpMotor.rotation.z = Math.PI / 2; recircPump.add(pumpMotor);
  registry.animated.push((t, dt) => { pumpMotor.rotation.x += dt * 11; });
  sub(recircPump, meta('fgr-recirc-pump', 'Bomba e tanque de recirculação',
    'Bomba centrífuga que recircula o líquido de serviço entre separador, resfriador e compressor.',
    '<p><b>REFERÊNCIA TÍPICA:</b> o tanque repõe perdas do anel líquido e a bomba mantém a vazão de serviço; nível e temperatura controlam a capacidade do compressor.</p>',
    'Bomba centrífuga aço, tanque aço carbono', 'Bomba ~1,7 m · tanque Ø 1,6 m (hipótese)',
    'API 610 (bombas centrífugas) · API 521/537'));

  // ---------- tubulações internas de processo ----------
  const processPiping = new THREE.Group();
  processPiping.add(tubePath([[-5.6, 6.6, -1.8], [-3.4, 5.6, -1.7], [-2.6, 3.6, -1.6]], .3, M.pipeYellow));
  processPiping.add(tubePath([[.4, 4.4, -1.6], [.6, 5.2, .6], [.6, 4.6, 2.2]], .3, M.pipeYellow));
  processPiping.add(tubePath([[3.4, 4.2, 2.2], [5.8, 3.6, 2.2]], .26, M.pipe));
  sub(processPiping, meta('fgr-process-piping', 'Tubulações de processo do FGR',
    'Sucção scrubber→compressor, descarga compressor→separador e gás separador→resfriador.',
    '<p><b>HIPÓTESE DE ARRANJO:</b> rotas curtas dentro do skid, amarelo para gás de flare/recuperado conforme o código de cores do convés.</p>',
    'Aço carbono A106 Gr.B', 'Ø 6–8″ típico (hipótese)'));

  // ---------- recirculação do líquido de serviço ----------
  const recircPiping = new THREE.Group();
  recircPiping.add(tubePath([[-5.8, 3.9, 2.4], [-4.4, 3.2, -.6], [-2.4, 2.6, -1.6]], .17, M.blue));
  recircPiping.add(tubePath([[5.8, 1.0, 2.2], [2.0, .95, 3.4], [-3.9, 1.15, 3.25]], .15, M.blue));
  recircPiping.add(tubePath([[-4.35, 2.0, 3.25], [-4.6, 2.9, 1.2], [-3.2, 3.1, -1.2]], .15, M.blue));
  recircPiping.add(tubePath([[.6, 1.75, 2.2], [.6, 1.1, 3.3], [-2.0, 1.0, 3.4]], .15, M.blue));
  sub(recircPiping, meta('fgr-recirc-piping', 'Circuito de recirculação do líquido',
    'Líquido de serviço: separador → resfriador → bomba → injeção no compressor, com reposição do tanque.',
    '<p><b>REFERÊNCIA TÍPICA:</b> circuito fechado (azul) que mantém o anel líquido do compressor; a temperatura de retorno limita a razão de compressão.</p>',
    'Aço carbono, pintura azul de serviço', 'Ø 2–3″ típico (hipótese)'));

  // ---------- válvula de reciclo atuada (turndown) ----------
  const recycle = new THREE.Group();
  recycle.add(tubePath([[5.8, 3.4, 3.35], [2.5, 5.6, 3.35], [-2.5, 5.6, 3.35], [-5.6, 5.2, .4], [-5.6, 4.6, -0.7]], .2, M.pipeYellow));
  const recycleValve = valve(.3, M.pipeYellow); recycleValve.position.set(0, 5.6, 3.35); recycle.add(recycleValve);
  const recycleAct = actuator(.5); recycleAct.position.set(0, 6.35, 3.35); recycle.add(recycleAct);
  sub(recycle, meta('fgr-recycle-valve', 'Válvula de reciclo atuada do FGR',
    'Recicla gás da descarga para a sucção em baixa vazão, mantendo o compressor estável (turndown).',
    '<p><b>REFERÊNCIA TÍPICA:</b> válvula de controle atuada abre quando a vazão recuperada cai, evitando surge/instabilidade do anel líquido. Em vazão alta fecha e todo o gás segue para recuperação — o excesso continua para os booms.</p>',
    'Válvula globo aço, atuador pneumático', 'Ø 4″ típico (hipótese)',
    'API 521/537 · ISA 5.1'));

  add(skid, meta('fgr-skid', 'Skid FGR — recuperação de gás de flare',
    'Em vez de queimar o gás residual, captura no header, comprime em compressor de anel líquido e devolve como gás combustível.',
    '<p>Derivação paralela do header (nunca em série): em operação normal recupera o gás; em alívio grande, o excesso segue para os booms e o flare continua sendo a rota de segurança. Scrubber de sucção, compressor de anel líquido, separador de descarga, resfriador e recirculação do líquido de serviço — arranjo do vídeo da Zeeco adaptado como sistema opcional/didático, pois em teste de poço de drillship o gás normalmente é queimado.</p>',
    'Aço carbono, compressor de anel líquido, motor elétrico',
    'Skid ~15 × 8 m (hipótese de arranjo)'));
  g.add(label('FGR — recuperação de gás', [-52, Y + 11.5, -2], '#ff8c1a', .9));

  // ---------- tie-in no header real + bypass de segurança ----------
  const tiein = new THREE.Group();
  // ponto sobre a rota real do header (flare.js): entre (-47, Y+8,6, 17,5) e (-38, Y+10,8, 18,6)
  tiein.add(tubePath([[-44, Y + 9.3, 17.9], [-50, Y + 10, 17], [-58, Y + 10, 12], [-60, Y + 9.5, 2], [-57.6, Y + 8.2, -3.8]], .3, M.pipeYellow, 48));
  const tieValve = valve(.36, M.pipeYellow); tieValve.position.set(-46.5, Y + 9.7, 17.5); tiein.add(tieValve);
  const tieAct = actuator(.55); tieAct.position.set(-46.5, Y + 10.5, 17.5); tiein.add(tieAct);
  // bypass: jumper normalmente fechado da sucção de volta ao header a jusante
  tiein.add(tubePath([[-46.5, Y + 9.7, 17.5], [-42, Y + 10.6, 18.4], [-38, Y + 10.8, 18.6]], .24, M.pipeYellow, 24));
  const bypassValve = valve(.3, M.pipeRed); bypassValve.position.set(-42, Y + 10.6, 18.4); tiein.add(bypassValve);
  const bypassAct = actuator(.5); bypassAct.position.set(-42, Y + 11.35, 18.4); tiein.add(bypassAct);
  add(tiein, meta('fgr-tiein-bypass', 'Tie-in e bypass do FGR no header',
    'Derivação atuada do header real do flare para o skid FGR, com bypass de volta ao header.',
    '<p><b>REFERÊNCIA TÍPICA:</b> a sucção deriva do header a montante dos booms com válvula de isolamento atuada; o bypass normalmente fechado permite isolar o FGR sem interromper o flare. Em qualquer alívio, o gás segue pelo header para queima nos booms — rota normal e de segurança, nunca bloqueada pelo FGR.</p>',
    'Aço carbono A106 Gr.B, válvulas atuadas pneumáticas', 'Sucção Ø 8″ · bypass Ø 6″ (hipótese)'));

  const lines = new THREE.Group();
  lines.add(tubePath([[-46.2, Y + 2.6, 1.05], [-44, Y + 3.4, -1.5], [-38, Y + 4.4, -6], [-24, Y + 5, -10]], .26, M.pipe, 32));
  add(lines, meta('fgr-lines', 'Linha de gás recuperado do FGR',
    'Gás recuperado e resfriado retorna ao sistema de gás combustível do navio.',
    '<p>Válvula de reciclo controla baixa vazão (turndown). Pilotos dos booms permanecem acesos 24h mesmo recuperando, prontos para o alívio.</p>',
    'Aço carbono',
    'Ø 6–8″ típico (hipótese)'));

  const flow = (pts, speed = 1) => registry.flowPaths.push({
    curve: new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', .06),
    system: 'flare', speed });
  // sucção: header real → tie-in → scrubber → compressor → separador
  flow([[-44, Y + 9.3, 17.9], [-50, Y + 10, 17], [-58, Y + 10, 12], [-60, Y + 9.5, 2],
        [-57.6, Y + 8.2, -3.8], [-57.6, Y + 6.6, -3.8], [-55.4, Y + 5.6, -3.7], [-53.2, Y + 4.4, -3.6], [-51.4, Y + 5.2, -.4]], 1);
  // gás recuperado: resfriador → gás combustível
  flow([[-46.2, Y + 2.6, 1.05], [-44, Y + 3.4, -1.5], [-38, Y + 4.4, -6], [-24, Y + 5, -10]], .9);
  // reciclo de turndown: descarga → sucção
  flow([[-46.2, Y + 3.4, 1.35], [-49.5, Y + 5.6, 1.35], [-54.5, Y + 5.6, 1.35], [-57.6, Y + 5.2, -1.6]], .55);
  // recirculação do líquido de serviço
  flow([[-51.4, Y + 1.75, .2], [-49.5, Y + 1, 1.4], [-55.9, Y + 1.15, 1.25], [-56.6, Y + 2.9, -.8], [-55.2, Y + 3.1, -3.2]], .7);
  return g;
}
