# Revisão do ChatGPT (ciclo 1) — resumo e vereditos

Chat: "Revisão técnica do drillship" (conta do Rafael, plano gratuito),
2026-12-16. Ele afirmou ter inspecionado README e módulos do repositório.

## Arbitragem Gemini × Muse
1. **Booms laterais**: ChatGPT deu razão ao Muse. Booms nos dois bordos são
   plausíveis/clássicos em teste de poço; sem regra universal de torre a ré.
2. **Moonpool**: deu razão parcial aos dois e achou o erro real — a ficha
   oficial do Deepwater Aquila (Transocean, deepwater.com) registra
   **238,4 × 42 m, moonpool 35 × 9,7 m, derrick dual-activity com 64 m de
   altura livre, 6 propulsores de 5.500 kW**. Os números 228 m / 78,4 m /
   14,0 × 7,9 m da conversa de origem do Gemini não batem com a ficha.
   Verificado pelo Muse na fonte oficial. Correção aplicada: NS Abissal é
   fictício (228 m mantidos como hipótese), moonpool 26 × 9,7 m marcado
   como HIPÓTESE DE PROJETO pendente de validação BOP/LMRP/riser.
3. **Choke antes do separador**: ChatGPT deu razão ao Muse (sequência
   padrão de well testing).

## Pontos aceitos para os próximos ciclos
- Classificar toda informação: DOCUMENTADO / REFERÊNCIA TÍPICA /
  HIPÓTESE DE PROJETO / PENDENTE DE VALIDAÇÃO.
- Continuidade geométrica = topologia do fluxo (corrigido KO→selo).
- Separar queimador de gás de queimador de líquidos (bombas/atomizadores).
- Fronteira de pressão choke→separador (spec break, MAWP, instrumentação).
- Saídas de óleo/água do separador completas (nível, medição, destino).
- Firewater/deluge/detecção como sistema, não só cortina.
- Prioridade dele: BOP+LMRP, drill floor, riser+tensionadores antes de
  cosmética. UX: árvore de sistemas, isolamento, corte dinâmico, P&ID
  sincronizado. Arquitetura: IDs estáveis por peça, grafo de conexões,
  instancing/LOD/BVH, sem ECS complexo agora.
