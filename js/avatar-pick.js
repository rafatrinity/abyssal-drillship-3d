// Seleção do hit de inspeção a pé (issue #33).
//
// O alcance de inspeção é medido a partir do AVATAR, não da câmera:
// em 3ª pessoa a câmera fica 4,2 m atrás, então um raycaster.far de
// 10 m a partir dela só alcançava ~5,8 m à frente do avatar — a
// plataforma/equipamentos mirados no spawn (12+ m da câmera, 8 m do
// avatar) não geravam label nem abriam ficha no teste geral v5.7.1.

export function pickHitPartId(hit) {
  const data = hit?.object?.userData || {};
  return data.partId ||
    data.instancePartIds?.[hit.instanceId] ||
    data.batchPartIds?.[hit.batchId] ||
    null;
}

// Distância que o raio precisa percorrer a partir da câmera para
// cobrir maxDistance a partir do avatar.
export function pickRayFar(maxDistance, cameraToAvatarDistance = 0) {
  return maxDistance + Math.max(0, cameraToAvatarDistance) + 0.5;
}

// Primeiro hit válido dentro do alcance: hits sem partId/meta (lotes
// estáticos, geometria de contexto) não bloqueiam a peça atrás deles.
export function selectPickHit(hits, { maxDistance = 10, origin = null, metaFor } = {}) {
  for (const hit of hits || []) {
    const range = origin && hit.point
      ? Math.hypot(hit.point.x - origin.x, hit.point.y - origin.y, hit.point.z - origin.z)
      : hit.distance;
    if (!(range <= maxDistance)) continue;
    const partId = pickHitPartId(hit);
    const meta = partId && metaFor ? metaFor(partId) : null;
    if (partId && meta) return { partId, name: meta.name, distance: range };
  }
  return null;
}
