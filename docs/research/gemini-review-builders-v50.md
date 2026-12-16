# Revisão Gemini — builders v5.0.0 (performance)

Gemini 3.8 Flash retornou 503; revisão do Gemini 3.5 Flash-Lite via API.
Arbitragem do Muse:
- A (pipeBetween unitário): aceito. Ressalva de UV contestada — a UV V do
  CylinderGeometry já era 0..1 sobre o comprimento todo, independente de
  `len`; a geometria unitária produz exatamente a mesma UV de antes.
  drillLines atualizado para `scale.y = userData.len * fração`.
- B (parafusos InstancedMesh): aceito, com computeBoundingBox/Sphere.
  Parafuso nunca foi peça individual; picking resolve p/ a peça da flange.
- C (cache de geometrias): aceito. Regra registrada no código: geometria
  cacheada nunca sofre dispose() individual (grep: nenhum dispose no projeto).
- D (merge por material/grupo): contestado p/ agora — quebraria picking e
  raio-X por peça, que são contrato de UX do Rafael. Fica como opção futura
  só p/ estruturas sem peça própria.

---

Aqui está a revisão técnica focada em restrições reais de WebGL/Three.js em ambiente mobile (sem build, sem bundler).

---

### A. Escala não-uniforme `(r, len, r)` no cilindro unitário
* **Achados:** 
  1. **Normais:** Se $r_{x} \neq r_{y}$ ou $r_{x} \neq r_{z}$, a escala não-uniforme corrompe as normais da geometria. Como a proposta usa $r$ igual para X e Z (`scale.set(r, len, r)`), **o raio é isotrópico no plano horizontal**, logo iluminação e normais de curvas não sofrem distorção de shading. Contudo, o eixo Y (comprimento `len`) é esticado independentemente. Para o corpo do cilindro funciona, mas as **tampas (top/bottom caps)** ficam com normais apontando estritamente para $\pm Y$. Como `CylinderGeometry` unitária tem tampas normais corretas, o estiramento em Y não afeta as normais das tampas.
  2. **UVs:** A projeção UV padrão do `CylinderGeometry` mapeia V linearmente ao longo da altura. Com `scale.y = len`, as texturas procedurais (`paintMap`/`whiteMap`) vão esticar junto com o cano. Se os mapas usarem repetição (`repeat.set`), a escala global do mesh vai distorcer a proporção do padrão (ex: linhas amarelas ficarão mais largas/esticadas no eixo Y).
  3. **Raycast / Box3:** `BufferGeometry` unitária centrada em `(0,0,0)` de altura 1 vai de $Y = -0.5$ a $0.5$. O Raycaster do Three.js **leva em conta a matriz de transformação do Mesh** (incluindo `.scale`). O Raycast funcionará perfeitamente. O `Box3.setFromObject` também multiplica a bounding box local pela matriz de mundo, logo o cálculo de distância para descarte (>70m) continuará exato.
* **Veredito:** **ACEITO COM RESSALVA**. O código de animação do `drillLines` precisa garantir que `l.scale.y = newLen; l.scale.x = l.scale.z = r;` (ou usar `userData.len` corretamente). Cuidado com o tiling de texturas procedurais no eixo Y.

---

### B. `InstancedMesh` de parafusos
* **Achados:**
  1. **Picking (`userData.partId`):** O `Raycaster` nativo do Three.js retorna a instância atingida no objeto `intersection.instanceId`. Se o seu sistema de picking lê `mesh.userData.partId`, ele vai identificar a flange inteira, mas **não** o parafuso individual. Como os parafusos são detalhes estéticos da flange (13 a 7 por flange), o usuário geralmente quer clicar na flange/válvula, não no parafuso isolado. Se precisar de picking por parafuso, `InstancedMesh` quebra sem raycasting manual na matriz de cada instância.
  2. **Raio-X (troca de material):** `InstancedMesh` usa **um único material** para todas as instâncias. Se o modo raio-X substitui o material do *mesh*, funciona perfeitamente para todos os parafusos daquela flange de uma só vez (atribui `material` no `InstancedMesh`).
  3. **Sombras e Frustum Culling:** `InstancedMesh` exige o cálculo correto de bounding sphere/box (`computeBoundingBox/Sphere`). Se omitido, o frustum culling falha e o objeto some na tela em certos ângulos. Como os parafusos estão distribuídos em círculo ao redor da flange, o raio da bounding sphere do `InstancedMesh` deve cobrir o raio da flange + o tamanho do parafuso.
* **Veredito:** **ACEITO**. Reduz ~183 draw calls para 15. Garanta que o `userData.partId` está no `InstancedMesh` da flange e que `computeBoundingSphere()` seja chamado após posicionar as matrizes.

---

### C. Cache de geometria compartilhada
* **Achados:**
  1. **Dispose:** Se você deletar um mesh da cena, chamar `geometry.dispose()` vai quebrar os outros meshes que compartilham a mesma geometria via Cache Map. O ciclo precisa garantir que o cache gerencie referências (reference counting) ou que geometrias cacheadas **nunca** sofram `.dispose()` individualmente a menos que todo o navio seja descarregado.
  2. **Sombras e Frustum Culling:** Compartilhar geometria não afeta sombras, mas meshes diferentes com a mesma geometria terão bounding boxes locais idênticas (baseadas nas dimensões unitárias ou da primeira criação), o que pode causar falsos positivos/negativos no frustum culling se o Three.js recalcular mal as bounding boxes mundiais a partir das matrizes. Como rule of thumb, garanta que `mesh.matrixAutoUpdate = true` ou chame `mesh.updateMatrix()` se os objetos forem estáticos.
* **Veredito:** **ACEITO**. Essencial para mobile para evitar GC (Garbage Collection) pauses. Proiba `geometry.dispose()` em meshes folha, centralize o ciclo de vida da geometria no Map.

---

### D. O que eu faria diferente para reduzir draw calls (sem quebrar picking/raio-X)
* **Achados / Ação concreta:**
  1. **Merge por Material (Static Batching):** Para tubos e estruturas estáticas que *não* mudam de tamanho e *não* entram no raio-X individual (ou que compartilham o mesmo estado de raio-X), use `BufferGeometryUtils.mergeGeometries()` (disponível via examples/jsm). Reduza todas as vigas cinzentas estáticas em **1 único Mesh**.
  2. **Agrupamento para Raio-X:** O requisito diz *"modo raio-X troca material por mesh (userData.origMaterial)"*. Se você fundir tudo em ummesh só, perde o controle por peça. A melhor estratégia mobile para 3D sem build: **dividir o navio em 5 a 10 grandes grupos lógicos** (Ex: `Hull`, `Derrick`, `RiserSystem`, `Quarters`). Cada grupo é um único `Mesh` (geometria mesclada). O raio-X opera no nível de *grupo*, não de parafuso/cano individual.
* **Veredito:** **CONTESTO PARCIALMENTE**. Se a especificação do cliente exige picking e raio-X por *peça individual* (parafuso/cano isolado), o `InstancedMesh` (para repetições) e o cache de geometrias (para tamanhos variados) são o limite técnico saudável. Não faça merge total se a interatividade por peça for obrigatória.
