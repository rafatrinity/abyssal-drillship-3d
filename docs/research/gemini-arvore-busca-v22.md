### Veredito por item da proposta

1. **Campo de busca no topo do painel — Contesto parcialmente.**
   - **Aceito:** normalização NFD (accent-insensitive), contador `"N peças"`, `Esc` limpa, estado vazio explícito e resultados clicáveis com nome + indicador colorido do sistema.
   - **Contesto:** buscar sem ranking em 5 campos (`name+id+brief+material+standard`) gera ruído alto (~70 peças compartilham palavras como `"aço"`, `"sistema"`, `"pressão"`), e `Enter` selecionar o primeiro resultado sem ranking por relevância leva a seleções erradas. Falta também botão `"×"` explícito (mobile não tem `Esc`).

2. **Árvore + voo por `Box3` (`clamp(2.2 * diagonal, 35, 280)`) — Contesto parcialmente.**
   - **Aceito:** botão `▸` separado na `.system-row`, ordenação `localeCompare('pt-BR')`, ativar o sistema em `app.activeSystems`, entrar em raio-X e abrir `#info-panel` via `selectPart(id)`.
   - **Contesto:** `Box3` unido de todos os `objects` falha em peças gigantes ou com múltiplos objetos simétricos/espalhados (centro cai no vazio), `min = 35` deixa peças pequenas minúsculas (uma peça de `diagonal = 3` resulta em `2.2 * 3 = 6.6 → 35`, ocupando <10% da altura da tela a FOV ~50°), e preservar 100% a direção atual da câmera pode terminar em ângulo raso ou olhando através do fundo do mar.

3. **Marcador visual temporário (sprite anel aditivo, ~4s, fade) — Aceito com ressalvas.**
   - **Motivo:** em raio-X tudo fica semitransparente e peças pequenas se perdem. Porém: (a) 4s fixos acumulam poluição se o usuário clicar em 3 peças seguidas — precisa cancelar/substituir o anterior imediatamente; (b) precisa de `depthTest: false` + `renderOrder` alto para não ser ocultado pelo casco; (c) tamanho fixo no mundo some a `dist = 280` e cobre a peça a `dist = 35` — escale pela distância até a câmera.

4. **Sem novas dependências, sem tocar nos builders, gerado do `registry` em runtime — Aceito.**
   - **Motivo:** para ~70 peças em `registry.parts`, montar DOM e índice de busca uma única vez após os builders é imediato (<1ms), sem acoplamento e sem risco de lista desatualizada.

---

### Respostas às perguntas obrigatórias

#### A. Riscos do `Box3` (peças gigantes, ocultas e espalhadas) e mitigação simples

1. **Peças espalhadas (propulsores DP bombordo/boreste, botes salva-vidas, linhas de ancoragem):**
   - A união dos `Box3` de `objects` simétricos coloca o centro geométrico **no meio do casco ou na água vazia**, entre os objetos, e infla a `diagonal`.
   - **Mitigação (~15 linhas):** calcule o `Box3` de cada `obj` em `part.objects` separadamente. Se `unionDiag > 2.2 * maxSingleDiag`, descarte o `Box3` unido e foque no `obj` individual de maior volume/diagonal (ou no mais próximo da posição atual da câmera).

2. **Peças gigantes (casco, fundo do mar, malha completa de ancoragem):**
   - `2.2 * diagonal` satura em `280`, mas o centro pode ficar longe de qualquer ponto de interesse ou deixar a câmera dentro de uma geometria aberta. Além disso, `min = 35` afasta demais peças de 2–5m.
   - **Mitigação:** ajuste o clamp para `clamp(1.9 * diagonal, 12, 240)` (ou `10` se `camera.near` permitir) e, se `diagonal > 180`, em vez de calcular voo arbitrário por `Box3`, use a vista fixa curada daquele sistema já existente no `main.js` — você ganha enquadramento garantido sem lógica complexa.

3. **Peças ocultas / `InstancedMesh`:**
   - `Box3.setFromObject(obj)` atravessa objetos mesmo com `visible = false`, mas depende de matrizes atualizadas (e em `InstancedMesh` exige atenção ao bounding box).
   - **Mitigação:** ative o sistema em `app.activeSystems` + modo raio-X **antes** de calcular o `Box3` e chame `obj.updateWorldMatrix(true, true)`.

4. **Direção preservada da câmera:**
   - Se o usuário orbitou perto do plano da água (`dir.y <= 0`), manter a direção exata joga o destino abaixo da linha d'água/fundo do mar.
   - **Mitigação:** preserve o azimute (`x, z`) do vetor `(cam.position - target)`, mas imponha piso de elevação: `dir.y = Math.max(dir.y, 0.22)` antes de normalizar.

---

#### B. Ruído na busca (`brief`/`material`/`standard`) e ranking

**Sim, `material` e `brief` sem filtro/ranking geram ruído severo em 70 peças:**
- **`material`**: dezenas de peças compartilham `"Aço"`, `"Aço carbono"`, `"Aço inox"`, `"API"`. Buscar `"aço"` retorna 30+ resultados sem utilidade. **Remover da busca livre.**
- **`id`**: slugs técnicos geram matches acidentais com 2 letras (`"dp"`, `"01"`). **Remover** (ou deixar só match exato de ID).
- **`brief`**: útil para sinônimos operacionais (`"preventor"`, `"lama"`), mas cheio de stopwords (`"sistema"`, `"alta"`, `"pressão"`, `"controle"`). Só indexar para `query.length >= 3`.
- **`standard`**: valioso para público técnico (`"API 16A"`, `"ABS"`, `"IMO"`, `"DNV"`). Manter para `query.length >= 2`.
- **`SYSTEMS[part.system].name`**: adicionar ao índice — se o usuário digitar `"ancoragem"` ou `"perfuração"`, encontra as peças daquele sistema.

