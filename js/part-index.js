// Lógica pura de índice, busca e planejamento de foco de peças (sem DOM/THREE).
// Extraída de js/main.js para cobertura automatizada (issue #100).

export const normText = (s) =>
  (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function buildPartIndex(entries, systems) {
  const partIndex = [...entries].map(({ meta }) => ({
    meta,
    name: normText(meta.name),
    sys: normText(systems?.[meta.system]?.name),
    std: normText(meta.standard),
    brief: normText(meta.brief),
  })).sort((a, b) => a.meta.name.localeCompare(b.meta.name, 'pt-BR'));

  const partsBySystem = {};
  for (const { meta } of partIndex) (partsBySystem[meta.system] ||= []).push(meta);

  return { partIndex, partsBySystem };
}

export function searchParts(partIndex, q) {
  if (!q) return [];
  const tiers = [[], [], [], []];
  for (const p of partIndex) {
    if (p.name.startsWith(q)) tiers[0].push(p.meta);
    else if (p.name.includes(q)) tiers[1].push(p.meta);
    else if (q.length >= 2 && (p.sys.includes(q) || p.std.includes(q))) tiers[2].push(p.meta);
    else if (q.length >= 3 && p.brief.includes(q)) tiers[3].push(p.meta);
  }
  return tiers.flat();
}

function boxDiag(b) {
  const dx = b.max[0] - b.min[0];
  const dy = b.max[1] - b.min[1];
  const dz = b.max[2] - b.min[2];
  return Math.hypot(dx, dy, dz);
}

function boxCenter(b) {
  return [
    (b.min[0] + b.max[0]) * 0.5,
    (b.min[1] + b.max[1]) * 0.5,
    (b.min[2] + b.max[2]) * 0.5,
  ];
}

function unionBoxes(boxes) {
  const min = [boxes[0].min[0], boxes[0].min[1], boxes[0].min[2]];
  const max = [boxes[0].max[0], boxes[0].max[1], boxes[0].max[2]];
  for (let i = 1; i < boxes.length; i++) {
    const b = boxes[i];
    if (b.min[0] < min[0]) min[0] = b.min[0];
    if (b.min[1] < min[1]) min[1] = b.min[1];
    if (b.min[2] < min[2]) min[2] = b.min[2];
    if (b.max[0] > max[0]) max[0] = b.max[0];
    if (b.max[1] > max[1]) max[1] = b.max[1];
    if (b.max[2] > max[2]) max[2] = b.max[2];
  }
  return { min, max };
}

function flightDirection(cameraPosition, controlsTarget) {
  let dx = cameraPosition[0] - controlsTarget[0];
  let dy = cameraPosition[1] - controlsTarget[1];
  let dz = cameraPosition[2] - controlsTarget[2];
  if (dx * dx + dy * dy + dz * dz < 1) {
    dx = 1; dy = 0.5; dz = 1;
  }
  let len = Math.hypot(dx, dy, dz);
  dx /= len; dy /= len; dz /= len;
  dy = Math.max(dy, 0.22); // piso de elevação (não mergulha)
  len = Math.hypot(dx, dy, dz);
  return [dx / len, dy / len, dz / len];
}

export function planFocusFlight({
  boxes = [],
  focusAnchor = null,
  cameraPosition = [0, 0, 0],
  controlsTarget = [0, 0, 0],
  systemView = null,
} = {}) {
  if (boxes && boxes.length) {
    const union = unionBoxes(boxes);
    let box = union;
    const largest = boxes.reduce((a, b) => (boxDiag(b) > boxDiag(a) ? b : a));
    const largestDiag = boxDiag(largest);
    if (boxDiag(union) > 2.2 * largestDiag && largestDiag > 4) box = largest; // espalhados
    const center = boxCenter(box);
    const diag = boxDiag(box);
    if (diag > 180) {
      // Gigante: vista curada do sistema; sem vista, só marcador (sem voo),
      // como no comportamento original de focusPart.
      if (!systemView) return { kind: 'marker-only', center };
      return {
        kind: 'system-view',
        camera: systemView[0],
        target: systemView[1],
        center,
      };
    }
    const dir = flightDirection(cameraPosition, controlsTarget);
    const dist = Math.min(240, Math.max(14, 1.9 * diag));
    return {
      kind: 'box',
      center,
      camera: [
        center[0] + dir[0] * dist,
        center[1] + dir[1] * dist,
        center[2] + dir[2] * dist,
      ],
      dist,
    };
  }
  if (focusAnchor) {
    const center = [focusAnchor[0], focusAnchor[1], focusAnchor[2]];
    const dir = flightDirection(cameraPosition, controlsTarget);
    const dist = 26;
    return {
      kind: 'anchor',
      center,
      camera: [
        center[0] + dir[0] * dist,
        center[1] + dir[1] * dist,
        center[2] + dir[2] * dist,
      ],
      dist,
    };
  }
  return null;
}
