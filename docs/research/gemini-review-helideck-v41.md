# Revisão do diff v4.1.0 — Gemini 3.5 Flash (3.8 Flash deu timeout, Flash-Lite 503)

Revisão crítica do diff:

### 1. Z-Fighting nas travessas do "H" (Geometria Three.js)
* **Problema:** A barra horizontal do H (`box(2.2, .06, .42)`) está centrada em `x=110` com largura `2.2` (vai de `108.9` a `111.1`). As barras verticais estão exatamente em `x=108.9` e `x=111.1` na mesma altura (`heliY + .1`). As faces coincidem, gerando z-fighting intenso no WebGL.
* **Solução acionável:** Reduza a largura da barra horizontal para preencher apenas o vão interno entre as hastes verticais:
  ```js
  // largura = 111.1 - 108.9 - 0.42 = 1.78
  tdpc.add(box(1.78, .06, .42, heliGreen, 110, heliY + .1, 0));
  ```

### 2. Bounding Sphere ausente no `InstancedMesh` (Bug de Raycasting/Picking)
* **Problema:** `perim` e `tdpm` usam `InstancedMesh` e foram inseridos no grupo `tdpc` (registrado como pickable). O Three.js não calcula `boundingSphere` automaticamente para `InstancedMesh`, fazendo o Raycaster de seleção/hover e o sistema de Raio-X falharem ou lançarem erro ao testar intersecção.
* **Solução acionável:** Calcule os bounding spheres logo após instanciar as geometrias:
  ```js
  perim.geometry.computeBoundingSphere();
  tdpm.geometry.computeBoundingSphere();
  ```

### 3. Obstáculo de altura fora da norma CAP 437 (Erro Técnico Aeronáutico)
* **Problema:** A *status light* foi montada com cilindro + esfera atingindo `heliY + 1.05` m (topo a ~1,27 m acima do convés). O CAP 437 (Cap. 4) proíbe estritamente qualquer objeto rígido acima de **15 cm** (0.15 m) na área de toque/perímetro para evitar colisão com os rotores das aeronaves.
* **Solução acionável:** Reduza a altura da haste da luminária de emergência para ficar no máximo em `heliY + .15`:
  ```js
  tdpc.add(cyl(.09, .11, .10, M.steelDark, 100.5, heliY + .05, sz, 8));
  tdpc.add(sphere(.08, statusLens, 100.5, heliY + .12, sz));
  ```

### 4. Memory Leak no `registry.heliLampMats`
* **Problema:** `registry.heliLampMats.push(heliGreen, heliYellow)` adiciona referências no array global sem limpá-lo. Se `buildRealism` for chamado em um re-render ou troca de cena, materiais antigos continuarão no array mantendo instâncias na memória e multiplicando chamadas em `applyDayNight`.
* **Solução acionável:** Esvazie ou reinicie a lista no topo do builder ou registre por atribuição controlada:
  ```js
  registry.heliLampMats = [heliGreen, heliYellow]; // ou limpe antes de dar push
  ```