**Ranking obrigatório (em 4 tiers, desempate alfabético `pt-BR`):**
1. `name` começa com o termo (`startsWith`).
2. `name` contém o termo (`includes`).
3. `SYSTEMS[system].name` ou `standard` contém o termo.
4. `brief` contém o termo (apenas quando `query.length >= 3`).

Sem esse ranking, `Enter` selecionará a primeira peça da ordem de registro que tenha a palavra perdida no `brief`.

---

#### C. Mobile (`196px` de largura e `38–44vh` de altura): cabe? O que cortar/priorizar?

**Não cabe na forma proposta sem cortes.** Fazendo a conta:
- **Altura (`38–44vh` = ~253–370px em telas de 667–844px):** cabeçalho (~40px) + campo de busca e contador (~44px) consomem ~84px, deixando **170–285px úteis**. Sete `.system-row` com ~42px cada somam **294px** — já estoura `38vh` **antes de expandir um único ramo da árvore**. Quando o teclado virtual abre, `vh` não encolhe em vários browsers (empurrando o painel para fora) ou reduz o espaço visível para ~150px.
- **Largura (`196px` = ~172px internos):** `[▸]` (34px) + `[dot]` (10px) + gaps (10px) sobram **~118px** para texto (~14–16 caracteres a 13px). Nomes como `"Posicionamento Dinâmico"` quebram em 2–3 linhas, multiplicando a altura, e dois botões adjacentes em 196px aumentam erro de toque.

**O que cortar/priorizar no mobile:**
1. **Troca exclusiva Busca ↔ Árvore:** quando o input tiver texto (ou foco), oculte a árvore inteira e use 100% da área rolável para os resultados da busca. Limpar restaura a árvore.
2. **Acordeão único:** abrir um sistema recolhe automaticamente o anterior (máximo 1 ramo expandido por vez em `38–44vh`).
3. **Cortar `sub` e `status` das linhas em largura estreita:** manter 1 linha com `white-space: nowrap; text-overflow: ellipsis`.
4. **Alvo de toque e conflito com `#info-panel`:** garantir altura mínima de `40px` por linha e largura mínima de `36px` para o botão `▸`. Ao clicar numa peça no mobile, **recolher `#systems-panel`** automaticamente para que ele não cubra o modelo 3D nem dispute o rodapé com `#info-panel`.
5. **Usar `dvh` (`38–44dvh`)** em vez de `vh` para responder ao teclado virtual.

---

#### D. Acessibilidade e teclado mínimos (sem combobox completo)

Mantenha semântica nativa de **Disclosure + Botões**, que entrega ~90% do valor com mínimo de código:
1. **Nunca aninhar botões:** `.system-row` deve ser um container flex com dois irmãos `<button type="button">`: o botão do sistema (que alterna `app.activeSystems` + `aria-pressed`) e o botão `▸` (com `aria-expanded="false|true"`, `aria-controls="tree-{sys}"` e `aria-label="Listar peças de {nome}"`).
2. **Subárvore:** `<ul id="tree-{sys}" hidden>` contendo `<button type="button">` por peça. O atributo `hidden` remove da ordem de `Tab` automaticamente.
3. **Busca:** `<input type="search" aria-label="Buscar peças">` + botão `"×"` (`aria-label="Limpar busca"`, visível quando não vazio) + contador com `aria-live="polite"`.
4. **Teclado enxuto:**
   - `Enter` no input: seleciona o 1º resultado (se existir).
   - `Esc` no input: se tiver texto, limpa e mantém foco; se vazio, faz `input.blur()` para devolver teclado à cena.
   - **Opcional (6 linhas):** `ArrowDown` no input move foco para o 1º resultado; `ArrowDown`/`ArrowUp` navegam entre resultados. É mais simples e seguro que `aria-activedescendant`.
5. **Proteger atalhos globais:** no listener global de teclado de `main.js` (se houver), adicionar `if (e.target.closest('input, textarea')) return;` para digitar na busca não disparar atalhos 3D.

---

#### E. O que eu faria diferente de forma concreta

1. **Pré-computar um índice imutável + reutilizar 1 único marcador 3D:**
   - Logo após os builders terminarem, gerar uma única vez a tabela normalizada (`searchName`, `searchSys`, `searchStd`, `searchBrief`) e ordená-la por `localeCompare('pt-BR')`. O filtro no `input` vira um `for` simples sem chamar `.normalize('NFD')` em 70 × 5 strings a cada tecla.
   - Para o anel temporário, instanciar **1 único `Sprite` reutilizável** (com `CanvasTexture` gerada uma vez), ligando/desligando `visible` e atualizando `scale` proporcional à distância até a câmera no loop de animação, em vez de criar/descartar objetos e texturas a cada clique.

2. **Não desligar outros sistemas ativos ao escolher uma peça na árvore/busca:**
   - Se o usuário ativou `drilling` e busca uma peça de `mud` para comparar conexões, faça `app.activeSystems.add(part.system)` (ativando raio-X), em vez de resetar o `Set` só para aquele sistema.

3. **Destaque real da peça além do anel no centro:**
   - Em raio-X, um anel no centro de uma tubulação ou válvula não mostra *qual* subconjunto pertence à peça. Se `selectPart(id)` ainda não destaca os `objects` da peça selecionada, aplicar um realce temporário (ou persistente enquanto `#info-panel` estiver aberto) nos materiais de `registry.parts.get(id).objects` resolve o problema de localização muito melhor do que depender só de 4s de sprite.