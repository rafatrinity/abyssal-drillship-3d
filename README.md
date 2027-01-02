# 🚢 NS Abissal — Navio Sonda Ultraprofundo 3D

**▶ [Abrir o gêmeo visual interativo](https://rafatrinity.github.io/abyssal-drillship-3d/)**

Reconstrução 3D hiperdetalhada e interativa de um **navio sonda (drillship) de perfuração ultraprofunda** fictício, mas tecnicamente plausível — sistema por sistema, peça por peça, com o maior nível de detalhe que conseguirmos: tubulações, cabos, válvulas, materiais, dimensões e o fluxo completo de operação.

Não existe um projeto público equivalente: os gêmeos digitais reais de drillships (Eni/Saipem Virtual Drilling Environment, laser scans de operadoras) são proprietários e fechados. Este é o nosso, aberto e construído um pouquinho por dia.

## O que já funciona (v5.28.0)

- **Modo realista** — navio completo em mar aberto: casco 228 × 42 m, torre de 78 m, acomodações, helideck, guindastes, baleeiras, tripulação, peixes, ondas e balanço suave de DP.
- **Modo raio-X de sistemas** — o navio fica transparente e escuro; cada sistema ativado acende em cor fluorescente própria. Dá para acender **vários sistemas ao mesmo tempo**.
- **Sistema de flare detalhado** — fluxo completo do teste de poço: flowline → choke manifold + ESD → separador trifásico → scrubber/KO drum → selo líquido → header → booms de boreste/bombordo → queimadores em Inconel com 3 pilotos 24h, sensores UV/IR, painel de ignição e cortina d'água.
- **Chama viva** — shader de chama com vento, luz pulsante, fumaça, pilotos azuis permanentes e fluxo animado correndo pelas tubulações. Controle de vazão do teste e liga/desliga da queima.
- **Clique em qualquer peça** — descrição breve ou detalhada, material, dimensões e normas aplicáveis.
- **Barra de fluxo** — percorre as 7 etapas do flare com voo de câmera até cada equipamento.
- **Detalhe sob demanda (LOD)** — interior do passadiço, telas da ponte e estações de válvulas (choke manifold e firewater) carregam ao aproximar e descarregam ao afastar; peças de zona LOD já aparecem na busca antes de carregar e o voo até elas dispara o carregamento. QA visual/memória em aparelho real segue pendente.
- **Gates de regressão no CI** — verify confere sintaxe de todos os módulos, consistência badge/`?v=`, guindastes sem duplicação, rotas de fuga (setas na faixa, estrangulamentos declarados), estoque de risers/pórtico e índice/busca/foco do catálogo.

## Sistemas

| Sistema | Estado |
|---|---|
| 🔥 Flare — queima de gases | detalhado |
| 🗼 Perfuração (drill floor, riser, tensionadores, BOP/LMRP, ROV) | detalhado |
| 🧭 Posicionamento dinâmico DP | detalhado |
| ⚓ Ancoragem auxiliar | detalhado |
| ⚡ Energia (geradores 11 kV, quadros, VFDs e cabos) | detalhado |
| 🛢️ Lama e processo (peneiras, tanques, bombas HP, standpipe) | detalhado |
| 🚨 Segurança / ESD (firewater, detecção, abandono) | detalhado |
| 🏗️ Estrutura e entorno (casco, PSV de apoio, fundo do mar) | detalhado |

O detalhamento de cada sistema vive nas [issues](../../issues) — uma por sistema e por melhoria.

## Referências técnicas

Navio fictício dimensionado pela classe real de 7ª geração: LOA 228 m e boca 42 m (hipótese de projeto), torre de ~78 m, moonpool 26 × 12,5 m (hipótese dual-activity; Stena Forth 228×42 m documenta 25,6 × 12,48 m), BOP 18¾″ × 15.000 psi, DP3 com 6 propulsores de 5.500 kW. Toda informação técnica é classificada como DOCUMENTADO, REFERÊNCIA TÍPICA, HIPÓTESE DE PROJETO ou PENDENTE DE VALIDAÇÃO. Flare conforme API 521/537 e práticas de well testing (choke 15.000 psi, KO drum, selo líquido, ponta em Inconel 625, pilotos contínuos com UV/IR, bocal Coanda, cortina d'água). Valores marcados como "típicos" são faixas de engenharia, não dados de um navio específico.

## Stack (e por quê)

**Three.js** (WebGL) + JavaScript modular sem build, publicado no **GitHub Pages**. Comparativo completo em [`docs/arquitetura.md`](docs/arquitetura.md) — resumo: é a única opção que junta realismo PBR + oceano/céu, roda no celular, hospeda grátis como site estático e é a mais fácil de IAs (Muse, Gemini, ChatGPT) gerarem e revisarem código. Unity/Unreal/Godot pesam demais para web/Pages; Babylon/PlayCanvas são ótimos, mas com ecossistema menor para este uso. Evolução prevista: Vite + TypeScript, modelos Blender → glTF/GLB otimizados (Meshopt/KTX2), bloom seletivo no raio-X e WebGPU quando estabilizar no Android.

## Estrutura

```
index.html                  página e interface
css/style.css               visual da UI
css/avatar.css              visual do avatar
js/main.js                  cena, oceano/céu, modos realista/raio-X, seleção
js/catalog.js               registro de sistemas e peças (metadados)
js/builders.js              primitivas de engenharia (tubos, válvulas, vasos, treliças…)
js/ship.js                  casco e estrutura do navio
js/crew.js                  tripulação
js/nav-zones.js             zonas de navegação
js/seafloor-math.js         matemática do fundo do mar
js/detail-loader.js         carregamento de detalhes sob demanda (LOD)
js/details/                 detalhes carregados sob demanda (ponte, telas, estação de válvulas)
js/avatar-*.js              avatar (controller, pick, UI)
js/systems/                 sistemas: flare, perfuração, DP, ancoragem, energia,
                            lama, segurança, lastro, MGS, clima, realismo e outros
assets/textures/            texturas (JPG + KTX2)
scripts/verify.sh           verificação (sintaxe + testes scripts/test-*.mjs)
scripts/test-*.mjs          testes automatizados
orchestrator.yml            perfil do ai-orchestrator
docs/                       arquitetura, pesquisa e referências
```

## Como contribuir (humanos e IAs)

1. Pegue uma issue de sistema/melhoria.
2. Cada peça nova se registra em `js/catalog.js` com descrição breve/detalhada, material, dimensões e norma — sem metadados, a peça não entra.
3. Geometria procedural com os builders existentes; modelos externos só em glTF/GLB otimizados.
4. Abra PR; revisão cruzada entre IAs antes do merge.

## Licença

MIT — use, estude e melhore. Projeto educacional; não é documento de engenharia para construção/operação real.
