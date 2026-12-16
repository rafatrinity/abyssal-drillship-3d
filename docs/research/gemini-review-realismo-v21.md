Abaixo estão as revisões específicas do diff da v2.1:

1. **Bug Concreto / Referência não declarada (`js/ship.js`, linha 80):** 
   O uso da função `plateTexture` no arquivo `ship.js` chama uma função definida em `builders.js`, mas `plateTexture` **não foi exportada** em `builders.js` (ela está declarada sem `export` nas linhas 13-58 de `builders.js`). Isso quebrará a aplicação com um erro de referência (`plateTexture is not a function`).

2. **Valor Implausível / API Inventada (`js/main.js`, linha 123):**
   `const pl = new THREE.PointLight(0xffdfae, 0, 120, 1.9);` — Embora o argumento `decay` (1.9) seja suportado pelo Three.js em unidades físicas (`r155+`), a intensidade máxima aplicada no evento noite é `950` (`pl.intensity = app.night ? 950 : 0;`). Com `distance 120` e `decay 1.9`, 950 lúmens a essa distância física gerarão um clarão artificialmente estrondoso e irreal para lâmpadas de convés comuns, além de estourar a exposição fotométrica (`renderer.toneMappingExposure = 0.95`). Valores físicos típicos para floodlights de convés ficam na casa de 20 a 80.

3. **Concordância com as Contestações do Muse:**
   * **Concordo** que texturas geradas puramente por canvas com fundo branco (`#ffffff`) atuam multiplicativamente (`map`), exigindo bases quase-brancas para não escurecer excessivamente o material base.
   * **Concordo** com o uso de `scene.fog = new THREE.Fog(...)` (Fog linear do Three.js, já que `FogExp2` usa `.density`).
   * **Concordo** com a inclusão de halos aditivos (`glowSprites`) ocultos no modo X-Ray (`app.mode === 'xray'`), garantindo que o raio-X não seja poluído visualmente por efeitos de luz.