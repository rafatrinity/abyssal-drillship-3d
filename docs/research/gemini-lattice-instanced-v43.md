# Gemini 3.8 Flash — lattice() em InstancedMesh (v4.3, 2026-12-16)

Hydrogen retornou 503; fallback 3.8 Flash codificou. Prompt: prompt-lattice-instanced-v43.txt

### 1. Código completo da nova `lattice()`

```javascript
// Geometria unitária compartilhada no escopo do módulo para evitar alocações repetidas.
// Altura = 1 (ao longo de Y, centrada em 0), raio = 1, 8 segmentos radiais.
const _unitCylinderGeo = new THREE.CylinderGeometry(1, 1, 1, 8);

// Variáveis temporárias para evitar GC durante o cálculo das matrizes
const _pos = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _scale = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _mat4 = new THREE.Matrix4();
const _yAxis = new THREE.Vector3(0, 1, 0);

export function lattice(a, b, w0, w1, mat = M.steel, bays = 8) {
  const g = new THREE.Group();
  const va = V(a), vb = V(b);
  const axis = vb.clone().sub(va).normalize();
  const up = Math.abs(axis.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const side = new THREE.Vector3().crossVectors(axis, up).normalize();
  const upv = new THREE.Vector3().crossVectors(side, axis).normalize();

  const corner = (t, sx, sy) => {
    const w = (w0 + (w1 - w0) * t) / 2;
    return va.clone().lerp(vb, t).addScaledVector(side, sx * w).addScaledVector(upv, sy * w);
  };

  const signs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

  // Contagem exata de instâncias para 1 único InstancedMesh
  const totalCount = 4 + (bays + 1) * 4 + bays * 4;
  const im = new THREE.InstancedMesh(_unitCylinderGeo, mat, totalCount);
  im.castShadow = true;
  im.receiveShadow = true;

  let idx = 0;

  // Helper local para orientar e escalar o cilindro unitário de p1 a p2
  const setBar = (p1, p2, radius) => {
    _pos.copy(p1).add(p2).multiplyScalar(0.5);
    _dir.subVectors(p2, p1);
    const len = _dir.length();

    if (len > 1e-6) {
      _dir.multiplyScalar(1 / len);
      _quat.setFromUnitVectors(_yAxis, _dir);
    } else {
      _quat.identity();
    }

    _scale.set(radius, len, radius);
    _mat4.compose(_pos, _quat, _scale);
    im.setMatrixAt(idx++, _mat4);
  };

  // 1. Postes verticais principais (r = 0.14)
  for (const [sx, sy] of signs) {
    setBar(corner(0, sx, sy), corner(1, sx, sy), 0.14);
  }

  // 2. Travessas horizontais (r = 0.07) e diagonais (r = 0.055)
  for (let i = 0; i <= bays; i++) {
    const t = i / bays;
    for (let k = 0; k < 4; k++) {
      const [sx, sy] = signs[k], [tx, ty] = signs[(k + 1) % 4];
      setBar(corner(t, sx, sy), corner(t, tx, ty), 0.07);

      if (i < bays) {
        const t2 = (i + 1) / bays;
        setBar(corner(t, sx, sy), corner(t2, tx, ty), 0.055);
      }
    }
  }

  im.instanceMatrix.needsUpdate = true;

  // Atualiza as caixas envolventes nativas do InstancedMesh para Raycasting e Culling
  im.computeBoundingBox();
  im.computeBoundingSphere();

  g.add(im);
  return g;
}
```

---

### 2. Respostas às perguntas e riscos/pontos de atenção

#### 1. Agrupar em 3 InstancedMesh vs. 1 único InstancedMesh com escala radial
* **Decisão adotada**: **1 único `InstancedMesh`**.
* **Prós**: 
  - Redução máxima de draw calls: 1 draw call por treliça em vez de 3.
  - Simplifica a hierarquia do `Group`, a iteração no modo raio-X (apenas 1 filho a percorrer) e a memória de buffers WebGL.
