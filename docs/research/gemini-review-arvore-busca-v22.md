### Bugs reais e regressões

- **[Médio] Estado `.selected` dessincronizado entre árvore, busca e clique 3D (`js/main.js`)**
  - `selectPart(id)` não atualiza a classe `.part-row.selected` no DOM. Ao clicar numa peça diretamente no 3D, a árvore expandida e os resultados da busca mantêm a marcação antiga.
  - Em `focusPart(id)`, `refreshSystemPanel()` atualiza apenas a árvore, mas `#search-results` nunca é atualizado (nem ao clicar em outro resultado, nem ao fechar em `#info-close` via `applyMode()`).
  - **Correção:** atribuir `b.dataset.partId = meta.id` em `partRowButton` e atualizar as classes `.selected` em `#systems-list` e `#search-results` dentro de `selectPart(id)` e do handler de `#info-close` (em vez de depender de reconstruir o painel).

- **[Médio] `<p class="hint">` fica visível durante a busca (`index.html`, `js/main.js`)**
  - `renderSearch()` oculta `#systems-list`, mas não oculta o `<p class="hint">` logo abaixo de `#search-results`. Quando há busca ativa, o texto de ajuda da árvore ("Use ▸ para listar as peças...") fica solto entre os resultados e o rodapé, consumindo espaço vertical.
  - **Correção:** identificar o elemento (ex.: `id="systems-hint"`) e alternar `.hidden` nele junto com `#systems-list` em `renderSearch()`.

- **[Baixo] Botão de limpar duplicado no campo de busca (`index.html`, `css/style.css`)**
  - `<input id="part-search" type="search">` renderiza o `×` nativo em Chrome/Edge/Safari ao lado de `#part-search-clear`.
  - **Correção:** adicionar `#part-search::-webkit-search-cancel-button{-webkit-appearance:none;appearance:none}` no CSS ou usar `type="text"`.

- **[Baixo] Peça selecionada permanece acesa após desligar seu sistema no Raio-X (`js/main.js`)**
  - Em `applyHighlight()`, `mesh.userData.partId === app.selectedPart` tem precedência sobre `app.activeSystems.has(sys)`. Se o usuário desligar o sistema da peça selecionada, ela continua brilhando isolada com `fluorHiMats[sys]` (exceto `mooring`, cujo grupo inteiro é ocultado).
  - **Correção:** aplicar `fluorHiMats[sys]` apenas quando `app.activeSystems.has(sys)` for verdadeiro, ou limpar `app.selectedPart` ao desativar o sistema correspondente.

---

### Referências / TDZ

- Sem achados (considerando o contexto informado e a premissa de que `registry.parts` já está populado antes de `partIndex` e `applyMode()` não é chamado antes de `const systemsList`).

---

### Mobile

- **[Alto] `max-height` em `dvh` colapsa o painel com o teclado virtual aberto (`css/style.css`)**
  - Em `@media (max-width:820px)` e `(max-width:560px)`, `#systems-panel` limita a altura a `44dvh` / `38dvh`. Ao focar `#part-search` no celular, o teclado virtual reduz `100dvh` pela metade, comprimindo `38dvh` para ~140–170px no painel inteiro (cabeçalho + busca + resultados + rodapé), impedindo a leitura dos resultados.
  - **Correção:** usar `svh`/`lvh` ou expandir o `max-height` do painel quando `#part-search` estiver focado / `#search-results` visível (ex.: `#systems-panel:has(#part-search:focus, #search-results:not(.hidden))`).

- **[Médio] `.part-sys{display:none}` remove a identificação textual do sistema na busca (`css/style.css`)**
  - No mobile (`<= 820px`), os resultados da busca exibem apenas o ponto colorido (`.dot`) e o nome da peça, dificultando distinguir peças de nome parecido entre sistemas diferentes e criando dependência exclusiva de cor.
  - **Correção:** manter `.part-sys` visível dentro de `#search-results` no mobile (ex.: ajustando `.part-row` para `flex-wrap:wrap` ou exibindo `.part-sys` em tamanho compacto).

- **[Baixo] Alvos de toque abaixo de 40px no mobile (`css/style.css`)**
  - `.sys-expand` e `#part-search-clear` mantêm `width: 36px` abaixo de `820px`, enquanto `.part-row` foi elevado para `min-height: 40px`.
  - **Correção:** ampliar `.sys-expand` e `#part-search-clear` para pelo menos `42px`–`44px` dentro de `@media (max-width:820px)`.

---

### Acessibilidade

- **[Alto] Perda de foco no teclado ao expandir/recolher ou ativar sistemas (`js/main.js`)**
  - `expand.onclick` e `main.onclick` (via `applyMode()`) chamam `refreshSystemPanel()`, que faz `systemsList.innerHTML = ''` e recria todos os botões. O botão focado é removido do DOM e o foco cai para `<body>`, quebrando a navegação por teclado na árvore.
  - **Correção:** restaurar o foco no botão equivalente após `refreshSystemPanel()` (guardando `data-sys` + papel `.sys-main`/`.sys-expand` do `document.activeElement` se estiver dentro de `systemsList`) ou atualizar os nós existentes sem limpar `systemsList.innerHTML`.

- **[Médio] `aria-live` recriado dinamicamente e `:focus-visible` sem contraste em `.part-row` (`js/main.js`, `css/style.css`)**
  - Em `renderSearch()`, `<p class="search-count" aria-live="polite">` é recriado do zero a cada digitação após `searchResults.innerHTML = ''`; leitores de tela frequentemente ignoram regiões `aria-live` recém-inseridas já com texto.
  - No CSS, `.part-row:focus-visible` aplica `outline:none` deixando só `background:rgba(255,255,255,.08)`, quase imperceptível sobre o fundo escuro e indistinguível quando `.part-row.selected` está ativo.
  - **Correção:** manter o elemento `#search-count` fixo no DOM fora do container limpo (atualizando apenas `textContent`); adicionar anel de foco visível em `.part-row:focus-visible` (ex.: `box-shadow:inset 0 0 0 2px var(--accent)`).

- **[Baixo] Navegação por setas e `Escape` incompletos em `#search-results` (`js/main.js`)**
  - Estando focado no primeiro `.part-row` de `#search-results`, `ArrowUp` não devolve o foco ao `#part-search`, e `Escape` não limpa a busca (o listener de `Escape` está só em `searchInput`).
  - **Correção:** no handler `keydown` de `searchResults`, voltar o foco para `searchInput` se `i === 0` com `ArrowUp`, e limpar a busca + focar `searchInput` ao pressionar `Escape`.