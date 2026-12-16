# Referências do projeto

## Conversa de origem
- Gemini, “Visualização Técnica de Flare” (2026-12-16): datasheets de
  drillships de 7ª geração, engenharia de flare (BP GIS 22-201 / API 537,
  ponta em Inconel 625/800H, pilotos, painel de ignição, Coanda, KO drum),
  pacotes de well testing (Expro), ABS Drilling Systems, NOV tensionadores,
  relatório BSEE/USCG do Deepwater Horizon, coleções GrabCAD de drillship e
  flare boom. Números adotados na v0.1: torre 78,4 m, moonpool 14,0 × 7,9 m
  (Deepwater Aquila), casco 228 × 42 m (Petrobras 10000 / Samsung 10000),
  BOP 18¾″ × 15.000 psi, tensionamento de riser 3.500 kips, 3 pilotos
  contínuos com sensores UV/IR.

## Vídeo
- Zeeco, *What Is a Flare Gas Recovery System, and How Does It Work?*
  (YouTube, 3:05) — https://youtu.be/NTFch888BYI
  FGR em planta terrestre: captura no header, compressor de anel líquido,
  separador de descarga, recirculação do líquido de selagem, válvula de
  reciclo (turndown) e flare como rota de segurança em upset.
  Aproveitamento e adaptação offshore: issue #11.

## Pesquisa delegada ao Gemini
- `docs/research/gemini-ferramentas.md` — comparativo de engines/ferramentas
  3D web e recomendação de stack (Three.js).
- `docs/research/gemini-tecnico.md` — projetos reais similares, dimensões
  típicas de drillships e detalhamento do flare de teste de poço.
  ⚠️ Divergência registrada: o Gemini cita moonpool “típico” de
  22–26 × 11–13 m; mantivemos 14,0 × 7,9 m do datasheet do Deepwater
  Aquila citado na conversa de origem. Validar por classe de navio na
  iteração de perfuração.

## Projetos reais similares (nenhum equivalente público)
- Eni/Saipem Virtual Drilling Environment — VR proprietário de treinamento
  com rigs virtualizadas e digital twin do poço.
- Digital twins por laser scan de operadoras/contratadas — proprietários,
  focados em manutenção/engenharia.
- Demos WebGL de estaleiros/projetistas (ex.: conceitos GustoMSC) — casca e
  arranjo geral, sem sistemas detalhados nem metadados por peça.
- Packs de assets 3D de plataforma fixa — cena estática, sem drillship nem
  fluxo de sistemas.

## Normas citadas no modelo
API RP 521 (flare/radiação/KO drum), API 537 (flare tips e pilotos),
API 6A/16A/16Q/4F/2C, ASME VIII, ABS/DNV MODU, IMO MODU Code, SOLAS,
CAP 437 (helideck), NFPA 15 (deluge).