* **Contras e Normais**: 
  - Cilindros sofrem escala não-uniforme $(r, L, r)$ com $L \gg r$. No Three.js (r160+), os shaders padrão (`MeshStandardMaterial`, etc.) usam a matriz transposta inversa normal (`inverseTransformDirection`) para retransformar o vetor normal. Portanto, a iluminação e as normais **permanecem corretas** sem artefatos de sombreamento.
  - Segmentos: adotar 8 segmentos para todos os membros adiciona poucos vértices nas travessas finas (que antes usavam 6), mas o ganho pela eliminação de 2 draw calls adicionais supera largamente esse custo irrelevante de polígonos.

#### 2. `frustumCulled = false` vs `computeBoundingSphere` no r160+
* **Comportamento no r160+**: `InstancedMesh.prototype.computeBoundingSphere()` e `computeBoundingBox()` **existem oficialmente** a partir do r131+. 
* **Abordagem correta**: Chamar explicitamente `im.computeBoundingBox()` e `im.computeBoundingSphere()`. Isso itera sobre a `instanceMatrix`, calcula a AABB e a esfera envolvente global de todas as instâncias somadas.
* O uso de `frustumCulled = false` era necessário em versões antigas que olhavam apenas a geometria unitária (raio 1 centrado na origem). Com `computeBoundingSphere()` chamado após o preenchimento da matriz, o frustum culling funciona corretamente sem risco de desaparecimento precoce da torre na tela e sem desperdiçar processamento de GPU desenhando treliças fora do campo de visão.

#### 3. Raycast em InstancedMesh com escala não-uniforme
* **Funcionamento**: `InstancedMesh.prototype.raycast` funciona invertendo a matriz da instância para testar o raio no espaço local da geometria unitária (`ray.applyMatrix4(inverseMatrix)`).
* **Custos/Pegadinhas**:
  - Matrizes com escala não-uniforme têm o raio transformado corretamente em direção e origem. A distância retornada (`intersection.distance`) é recalculada para as coordenadas de mundo.
  - O objeto retornado no array de interseção é o próprio `InstancedMesh`, trazendo a propriedade `intersection.instanceId`. Como o sistema de seleção do projeto usa o mesh pai para troca de materiais (`userData.origMaterial`), isso mantém total compatibilidade (o clique no membro retorna o `im`, que aponta para o grupo da peça).

#### 4. `Box3.setFromObject` enxerga instâncias?
* **Sim, mas com condição estrita**: Em Three.js r160+, `Box3.setFromObject(mesh)` verifica se o objeto é `InstancedMesh`. Ele utiliza `im.boundingBox`. Se `im.boundingBox === null`, o Three.js invoca `im.computeBoundingBox()` internamente.
* **Garantia**: Chamar explicitamente `im.computeBoundingBox()` logo após definir `im.instanceMatrix.needsUpdate = true` garante que `Box3.setFromObject` e o foco de câmera obtenham a bounding box real acumulada imediatamente, sem leituras sujas da geometria base $[-1, 1]$.
* *Atenção ao limiar de 70 m*: Postes verticais contínuos de treliças muito longas não afetam o cálculo se a treliça inteira for $< 70\text{ m}$. Mas se uma treliça for a torre inteira e medir mais de 70 m, o filtro do foco de câmera a descartará (mesmo comportamento anterior, onde os postes de $t=0$ a $t=1$ já mediam a extensão inteira).

#### 5. Estimativa de draw calls (antes vs. depois para `bays = 10`)
* **Fórmula de meshes atual**:
  - Postes principais: $4$
  - Travessas horizontais: $(10 + 1) \times 4 = 44$
  - Diagonais: $10 \times 4 = 40$
  - **Total por lattice**: $4 + 44 + 40 = \mathbf{88\text{ meshes/draw calls}}$.
* **Depois**:
  - **1 único `InstancedMesh`** contendo 88 instâncias = $\mathbf{1\text{ draw call}}$.
* **Impacto no projeto completo (~13 lattices)**:
  - Antes: $\sim 900$ a $1.100$ draw calls só na estrutura metálica.
  - Depois: exatamente $\mathbf{13\text{ draw calls}}$, uma redução de **$>98\%$** nas chamadas de desenho de treliças.
