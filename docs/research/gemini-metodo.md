Para um projeto de visualização 3D educacional (frequentemente envolvendo Three.js, WebGL, WebGPU, GLSL e álgebra linear) mantido por **1 humano e 3 agentes de IA**, a chave para uma colaboração eficaz não é apenas "fazer as IAs conversarem", mas criar **assimetria de papéis, processos determinísticos e critérios formais de verificação**.

Abaixo estão as práticas recomendadas e comprovadas pela literatura e pela engenharia de software recente com LLMs.

---

### 1. Como Evitar Concordância Vazia (*Sycophancy*)

Modelos de linguagem têm uma tendência intrínseca a bajular o usuário ou concordar com o contexto prévio gerado por outros modelos (*Perez et al., 2022 - Anthropic; Sharma et al., 2023*). Em revisões de código, isso se traduz em comentários cosméticos como *"O código está ótimo, apenas mudei o nome de uma variável"*.

*   **Revisão Cega (Blind Review):** O Agente Revisor **não deve saber** que o código foi gerado por outra IA. O prompt deve apresentar o código como: *"Código legado submetido para auditoria de segurança e performance por um autor anônimo"*.
*   **Papel Forçado de Advogado do Diabo (*Red Teaming*):** Atribua um papel pessimista ao revisor.
    *   *Exemplo de diretriz no prompt:* *"Assuma que este código contém vazamentos de memória (memory leaks) de WebGL ou erros de projeção de matriz. Sua única tarefa é encontrar ao menos 2 falhas críticas ou riscos de compatibilidade mobile. Se considerar perfeito, você falhou na tarefa."*
*   **Temperatura e Diversidade de Modelos:** Se possível, use modelos ou famílias diferentes para o gerador e o revisor (ex.: um modelo da OpenAI gerando e um da Anthropic revisando, ou variações com temperaturas distintas, como 0.2 para o coder e 0.5 para o crítico). Modelos da mesma família tendem a ter os mesmos pontos cegos indutivos.

---

### 2. Como Estruturar Prompts de Crítica

A estrutura deve seguir o paradigma **Self-Refine** (*Madaan et al., 2023*) e decomposição baseada em critérios (*Constitutional AI, Bai et al., 2022*). Críticas genéricas produzem respostas genéricas.

Estruture a revisão em um formato estrito (JSON ou Markdown padronizado) exigindo uma cadeia de raciocínio (*Chain-of-Thought*):

```markdown
Você é um Engenheiro Sênior de Gráficos Web (WebGL/Three.js/Shaders).
Analise o código estritamente sob 4 pilares:
1. Corretude Matemática: Ordem de multiplicação de matrizes, sistemas de coordenadas (RH vs LH), normais de vértices.
2. Ciclo de Vida e Recursos: Descartes explícitos (dispose() em geometrias, materiais, texturas) para evitar memory leaks.
3. Gargalos de Renderização: Draw calls desnecessárias, criação de objetos dentro do loop `requestAnimationFrame`.
4. Precisão Didática: A visualização representa com rigor o conceito físico/matemático proposto?

FORMATO DE RESPOSTA OBRIGATÓRIO:
- Diagnóstico: [Explicação passo a passo do que o código faz]
- Falhas Críticas: [Apenas o que quebra a aplicação ou a matemática]
- Sugestão de Código: [Apenas o diff ou bloco corrigido]
- Raciocínio da Mudança: [Por que a nova abordagem é superior]
```

---

### 3. Critérios de Aceitação/Rejeição de Sugestões

Para evitar loops infinitos de refatoração ("bikeshedding"), aplique regras heurísticas baseadas em evidências:

*   **Regra da Ação Concreta vs. Estilo:** Rejeite automaticamente sugestões que sejam puramente estilísticas se o código já passar por um linter estático (ex.: ESLint/Prettier). Apenas aprove sugestões que alterem **corretude, legibilidade didática ou performance mensurável**.
*   **Critério de Falseabilidade:** Qualquer alegação de bug matemático ou de performance precisa vir acompanhada de:
    1.  Um caso de teste/valores de entrada que provem o erro (ex.: *"Para a matriz [A] e vetor [v], o resultado atual inverte o eixo Z"*); ou
    2.  Uma referência direta à especificação (ex.: *"A documentação do Three.js exige invocar `material.dispose()` antes de reatribuir a variável"*).
*   **Se não houver prova ou caso de teste que falhe, a sugestão é descartada.**

---

