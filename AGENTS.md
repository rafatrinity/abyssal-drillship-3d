# AGENTS.md — NS Abissal

Three.js sem build, GitHub Pages. Qualidade visual absoluta:
pixelRatio `Math.min(devicePixelRatio, 1.5)`, sombra 2048 PCFSoft,
Water com reflexos, castShadow nas estruturas, anisotropy 8,
picking via `registry.pickables` — nunca trocar qualidade visual
por performance sem decisão humana.

- Versão: alinhar `?v=X.Y.Z` em `index.html` e todos os imports JS.
- Peça nova: metadados completos em `js/catalog.js` (nome, brief,
  detail, material, dimensões, norma) + classificação
  DOCUMENTADO / REFERÊNCIA TÍPICA / HIPÓTESE DE PROJETO.
- Geometria procedural com os builders existentes; modelos externos
  só em glTF/GLB otimizados.
- `./scripts/verify.sh` verde antes de abrir PR (sintaxe + testes
  `scripts/test-*.mjs`); CI `verify` verde no SHA exato do head.
- Quem codifica não se autoaprova: revisão cruzada de família
  distinta (REV-XXX), sem item pendente para merge.
- Merge só com autorização humana por PR/onda até o GitHub App
  porteiro do ai-orchestrator estar instalado e ativado neste repo.
  Perfil do orquestrador: `orchestrator.yml`.
