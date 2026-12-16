# Método multi-IA — regras refinadas

Gerente: **Muse**. Implementadores/revisores: **Gemini** e **ChatGPT**, cada um
com abas/conversas próprias no navegador da VM, trabalhando em paralelo.

## Papéis por ciclo
1. **Quem implementa, não se autoaprova.** Código do ChatGPT é avaliado pelo
   Gemini; código do Gemini é avaliado pelo ChatGPT; código do Muse é
   avaliado por pelo menos um dos dois.
2. **Revisão cruzada de afirmações:** cada IA recebe as afirmações técnicas da
   outra e deve dizer onde concorda, onde discorda e por quê — com números.
3. **Muse arbitra com evidência** (fonte primária quando existir: datasheet
   oficial, norma, fabricante). Nada entra cego; divergência vira registro em
   `docs/iteracoes.md` com veredito e justificativa.
4. **Rafael decide** prioridades, rumo e merges importantes.

## Regras de qualidade
- Toda informação técnica é classificada: **DOCUMENTADO** (fonte primária),
  **REFERÊNCIA TÍPICA** (classe de equipamento), **HIPÓTESE DE PROJETO**
  (escolha nossa) ou **PENDENTE DE VALIDAÇÃO**. Número sem classe não entra.
- Peça nova só entra com metadados completos (função, material, dimensões,
  norma) e continuidade física: tubulação desenhada = fluxo animado.
- Código de outra IA passa por: leitura do Muse → `node --check` →
  integração → verificação visual no navegador → publicação. Falhou em
  qualquer etapa, volta para o autor com o erro concreto.
- Revisões devem ser específicas e acionáveis (o que mudar, onde, quanto).
  Elogio genérico não conta como revisão.
- Quem revisar deve procurar ativamente: erro de arranjo, dimensão
  implausível, sistema faltante, risco de segurança omitido, norma inventada.

## Economia de tokens
- Pesquisa longa e revisão de texto: Gemini/ChatGPT (navegador ou API).
- Muse concentra: arquitetura, integração, arbitragem, testes, publicação,
  comunicação com o Rafael.
- Prompts para as IAs são autossuficientes (contexto espacial, assinaturas de
  API, formato de saída) para evitar idas e vindas.

## Registro
- Cada ciclo: entrada em `docs/iteracoes.md` (o que entrou, quem revisou,
  o que foi contestado e o veredito).
- Pesquisas e revisões brutas: `docs/research/`.
- Decisões duráveis e correções factuais: memória do Muse + issues do GitHub.

## Bibliotecas e referências (não fazer do zero)
- Texturas PBR CC0: Poly Haven (polyhaven.com / api.polyhaven.com,
  crédito visível) e ambientCG (ambientcg.com).
- Chamas: THREE.Fire (github.com/mattatz/THREE.Fire, MIT) e
  VolumetricFire (github.com/yomotsu/VolumetricFire).
- Água/céu: Water/Sky dos addons oficiais do three.js.
- Modelos CC0: Poly Haven models, Kenney (kenney.nl).
- Referências reais: docs/research/imagens-reais-referencia.md;
  ficha Aquila: deepwater.com/documents/RigSpecs/Deepwater%20Aquila.pdf.

## Auditoria visual empilhada (pedido de Rafael, 2026-12-16 11:39)
Ao fazer teste visual: procurar detalhes, anotar TUDO que falta/está errado
(lista em docs/research/auditoria-visual-AAAA-MM-DD.md), empilhar as
alterações e só depois mandar a lista completa para Gemini e ChatGPT
avaliarem/priorizarem. Não corrigir item isolado sem registrar a lista.

## Janelas novas (pedido de Rafael, 2026-12-16 12:44)
Quando Gemini/ChatGPT começarem a errar (contexto acumulado), abrir
conversa NOVA. No Gemini, sempre marcar o modo Tarefa. No ChatGPT,
nova janela também responde melhor. Prompt novo deve ser autossuficiente.

- 2026-12-16: Copilot entra no loop a pedido de Rafael (issue atribuída, PR draft, Gemini revisa). Tarefa 5 KTX2 = issue #14.
