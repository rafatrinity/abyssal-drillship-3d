# Chamas do flare — avaliação de bibliotecas (v5.10.0, 2026-12-17)

Item 2 do roadmap: avaliar THREE.Fire/VolumetricFire vs shader atual.

## Opções

- **THREE.Fire (mattatz, MIT)** — ray-marching numa caixa com textura de
  ruído: ~20 iterações × 3 oitavas de simplex por pixel coberto. A chama
  do flare tem ~24 m e, em close/avatar, pode cobrir boa parte da tela
  do mobile (pixelRatio ≤ 1,5): fill-rate é o gargalo, e o custo cresce
  justamente quando o usuário chega perto. Exige ainda textura externa
  (firetex.png) e matriz inversa por objeto.
- **VolumetricFire (yomotsu)** — fatias planas orientadas à câmera
  (slicing) com geometria regenerada a cada frame conforme o vetor de
  vista, RawShaderMaterial e texturas próprias. Visual bom, mas CPU por
  frame + integração com escala/rotação do boom e com o sistema de
  batching/pickables do projeto; biblioteca antiga (era JSONLoader nos
  exemplos), manutenção parada.
- **Shader procedural em camadas (adotado)** — 3 cones concêntricos
  aditivos com ruído FBM 3D na posição local (sem costura de UV),
  línguas por limiar que sobe com a altura, fade de fresnel na
  silhueta, cor por "temperatura" (vermelho escuro → laranja →
  amarelo → núcleo branco), base azulada curta e 90 fagulhas
  determinísticas por queimador. Custo: 3 draws + 1 Points por bordo,
  zero alocação por frame, sem textura externa.

## Veredito

Não trocar por ray-marching/slicing: ganho visual marginal de perto,
custo de fill-rate/CPU real no mobile e mais uma dependência externa
num projeto sem build. O shader em camadas ataca os defeitos do cone
único anterior (silhueta dura, alfa uniforme, sem línguas/núcleo).

Classificação: forma/cor da chama **REFERÊNCIA TÍPICA** de flare de
teste de poço; comprimento/inclinação **HIPÓTESE DE PROJETO** ligados
ao controle de vazão; nenhum cálculo de radiação API 521 por trás do
desenho (os anéis didáticos de radiação seguem separados, no raio-X).
