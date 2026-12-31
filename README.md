# 🚢 NS Abissal — Navio Sonda Ultraprofundo 3D

**▶ [Abrir o gêmeo visual interativo](https://rafatrinity.github.io/abyssal-drillship-3d/)**

Reconstrução 3D hiperdetalhada e interativa de um **navio sonda (drillship) de perfuração ultraprofunda** fictício, mas tecnicamente plausível — sistema por sistema, peça por peça, com o maior nível de detalhe que conseguirmos: tubulações, cabos, válvulas, materiais, dimensões e o fluxo completo de operação.

Não existe um projeto público equivalente: os gêmeos digitais reais de drillships (Eni/Saipem Virtual Drilling Environment, laser scans de operadoras) são proprietários e fechados. Este é o nosso, aberto e construído um pouquinho por dia.

## O que já funciona (v5.26.0)

- **Modo realista** — explore o navio em mar aberto, alterne entre dia e noite e ative a chuva, a tripulação e a vida marinha. Use o corte lateral para ver o interior do casco.
- **Raio-X de sistemas** — destaque um ou vários sistemas, cada um na sua cor. A barra de fluxo leva a câmera até cada etapa do sistema selecionado.
- **Inspeção de peças** — clique na cena, abra a lista de um sistema ou busque uma peça pelo nome. A ficha reúne descrição breve e detalhada, material, dimensões e normas.
- **Explorar a pé** — caminhe pelo convés principal com o teclado ou o joystick na tela, alterne entre primeira e terceira pessoa e inspecione peças de perto.
- **Detalhes sob demanda** — aproxime a câmera para ver as telas e o mobiliário da ponte ou os manômetros e as válvulas do *choke manifold*.
- **Modos operacionais** — alterne entre perfuração, teste de poço e desconexão de emergência (EDS).
- **Teste de poço** — acompanhe o fluxo animado nas tubulações e a chama do flare. Ajuste a vazão, escolha o bordo de queima e ligue ou desligue o queimador.

## Sistemas (roadmap)

O [catálogo](js/catalog.js) classifica os oito sistemas como **detalhados**.

| Sistema | O que explorar |
|---|---|
| 🔥 Flare — queima de gases | Poço → choke/ESD → separador → KO drum → header → boom → queimador |
| 🗼 Perfuração | Pipe deck, drill floor, tensionadores, riser, BOP/LMRP e ROV |
| 🧭 Posicionamento DP | Sensores de referência, sala de controle e vetores de empuxo dos propulsores |
| ⚓ Ancoragem auxiliar | Guinchos, linhas e âncoras |
| ⚡ Energia | Geradores, quadros de 11 kV e alimentação dos propulsores |
| 🛢️ Lama e processo | Retorno pelo riser, peneiras, descarte de cascalhos, tanques e bombas de alta pressão |
| 🚨 Segurança / ESD | Detecção, rede de combate a incêndio, monitores e baleeiras |
| 🚢 Estrutura e entorno | Casco, embarcação de apoio (PSV) e fundo do mar |

Acompanhe os próximos passos no [roadmap de melhorias](docs/roadmap-melhorias.md) e nas [issues](../../issues).

## Referências técnicas

Navio fictício dimensionado pela classe real de 7ª geração: LOA 228 m e boca 42 m (hipótese de projeto), torre de ~78 m, moonpool 26 × 12,5 m (hipótese dual-activity; Stena Forth 228×42 m documenta 25,6 × 12,48 m), BOP 18¾″ × 15.000 psi, DP3 com 6 propulsores de 5.500 kW. Toda informação técnica é classificada como DOCUMENTADO, REFERÊNCIA TÍPICA, HIPÓTESE DE PROJETO ou PENDENTE DE VALIDAÇÃO. Flare conforme API 521/537 e práticas de well testing (choke 15.000 psi, KO drum, selo líquido, ponta em Inconel 625, pilotos contínuos com UV/IR, bocal Coanda, cortina d'água). Valores marcados como "típicos" são faixas de engenharia, não dados de um navio específico.

## Stack (e por quê)

**Three.js** (WebGL) + JavaScript modular sem build, publicado no **GitHub Pages**. Comparativo completo em [`docs/arquitetura.md`](docs/arquitetura.md) — resumo: é a única opção que junta realismo PBR + oceano/céu, roda no celular, hospeda grátis como site estático e é a mais fácil de IAs (Muse, Gemini, ChatGPT) gerarem e revisarem código. Unity/Unreal/Godot pesam demais para web/Pages; Babylon/PlayCanvas são ótimos, mas com ecossistema menor para este uso. Evolução prevista: Vite + TypeScript, modelos Blender → glTF/GLB otimizados (Meshopt/KTX2), bloom seletivo no raio-X e WebGPU quando estabilizar no Android.

## Estrutura

```text
index.html                      página, controles e mapa de imports
package.json                    configuração dos módulos ES para o Node.js
css/style.css                   interface principal
css/avatar.css                  controles do modo a pé
assets/textures/                texturas do casco em JPG e KTX2

js/main.js                      cena, câmera, modos de visualização e interação
js/catalog.js                   sistemas, registro de peças e metadados
js/builders.js                  materiais e primitivas de engenharia
js/ship.js                      casco, superestrutura e entorno
js/systems/                     módulos dos sistemas, logística de convés e clima
js/systems/flare.js             circuito de flare, chama e etapas do teste de poço
js/crew.js                      tripulação articulada
js/avatar-controller.js         movimento e câmera do avatar
js/avatar-pick.js               seleção de peças no modo a pé
js/avatar-ui.js                 joystick, mira e botões
js/nav-zones.js                 áreas caminháveis, obstáculos e rotas de fuga
js/seafloor-math.js             relevo, rochas e névoa submarina

js/detail-loader.js             carrega e libera detalhes conforme a posição da câmera
js/details/bridge-screens.js    telas da ponte
js/details/bridge-interior.js   mobiliário e acessórios da ponte
js/details/valve-station.js     estação de válvulas do choke manifold
js/details/screen-textures.js   texturas de telas, mostradores e etiquetas

scripts/convert-textures.mjs    conversão de JPG para KTX2
scripts/verify.sh               verificação de sintaxe do JS e execução dos testes
scripts/test-avatar.mjs         movimentação e inspeção a pé
scripts/test-deck-fittings.mjs  escotilhas e pontos de amarração de carga
scripts/test-detail-loader.mjs  carregamento e descarte de detalhes
scripts/test-escape-routes.mjs  continuidade e obstáculos nas rotas de fuga
scripts/test-seafloor.mjs       relevo e distribuição de elementos no fundo do mar
.github/workflows/ci.yml        execução do verify no GitHub Actions
docs/                           arquitetura, pesquisa, referências e roadmap
```

## Como contribuir (humanos e IAs)

1. Pegue uma issue de sistema/melhoria.
2. Cada peça nova se registra em `js/catalog.js` com descrição breve/detalhada, material, dimensões e norma — sem metadados, a peça não entra.
3. Geometria procedural com os builders existentes; modelos externos só em glTF/GLB otimizados.
4. Abra PR; revisão cruzada entre IAs antes do merge.

## Licença

MIT — use, estude e melhore. Projeto educacional; não é documento de engenharia para construção/operação real.
