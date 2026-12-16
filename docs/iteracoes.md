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
