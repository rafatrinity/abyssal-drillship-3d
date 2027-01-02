# Loop de iteração recursiva (multi-IA)

Método de trabalho do projeto, definido pelo Rafael em 2026-12-16:
**uma IA avalia a outra, em ciclos, sempre buscando mais detalhes.**

## O ciclo

1. **Muse (gerente)** implementa uma iteração e publica no Pages.
2. **Gemini avalia** — revisão técnica/visual crítica da iteração
   (o que está errado, implausível ou pobre; próximos detalhes priorizados).
   Repositório público para ele ler issues e código pelos links.
3. **Muse avalia a avaliação** — aceita, adapta ou contesta cada ponto com
   evidência (datasheet, norma, teste no navegador); nada é aplicado cego.
   Divergências são registradas (ex.: moonpool em `docs/referencias.md`).
4. **ChatGPT** entra como terceiro revisor quando logado na VM.
5. Itens aceitos viram issues/comentários e a próxima iteração; o ciclo
   recomeça. Rafael decide prioridades e merges.

## Registro de ciclos

### Ciclo 0 — v0.1 (2026-12-16)
- Muse: casca do navio + sistema de flare detalhado, modos realista/raio-X.
- Verificação visual no navegador: chama branca, fumaça em fita, mar
  espelhado, UI cortada no celular → corrigido na v0.1.1.
- Gemini: pesquisa de ferramentas (Three.js confirmado) e pesquisa técnica
  (projetos reais, dimensões, flare) em `docs/research/`.
- Muse avaliando o Gemini: moonpool “típico” dele diverge do datasheet do
  Deepwater Aquila — mantido o datasheet, divergência registrada.
- Vídeo Zeeco (FGR) analisado → issue #11.

### Ciclo 1 — detalhes e bordo de queima (2026-12-16)
- Nome do navio no casco/popa, marcas de calado, luzes de navegação,
  biruta, helicóptero no helideck, PSV de apoio ao lado.
- Queima alternável boreste/bombordo (sotavento), como na operação real.
- Revisão crítica da v0.1 pedida ao Gemini
  (`docs/research/prompt-review-v01.txt`).

### Avaliação da revisão do Gemini (ciclo 1)
Revisão completa em `docs/research/gemini-review-v01.md`. Veredito do Muse:
- ❌ **Contestada:** "drillships usam uma torre de flare a ré / boom única".
  Queimadores de teste em booms laterais nos dois bordos são o arranjo
  clássico de drillship (ex.: Noble Sam Croft, citado na conversa de
  origem) justamente para queimar a sotavento. Torre de flare a ré é
  típica de FPSO/plataforma, não de navio sonda em teste de poço.
- ⚠️ **Parcial:** choke antes do separador está correto para teste de poço
  (choke de teste), mas faltavam as PSVs de alívio dos vasos para o header
  — **aceito e implementado** (PSV do separador e do KO drum).
- ⚠️ **Parcial:** moonpool maior em classes 12000; mantemos o datasheet do
  Aquila e registramos a divergência. Revisitar na iteração de perfuração.
- ✅ **Aceito e implementado:** propulsores simétricos (2 proa/2 meio/2
  popa — antes estavam assimétricos), travelling block + linhas de
  perfuração acompanhando o top drive, protetores de rosca nos tubos,
  floodlights de convés, respiros HVAC.
- 📋 **Para issues futuras:** riser tensioners, BOP no moonpool, fresnel
  shader no raio-X, instancing/LOD, texturas de roughness, SSAO/bloom.

## Regra do Rafael (2026-12-16): quem codifica, o outro avalia
- Se o ChatGPT produzir código, o Gemini avalia antes de entrar no repo.
- Se o Gemini produzir código, o ChatGPT avalia.
- Muse arbitra com evidência, integra, testa (node --check + visual) e publica.
- Frentes em paralelo com abas próprias: Gemini revisa perfuração + avalia afirmações do ChatGPT;
  ChatGPT planeja Flare v2 + avalia afirmações do Gemini + implementa queimador de líquidos.

## Ciclos 2, 4 e 5 publicados (2026-12-16)
- Ciclo 2: perfuração detalhada (drill floor, tensionadores, riser, BOP/LMRP, fundo, ROV, fluxo de lama).
- Ciclo 4: energia + DP (geradores, quadros 11 kV, VFDs, cabos, sensores, footprint).
- Ciclo 5: segurança (firewater, monitores, detecção/ESD, baleeiras de queda livre).

## v0.3–v1.0 (2026-12-16, deploy contínuo)
v0.3 lama · v0.4 heave/CMC + desareiador/HX · v0.5 queimador de líquidos
(código ChatGPT → avaliação Gemini → integração) · v0.6 FGR · v0.7 ancoragem
+ instrumentação · v0.8 modo operacional · v0.9 fix painel/cache ·
v1.0 azul profundo submerso. Verificação visual no navegador a cada marco;
bug do seletor operacional achado e corrigido no mesmo ciclo.

### v1.4–v1.9 (2026-12-16, ciclos automáticos de 2h)
- v1.4 pipe deck/estoque de riser/guindastes AHC/ANM vizinha · v1.5 barra de
  fluxo por sistema · v1.6 ancoragem oculta de verdade · v1.7 saídas
  óleo/água do separador com LIC/FT · v1.8 fundo raio-X submerso + câmera
  voa ao selecionar sistema.
- **v1.9 manejo de cascalhos** (roadmap #2): calha sob as peneiras,
  transportador helicoidal fechado, secador de cascalho sobre o skip em
  enchimento com retorno de fluido aos tanques, pátio de skips fechados com
  contenção/dreno para slops (zero discharge OBM/SBM), estação de
  amostragem e rota de descarga WBM condicionada com pluma animada só no
  raio-X da lama. Passo "Cascalho/skips" na barra de fluxo da lama.
  - Gemini Hydrogen retornou 503 e o 3.8 Flash desconectou ao tentar
    codificar; Muse codificou e o Gemini 3.5 Flash-Lite revisou
    (`docs/research/gemini-review-cascalhos.md`): aceito API RP 13C no
    lugar de 13D (contestado 13I), aceita nota de peso/reforço de convés
    dos skips, contestados o y absoluto da linha aos tanques (dentro do
    casco) e o limite raso da pluma; a linha de fluido foi reroteada para
    não atravessar o silo.
- **v2.0 recoil do riser no EDS** (roadmap #1): botão EDS agora roda a
  sequência completa — gaveta cisalhante fecha (blocos esquemáticos +
  farol), anel no plano de desconexão só após o cisalhamento completo,
  LMRP (conector, anular, pods, flex joint, linhas choke/kill) desconecta
  e sobe junto com o riser inteiro em recoil subamortecido de 8 m no
  modelo (overshoot ~9%, anti-recoil), anel/cabos dos tensionadores
  acompanham a 82% do lift, circulação de lama/perfuração para durante o
  EDS, rótulo "EDS · LMRP desconectado"; sair do modo é reset didático
  reversível. Peça nova clicável `eds-lmrp` com classificação
  DOCUMENTADO (curso 15,24 m) / HIPÓTESE (8 m e tempos comprimidos).
  - Gemini Hydrogen e 3.8 Flash retornaram 503; o 3.5 Flash-Lite
    codificou (`docs/research/gemini-eds-recoil.md`), mas o código foi
    **contestado e reescrito pelo Muse**: só o LMRP subia (separava do
    riser), APIs inventadas (`app.scene`, `app.setFlow`), metadados fora
    do formato, normas API 17G/16D sem verificação e tempo real de EDS
    sem fonte. Aceitos: estrutura em fases e curva amortecida.
  - Revisão do diff final pelo Gemini (`docs/research/gemini-review-eds.md`):
    aceito o interlock (anel de desconexão só após 1,6 s); contestados
    `riser` "não declarado" (está no mesmo escopo, fora do diff),
    LMRP filho do BOP (lift relativo é o comportamento pretendido) e
    colisão dos blocos cisalhantes (fecham na linha de centro, na face
    da gaveta, esquemáticos).
  - Verificação visual na URL pública (localhost bloqueado no navegador):
    badge v2.0, vão LMRP×BOP e anel de desconexão confirmados, reset OK;
    rótulo do EDS fora do enquadramento → reposicionado na v2.0.1.
  - v2.0.2: cache-bust estendido a todos os imports relativos (o rótulo
    novo não aparecia porque drilling.js vinha do cache do navegador;
    query uniforme para não duplicar instâncias de módulo/registry).
  - v2.0.3: sequência do EDS em tempo real (dt global limitado a 0,05
    atrasava a animação em fps baixo e o rótulo não chegava a aparecer).
  - v2.0.4: rótulo do EDS não era adicionado à cena (faltava g.add).

### v2.1 realismo fase 1 (2026-12-16, ciclo automático)
- Texturas procedurais via canvas (sem assets): placas/costuras de solda/
  escorridos/ruído quase-brancos que multiplicam a cor do material
  (convés, casco, branco, pinturas coloridas) + roughnessMaps lineares;
  UV do casco gerado em metros (tile ≈ 14 m) para a chapa ter escala real
  no casco e na tampa do convés. Classificação: HIPÓTESE visual.
- Dia/noite (botão 🌙/☀️): Sky/Water/fog/exposure/hemi alternam, lua
  azulada como luz direcional, estrelas (Points), floodlights acendem com
  4 PointLights reais sem sombra + emissivo forte + halos aditivos;
  luzes de navegação ganham brilho. No raio-X halos/estrelas somem e a
  intensidade do sol volta ao valor do raio-X (noite não quebra o raio-X).
- Bloom seletivo **rejeitado** (Gemini e Muse concordam): custo de
  fill-rate/MSAA em mobile; halos aditivos entregam o brilho quase de graça.
- Gemini Hydrogen/3.5 Flash-Lite retornaram 503 e o 3.8 Flash deu timeout;
  o 3.5 Flash propôs o desenho (`docs/research/gemini-realismo-v21.md`).
  Aceitos: sem bloom, sprites aditivos, poucos PointLights, colorSpace.
  Contestados: mapa com cor embutida (multiplicaria a cor 2×), `fog.density`
  (o fog é linear), PointLight intensity 4 (invisível nas unidades físicas
  do r155+), valores de dia que mudariam o ajuste já aprovado.
- Revisão do diff pelo Gemini 3.5 Flash-Lite
  (`docs/research/gemini-review-realismo-v21.md`): concordou com as três
  contestações; alegou `plateTexture` não exportada — **contestado com
  evidência** (é `export function`, builders.js:13); alertou hotspot dos
  PointLights 950 — **parcialmente aceito**, reduzido para 550 antes do
  visual.
  - Verificação visual (URL pública): dia/noite/raio-X à noite/retorno OK,
    sem hotspot saturado; achados corrigidos na v2.1.1 — mar noturno claro
    demais e céu marrom-acinzentado (sol mais abaixo do horizonte,
    rayleigh/turbidez menores, água mais escura) e chapa do casco sutil
    demais à distância (contraste/costura maiores).
  - v2.1.2: o Sky de Preetham não escureceu o bastante (céu/mar seguiram
    cinza na reverificação); à noite o Sky sai de cena e entra fundo sólido
    escuro + estrelas (a água reflete o fundo e escurece junto), com
    distortionScale/alpha da água reduzidos à noite.
  - v2.1.3: céu noturno corrigido, mas o shader do Water seguia cinza claro;
    à noite ele sai de cena e entra plano de mar escuro simples (recebe o
    brilho especular dos floodlights), também oculto no raio-X/submerso.

### v2.2 árvore de sistemas + busca de peças (2026-12-16, ciclo automático)
- Roadmap #1 concluído: painel de sistemas ganha busca (índice gerado do
  `registry.parts` em runtime, accent-insensitive, ranking em tiers
  nome > sistema/norma > brief, contador, Enter/Esc/setas, botão ×) e
  árvore hierárquica (▸ por sistema, acordeão de 1 ramo, peças ordenadas
  pt-BR). Clicar numa peça ativa o sistema dela sem desligar os outros,
  entra em raio-X, voa a câmera até o Box3 da peça, abre o painel de info,
  destaca a peça (material fluor mais brilhante) e mostra marcador-anel
  temporário de 4 s. No mobile o painel recolhe ao focar a peça.
- Gemini Hydrogen projetou (`docs/research/gemini-arvore-busca-v22.md`):
  aceitos ranking sem material/id no índice livre (ruído), Box3 por objeto
  com descarte da união quando objetos estão espalhados (>2,2× o maior),
  vista curada do sistema para peça gigante (diagonal > 180 m), piso de
  elevação da câmera, marcador único reutilizável com depthTest desligado,
  acordeão único e troca exclusiva busca↔árvore no mobile.
- Muse codificou; Gemini Hydrogen revisou o diff
  (`docs/research/gemini-review-arvore-busca-v22.md`) e os achados foram
  aplicados no mesmo ciclo: sincronia do `.selected` entre árvore/busca/
  clique 3D, hint oculto durante a busca, × nativo do input suprimido,
  destaque só com o sistema ativo, foco de teclado restaurado após
  reconstruir o painel, `aria-live` em elemento fixo, anel de
  `:focus-visible`, setas/Esc completos nos resultados, alvos de toque
  de 44 px e nome do sistema mantido nos resultados mobile. Contestado
  parcialmente: `dvh` (encolhe com o teclado virtual) — mantido `vh` com
  expansão do painel quando há resultados de busca.
  - Verificação visual na URL pública (v2.2.0): badge, busca, árvore de
    Perfuração (16 peças), voo ao BOP com destaque e busca "bop" (6
    resultados ranqueados) confirmados. Achados corrigidos na v2.2.1:
    placeholder cortado (encurtado), marcador expirava durante o voo
    (4 s → 6,5 s), foco do ROV caía no meio do umbilical (Box3 agora é
    por mesh, descartando meshes > 70 m como umbilical/plano do fundo),
    destaque branco lavado (emissivo 3,6 → 2,9) e glifos ▸/▾ sem fonte
    no navegador de teste (trocados por +/−).
  - Reverificação v2.2.1: badge/placeholder/+/− OK, voo ao ROV corrigido
    (aproxima do veículo junto ao BOP) e anel temporário confirmado.
    Restam menores para ciclo futuro: destaque ainda lavado em close
    submarino, rótulos 3D enormes em câmera muito perto e glifos ➜/✕
    sem fonte no navegador de teste (pré-existentes).

### v2.3–v2.9 (2026-12-16, ciclos automáticos + pedidos do Rafael)
- v2.3.0 ativações do flare dentro do menu de sistemas; v2.4.0/2.4.1
  realismo fase 2 (env map PBR, marcações CAP 437, passarelas amarelas,
  boot-top, espuma; cores de fotos reais: convés/helideck verdes,
  guindastes vermelho/branco); v2.5.x menu mobile ⚙ + bottom sheet;
  v2.6.0 MGS ligado ao flare + dual activity (centro auxiliar);
  v2.7.0 textura real CC0 Poly Haven (rusty_metal_04) no casco submerso,
  v2.7.1 MGS nas dimensões documentadas (Ø1,2 m, pesquisa Gemini),
  v2.7.2 crown block vermelho/davits amarelos (fotos reais);
  v2.8.0 H branco CAP 437, anodos e bilge keels (revisão ChatGPT);
  v2.9.0 TDPC amarelo CAP 437 + pórtico de risers (avaliação Gemini).

### v3.0.0 performance dos guarda-corpos + toe board (2026-12-16, ciclo automático)
- Roadmap #5 (parcial): montantes de `railing()` viram `InstancedMesh`
  (1 draw call por segmento; convés principal tinha ~170 meshes só de
  montantes). `frustumCulled=false` porque a boundingSphere da geometria
  unitária não cobre as instâncias.
- Toe plate de 150 mm, montantes a ≤1,5 m e três trilhos (aberturas
  ≤380 mm) — DOCUMENTADO nas regras IMO/LR de guarda-corpos
  (imorules.com); peça clicável nova `guardrails` (sistema Segurança).
- Bug corrigido: `realism.js` e `mgs-dual.js` importavam
  builders/catalog/ship sem cache-bust — URLs diferentes duplicam a
  instância do módulo (registry dividido). Agora todos os imports
  relativos carregam a mesma query de versão.

### v3.1–v4.0.1 (2026-12-16, ciclos + auditoria visual do Rafael)
- v3.2 subestrutura da torre aberta · v3.3 manifold skid aberto + ROV com
  frame · v3.4 helideck refeito (H, rede, treliça, escada, DIFFS) ·
  v3.5 baleeiras com casco afilado · v3.6 helideck fora da superestrutura
  (cantilever) · v3.7 corte lateral do casco com slider · v3.8 janelas
  acesas à noite + vidro físico, pixelRatio 1.5, ghost sem depthWrite ·
  v3.9 defensas PSV-costado e cabeços (auditoria ChatGPT) · v4.0 windwall
  bottle-neck na torre (pesquisa Gemini modo Tarefa) · v4.0.1 mapa
  emissivo só das janelas acesas.

### v4.1.0 iluminação noturna do helideck CAP 437 (2026-12-16, ciclo automático)
- Roadmap #2 concluído: perímetro verde de 16 esferas soltas (espaçamento
  ~5,4 m, fora da norma) → 32 luzes em `InstancedMesh` ao longo das
  arestas do octógono (~2,4 m ≤ 3 m, perfil baixo); TD/PM amarelo
  iluminado (16 segmentos embutidos) e H verde iluminado, obrigatórios
  para voo noturno offshore desde 2018; 2 status lights vermelhas no
  bordo interno, apagadas em operação normal (piscam 120/min só em
  emergência). Emissivo sobe à noite via `registry.heliLampMats`
  (sem PointLight novo, sem bloom — custo mobile). Peça
  `helideck-markings` renomeada p/ "Iluminação do helideck (CAP 437)"
  com classificação DOCUMENTADO/HIPÓTESE.
