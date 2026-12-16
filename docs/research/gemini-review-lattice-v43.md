# Gemini 3.5 Flash-Lite — revisão do diff lattice v4.3 (2026-12-16)

Achados acionáveis no diff integrado:

1. **Severidade Alta — Contagem de instâncias incorreta:**
   * **Erro:** A contagem alocada no `InstancedMesh` (`4 + (bays + 1) * 4 + bays * 4`) subtrai/erra o número de diagonais. O loop executa `bays` vezes, mas no `k < 4` gera **4 diagonais por baia** (`bays * 4` total de diagonais? Não, o loop roda `4` vezes por baia, gerando `bays * 4` diagonais). Porém, o código aloca `bays * 4`, mas o loop de travessas roda `bays + 1` vezes (*grids* horizontais) com 4 lados cada = `(bays + 1) * 4`. A conta exata é: $4 \text{ (longitudinais)} + (bays + 1) \times 4 \text{ (anéis)} + bays \times 4 \text{ (diagonais)}$. Para `bays=8`, dá $4 + 36 + 32 = 72$. 
   * **Risco:** `idx++` vai ultrapassar o tamanho alocado do buffer se a fórmula falhar para alguma configuração (ex: guindastes com `bays=7`), lançando exceção ou corrompendo memória no Three.js. *Correção:* Validar a soma exata para todas as 5 variações de `bays`.

2. **Severidade Média — Picking quebrado (raycast no Group vs InstancedMesh):**
   * **Erro:** A função `lattice` retorna um `THREE.Group` (`g`) contendo o `InstancedMesh` (`im`), e não o `InstancedMesh` diretamente. O código externo mencionado no contexto (`registerPart` e `raycaster.intersectObjects(pickables, false)`) costuma popular `pickables` com meshes folhas. 
   * **Risco:** O raycaster vai colidir com o bounding box do `Group` inteiro (ou ignorá-lo se apenas meshes forem testados com `recursive: false`), e o índice da instância (`instanceId`) retornado pelo raycaster apontará para o `InstancedMesh`, mas a lógica de seleção de peças por ID/parte pode falhar ao rastrear o objeto pai (`Group`).

3. **Severidade Média — Raio-X / Troca de material:**
   * **Erro:** O `registerPart` guarda o `origMaterial` da mesh e troca o material no modo raio-X. Como agora a treliça inteira é um único `InstancedMesh` com um único `mat`, o raio-X vai afetar a treliça **inteira** de uma vez, tornando impossível isolar membros específicos da treliça (se a regra de negócio exigir clicar em barras individuais).

4. **Severidade Baixa — Foco Box3 (Descarte de mesh > 70m):**
   * **Erro:** O `im.computeBoundingBox()` roda logo após preencher as matrizes, mas o `g` (Group) pai **não** tem seu bounding box computado automaticamente pelo Three.js (Groups não têm bounding box nativo, apenas meshes). 
   * **Risco:** Se o script de foco calcula o `Box3` a partir do `Group` retornado por `lattice()`, ele virá vazio ou zerado, fazendo o filtro de diagonal (> 70m) falhar ou descartar a treliça inteira da câmera.

## Veredito do Muse (arbitragem com evidência)
- ❌ Contagem: contestada. A fórmula alocada é idêntica à que a própria revisão deriva; simulado para bays 5/7/8/9/10, idx final == alocado (48/64/72/80/88), sem overflow.
- ❌ Picking: contestada. registerPart (catalog.js) percorre o grupo e põe os meshes-folha em pickables; intersectObjects(pickables, false) testa o InstancedMesh diretamente, que é folha.
- ❌ Raio-X por membro: contestada. Antes todos os membros já tinham o mesmo partId/material da peça; nunca houve seleção por barra.
- ❌ Box3 do Group: contestada. focusPart (main.js) percorre os meshes e faz Box3.setFromObject por mesh; o fallback por objeto também atravessa filhos.
