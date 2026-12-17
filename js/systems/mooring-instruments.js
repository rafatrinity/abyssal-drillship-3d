import * as THREE from 'three';
import { M, box, cyl, sphere, pipeBetween, tubePath, label } from '../builders.js?v=5.10.1';
import { registerPart, registry } from '../catalog.js?v=5.10.1';
import { DECK_Y } from '../ship.js?v=5.10.1';

// ANCORAGEM AUXILIAR + INSTRUMENTAÇÃO DO WELL TEST
const Y = DECK_Y;
export function buildMooringInstruments(scene) {
  const g = new THREE.Group(); scene.add(g);
  const add = (o, m) => { g.add(o); if (m) registerPart(o, m); return o; };

  const mooring = new THREE.Group();
  const fairleads = [[102, 15], [102, -15], [-102, 15], [-102, -15], [60, 20], [60, -20], [-60, 20], [-60, -20]];
  fairleads.forEach(([x, z], i) => {
    mooring.add(cyl(1.5, 1.7, 2.6, M.steelDark, x * .94, Y + 1.3, z * .92, 14));     // guincho
    const drum = cyl(1.05, 1.05, 2.2, M.yellow, x * .94, Y + 3.1, z * .92, 14);
    drum.rotation.x = Math.PI / 2; mooring.add(drum);
    const ax = x * 2.15, az = z * 4.6;
    mooring.add(tubePath([[x, Y + 1, z], [x * 1.45, -40, z * 2.5], [x * 1.85, -130, z * 3.9], [ax, -174, az]], .16, M.steelDark, 40));
    const anchor = box(6.5, 2.2, 4.4, M.steelDark, ax, -173.6, az);                  // âncora de arrasto
    anchor.rotation.y = Math.atan2(az, ax); mooring.add(anchor);
    mooring.add(box(1, 4.4, 4.8, M.yellow, ax - Math.sign(x) * 3.4, -172.4, az));
  });
  registry.mooringGroup = mooring;
  add(mooring, {
    id: 'mooring-system', system: 'mooring', name: 'Ancoragem auxiliar (8 linhas)',
    brief: 'Sistema auxiliar/opcional: drillship DP3 ultraprofundo NÃO ancora — linhas só aparecem no raio-X ao ativar o sistema.',
    detail: '<p>Em ultraprofundo o navio trabalha em DP3 sem âncoras; o sistema de amarração serve para locações rasas, espera e contingência. Linhas em catenária até âncoras de alta eficiência no fundo.</p>',
    material: 'Cabo de aço / amarra, âncoras de arrasto de alta holding',
    dimensions: '8 linhas · âncoras ~15–20 t típico',
    standard: 'API RP 2SK · IMO MODU Code',
  });
  g.add(label('Ancoragem', [96, Y + 8, 15], '#ffd60a', .9));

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