- Gemini Hydrogen 503; 3.8 Flash pesquisou (`docs/research/
  gemini-helideck-cap437.md`) e o Muse conferiu em fontes CAP 437:
  aceitos perímetro ≤3 m, TD/PM amarelo/H verde, status 120/min e
  floodlight secundário (ofusca); contestada a altura ≤25 cm do Gemini
  (fonte CAP 437: ≤15 cm) e o PointLight central sugerido (emissivo
  basta, como no resto do modo noite).
  - Revisão do diff pelo Gemini 3.5 Flash (`docs/research/
    gemini-review-helideck-v41.md`; 3.8 Flash timeout, Flash-Lite 503):
    aceitos z-fighting da travessa do H (encurtada p/ 1,78 m),
    boundingSphere/Box dos InstancedMesh (picking/foco) e status light
    mais baixa (1,27 m → 0,81 m); Muse ainda achou as faixas do H
    embutidas dentro do H pintado (topo abaixo da tinta) e as elevou.
    Contestado o "memory leak" do registry: builder roda uma vez, mesmo
    padrão de deckLampMats/navLampMats.
  - Verificação visual na URL pública: badge v4.1.0 após reload, modo
    noite com perímetro/TD/PM/H acesos e sem erro óbvio; achado: verde
    pálido quase branco (emissivo 3,2 estourava no tone mapping) →
    v4.1.1 emissivo noturno 2,0 e cores mais saturadas. Clique direto
    numa luz abre o painel "Helideck" (deck por cima no picking); o
    painel da iluminação abre pela busca/árvore.

### v4.2.0–v4.2.2 interior do casco + correções (2026-12-16)
- Interior com anteparas, conveses, fundo duplo e praça de máquinas
  (v4.2.0); v4.2.2 corrigiu UV das janelas no prisma da acomodação
  (fachada em branco dia/noite), badge oculto no mobile e interior do
  corte lendo como vazio preto, após o Rafael reportar que o bug seguia.

### v4.3.0 treliças em InstancedMesh (2026-12-16, ciclo automático)
- Roadmap #1 (parcial): `lattice()` vira UM `InstancedMesh` por treliça
  (cilindro unitário compartilhado, escala (r, comprimento, r) por
  instância, `computeBoundingBox/Sphere` p/ culling, raycast e foco
  Box3). As 15 treliças em runtime (torre 4×bays10, flare 2×9,
  guindastes 4×7, centro auxiliar 4×8, escada 5) somavam 1.104 meshes;
  agora são 15 draw calls (−98,6% nas treliças). Sem mudança visual,
  de picking ou de raio-X (membros já compartilhavam peça/material).
- Gemini Hydrogen 503; 3.8 Flash codificou (`docs/research/
  gemini-lattice-instanced-v43.md`): aceitos 1 InstancedMesh único com
  escala radial (normais corretas via matriz normal inversa), 8
  segmentos p/ todos e bounding calculada em vez de `frustumCulled=false`.
- Revisão do diff pelo Gemini 3.5 Flash-Lite (`docs/research/
  gemini-review-lattice-v43.md`): 4 achados, todos **contestados com
  evidência** — contagem simulada exata p/ bays 5–10 (48/64/72/80/88),
  pickables são meshes-folha via traverse do `registerPart`, membros
  nunca foram selecionáveis individualmente e o foco faz Box3 por mesh.
  - Verificação visual na URL pública: badge v4.3.0 após reload, torre/
    booms/lanças completos no realista e no raio-X, busca "torre" voou e
    enquadrou o derrick, centro auxiliar íntegro; sem erro visual.

### v4.4.0–v4.9.0 (2026-12-16, auditoria visual + pedidos do Rafael)
- v4.4.0 fit retrato, botão recentrar, rótulos com oclusão · v4.5.x mar
  menos espelho, barra de fluxo só no raio-X, tooltip some ao arrastar ·
  v4.6.0 paleta dessaturada e sombras de contato · v4.7.0 bottom sheet
  46dvh e fluorescente do raio-X mais forte (Gemini) · v4.8.0 rotor do
  helicóptero 17 m (era 34 m), janelas e rotor de cauda · v4.9.0 rótulos/
  fluxo/tripulação/corte desmarcados por padrão.

### v5.0.0 builders: geometrias compartilhadas + parafusos instanciados (2026-12-16, ciclo automático)
- Roadmap #1 (continuação): `pipeBetween()` usa geometria cilíndrica
  unitária compartilhada por nº de segmentos, escala (r, comprimento, r) e
  `userData.len` (animação dos drillLines atualizada p/ multiplicar a
  fração por `len` — sem isso os cabos encolheriam p/ ~1 m).
- `flange()`: parafusos em um `InstancedMesh` por flange — as 15 flanges
  em runtime (13 do riser + 2 do flare) somavam ~183 meshes de parafuso,
  agora são 15 draw calls, com bounding calculada p/ culling/picking/foco.
- `box()`/`cyl()`/`sphere()`: cache de geometrias por dimensões exatas —
  loops (degraus, juntas, contêineres) não criam mais BufferGeometry
  duplicada por mesh. Regra: geometria cacheada nunca sofre `dispose()`
  individual (nenhum dispose no projeto, verificado por grep).
- Gemini 3.8 Flash 503; 3.5 Flash-Lite revisou a proposta antes do código
  (`docs/research/gemini-review-builders-v50.md`): aceitos os três itens;
  contestada a ressalva de UV (V já era 0..1 sobre o comprimento todo —
  UV idêntica à de antes) e o merge por material/grupo (quebraria picking
  e raio-X por peça, contrato de UX; fica p/ estruturas sem peça própria).
- Sem mudança visual pretendida: mesma geometria, mesmos materiais.
- Verificação visual v5.0.0 na URL pública: realista íntegro (drill lines,
  guarda-corpos e torre normais), clique no riser abre o painel. Achado:
  raio-X da Perfuração pintava casco/PSV/fundo do mar de ciano opaco —
  pré-existente, não regressão: essas peças estavam registradas no sistema
  `drilling`. Correção na v5.0.1: novo sistema "Estrutura e entorno"
  (casco, PSV, fundo do mar, com vista e fluxo próprios) — no raio-X dos
  outros sistemas viram fantasma transparente, como manda o contrato de
  UX. Flange do riser r 0,92 → 1,08 p/ o disco passar do flutuador
  (r=1,02) e a junta ficar legível (HIPÓTESE visual).
- Reverificação v5.0.1: banho ciano corrigido (Perfuração 18 → 15 peças;
  Estrutura e entorno no menu com fluxo próprio). Restou: disco da flange
  só 6 cm além do flutuador seguia invisível e a Estrutura acendia quase
  branca. v5.0.2: flange do riser r=1,35 (parafusos fora do flutuador,
  linhas auxiliares pelos furos da flange) e cor da Estrutura mais escura.
- Reverificação v5.0.2: realista íntegro (inclusive com o PR #12 de
  alocações/culling que entrou na master em paralelo) e cor da Estrutura
  corrigida. Flange r=1,35 ainda não lia como anel: ficava dentro da
  silhueta das linhas auxiliares (1,15+0,17=1,32) e atrás do flutuador
  fluorescente transparente. v5.0.3: flange do riser r=1,5.