### 4. Quando um Terceiro Árbitro Ajuda

O papel do árbitro baseia-se no framework **AI Safety via Debate** (*Irving, Christiano & Amodei, 2018 - OpenAI*) e na prática de **LLM-as-a-Judge** (*Zheng et al., 2023*).

*   **Configuração:**
    *   **Agente 1 (Coder):** Implementa a feature (ex.: um shader para simular refração).
    *   **Agente 2 (Crítico):** Ataca a implementação (ex.: *"Esse cálculo no fragment shader é muito pesado para rodar em GPU integrada"*).
    *   **Agente 3 (Árbitro):** Não escreve código. Ele analisa **apenas os argumentos** de 1 e 2 contra as restrições do projeto.
*   **Quando usar:**
    *   **Impasses técnicos:** Quando o Agente 1 recusa a refatoração do Agente 2.
    *   **Trade-offs complexos:** Decidir entre precisão matemática estrita vs. performance de renderização a 60 FPS no browser.
*   **Regra de ouro:** O árbitro nunca deve ser invocado para tarefas triviais (aumenta latência e custos de tokens desnecessariamente). Use-o apenas após 1 ciclo de desacordo sem consenso.

---

### 5. Alucinação Compartilhada e Aterramento (*Grounding*)

Um estudo importante de *Du et al. (2023) - "Improving Factuality and Reasoning in Language Models through Multiagent Debate"* revelou que múltiplos agentes podem convergir para uma **falsa resposta em comum** se todos compartilharem premissas errôneas na janela de contexto.

Para mitigar isso em 3D:

*   **Compilador/Ambiente como Fonte Primária:** Em código, a melhor fonte primária não é outro prompt, mas o compilador.
    *   Se um agente propuser um shader GLSL, passe o shader por um validador/compilador headless (ex.: `glslangValidator` via script Node).
    *   Se o código WebGL/Three.js não compilar ou emitir avisos no linter, o agente é notificado com a saída do terminal, não com a opinião de outra IA.
*   **Injeção de Specs e APIs Conhecidas:** Em vez de confiar na memória interna dos modelos (que frequentemente alucina métodos inexistentes em bibliotecas com mudanças frequentes de versão como Three.js), injete as assinaturas de API exatas via RAG leve ou cole trechos da especificação oficial (Khronos Group WebGL spec / Three.js Docs).

---

### 6. Métricas Simples para Avaliar a Revisão Cruzada

Para 1 humano monitorando o sistema, as métricas devem ser visíveis sem complexidade excessiva:

1.  **Taxa de Falsos Positivos de Crítica (Critique Precision):**
    *   *Fórmula:* `Sugestões aceitas pelo humano / Total de sugestões feitas pelo Crítico`.
    *   *Meta:* > 60%. Se estiver abaixo de 30%, o revisor está "alucinando problemas" ou sendo excessivamente pedante.
2.  **Taxa de Regressão em Execução:**
    *   Quantas vezes uma sugestão sugerida pelo Agente 2 e aceita quebrou o build, os testes ou o canvas 3D no navegador?
    *   *Meta:* Tendendo a zero. Se quebrar com frequência, falta grounding técnico (linters/testes).
3.  **Índice de Resolução Autônoma:**
    *   Em quantos PRs/alterações as IAs chegaram a um consenso com código funcional sem que o humano precisasse reescrever o código, apenas clicando em "Merge"?
4.  **Custo em Tokens vs. Linhas Aceitas:**
    *   Um debate de 3 IAs pode facilmente consumir dezenas de milhares de tokens para um arquivo de 100 linhas. Avalie se o ganho de qualidade compensa o custo de API.

---

### Resumo do Fluxo Operacional Recomendado (1 Humano + 3 IAs)

1.  **Agente 1 (Gerador):** Escreve a cena 3D / cálculo matemático com base no requisito.
2.  **Automação (Linter/Testes):** Valida sintaxe e tipos (TypeScript/GLSL). Se quebrar, volta ao Agente 1 imediatamente.
3.  **Agente 2 (Crítico Cego):** Recebe o código e a checklist (leaks, draw calls, matemática). Emite apenas apontamentos de alto impacto com testes conceituais.
4.  **Agente 3 (Árbitro):** Se Agente 1 e 2 discordarem, sintetiza a solução ideal orientada a performance/simplicidade.
5.  **Humano:** Não escreve código do zero; atua como juiz de aprovação final da visualização visual e funcional no browser.