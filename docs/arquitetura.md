# Arquitetura e escolha de ferramentas

Decisão registrada em 2026-12-16, a partir de pesquisa delegada ao Gemini
(`docs/research/gemini-ferramentas.md`) e revisão do Muse.

## Pergunta

Qual ferramenta sustenta, por anos, um navio sonda 3D hiperdetalhado no
navegador: modo realista (mar, céu, pessoas, peixes), modo raio-X por
sistema (transparente + fluorescente, múltiplos sistemas), clique em peças
com metadados (material/dimensões), celular Android + desktop, código
gerado/revisado por IAs, hospedagem gratuita no GitHub Pages?

## Comparativo resumido

| Opção | Veredito |
|---|---|
| **Three.js** | ✅ **Escolhida.** PBR, oceano/céu prontos, shaders GLSL, ecossistema gigante, menor atrito para IAs gerarem código, site estático leve no Pages, roda em qualquer Android. |
| Babylon.js | Excelente e mais "engine completa" (física, GUI, inspector), mas ecossistema/comunidade menores e mais peso para o que precisamos. Plano B. |
| PlayCanvas | Ótimo editor visual e performance, porém fluxo centrado no editor/cloud dificulta o trabalho multi-IA via Git. |
| Unity WebGL | Build pesada (dezenas de MB), carregamento lento no celular, código C# menos amigável ao fluxo de agentes e ao Pages. |
| Godot (web) | Export web ainda imaturo/limitado (threads/SharedArrayBuffer no Pages é problema). |
| Unreal Pixel Streaming | Realismo máximo, mas exige servidor com GPU pago transmitindo vídeo — inviável para projeto gratuito e aberto. |
| Blender → glTF/GLB | ✅ **Pipeline de modelagem** para peças hero (BOP, top drive, queimador) nas próximas iterações, com `gltf-transform` (Meshopt + KTX2). |
| CAD de engenharia (Aveva E3D, SmartPlant, SolidWorks) | É onde vivem os modelos reais — proprietários, fechados e pesados demais para web. Usamos como referência conceitual (P&ID, datasheets), não como runtime. |

## Stack adotada

- **Agora (v0.1):** Three.js via CDN (importmap) + JavaScript modular sem
  build. Zero fricção: qualquer IA ou humano edita um arquivo e o Pages
  publica. Geometria procedural com builders de engenharia
  (tubos, flanges, válvulas, vasos, treliças) e metadados por peça.
- **Evolução:** Vite + TypeScript, modelos Blender→GLB otimizados,
  pós-processamento com bloom seletivo (raio-X fluorescente), instancing
  para milhares de peças repetidas (parafusos, guarda-corpos, tubos),
  LOD por distância e, quando estabilizar no Android, WebGPURenderer do
  próprio Three.js — sem trocar de engine.

## Organização por sistema

Cada sistema é um módulo em `js/systems/` que constrói sua geometria e
registra cada peça no catálogo (`js/catalog.js`) com: id, sistema, nome,
descrição breve, descrição detalhada, material, dimensões e normas.
O modo raio-X, a seleção por clique e o fluxo animado consomem só esse
registro — sistema novo não exige mexer no núcleo.

## Papéis (multi-IA)

- **Muse:** gerente do projeto, arquitetura, integração, commits/PRs,
  verificação no navegador e no Pages.
- **Gemini:** pesquisa técnica e de ferramentas, revisão de PRs/issues
  (repositório público para ele enxergar), geração de código de sistemas
  isolados quando conveniente.
- **ChatGPT:** revisão/ideias quando logado na VM (conta gratuita).
- **Rafael:** direção do projeto, prioridades e decisão final de merge.