### v5.4.0 onda 1 multi-IA: Energia, Lama/cimento e KTX2 (2026-12-16)
- Primeira onda do plano priorizado de todas as issues abertas (épico #1):
  três implementadores em paralelo em arquivos não concorrentes, Gemini
  revisando cada PR, recusa corrigida na mesma branch até aprovar, merge
  com autorização do Rafael.
- PR #15 (Muse, issue #5): auxiliares de Energia — gerador/quadro de
  emergência, tratamento e tanques de serviço de combustível, caldeira
  auxiliar e ventilação, com metadados e fluxos. Gemini recusou (fluxo de
  emergência invertido, equipamentos desconectados, linhas sem fluxo,
  respiros sob acomodações); correção na mesma branch e aprovação na
  re-revisão. Pendência: quadro/UPS dentro de abrigo fechado.
- PR #16 (ChatGPT, issue #6): filtros dos silos de granel, coletor
  pneumático, skid de cimento x=-72/z=0 e linhas de água/descarga ao
  mud pit. Gemini recusou (coletor no envelope do pórtico de risers,
  ramais raspando separador/secador, descontinuidade no skid); correção
  na mesma branch (coletor z=2,8) e aprovação na re-revisão. Pendências:
  origem de água esquemática, passarela pintada sob o skid.
- PR #17 (Copilot Autopilot, issue #14): pipeline KTX2 UASTC opt-in
  (?textures=ktx2) com fallback JPG, script de conversão e docs; rename
  .github/muse-instructions.md. Gemini aprovou de primeira; não
  bloqueadores aplicados (colorSpace explícito, --assign_oetf, dispose).
  Pendências: gerar assets .ktx2 e testar no navegador; ORM completo
  exige AO/metalness inexistentes.
- Testes de integração: node --check em todos os JS + script, harness dos
  builders (peças/fluxos, initRustTextures sem flag = no-op). Verificação
  visual da v5.4.0 no site publicado fica para a rodada seguinte.
- Próxima onda: Grok #2 Perfuração, ChatGPT #8 Flare v2, Copilot
  Autopilot #7 Segurança, Muse #3 DP3; Gemini revisa.

### v5.5.0 onda 2 multi-IA: DP3, CMC, Flare v2 e Segurança (2026-12-16)
- Segunda onda do plano priorizado (épico #1): quatro implementadores em
  paralelo em arquivos não concorrentes sobre a v5.4.0, Gemini revisando
  cada PR, recusa corrigida na mesma branch até aprovar, merge com
  autorização do Rafael. Issues mãe #2/#3/#7/#8 seguem abertas.
- PR #18 (Muse, issue #3): DP3 detalhado — sala de controle DP com
  votação A/B/C, UPS por grupo, giroscópios, taut wire, referência laser,
  ADCP e grupos de redundância com pior falha simples pulsando. Gemini
  aprovou; não bloqueadores aplicados (UPS fora do mastro, taut wire fora
  da antepara, alimentadores aos três UPS, refletor/feixe do laser
  acompanhando a arfagem do PSV e só no raio-X).
- PR #19 (Grok, issue #2): CMC detalhado — hastes cromadas com curso
  ±0,9 m em fase com o bloco, rack de 6 garrafas de N₂, manifold e skid
  de fluido. Gemini aprovou; não bloqueadores aplicados (texto dos slugs
  honesto no raio-X, travessas dos trilhos-guia à caixa da coroa).
  Pendências: guias do top drive/service loop, norma do CMC e pré-carga.
- PR #20 (ChatGPT, issue #8): mapa didático de radiação térmica do flare
  (anéis translúcidos só no raio-X, legenda API 521 sem declarar valores
  calculados) e 9 instrumentos FT/PT/TT clicáveis. Gemini aprovou; na
  integração entrou o gate de bordo em main.js
  (!p.path.side || p.path.side === app.burnSide), para as partículas do
  boom em standby pararem.
- PR #21 (Copilot Autopilot, issue #7): 4 zonas nomeadas de deluge
  (moonpool, drill floor, processo, helideck), sistema de espuma ligado
  aos monitores/DIFFS existentes e rotas de fuga com muster/embarque.
  Gemini recusou duas vezes (coletor na cabine/drawworks, postes fora do
  casco, rotas fora do guarda-corpo e depois dentro das acomodações —
  não há corredor externo x=80..90); correções na mesma branch até
  aprovar, com rota de proa terminando no muster x=72 e acesso às
  baleeiras declarado via escada interna/boat deck.
- Testes de integração: node --check em todos os JS/scripts, git diff
  --check e harness dos módulos alterados (power-dp/drilling/flare/
  safety). Verificação visual da v5.5.0 no site publicado fica para a
  rodada seguinte.

### v5.6.0 deduplicação DP3 + complemento (2026-12-16, ciclo automático)
- A v5.5.0 saiu com `buildDpDetail(scene)` sem o import correspondente
  (ReferenceError na inicialização) e com `dp-detail.js` duplicando a
  sala de controle DP já detalhada em `power-dp.js` (id duplicado,
  consoles fora da ponte em x=102). Corrigido neste ciclo.
- `dp-detail.js` vira só complemento sem duplicar: MRU 3×, anemômetros
  ultrassônicos 3×, radar relativo tipo RADius, joystick independente
  (IJS, exigência DP3 que faltava), vetores de empuxo animados por
  propulsor (alocação/bias/zonas proibidas) e rosa de vento/corrente/
  rumo, com fluxos de sinal para os computadores A/B/C.
- Pesquisa Gemini (`docs/research/gemini-dp3-v55.txt`): taut-wire tem
  limite típico de ~300–400 m e não é referência primária em ~3.600 m —
  metadado do `dp-taut-wire` corrigido para peça didática/inoperante
  nessa lâmina; laser/radar são referência relativa, nunca absoluta.
- Revisão do diff pelo Gemini (`docs/research/gemini-review-dp-v56.txt`):
  aceitos e aplicados IJS colidindo/flutuante, cilindros e bases de MRU
  flutuantes, IMCA M166 fora do metadado do radar (M166 é FMEA), label
  "MRU/giros" e brief do taut-wire. Contestados: mastro do anemômetro
  de proa (há mastro principal em x=94 até y=60) e fluxos sem linha
  (partículas de `flowPaths` são o padrão do projeto; VFD em x=20/z=14
  é o existente). O achado do import faltante estava correto.
- Próxima fila: verificação visual da v5.6.0 no site; depois onda 3
  (issues #4 ancoragem, #9 realismo chuva/spray, #10/#14 KTX2 assets,
  #11 FGR) conforme priorização do Rafael.

### v5.7.0 avatar fase 1 integrada (2026-12-16, multi-IA)
- Integração autorizada pelo Rafael dos quatro PRs da fase 1 do avatar
  (épico #22), todos aprovados pelo Gemini Tasks: #27 tripulação
  procedural articulada com EPI por função (Muse, issue #26), #28
  zonas navegáveis 2.5D do convés principal com obstáculos fiéis
  (ChatGPT, issue #23), #29 UI do avatar com joystick flutuante,
  look, crosshair e HUD (Grok, issue #25) e #30 controlador
  orbit/avatar com câmera 3ª/1ª pessoa e cola em main/index
  (Copilot Autopilot, issue #24; Copilot pausado após a entrega por
  limite do plano gratuito).
- Explorar a pé pelo botão no painel ou clicando num tripulante do
  convés principal; WASD/drag no desktop, joystick/look no mobile,
  colisão só via nav.resolveMove (moonpool/bordas/acomodações
  intransponíveis), picking a até 10 m com rótulo, restauração de
  modo/vida/corte/câmera/posto ao sair. Limitação declarada: o layout
  atual isola o convés de vante do centro (frestas < diâmetro do
  avatar); lanterna noturna e multi-convés ficam para a fase 2.
- Conflito de integração resolvido em js/ship.js (imports mantidos na
  versão vigente + crew.js). Bump v5.7.0 alinhando badge e cache-bust.
- Testes e verificação visual registrados no comentário do épico #22.

### v5.7.1 correções do teste geral do avatar (2026-12-16, issue #31)
- O teste geral visual da v5.7.0 no site publicado encontrou defeitos
  reais: spawn atrás de equipamento com câmera ocluída, menu Sistemas
  aberto sobre o avatar/joystick, arranque lento demais no WASD,
  saída para órbita rente ao convés e mira fora do centro em portrait.
- PR #32 corrigiu spawn padrão para boreste com anti-oclusão 2.5D da
  câmera, recolhimento/restauração do menu, arranque/deslize do
  movimento, dica touch do joystick, saída em órbita ampla e
  crosshair centrado com tap/clique de inspeção. Gemini recusou a
  primeira versão só por portabilidade do teste no Node 18 e aprovou
  o head corrigido após package.json type module e defineProperty em
  performance.now.
- Novo scripts/test-avatar.mjs com 25 asserts; bump v5.7.1 alinhando
  badge e cache-bust. Teste geral repetido no site publicado após a
  publicação, com resultado registrado no épico #22/issue #31.

### v5.8.0 clima: chuva, spray, convés molhado e imbornais (2026-12-16, ciclo automático)
- Issue #9/roadmap: toggle "🌧 Chuva, spray e convés molhado" no menu
  (desligado por padrão). Chuva inclinada pelo vento como LineSegments
  com wrap no shader (1.800 gotas, queda ~9 m/s TÍPICO, vento relativo
  ~5 m/s com DP aproado), spray cíclico em Points junto à linha d'água
  (2–6 m, TÍPICO), poças reflexivas junto às bordas com anéis de
  impacto e imbornais de drenagem sempre visíveis a cada ~24 m, com
  metadados TÍPICO/HIPÓTESE (`wet-deck`, `deck-drains`). Transição
  suave de intensidade; some no raio-X; grupo acompanha o balanço.
- Pesquisa Gemini (`docs/research/gemini-weather-v58.txt`): velocidade
  terminal, spray 2–6 m, atrito molhado e drenagem. Aceitos: poças
  junto aos imbornais (caimento), polygonOffset, grupo no sway.
  Contestados: inclinação de ~50° (vento livre; DP aproa p/ o tempo,
  usado ~29°) e roughness-map dinâmico no convés (poças bastam nesta
  fatia).
- Revisão do diff pelo Gemini
  (`docs/research/gemini-review-weather-v58.txt`): RECUSOU alegando pop
  no wrap da chuva, picking das poças e overhead do callback.
  Arbitragem: pop é invisível (fade nas duas extremidades do volume,
  alargado p/ 10 m), poça clicável segue a regra de metadados por peça
  e só existe com clima ligado; aceito early-return com clima desligado.
- Testes: node --check em todos os JS. Verificação visual no site
  publicado neste ciclo (mexeu em UI).
- Próxima fila: onda 3 restante (#4 ancoragem, #10/#14 assets KTX2,
  #11 FGR) e roadmap (LOD, chamas THREE.Fire/VolumetricFire).
- Verificação visual v5.8.0 no site publicado: badge ok (cache exigiu
  ?v=), chuva inclinada visível e some ao desligar, sem erros; porém
  spray indistinguível na linha d'água e poças pouco evidentes na vista
  geral (claras demais no voo de busca). v5.8.1 reforça spray
  (alpha/tamanho), chuva e poças mais escuras/opacas.

### v5.10.0 chamas do flare em camadas FBM (2026-12-17, ciclo automático)
- Roadmap item 2 fechado: THREE.Fire (ray-marching ~20 passos/pixel) e
  VolumetricFire (fatias orientadas à câmera, geometria por frame)
  avaliados e recusados por custo de fill-rate/CPU no mobile com chama
  de ~24 m podendo ocupar a tela (docs/research/chamas-flare-v510.md).
- Chama nova: 3 cones concêntricos aditivos com ruído FBM 3D na posição
  local (sem costura UV), línguas por limiar crescente com a altura,
  fade de fresnel na silhueta, cor por temperatura (vermelho→laranja→
  amarelo→núcleo branco), base azulada curta e 90 fagulhas
  determinísticas por queimador, sem alocação por frame. Metadado do
  queimador atualizado: forma/cor TÍPICO, comprimento/inclinação
  HIPÓTESE, sem cálculo de radiação API 521 por trás do desenho.
- Pesquisa Gemini (modelo padrão) caiu com RemoteDisconnected; revisão
  do diff pelo Gemini 3.5 Flash-Lite RECUSOU por custo mobile.
  Arbitragem: aceitos e aplicados FBM 4→3 oitavas, cones 24×16, alfa
  menor e materiais compartilhados por camada (3, não 6); contestados
  z-fighting (aditivo sem depthWrite é comutativo) e CPU das fagulhas
  (90 pts < fumaça de 160 já aprovada). Re-revisão APROVOU
  (docs/research/gemini-review-flame-v510.txt).
- Testes: node --check em todos os JS/scripts, avatar 62/62.
  Verificação visual no site publicado neste ciclo (mexeu em visual).
- Próxima fila: issue #50 (passagem centro→vante; exige PR + merge do
  Rafael), roadmap LOD e sincronizar issues com o código.
  Correção v5.10.1: a verificação visual achou a cena presa no loading —
  a troca para materiais compartilhados tinha reescrito a própria
  definição de `layerMats` (ReferenceError em buildFlare; o revisor
  Gemini tinha apontado a linha e a arbitragem errou ao contestar).
  Corrigido, com smoke test local de buildFlare+animação (stub do
  Three) verde antes do push.

### v5.12.0 segunda onda paralela multi-IA (2026-12-17)
- Seis trilhas com escopos disjuntos sobre a v5.11.2, revisão cruzada
  (quem codificou não aprovou), rejeições corrigidas na mesma branch,
  merge autorizado pelo Rafael: PR #64 lama/MGS (#6, rev. Gemini),
  #65 realismo (#9, ChatGPT), #66 energia (#5, Gemini), #67 flare
  (#8, Gemini), #68 superestrutura/helideck CAP 437 (#61, ChatGPT),
  #69 interior/praças (#62, Grok). Issues-mãe seguem abertas.
- Integração: colisão de id `helideck-markings` (iluminação em
  realism.js × marcações pintadas do #68) resolvida renomeando o novo
  para `helideck-paint-markings`; duplicidade pré-existente `pipe-deck`
  (ship.js × deck-logistics.js) renomeada para `pipe-deck-bays`.
- Testes: node --check 28 arquivos, harness com Three real de todos os
  builders (288 peças, IDs únicos, metadados completos, 68 callbacks
  animados OK), test-avatar 63/63, git diff --check. QA visual WebGL
  proporcional pendente (noite/zebrado/gaivotas, helideck, bandejas,
  pilotos do flare, corte/raio-X do interior).

### v5.12.1 água/clima: estrelas com chuva, mancha do flare, reflexo overcast (2026-12-17, ciclo automático, issue #84)
- Fatia da issue #84 (P0 visual) só em `js/main.js`: estrelas somem com
  fade suave conforme `weatherState.intensity` (antes `stars.visible`
  ignorava o clima e chovia com céu estrelado); mar noturno com
  roughness .30/metalness .02/envMap .05/normalScale .48 — o flare vira
  caminho de brilho tremulante em vez de mancha laranja larga; sob
  overcast diurno o Water quebra o reflexo (distortionScale 7.5→15) e
  dessatura (waterColor → cinza-azulado); slope do normal map
  procedural .28→.34 quebra o espelho diurno. Classificação: parâmetros
  de renderização HIPÓTESE visual calibrada por inspeção, sem dado
  oceanográfico novo.
- Revisão cruzada Gemini (API, `docs/research/gemini-review-agua-v5121.txt`):
  RECUSOU a v1 — alfa do Water não atenua reflexo (só translucidez,
  vazaria casco submerso) e roughness alta alarga o lóbulo GGX
  (mancha difusa maior; glitter path pede roughness baixa). Arbitragem:
  ambos aceitos e corrigidos, slope moderado para não somar distorção
  nos dois mares; re-revisão APROVOU. Não-bloqueante aplicado:
  removida atribuição redundante de alfa no hook.
- Testes: node --check 28 arquivos, test-avatar 63/63. Verificação
  visual no site publicado neste ciclo (mexeu em visual): dia, noite,
  chuva-dia, chuva-noite. Issue #84 segue aberta até o QA visual
  confirmar os critérios; #85/#86/#88 são as fatias irmãs de
  luz/clima/ambiente.
- Próxima fila: P0s #77 (guindastes duplicados), #78 (passarelas),
  #79 (risers/gantry) e LOD #71/#72.
- QA visual v5.12.1 no site publicado (navegador, 4 condições): dia
  limpo PASS (reflexo quebrado pelas ondas; ressalva: em primeiro plano
  ainda bem definido), chuva-dia PASS (céu fechado, reflexo apagado e
  acinzentado), noite PASS com ressalva (sem mancha laranja sólida;
  brilho do flare tremulante/fragmentado, alongado até a borda inferior
  por perspectiva), chuva-noite PASS (estrelas somem com a chuva e
  voltam ao desligar). #84 segue aberta pelas ressalvas.

### v5.13.0 guindastes consolidados knuckle boom 3×100 t + 1 AHC 165 t (2026-12-17, ciclo automático, issue #77)
- Fim da duplicação: os 2 guindastes amarelos de `ship.js` foram removidos;
  resta um único conjunto de 4 em `deck-logistics.js`, uma única ficha na
  busca (`deck-cranes`). Configuração DOCUMENTADA da classe: Deepwater
  Pontus (DSME 12000, spec sheet Transocean 2018) — 3 knuckle boom de
  100 t (25 t a 45 m) + 1 submarino AHC de 165 t. HIPÓTESE: AHC a
  vante/boreste (alcance ao moonpool/PSV), posições (±38, ±17,2) com
  pedestal Ø 4,0 m (AHC Ø 4,8 m) dentro do guarda-corpo, lança
  articulada geométrica ~35 m na pose (main boom + jib seção caixão).
- Rigging detalhado: A-frame e pendentes, cilindros hidráulicos da
  articulação com haste cromada, tambores/enroladores, moitão com duas
  quedas, gancho e lingas vazias, cabine envidraçada com limpa-vidro,
  plataforma com guarda-corpo e escada no pedestal, placa SWL nas
  laterais da casa, luz de obstrução vermelha (ápice/ponta, glow à
  noite) e anel de raio de giro pintado no convés. Casa gira devagar
  (slew ±0,16 rad); pedestal/plataforma/anel ficam fixos.
- Contêineres centrais que estavam sobre os pedestais de ré: um recuado
  p/ (-40, 12,8), outro removido (sem vaga livre a ré/bombordo sem
  sobrepor rack de risers/pátio de skips). `nav-zones.js` atualizado
  (4 pedestais, sobreposições obsoletas removidas; restam documentadas
  pedestal ré/boreste × KO drum e ré/bombordo × centrífuga, fatias
  #60/#76).
- Gemini (Hydrogen 503; fallback 3.5 Flash-Lite) aprovou a configuração
  3+1 e contestou lança treliçada × knuckle boom da referência — aceito,
  modelado articulado; AHC perto do moonpool — aceito. Revisão cruzada do
  diff APROVOU com ressalvas: aceitos pino da articulação em const e
  cache da textura das placas SWL; contestado dispose do glowSprite
  (textura compartilhada, cena não recarrega). Textos em
  `docs/research/gemini-{plano,review}-guindastes-v513.txt`.
- Testes: node --check em todos os JS/scripts, test-avatar 63/63,
  git diff --check. Verificação visual no site publicado neste ciclo
  (mexeu em visual). Issue #77 segue aberta até o QA visual confirmar.
- Próxima fila: P0s #78 (passarelas/rotas de fuga), #79 (risers/gantry)
  e LOD #71/#72.
- QA visual v5.13.0 no site publicado (navegador): badge v5.13.0 após
  recarga com cache-bust (primeira carga ainda v5.12.1, deploy
  propagando); exatamente 4 guindastes vermelhos articulados, 2 por
  bordo, sem amarelos duplicados nem lanças fantasmas (amarelos laterais
  são os booms do flare); moitão/gancho sobre a água nos dois bordos;
  noite com luzes de obstrução vermelhas discretas; busca "guindaste"
  retorna a peça única de guindastes (+ skips de cascalho pela descrição).
  Não verificado: legibilidade da placa SWL de perto (zoom pesado no
  navegador de automação). Ressalva: uma abertura ficou minutos em
  "Montando o NS Abissal…" — carregamento lento/instável no navegador,
  sem erro de guindaste associado.

### v5.14.0 estoque de risers único + pórtico dentro do convés (2026-12-17, ciclo automático, issue #79)
- Medição prévia p/ a P0 #78 (passarelas): pathfinding sobre `NAV_OBSTACLES`
  mostrou rota lateral impossível enquanto o estoque de risers invadia
  z até 19,6 e bombordo/vante isolado até p/ o avatar — #79 veio antes
  por destravar o corredor.
- Estoque único a boreste: 9 juntas modeladas de 27,4 m, núcleo 21"
  (Ø 0,533 m), flutuador sintático Ø 1,37 m em 4 módulos com cintas nos
  vãos, flanges/hubs nas extremidades, 3 linhas auxiliares
  (choke/kill/boost), pilha piramidal 4+3+2 sobre berços com selas,
  calços e batentes (sem laje maciça), footprint z=7,3..14,7 — corredor
  de fuga z≈17,6 livre. Ficha honesta: contagem total não é 1:1.
- Segundo estoque de bombordo removido de `ship.js` (ficha vira "Área de
  carga de popa"); obstáculo `riser-rack` e sobreposições obsoletas
  removidos do nav-zones, abrindo o convés de popa a bombordo.
- Pórtico refeito dentro do guarda-corpo (pernas z=5,5/16,5; antes
  z=21,5 fora do casco): carros com rodas, trilhos com dormentes,
  batentes, contraventamento em X, passarela na viga, placa SWL 55 t,
  talha principal com spreader de 14 m lingado à junta do topo e segunda
  talha recolhida — nenhum cabo termina no vazio. Floodlights do pórtico
  reposicionados p/ a nova viga.
- Revisão cruzada indisponível neste ciclo: Gemini Hydrogen timeout
  (240 s), 3.8 Flash/3.5 Flash/Flash-Lite 503, Gemma timeout — registrado;
  arbitragem própria com medição geométrica (topo da pilha Y+3,62, lingas
  fechando no spreader/bloco). Re-revisar no próximo ciclo se possível.
- Testes: node --check em todos os JS/scripts, test-avatar 63/63
  (0 sobreposições não documentadas, 0 obsoletas). Verificação visual no
  site publicado neste ciclo.
- Próxima fila: #78 (passarelas/rotas — corredor de boreste liberado;
  bombordo/vante segue isolado por pipe deck × pedestal), #80 e LOD #71/#72.
- QA visual v5.14.0 no site publicado (navegador): badge v5.14.0 após
  recarga (deploy propagando), pilha piramidal com flutuadores segmentados
  sobre berços, corredor lateral livre, pernas do pórtico dentro do
  guarda-corpo com contraventamento em X, spreader vermelho lingado à
  junta do topo, nenhum estoque duplicado a bombordo (só contêineres/
  silos), nenhum cabo no vazio. Não confirmado: texto da placa SWL
  (lado em silhueta). Observações fora da fatia: busca "estoque de riser"
  ranqueou só "Área de carga de popa", clique em resultado liga raio-X e
  voa perto demais, escada entre hoppers de popa termina no ar.

### v5.15.0 passarelas/rotas de fuga — rede medida com LLL (2026-12-18, ciclo automático, issue #78)
- Medição prévia sobre `NAV_OBSTACLES`: a faixa reta z=±17,6 estava
  bloqueada em muitos trechos e as travessias x=-70/-30/+20/+60 cruzavam
  estoque de risers, separador/peneiras e o moonpool. Rota lateral
  contínua ≥1,2 m nos dois bordos é impossível no layout atual sem mover
  guindastes/equipamentos (vão ao lado dos pedestais <1,2 m).
- Rede segmentada em fonte única `ESCAPE_ROUTES` (`js/nav-zones.js`),
  consumida pela pintura amarela (`realism.js`, instanciada: 1 draw call
  por material) e pela linha verde (`safety.js`) — sem terceira rota.
  Rota primária contínua ≥1,2 m: bombordo de ré → desvio pelo centro
  (z=-2) → transversal x=-8 a ré do moonpool → boreste interno de vante
  (z=15,45, margens 0,45/0,45) → contorno interno do AHC → corredor do
  muster. Ramais interrompem com barra vermelha nos estrangulamentos
  declarados (`ESCAPE_PINCHES`: guindaste de ré × guarda-corpo da área de
  teste ~0,45 m; guincho de vante × quadro de emergência; entrada de
  bombordo de vante fechada; portão do trilho x=-52), sem pintura sob
  equipamento. Classificação: layout HIPÓTESE de projeto; LLL
  REFERÊNCIA TÍPICA (SOLAS II-2/13, ISO 15370 adaptados).
- Borda fotoluminescente LLL de 0,10 m em um só lado (faixa <2 m),
  emissão constante 0,5; borda preta de contraste no outro lado; 14 setas
  só sobre trechos livres; balizadores noturnos reposicionados sobre a
  polilinha real (antes em z=±18,78 reto, alguns dentro de pedestais).
- Revisão cruzada Gemini (API, `docs/research/gemini-{plano,review}-rotas-v515.txt`):
  plano APROVADO com ressalvas (LLL unilateral, instanciar, convergir ao
  centro). Arbitragem: trecho interno centrado z=15,45 largura 1,4 m em
  vez de estreitar p/ 1,0 m; transversal x=28,5 sem catwalk (o real fica
  elevado junto ao drill floor). Review do diff RECUSOU: aceitos barra de
  estrangulamento paralela (rotY corrigido), pads de canto alinhados e
  passo dos balizadores; contestado "setas 90° erradas" — a ponta do
  shape é (1,1; 0) em +X e `rotateX(-PI/2)` mantém +X, yaw=-angle está
  correto (conferir no QA visual).
- Testes: `scripts/test-escape-routes.mjs` novo (faixa inteira livre de
  footprints, sem travessia sobre moonpool/estoque/pipe deck, centro
  caminhável, continuidade da primária) OK; node --check em todos os
  JS/scripts; test-avatar 63/63. Verificação visual no site publicado
  neste ciclo (mexeu em visual). Issue #78 segue aberta pelos
  estrangulamentos declarados.
- Próxima fila: #80 (contêineres/cestas, piso e guarda-corpos), #81
  (noite/chuva, piso molhado), LOD #71/#72.
- QA visual v5.15.0 no site publicado (navegador): badge v5.15.0 após
  recarga (deploy propagando); rede segmentada com desvios contornando
  guindaste/tanques/moonpool/estoque, sem travessia sobre moonpool ou
  pipe rack; borda verde LLL visível no zoom; setas ao longo das faixas
  (nunca transversais — contestação ao Gemini confirmada); noite com
  faixas legíveis e balizadores perceptíveis no zoom (tênues de longe).
  Observações não confirmadas: ponta afunilada junto ao estoque de tubos
  em direção à acomodação (possível leitura da seta/pad em silhueta —
  geometria medida está dentro do convés), trecho encostando no canto do
  zebrado do moonpool, e uma carga com texturas ausentes no navegador de
  automação (limitação do ambiente; geometria visível). Cintilação não
  avaliável em captura estática.

### v5.16.0 contêineres/cestas offshore DNV (2026-12-18, ciclo automático, issue #80)
- As 6 caixas lisas de 12,2 × 2,9 × 2,9 m viraram contêineres offshore
  DNV 2.7-1 / EN 12079 de 20 pés (6,06 × 2,44 × 2,59 m, MGW 12.000 kg):
  corrugação lateral, portas duplas com barras de travamento e alavancas,
  corner castings + montantes, placa de identificação (canvas: código,
  DNV 2.7-1, MGW/TARE), pad eyes inclinados à tração do sling, trilhos
  de base. Uma unidade empilhada com stacking pads, bridge clamps e
  correntes de peação aos tie-downs. Duas cestas abertas 6,0 × 2,4 × 1,2 m
  (laterais vazadas, subs/pup-joints + caixas de ferramenta). Laydown
  demarcado no piso com tie-downs flush sob cada unidade.
- Posições remedidas contra `NAV_OBSTACLES`: fora dos guinchos de popa,
  do KO drum/filtros e das rotas de fuga; footprints atualizados e as 4
  sobreposições documentadas de contêiner removidas (não existem mais).
  Classificação: dimensões/ferragens REFERÊNCIA TÍPICA; arranjo HIPÓTESE.
- Revisão cruzada Gemini (API 3.8 Flash; modelo padrão 503,
  `docs/research/gemini-{plano,review}-conteineres-v516.txt`): plano
  RECUSADO — twistlock ISO proibido em convés aberto de unidade flutuante
  (DNV 2.7-1/IMO MSC/Circ.860), cesta de 6 m não leva drill pipe Range 2,
  MGW offshore 10–15 t (não ISO), pad eyes alinhados ao sling. Correções
  aplicadas; review do diff APROVADO sem bloqueadores.
- Testes: node --check em todos os JS/scripts; test-avatar 63/63 (BFS e
  sobreposições — cesta reposicionada após bloquear a conexão da popa);
  test-escape-routes OK. Verificação visual no site publicado neste ciclo.
- Próxima fila: #81 (noite/chuva, piso molhado), #82 (ancoragem residual),
  LOD #71/#72. Issue #80 segue aberta (piso/guarda-corpos restantes).
- QA visual v5.16.0 no site publicado (navegador): badge v5.16.0 após
  recarga (deploy propagando); cena sem erro; contêineres menores
  coloridos com corrugação perceptível, empilhado teal sobre azul a
  bombordo de popa sem flutuação, cestas abertas com carga visível,
  laydown amarelo legível de cima; sem interpenetração com
  guinchos/estoque. Ressalvas: portas de extremidade não nítidas na
  luz/resolução do QA e convés muito escuro limitando detalhe fino;
  leitura de deslocamento longitudinal do empilhado não confirmada
  (mesmo centro x/z no código).

### v5.17.0 noite/chuva no convés: piso molhado, poças→imbornais, popa iluminada (2026-12-18, ciclo automático, issue #81)
- Piso molhado de verdade: com chuva, o material do casco/convés
  (hullMat) vai de roughness 0,52→0,40 e envMap 1→1,2, e o M.deck
  (drill floor/PSV) de 0,95→0,45 com cor 28% mais escura — brilho
  especular controlado sem virar espelho; restauração determinística
  ao desligar, no raio-X e submerso (`applyWet` em weather.js).
- Poças refeitas: saíram o oval preto interno de popa e o metalness
  0,35 (água é dielétrica); agora cor azul-acinzentada, metalness 0,
  roughness 0,05, centros encostados na borda (z=±18,7) alinhados aos
  imbornais, com filete de escoamento até a grelha. Imbornais ganharam
  boca escura rebaixada + grelha de 5 barras instanciada (1 draw call).
  Fichas reforçam: área de processo drena p/ slop, não p/ o mar.
- Noite sem ponto cego de popa: 2 floodlights novos em (-92, ±19,2)
  (emissivo+halo, sem PointLight novo — orçamento mobile de 4 luzes
  reais mantido) e preenchimento noturno reforçado (hemi 0,16→0,21,
  lua 0,32→0,38) p/ bases de contêineres/sombras menos pretas.
  Classificação: arranjo TÍPICO, intensidades HIPÓTESE visual.
- Revisão cruzada Gemini (API 3.5 Flash-Lite; modelo padrão timeout
  240 s; `docs/research/gemini-{plano,review}-noite-chuva-v517.txt`):
  plano APROVADO COM RESSALVAS — aceitos metalness 0, manter 4
  PointLights e filete mais alto/offset maior; parcialmente aceito o
  hullMat compartilhado (molhado moderado 0,40 em vez de 0,30, sem
  separar a geometria do casco nesta fatia); contestado "filete
  longitudinal" (filetes são transversais, em z, rumo ao imbornal).
  Review do diff RECUSOU por 2 bugs que não existem no código:
  cor do M.deck é `copy(base).multiplyScalar` (sem acúmulo) e
  hullMat já vem de `userData.origMaterial` — contestados com evidência.
- Testes: node --check em todos os JS/scripts; test-avatar 63/63;
  test-escape-routes OK. Verificação visual no site publicado neste ciclo.
- Próxima fila: #82 (ancoragem residual), #80 restante (piso/
  guarda-corpos), LOD #71/#72. Issue #81 segue aberta até o QA
  confirmar os critérios (inclusive flicker em órbita contínua).
- QA visual v5.17.0 no site publicado (navegador): badge v5.17.0 após
  recarga, cena íntegra, chuva visível e retorno ao dia limpo. Porém
  poças/filetes/grelha não foram discerníveis (convés escuro na vista
  do QA) e a ponta da popa seguiu quase preta à noite — emissivo+hemi
  não bastaram. Correção v5.17.1 no mesmo ciclo: poças maiores/mais
  claras com emissivo azulado leve e opacidade maior; floodlights de
  popa ganham PointLight real (430; total 6 luzes pontuais, torre
  segue só emissiva) — a recomendação do Gemini de manter 4 luzes foi
  superada pela evidência do QA e pela regra de qualidade visual.
  Ressalva pré-existente observada: convés/casco muito escuros em
  silhueta na vista diurna do navegador de automação (texturas já
  faltaram nesse ambiente em QA anterior) — não mexido nesta fatia.
- Reverificação v5.17.1 (navegador): badge ok, popa noturna iluminada
  e legível até a extremidade (ponto cego resolvido). Poças ainda não
  discerníveis no QA (a renderização do ambiente degrada p/ silhueta
  escura após minutos). v5.17.2 reforça emissivo/opacidade das poças
  sem nova rodada de navegador neste ciclo; legibilidade das poças
  segue não confirmada visualmente e a #81 permanece aberta.

### v5.18.0 ancoragem residual: caminho da amarra, âncora HHP, cabeços/defensas (2026-12-18, ciclo automático, issue #82)
- Caminho contínuo por linha (raio-X mooring): tambor → stopper
  (proa/popa, amarra) ou rolete guia novo (meia-nau, cabo de aço
  direto ao tambor) → fairlead com manilha → catenária tangente ao
  fundo → manilha → olhal da âncora. Amarra enrolada visível no
  tambor no modo realista (linha estivada). Elos instanciados
  (86, 1 draw call) nas extremidades: torus R=0,13 m/tubo 0,04 m
  alongado 1,45× ≈ elo Ø80 mm (0,48 × 0,29 m).
- Âncora caixa virou HHP tipo Stevpris Mk6 15 t (tabela Viking/
  Vryhof B=6,68 m, unha 4,26 m, H=2,61 m — REFERÊNCIA TÍPICA):
  unha em V com toe enterrado, estabilizadores, haste de duas
  chapas, pino de coroa, olhal, faixa amarela, monte de sedimento.
- Correções de arranjo achadas na medição: stoppers de proa
  (100,±10,5)→(107,±10,4) entre guincho e fairlead (antes a amarra
  voltaria para trás cruzando o guincho); fairlead de meia-nau de
  ré (-88,±19,2)→(-82,±19,2) e cabeço PSV -84→-80, fora da
  fileira de balsas (x -92..-84,2, z ±18,6); roletes guia em
  (60,±19,7)/(-68,±19,6) com footprint em NAV_OBSTACLES, fora das
  rotas de fuga.
- Cabeços consolidados numa família só (20 pares, base/cap/barra/
  placa SWL 100 t canvas): pares simples de ship.js migrados p/
  mooring-instruments; par x=100 removido (z=±19,6 flutuava fora
  do casco afilado, meia-boca ~18,0 m em x=100).
- Defensas consolidadas em deck-logistics: 6 Yokohama Ø3,3×6,5 m
  (ISO 17357) penduradas no costado (z=23,2) com rede de correntes,
  olhais, válvula e retenção em V (convés + padeye); antes esferas
  8,3×4,4 m em z=44 não encostavam em nenhum casco (PSV em DP a
  ~47 m). Iluminação noturna de popa já entregue na v5.17.x.
- Revisão cruzada Gemini (API 3.5 Flash-Lite; modelo padrão
  timeout 240 s; `docs/research/gemini-{plano,review}-ancoragem-v518.txt`):
  plano APROVADO COM RESSALVAS — aceitos elos menores, defensas
  Yokohama reais e roletes nas linhas longas; SWL 100 t (faixa
  100–200 t dele, HIPÓTESE) em vez dos 64 t propostos; contestado
  rolete obrigatório na popa (10 m suspensos é arranjo comum).
  Review do diff APROVADO sem bloqueadores.
- Testes: node --check em todos os JS/scripts; test-avatar 63/63;
  test-escape-routes OK; harness runtime com Three real
  (ship+mooring+deck-logistics: 41 peças, IDs únicos, metadados
  completos, 86 elos). Verificação visual no site publicado neste
  ciclo (mexeu em visual de convés/costado).
- Próxima fila: #80 restante (piso/guarda-corpos), LOD #71/#72,
  #81 (legibilidade das poças). Issue #82 segue aberta até o QA
  confirmar os critérios no site.
- QA visual v5.18.0 no site publicado (navegador): badge v5.18.0
  após propagação do deploy; raio-X só "Ancoragem auxiliar" com
  caminho de convés guincho→stopper→fairlead contínuo e legível,
  8 catenárias até âncoras com haste+unha larga (não caixas),
  defensas como cilindros com anéis pendurados junto ao casco
  (sem esfera flutuante), anéis do tambor visíveis; noite com popa
  legível. Não discernível no realista diurno: costado em silhueta
  preta no navegador de automação (limitação já registrada na
  v5.17) — placa SWL e afastamento exato das defensas não
  confirmados visualmente. Ressalvas: quebra angular da catenária
  junto à âncora (corrigida na v5.18.1 com ponto intermediário a
  38 m do olhal + monte de sedimento escurecido, sem nova rodada
  de navegador neste ciclo); objeto escuro com detalhe laranja
  atrás da popa com linha vermelha, não identificado e fora do
  diff desta fatia (observação não confirmada); paióis amarelos
  "flutuando" no raio-X isolado são artefato do casco fantasma
  quase invisível (item já listado na issue).

### v5.19.0 piso do convés e guarda-corpos (2026-12-18, ciclo automático, issue #80)
- Escala de chapa humana: UV do casco/convés de tile 14 m (chapa
  3,5 × 3,5 m) para fiadas longitudinais de 2,5 m com chapas de ~10 m
  (UV x/40, z|y/10; tampas de extremidade no plano YZ com u=z/10).
  Classificação: fiada REFERÊNCIA TÍPICA (2,5–3,5 m), comprimento e
  textura HIPÓTESE visual. Ficha do casco atualizada.
- Escotilhas de acesso: 6 unidades 1,0 × 1,0 m com gola de 150 mm,
  tampa com junta, dobradiças, dogs, volante e placa (VOID/TQ LASTRO/
  PAIOL), faixa amarela ao redor. Posições de fonte única
  (`DECK_HATCHES` em nav-zones.js), folga ≥1,6 m de footprints e
  ≥2,2 m das rotas; footprint no avatar. Tampa flush de 0,03 m foi
  recusada na revisão (estanqueidade/tropeço).
- Grade de tie-downs flush no convés de carga de popa: malha
  3,0 × 2,44 m (módulo DNV 20 pés; 6 × 4 m recusado), 110 soquetes
  Ø0,24 m com anel D deitado, instanciados (2 draw calls), filtrados
  contra footprints, rotas de fuga e laydowns já demarcados
  (`deckTieDownPoints()` puro em nav-zones.js). Contato com o piso:
  plinto/skid físico sob contêineres, cestas e saias nos silos — plano
  de AO falso flutuante recusado na revisão.
- Guarda-corpos: perímetro fechado na popa seguindo a borda até o
  transom (antes aberto); portões rígidos de embarque de 1,2 m nas
  estações de balsa (x≈-89, trava rápida, placa BALSA/LIFE RAFT, sem
  toe plate no vão); corrente removível com catenária só no vão
  central de trabalho da popa; faixas retrorrefletivas no corrimão a
  cada ~6 m (emissivo 0,07, instanciadas). Portão de contrabordo p/
  PSV recusado (transferência por guindaste em DP, não passadiço).
- Revisão cruzada Gemini (API 3.5 Flash-Lite;
  `docs/research/gemini-{plano,review}-piso-v519.txt`): plano APROVADO
  COM RESSALVAS — aceitas gola 150 mm, malha 3,0 × 2,44, sem AO falso,
  portão rígido de balsa, sem portão de contrabordo, emissivo baixo;
  arbitragem na chapa (2,5 m de fiada × ~10 m de comprimento em vez de
  2,0 × 2,0 ou 3,0 × 3,0). Review do diff APROVADO COM RESSALVAS;
  ressalva de UV das tampas corrigida com u=z/10 (x é constante na
  tampa, x/40 sugerido não resolveria).
- Testes: node --check em todos os JS/scripts; test-deck-fittings novo
  (6 escotilhas, 110 tie-downs, folgas e bloqueio do avatar) OK;
  test-escape-routes OK; test-avatar 63/63. Verificação visual no site
  publicado neste ciclo (mexeu em piso/guarda-corpos).
- Próxima fila: LOD #71/#72, #81/#86 (poças/chuva), #85 (exposição
  diurna). Issue #80 segue aberta até o QA confirmar os critérios.
- QA visual v5.19.0 no site publicado (navegador): badge v5.19.0 após
  recarga; fiadas finas sem moiré grosseiro; guarda-corpo fechando o
  transom com vão central, plintos sob contêineres, grade de soquetes
  e escotilhas com volante vermelho discerníveis; noite com faixas do
  corrimão perceptíveis sem neon e popa iluminada. Placa BALSA/LIFE
  RAFT não discernível na resolução do QA. Bug achado (pré-existente,
  exposto ao olhar a popa): tampas de extremidade do casco com winding
  invertido — transom invisível de ré (via-se através do casco abaixo
  do convés, placa de nome flutuando). Correção v5.19.1 no mesmo ciclo:
  winding das duas tampas invertido p/ fora (normal conferida por
  cálculo; sem nova rodada de navegador neste ciclo). Observação fora
  da fatia: placa branca em branco no costado de proa (issue #52).

### v5.20.0 calibração de luz dia/noite (2026-12-18, ciclo automático, issue #85)
- Dia: elevação solar 24°→36°, turbidity 5,5→4,0, rayleigh 1,6→2,2,
  exposição 0,62→0,55, sol 2,6→2,4, hemi 0,85→1,0 com ground 0x2a4a5a
  (superestrutura sem estourar, casco sem fechar). Horizonte: fog diurno
  700–2600→500–1900 m, cor 0xa8c8de casada ao Sky; noite mantém alcance.
- Sombras: caixa 380→320 m (texel ~15,6 cm no mapa 2048, mantido),
  normalBias 1,2→0,6, bias -0,0002 — contato legível sem perder o navio
  (228 m + sombra a 36°).
- Noite: exposição 0,95→0,85 (sem tom rosado), hemi 0,21→0,26, lua
  0,38→0,34; disco lunar com halo aditivo na direção da luz (azim+160,
  elev 42°, fog:false, some no raio-X/submerso). Overcast: alvo de
  exposição 0,52→0,48 p/ manter o degrau com o novo DAY.
- Revisão cruzada Gemini (API 3.5 Flash-Lite; plano 503 em 3 modelos,
  diff revisado — `docs/research/gemini-{plano,review}-luz-v520.txt`):
  APROVADO COM RESSALVAS (visibilidade da lua em 3 pontos = mesmo padrão
  das estrelas; overhead por frame desprezível). Sem bloqueadores.
- Testes: node --check em todos os JS/scripts; test-avatar 63/63;
  test-escape-routes OK; test-deck-fittings OK.
- QA visual v5.20.0 no site publicado (navegador): badge confirmado após
  propagação do deploy. A renderização degradou p/ silhueta escura
  (limitação conhecida do navegador de automação, v5.17–v5.19): casco/
  superestrutura/sombra de convés não avaliáveis; noite sem tom rosado
  (PASS parcial) e casco fora dos floodlights segue silhueta no QA; lua
  não enquadrável (42° acima do limite de inclinação da órbita — não
  confirmada nem negada). Céu ainda pálido junto ao horizonte e linha do
  horizonte nítida no QA — parte pode ser artefato da degradação, mas
  #85 segue aberta p/ confirmação em aparelho real antes de nova rodada
  de valores. Próxima fila: #81/#86 (poças/chuva), #88/#87, LOD #71/#72.

### v5.21.0 chuva/spray/poças legíveis (2026-12-18, ciclo automático, issue #86)
- Chuva: 2.600→5.200 gotas (mesmo 1 draw call LineSegments), alfa
  0,62→0,72 dia / 0,38→0,44 noite, atenuação por distância no shader
  (reforço leve <120 m, fade até 0,35× em 380 m) contra ruído ao longe
  e overdraw. Inclinação ~28° e comprimento dos riscos inalterados.
- Spray: 950→1.500 pontos, tamanho máximo 58→34 px e núcleo mais
  definido (smoothstep 0,5→0,18) — nuvem de gotas, não fita de espuma;
  noite alfa 0,36→0,55 e cor 0x4d687d→0x8fb0c4. Altura 2–6 m mantida
  (TÍPICO). Poças: opacidade 0,85 dia/0,78 noite, envMap noite
  1,3→1,8, emissive noturno quente 0x5a4526 casado aos floodlights
  reais da cena (0xffdfae no main); dia mantém azul-acinzentado.
- Revisão cruzada Gemini (API 3.5 Flash-Lite;
  `docs/research/gemini-{plano,review}-chuva-v521.txt`): plano e diff
  APROVADOS COM RESSALVAS — aceitos alfa noturno moderado (0,44, não
  0,50) e envMap 1,8 (não 2,0); contestado "âmbar incoerente" com
  evidência (floodlights são quentes no código). Ressalva restante:
  fill-rate mobile com 5.200 gotas — validar FPS em aparelho real.
- Testes: node --check em todos os JS/scripts; test-avatar 63/63;
  test-escape-routes OK; test-deck-fittings OK.
- Próxima fila: #88 (fundo do mar/fog submerso), #87 restante (PSV:
  ponte acesa/carga; defensas já resolvidas na v5.18), LOD #71/#72.
  Issue #86 segue aberta até QA visual confirmar os critérios.
- QA visual v5.21.0 no site publicado (navegador, 2 tentativas):
  badge v5.21.0 confirmado após propagação, mas a cena não montou no
  navegador de automação (overlay "Montando o NS Abissal…" por >90 s
  nas duas tentativas; na v5.20.0, minutos antes, já renderizava só
  silhueta escura — degradação conhecida do QA desde a v5.17).
  Chuva/spray/poças NÃO verificados visualmente. Contraprova local:
  todos os 29 assets publicados retornam 200 e harness runtime com
  Three real executou buildWeather + callback animado (chuva
  dia/noite/desligar/raio-X) sem erro — sem evidência de regressão
  desta fatia; confirmar em aparelho real. #86 segue aberta.

### v5.22.0 fundo do mar e transição de superfície (2026-12-18, ciclo automático, issue #88)
- Fog/background contínuos por profundidade (main.js +
  `underwaterFogFactors` puro em `js/seafloor-math.js`): depthK 0 em
  y=2 (valores de superfície, sem pop ao cruzar) → 1 a y=-14 (teal
  raso 0x0d4258, near 45/far 780 — fundo a ~175 m não apaga mais);
  deepK escurece até o leito (0x041a2a, near 35/far 600: manifold a
  ~100 m com ~12% de fog, borda do leito dissolvida). Raio-X com a
  mesma transição. Acima da água em regime estável o main não escreve
  no fog (weather.js segue dono do overcast); `registry.cameraY/
  underwater` publicados por frame e weather detecta submerso já em
  y<2 (antes near<150, que com o fog contínuo só ocorreria a ~-10 m).
- Leito: plano 1.280 m 64×64 com relevo determinístico (senos, máx
  2,33 m, achatado a 0,23 m junto ao poço), vertex colors de sedimento
  escurecendo p/ a cor do fog fundo na borda (sem corte seco do disco
  Ø840). Rochas: 64 semeadas (mulberry32, idênticas a cada load),
  icosaedros deformados flat-shading em material de rocha (antes:
  esferas em aço com Math.random), fora do poço/manifold, apoiadas no
  relevo. Marine snow: 900 partículas semeadas caindo 0,22–0,62 m/s,
  só submerso no realista, sem raycast. Superfície vista de baixo:
  plano BackSide y=-1,5 com cáustica procedural (alfa dia 0,34/noite
  0,10, piso de 30% no leito p/ silhueta da superfície estilo ROV),
  invisível de cima e no raio-X. Classificação: relevo/sedimento
  HIPÓTESE visual, marine snow/cáustica REFERÊNCIA TÍPICA (ficha da
  peça `seabed` atualizada).
- Revisão cruzada Gemini (API; plano 3.5 Flash-Lite, diff 3.8 Flash
  após 503 no Flash-Lite; `docs/research/gemini-{plano,review}-fundo-v522*`):
  plano APROVADO COM RESSALVAS — aceitos far do fundo 600, cáustica a
  y=-1,5 só submerso, malha 64×64 (não 96×96), `registry.cameraY`,
  matemática pura testável; contestado "near 45 embaça a 100 m"
  (fator de fog 7,5%). Diff APROVADO COM RESSALVAS — atribuição
  duplicada de `registry.cameraY` removida, cache-bust no bump;
  piso de 30% da cáustica mantido (silhueta, não escuridão total).
- Testes: node --check em todos os JS/scripts; test-seafloor novo
  (determinismo, exclusões, relevo, fog monotônico sem pop) OK;
  test-avatar 63/63; test-escape-routes e test-deck-fittings OK;
  harness runtime com Three real (drilling+weather, frames
  superfície→fundo→noite→raio-X) sem erro.
- Próxima fila: #87 restante (PSV: ponte acesa/carga), LOD #71/#72,
  #85/#86 aguardando confirmação visual em aparelho real. Issue #88
  segue aberta até QA visual confirmar os critérios.
- QA visual v5.22.0 no site publicado (navegador): badge v5.22.0;
  cena montou (overlay sumiu em ~1–2 min nesta sessão) e renderizou
  o navio, ainda escuro/contra-luz no QA (degradação conhecida) e mar
  pálido espelhado na vista inicial. Submersão: órbita clampa no
  horizonte (não desce abaixo da superfície só arrastando — limitação
  pré-existente do OrbitControls); afastando o zoom, coluna d'água
  inteira em degradê teal gradual (não mais tela opaca), riser,
  partículas claras, fundo arenoso e conjunto BOP/manifold visíveis
  ao longe. Voo pela busca "BOP" colocou a câmera no fundo: BOP
  detalhado, manifold, ROV com luzes, leito marrom-acinzentado com
  rochas escuras e marine snow no teal escuro — critérios da #88
  confirmados nesta fatia, exceto descida livre por órbita (fica
  como ressalva da issue). Interação muito lenta no navegador de
  automação (arrastos de dezenas de segundos).

### v5.23.0 PSV — ponte acesa e carga detalhada (2026-12-18, ciclo automático, issue #87)
- Ponte/cabines do PSV acesas à noite: vidros frontais/laterais da ponte,
  janelas de cabines (3 fileiras laterais + face de ré) em material próprio
  registrado em `registry.windowMats` (emissive quente 2,2 à noite, mesmo
  mecanismo da acomodação do sonda). Floodlights de trabalho na face de ré
  da superestrutura voltados ao convés de carga (lente em `deckLampMats` +
  halo noturno, sem PointLight novo). Luzes de navegação já existiam.
- Carga detalhada substituindo caixas lisas 12,2 m e cilindros Ø4,4 m:
  10 contêineres offshore DNV 2.7-1 de 20 pés (6,06 × 2,44 × 2,59 m,
  corrugação, corner castings, pad eyes, portas com barras, placa MGW
  voltada ao sonda) em 1 só altura, peados por correntes dos castings aos
  tie-downs; 4 tanques de convés horizontais Ø2,4 × 6,0 m em berços
  (LAMA/BASE OIL/DIESEL/LAMA, boca de visita, respiro, peação); cesta
  aberta 6 × 2,4 × 1,2 m com subs. Ficha da peça `psv` atualizada com
  classificação (dimensões/1 alto REFERÊNCIA TÍPICA DNV 2.7-1/UT 755;
  posições HIPÓTESE).
- Revisão cruzada Gemini (API 3.5 Flash-Lite;
  `docs/research/gemini-{plano,review}-psv-v523.txt`): plano APROVADO COM
  RESSALVAS — aceitos 1 alto (visibilidade de ré/peação) e tanques
  horizontais Ø2,4 × 6,0 (silos verticais ficam sob o convés); contestado
  "faltam luzes de navegação" (já modeladas com halo). Diff APROVADO COM
  RESSALVAS — aceito afastar a cesta da popa (x -34 → -31,5); contestadas
  colisão tanque×cabeços (z=2,6 × z=±8,7, sem sobreposição) e interferência
  aérea do tanque (sem estrutura sobre o convés de carga).
- Testes: node --check em todos os JS/scripts; test-avatar 63/63;
  test-escape-routes, test-deck-fittings e test-seafloor OK; harness
  runtime do builder do navio (stub de Three) sem erro — PSV 770 meshes,
  windowMats/deckLampMats registrados, callbacks animados OK.
- Próxima fila: LOD #71/#72, #85/#86 aguardando confirmação visual em
  aparelho real. Issue #87 segue aberta até QA visual confirmar.
- QA visual v5.23.0 no site publicado (navegador): badge v5.23.0 após
  recarga; busca "PSV" voou até a embarcação (clique trocou p/ raio-X,
  retorno manual ao Realista). Dia: contêineres coloridos em 1 altura com
  corrugação visível, 4 tanques brancos horizontais em berços, cesta
  laranja na popa identificável. Rótulos dos tanques NÃO discerníveis do
  lado visível (placa fica no bordo voltado ao sonda, -z; QA olhou o outro
  bordo) — não confirmado visualmente. Noite: janelas de cabines acesas em
  tom quente em fileiras, faixa da ponte acesa creme (panos individuais
  não discerníveis), luz verde de boreste clara e brancas de mastro/popa;
  vermelha de bombordo não confirmada neste ângulo; floodlights como
  pontos brilhantes, sem poça de luz distinta sobre o convés (esperado:
  lente emissiva + halo, sem PointLight novo). Issue #87 segue aberta.

### v5.24.0 detalhe sob demanda: loader + telas da ponte (2026-12-18, ciclo automático, issues #71/#72/#73 parcial)
- Fundação LOD: `js/detail-loader.js` com distância efetiva à esfera da
  zona, tamanho aparente, frustum, histerese, throttle de 200 ms, estados
  idle/loading/active/grace/disposing, token de geração contra corrida de
  `import()`, erro com cooldown, grace de 20 s, LRU de 3 zonas (ativa nunca
  é despejada) e limpeza de pickables/animated/recursos próprios.
  `ctx.own()` é a única via de dispose: materiais `M.*` e geometrias
  cacheadas compartilhadas com o macro nunca são descartados.
- Catálogo simétrico: `unregisterPart(object, id)` remove por referência
  de objeto, nunca só pelo `partId` — subpeça de detalhe pode reusar o id
  macro sem apagar o macro/batch ao descarregar. Índice de busca/árvore do
  `main.js` virou reconstruível (`refreshPartCatalog`) para zonas futuras
  com peça nova; ficha de peça removida fecha sozinha.
- Texturas progressivas: `js/details/screen-textures.js` com DP, ECDIS,
  radar, conning, CCTV e status/alarmes em CanvasTexture 512 sRGB
  (anisotropia limitada a 8 e ao aparelho), mostrador e etiqueta 256,
  `redraw` reusando canvas e `dispose()` idempotente. Sem asset externo.
- Primeira zona real `bridge-screens` (âncora [89,5; 44,5; 0], raio 21 m,
  entra a 14 m efetivos ou 55% da altura da tela, sai a 30 m/38%): import
  dinâmico com `?v=` propagado, 18 faces frontais + 2 de asa sobre os
  consoles macro existentes, textura compartilhada por tipo (6 texturas,
  6 materiais, 2 geometrias próprias), sem sombra e com raycast desativado
  para o clique seguir no console macro. Grupo filho do navio (balança
  junto); ativação reaplica raio-X/corte para nascer no estado visual
  atual. Conteúdo das telas REFERÊNCIA TÍPICA/HIPÓTESE; DP3/6 azimutais
  são do projeto (ficha `bridge-consoles` atualizada).
- Revisão cruzada Gemini (API; plano e diff 3.5 Flash-Lite após 503/
  desconexão do 3.8 Flash; `docs/research/gemini-{plan,review}-detail-loader-v524.txt`):
  plano APROVADO COM RESSALVAS — aceitos token de geração, unregister por
  objeto, `own()` estrito, offset físico + polygonOffset e textura por
  tipo; picking resolvido com raycast desativado na face detalhada. Diff
  APROVADO COM RESSALVAS sem bloqueadores — comentário da base vetorial
  explicitado e cooldown contado da falha observada.
- Testes: `scripts/test-detail-loader.mjs` novo (puras/histerese/frustum,
  ciclo completo, sair durante loading, erro+cooldown, LRU, catálogo sem
  apagar macro, texturas e ponte com stubs) OK; node --check em todos os
  JS/scripts; test-avatar 63/63; test-escape-routes, test-deck-fittings e
  test-seafloor OK; git diff --check OK.
- Próxima fila: interior completo da ponte (#73), estação de válvulas
  reutilizável (#74) provando reuso/LRU com segunda zona, QA de memória
  5× entra/sai em aparelho real (#71/#72) e #85/#86 aguardando confirmação
  visual. Issues #71/#72/#73 seguem abertas.
- QA visual v5.24.0 no site publicado (navegador): primeira carga ainda
  v5.23.0 (deploy/cache), após recarregar badge v5.24.0 e cena montada sem
  erro óbvio. Busca "consoles" voou à ponte e ligou raio-X DP (consoles/
  telas magenta translúcidos, sem conteúdo realista vazando). No realista,
  pela frente veem-se sobretudo os versos lisos das telas pelo vidro;
  orbitando para lateral/ré, faces detalhadas discerníveis e diferenciadas
  (ECDIS/carta, radar com anéis/varredura, conning e status foram os mais
  claros; DP/CCTV não identificados um a um com segurança). Noite: telas
  seguem acesas/distinguíveis pelo vidro e retorno ao dia OK. Corte lateral
  ligou/desligou sem travar nem vazamento visível na ponte. Recentrar e
  voltar aos consoles sem erro óbvio. Não verificados: rede/console/
  memória interna e enquadramento estável ideal de ré por fora (órbita da
  automação lenta; uma órbita grande atravessou a ponte).

### v5.25.0 estação de válvulas reutilizável — segunda zona LOD (2026-12-18, ciclo automático, issue #74)
- `js/details/valve-station.js`: construtor parametrizável (posição/
  rotação, sistema dono, tag base, nº de ramais, cor de serviço, skid
  macro) instanciado no choke manifold (-14, convés, z=16), dentro do
  footprint já bloqueado no nav-zones — avatar e rotas intactos. Zona
  `valve-station-choke` (âncora [-14,22,16], raio 4, entra a 8 m
  efetivos/50% da tela, sai a 18 m/32%), partId macro `choke-esd`
  reusado com metadados atualizados (REFERÊNCIA TÍPICA/HIPÓTESE).
- Detalhe: anéis de flange + 147 parafusos/porcas hex num único
  InstancedMesh, 3 manômetros (mostrador canvas compartilhado, ponteiro
  em malha fina, bloco com snubber + válvula agulha — sem sifão pigtail
  em linha HP), etiquetas XV-101..103, placa da estação, setas de fluxo
  no header, suportes/berços, dreno fechado frontal com válvula (sem
  balde em linha de 15.000 psi), isolamento de alumínio com cintas num
  ramal, caixa de fim de curso + solenóide na ESD e drip tray sob o
  atuador. Zona inteira em ~20 draw calls (orçamento ≤40), microdetalhe
  sem castShadow, recursos próprios via ctx.own().
- Revisão cruzada Gemini (API; plano 3.5 Flash após 503 do Flash-Lite,
  diff Flash-Lite após timeout do Flash;
  `docs/research/gemini-{plan,review}-valve-station-v525.txt`): plano
  APROVADO COM RESSALVAS — aceitos snubber em vez de sifão, dreno fechado
  + drip tray, folga radial anti-z-fighting e teste com duas instâncias
  parametrizadas. Diff APROVADO COM RESSALVAS — aceita proporção da
  placa (canvas 2:1); contestados parafusos "desalinhados" (paralelos ao
  eixo do tubo é o correto num flange) e o leak de textura (ctx.own já
  registra para dispose no loader).
- Testes: test-detail-loader estendido (duas instâncias opostas com
  recursos disjuntos, dispose de A sem afetar B, duas zonas vivas e LRU
  forçado despejando a zona em grace, nunca a ativa) OK; node --check
  em todos os JS/scripts; test-avatar 63/63; test-escape-routes,
  test-deck-fittings e test-seafloor OK; git diff --check OK.
- Próxima fila: interior completo da ponte (#73), reuso da estação em
  lama/firewater/lastro (#74 restante), QA de memória 5× entra/sai em
  aparelho real (#71/#72) e #85/#86 aguardando confirmação visual.
  Issues #71/#72/#74 seguem abertas.
- QA visual v5.25.0 no site publicado (navegador): badge v5.25.0 após
  recarga (deploy propagando) e cena montada; busca "choke" voou ao
  manifold e ligou o raio-X com a ficha correta. No Realista de perto a
  vista ficou escura/ocluída por equipamentos vizinhos e o detalhe novo
  (manômetros, tags, placa, flanges, dreno, isolamento) NÃO foi
  discernível neste QA — não confirmado visualmente, sem evidência de
  geometria duplicada/textura esticada/tela preta. Recargas seguintes
  mostraram a degradação conhecida do navegador de automação (mar
  pálido espelhado, navio em silhueta) e lentidão severa de captura de
  perto; a zona tem ~20 draw calls medidos em teste, mas o custo real
  no aparelho fica para o QA de memória (#71/#72). Issue #74 segue
  aberta até confirmação visual do close-up.

### v5.26.0 interior detalhado da ponte — terceira zona LOD (2026-12-18, ciclo automático, issue #73)
- `js/details/bridge-interior.js`: zona `bridge-interior` com a mesma
  âncora/raio/histerese da `bridge-screens` ([89,5; 44,5; 0], r=21 —
  entram juntas; LRU de 3 comporta as duas + estação de válvulas),
  partId novo `bridge-interior` (sistema `dp`, metadados completos,
  REFERÊNCIA TÍPICA/HIPÓTESE). Não duplica consoles/telas/cadeiras macro:
  só acessórios fora do volume macro, com offsets anti-z-fighting.
- Conteúdo: cadeiras com apoios de braço, apoio de cabeça acima do
  encosto macro, trilhos de piso, base giratória e tapete antifadiga
  (frontais + asas transformadas pelo chanfro); teclados, trackballs e
  handsets VHF nos tampos; joystick DP 3 eixos, dial de aproamento e
  painel EDS com botões protegidos embutidos no console fixo das duas
  estações centrais; overhead de 22 m com ~42 indicadores emissivos,
  alto-falantes, relógio UTC, BNWAS com botão de reset e caixa DSC/GMDSS;
  luminárias de teto emissivas (sem PointLight nova); wipers nos 8
  painéis frontais (x≥96,2, fora do vidro) e sun blinds translúcidas em
  3 painéis (x≤95,9, dentro); planning station à ré com ECDIS canvas
  (paperless; carta de papel = licença visual), régua paralela, binóculo;
  quadro de alarmes, inclinômetro e repetidora de giro na parede do
  núcleo; extintor de CO₂ e baú estanque opaco de coletes com etiqueta.
  Repetidos instanciados por material: zona ≤32 draw calls (teste).
- Revisão cruzada Gemini (API; plano 3.8 Flash, diff 3.5 Flash-Lite após
  falha do 3.8; `docs/research/gemini-{plan,review}-bridge-interior-v526.txt`):
  plano APROVADO COM RESSALVAS — aceitos joystick/EDS no console (não no
  braço da cadeira), baú opaco em vez de armário de vidro, planning
  station paperless, offsets anti-z-fighting, BNWAS/inclinômetro/DSC.
  Diff APROVADO COM RESSALVAS — aceito `ctx.own()` nos InstancedMesh
  (dispose libera buffers de instância; a estação de válvulas tem o mesmo
  padrão e fica como follow-up); contestado mover a tela ECDIS para
  x=90,07 (intersectaria o suporte em 90,035..90,125; o plano em 90,02
  já tem folga e encara o operador a ré).
- Testes: test-detail-loader estendido (orçamento ≤32, metadados,
  dispose dos recursos próprios) OK; node --check em todos os JS/scripts;
  test-avatar 63/63; test-escape-routes, test-deck-fittings e
  test-seafloor OK; git diff --check OK.
- Próxima fila: reuso da estação de válvulas em lama/firewater/lastro
  (#74 restante), QA de memória 5× entra/sai em aparelho real
  (#71/#72/#73) e #85/#86 aguardando confirmação visual. Issues
  #71/#72/#73/#74 seguem abertas.
- QA visual v5.26.0 (navegador): a sessão de automação serviu v5.25.0
  mesmo após recarregar (deploy/cache) — busca "interior" sem resultado e
  detalhe novo não avaliável nessa build; cena degradada conhecida
  (silhueta escura, aviso de montagem persistente), sem geometria
  duplicada/esticada visível. Verificação independente logo depois
  confirmou o GitHub Pages servindo v5.26.0. Limitação registrada: peça
  de zona LOD só entra no índice de busca depois que a zona carrega
  (vale também para a estação de válvulas). Issue #73 segue aberta até
  confirmação visual do interior em sessão/aparelho real.

### Fatia issue #96 — reuso da estação de válvulas no firewater (2027-01-01, fatia da #74)
- Arquivos: `js/details/valve-station.js` (`params.meta` opcional sobrescrevendo `name/brief/detail/material/dimensions/standard`; padrão do choke preservado), `js/main.js` (segunda zona `valve-station-firewater` em bombordo `x=48`, `partId: 'fire-hydrant-port-48'`, classificação `HIPÓTESE DE PROJETO` sem alegação de pressão/vazão/cobertura), `js/nav-zones.js` (AABB `valve-station-firewater` `x=45.4..50.6`, `z=-19.7..-15.7`), `scripts/test-detail-loader.mjs` (valida metadados padrão do choke vs. `meta` de firewater sem duplicar o teste de duas zonas/LRU).
- Posição inicial `x=-72` da especificação foi corrigida para `x=48` porque bloqueava a rota de fuga `port-aft` (`z=-17,9`).
- Sem bump de versão/cache; issues #74 e #96 seguem abertas.
- Testes: `node --check`, `test-detail-loader`, `test-avatar` (63/63), `test-escape-routes`, `test-deck-fittings` e `test-seafloor` todos verdes.
- QA visual: pendente em aparelho real (close-up da estação de firewater e memória/desempenho do LOD; #74 permanece aberta).

### Fatia issue #98 — stub catalogOnly para bridge-interior antes do LOD (2027-01-01, fatia da #70/#71)
Arquivos: js/catalog.js (nova `registerCatalogEntry(meta, { focusAnchor })`, `registerPart` atualizando `existing.meta = meta` mantendo `catalogOnly`/`focusAnchor`, `unregisterPart` preservando entradas `catalogOnly` sem objetos), js/main.js (import, stub de `bridge-interior` antes do primeiro `rebuildPartIndex` com meta idêntica à de `js/details/bridge-interior.js` e `focusAnchor: [89.5, 44.5, 0]`, fallback de `focusPart` voando a ~26 m da âncora com `showFocusMarker(center)` antes de `selectPart`/`refreshSystemPanel`), scripts/test-catalog.mjs (6 casos isolados, incluindo regressão de reuso de partId macro) no singleton via ids únicos e limpeza em `finally`).
Sem bump de versão/cache; #70/#71/#73/#74 permanecem abertas.
Testes: `node --check js/catalog.js`, `node --check scripts/test-catalog.mjs` e `node scripts/test-catalog.mjs` (6/6 ok).

### Release v5.27.0 — integração de #95/#97/#99 (2027-01-01, issue #101)
- Bump mecânico `5.26.0` → `5.27.0` (badge, `?v=` de CSS/JS em todos os módulos, README); sem mudança de comportamento.
- Integra: verify POSIX fail-closed (#95), estação de válvulas de firewater reusando o construtor (#97) e stub catalogOnly do interior do passadiço na busca antes do LOD (#99).
- QA visual/memória em aparelho real segue pendente (#71/#72/#73/#74).

### Extração de lógica pura de índice/busca/foco (2027-01-01, issue #100)
- Arquivos: `js/part-index.js` (`normText`, `buildPartIndex`, `searchParts`, `planFocusFlight` sem DOM/`THREE`), `js/main.js` (delega índice, busca e planejamento de foco mantendo `SYSTEM_VIEWS` e coleta `Box3`), `scripts/test-part-index.mjs` (stub `catalogOnly` em `partIndex`/`partsBySystem.dp`, busca sem acento, ordenação por tiers, `anchor` 26 m, `box > 180` → `system-view`, caixas espalhadas e retorno `null`).
- Sem mudança de comportamento e sem bump de versão/cache (`?v=5.27.0`).
- Testes: `./scripts/verify.sh` verde (inclui `test-part-index`).

### Gate de consistência de versão/cache (2027-01-01, issue #104)
- Arquivos: `scripts/test-version-consistency.mjs` (sem dependências, roda no `verify` via `scripts/test-*.mjs`), `docs/iteracoes.md`.
- Valida badge `<span id="version">vX.Y.Z</span>` em `index.html`, `?v=` em CSS/JS locais do `index.html`, imports estáticos relativos e `three/addons/...` em `js/**/*.js` e imports dinâmicos relativos com `${ctx.versionQuery}` (ou `|| ''`), ignorando bare `three`, comentários/strings e a exceção conhecida `three/addons/loaders/KTX2Loader.js` em `js/builders.js`.
- Sem bump de versão e sem mudança de comportamento (`v5.27.0`).
- Testes: `node scripts/test-version-consistency.mjs` (`v5.27.0`, 33 arquivos `js`, index: 3, estáticos: 89, dinâmicos: 7, exceções: 1), `./scripts/verify.sh` verde e 6 testes de mutação (5 falhas esperadas com `arquivo:linha` + comentários/strings ignorados).
- **#106 (base `83028d2`)**: adicionado `scripts/test-cranes.mjs` (descoberto via `test-*.mjs`), validando estaticamente as 4 posições / 1 AHC em `js/systems/deck-logistics.js`, os 4 obstáculos `crane-*` em `js/nav-zones.js`, ausência do id legado `'cranes'` em `meta`/`registerPart` sob `js/`, ficha única `meta('deck-cranes', ...)` (`3×100 t + AHC 165 t`) e placas `'SWL 165 t'`/`'SWL 100 t'`. Sem bump de versão, sem mudança de comportamento; `#77` permanece aberta.

### Endurecimento do teste de rotas de fuga (2027-01-01, issue #108)
- Arquivos: `scripts/test-escape-routes.mjs`, `docs/iteracoes.md`.
- Novas validações via `fail()`: (1) cada seta em `ESCAPE_ARROWS` com coordenadas/ângulo finitos, dentro da faixa de algum trecho (`dist ≤ width/2`) e alinhada ao eixo desse mesmo trecho em ±30° em qualquer sentido; (2) `ESCAPE_PINCHES` exatamente `[(-38, 19.4), (56.4, 17.6), (28, -16.6), (-52, 17.6)]`; (3) ids únicos, `lllSide ∈ {-1, 1}`, `width ≥ 1,2` finito, `≥2` pontos finitos e segmentos com comprimento `>0`.
- Sem bump de versão, sem mudança de comportamento e issue #78 permanece aberta.
- Testes: `node --check scripts/test-escape-routes.mjs` e `node scripts/test-escape-routes.mjs` verdes (13 trechos, 14 setas com `dist=0,0000` e desvio `0,00°`, 4 pinches exatos).
- **#110 (fatia da #79)**: gate `scripts/test-riser-gantry.mjs` trava estoque único de risers (pilha 4+3+2, footprint dentro do obstáculo do nav e fora do corredor de fuga, ficha única) e pórtico (pernas z=5,5/16,5 dentro do guarda-corpo, placa SWL 55 t anexada). Sem bump/comportamento; #79 segue aberta.

- **Release v5.28.0 (#112)**: bump mecânico 5.27.0 → 5.28.0 (badge, `?v=`, README) integrando #100/#104/#106/#108/#110; sem mudança de comportamento, QA visual em aparelho real segue pendente onde já estava.

### Extração de matemática clima→mar/estrelas (2027-01-02, issue #114, fatia da #84)
- Arquivos: `js/sea-weather.js` (`seaWeatherParams` puro, sem DOM/`THREE`), `js/main.js` (import `?v=5.28.0` e delegação em `applyWeatherOvercastHook` mantendo cores/uniforms), `scripts/test-sea-weather.mjs` (invariantes de `starFade`, monotonicidade de `distortionScale` 7.5→15, noite fixa 3.2/`nightExposure`, fronteira `cameraY`, fora de `'real'`, clamps e fallback nullish).
- Sem mudança de comportamento e sem bump de versão/cache (`v5.28.0`); issue #84 permanece aberta para QA visual.
- Testes: `node --check js/sea-weather.js`, `node --check js/main.js`, `node --check scripts/test-sea-weather.mjs` e `node scripts/test-sea-weather.mjs` verdes.

### Gate dimensões offshore DNV e guarda-corpo (2027-01-02, issue #116, fatia da #80)
- Arquivos: `scripts/test-cargo-railing.mjs` (sem dependências, descoberto pelo `verify` via `scripts/test-*.mjs`), `docs/iteracoes.md`.
- Validações (com lexer que remove comentários `//`/`/* */` preservando offsets 1:1 e separando código de strings):
  - `CONT = { L: 6.06, W: 2.44, H: 2.59 }` exato em `js/ship.js`.
  - Ficha `pipe-deck` com `'Contêineres 6,06 × 2,44 × 2,59 m (MGW 12.000 kg)'` e `'cestas 6,0 × 2,4 × 1,2 m'`.
  - `cargoBasket` com `const L = 6.0, W = 2.4, H = 1.2`.
  - Placa em `plateMat` com `fillText('DNV 2.7-1 · EN 12079', ...)` e ``fillText(`MGW ${mgw} kg...`, ...)``, além de `offshoreContainer` passando `'12 000'`.
  - `twistlock` em `js/**/*.js`: bloqueado fora de strings/comentários (geometria/chamada/identificador) e em `id`/`name`/`fillText`/`meta`/`registerPart`; em prosa, só permitido com negação explícita.
  - `railing()` em `js/builders.js`: trilhos `[1.1, .72, .36]`, toe plate `.15` e montantes `Math.ceil(len / 1.5)`.
- Sem bump de versão, sem mudança de comportamento e issue #80 permanece aberta.
- Testes: `node --check scripts/test-cargo-railing.mjs`, `node scripts/test-cargo-railing.mjs`, `./scripts/verify.sh` verdes e 14/14 mutações capturadas (`CONT`, comentário enganoso, ficha, cesta, placa/MGW, `twistlock` em código/`id`/prosa positiva, trilhos, toe plate e espaçamento de montantes).

### Gate convés molhado/poças/imbornais (2027-01-02, issue #118, fatia da #81)
- Arquivos: `scripts/test-wet-deck.mjs` (sem dependências, descoberto pelo `verify` via `scripts/test-*.mjs`), `docs/iteracoes.md`.
- Validações (fontes como texto, comentários removidos): `puddleMat` dielétrico (`metalness 0`, `roughness 0.05`, `envMapIntensity 1.7`, `polygonOffset -3`), poças em `z=±18.7` nos `sx [-84,-60,-36,36,60]` com filete em `z=±19.75`, imbornais `x=-84..84` passo 24 com caixa em `z=±20.35` e grelha de 5 barras, `DROPS=5200`/`SPRAY=1500` e fichas únicas `wet-deck`/`deck-drains`.
- Sem bump de versão, sem mudança de comportamento/visual e issue #81 permanece aberta para QA visual.
- Testes: gate verde na master e mutações capturadas (`metalness 0.35` e poça em `side * 14` falham, revertidas), `./scripts/verify.sh` verde.
