Aqui está a revisão técnica para o helideck do NS Abissal orientada à CAP 437 (UK CAA) e otimizada para Three.js mobile.

---

### 1. Requisitos da CAP 437 para Iluminação Noturna Offshore

* **Luzes de Perímetro:**
  * **Cor:** Verde aeronáutico, omnidirecional.
  * **Espaçamento máximo:** Intervalos uniformes de no máximo **3,0 m** ao longo do perímetro da FATO/TLOF.
  * **Altura / Intensidade:** Perfil baixo (não exceder 25 cm de altura, idealmente < 5 cm se na área utilizável; < 15 cm fora). Intensidade de pelo menos 30 cd (distribuição hemisférica, com controle de atenuação para visão noturna/NVG se aplicável).
* **Iluminação do Círculo (TD/PM) e da Letra "H" (Lit TD/PM & Lit "H"):**
  * Introduzidos pela CAP 437 para eliminar a ilusão de "buraco negro" (*black hole effect*).
  * **Círculo TD/PM:** Segmentos embutidos (< 25 mm de altura) na cor **amarela**.
  * **Letra "H":** Segmentos embutidos (< 25 mm de altura) na cor **verde**.
* **Floodlighting (Projetores de Área):**
  * Historicamente usados para lavar o convés; hoje secundários ao sistema Lit TD/PM + Lit H.
  * **Anti-ofuscamento:** Devem ter linha de corte horizontal rigorosa (*sharp cut-off*), montados fora da TLOF voltados para baixo e para o centro, com luminância média de ~10 lux e sem feixe direto na trajetória de aproximação do piloto.
* **Luz de Status do Helideck (Status Light / HLL):**
  * **Cor e comportamento:** Vermelha intermitente (pisca a ~120 fpm).
  * **Função:** Alerta de "NÃO POUSAR" / helideck fechado (disparada por limites de movimento da embarcação excedidos — *deck motion*, alarme de gás no navio sonda, ou helideck ocupado/impróprio).
  * **Condição normal:** Apagada (ou âmbar fixo de prontidão em alguns sistemas proprietários, mas vermelha intermitente é a norma quando inseguro).
* **Indicador de Direção do Vento (Windsock):**
  * Deve ser iluminado internamente ou por projetores brancos dedicados para permitir leitura clara de direção e intensidade à noite.
* **Luzes de Obstrução:**
  * Vermelhas fixas omnidirecionais (Baixa Intensidade Tipo A/B, mínimo 10 cd a 32 cd) nos pontos mais altos das estruturas vizinhas (torre de perfuração/derrick, lanças dos guindastes, flare/chaminés e antenas).

---

### 2. Classificação de Fontes dos Requisitos

| Item | Classificação | Base / Comentário |
| :--- | :--- | :--- |
| **Luzes de perímetro verdes a ≤ 3 m** | **DOCUMENTADO** | CAP 437 Cap. 4 e ICAO Anexo 14 Vol II. |
| **Altura perimeter lights ≤ 25 cm (ou embutidas)** | **DOCUMENTADO** | CAP 437 Cap. 4. |
| **TD/PM iluminado em amarelo embutido** | **DOCUMENTADO** | CAP 437 Cap. 4 e Apêndice C. |
| **"H" iluminado em verde embutido** | **DOCUMENTADO** | CAP 437 Cap. 4 e Apêndice C. |
| **Status Light vermelha piscante (120 fpm)** | **DOCUMENTADO** | CAP 437 Cap. 4 (Helideck Status Light System). |
| **Windsock iluminado (luz branca)** | **DOCUMENTADO** | CAP 437 Cap. 4 e ICAO Anexo 14. |
| **Luzes de obstrução vermelhas nos pontos altos** | **DOCUMENTADO** | CAP 437 Cap. 4 e ICAO Anexo 14. |
| **Luminância média dos floodlights (~10 lux)** | **REFERÊNCIA TÍPICA** | Recomendação empírica para não degradar NVG/visão noturna. |
| **Status Light âmbar fixo como *standby*** | **REFERÊNCIA TÍPICA** | Prática de alguns fabricantes de aviônica/marinha; *valor exato não confirmado pela CAP 437 pura*. |
| **Simplificação sem floodlights no 3D mobile** | **HIPÓTESE** | Escolha técnica/estética didática para poupar draw calls e shaders dinâmicos. |

---

### 3. Crítica ao Estado Atual e Proposta Three.js Mobile

#### Crítica do Modelo Atual:
1. **Perímetro subdimensionado em contagem:** Em um octógono de $D = 26\text{ m}$, o perímetro é $P \approx 8 \times (26 \times \tan(22,5^\circ)) \approx 8 \times 10,77\text{ m} \approx 86\text{ m}$. Com 16 luzes, o espaçamento real está em **~5,4 m**, quase o dobro do limite de 3,0 m da CAP 437.
2. **Posicionamento circular vs. geométrico:** O raio de 12,3 m é um círculo inscrito, mas a estrutura é octogonal; as luzes de perímetro devem contornar as bordas retas da plataforma octogonal (ou nos vértices e ao longo das arestas), não flutuar em anel solto.
3. **Ausência de pistas visuais centrais:** Sem iluminação no TDPC (amarelo) e no "H" (verde), o centro do helideck vira um "buraco negro" contra o mar escuro.

#### Arranjo Mínimo e Barato para Three.js (Sem Bloom / Baixo Draw Call):

1. **Luzes de Perímetro (InstancedMesh):**
   * Use **32 a 40 instâncias** (4 a 5 por lado do octógono, espaçamento ~2,2 a 2,7 m).
   * Geometria: cilindro/esfera minúscula *low-poly* com `MeshBasicMaterial` verde vivo (`#00FF66`).
   * **Sem PointLight por luminária.**
2. **Halo Aditivo Unificado (Fake Glow):**
   * Em vez de 40 sprites individuais com transparência (risco de *overdraw* no mobile), use um único `THREE.InstancedMesh` de quads (planos voltados para cima ou com billboard simples) usando `blending: THREE.AdditiveBlending`, `depthWrite: false` e textura radial de gradiente.
3. **TD/PM Amarelo e "H" Verde:**
   * **Custo zero em iluminação dinâmica:** Aplique uma textura emissiva (`emissiveMap`) ou ajuste a cor emissiva das marcações já existentes no chão:
     * TDPC: emissivo amarelo (`#FFCC00`) em intensidade moderada.
     * "H": emissivo verde (`#00FF66`).
4. **Luz de Iluminação Geral (Máximo 1 a 2 PointLights ou 1 SpotLight):**
   * No máximo **1 `PointLight`** fraco centralizado a 1,5 m de altura no centro do "H" (alcance restrito ao helideck, sem sombras) OU um `SpotLight` estático simulando o floodlight da torre.
5. **Status Light (HLL):**
   * Uma única esfera vermelha na borda de aproximação que alterna `material.visible` ou intensidade emissiva no render loop (`Math.sin(time * 12.5) > 0` para simular os 2 Hz / 120 fpm).

---

### 4. Erros Comuns a Evitar

1. **Luzes de perímetro brancas:** Erro grave. A CAP 437 exige exclusivamente **verde**. Branco no perímetro é padrão de pistas de asa fixa, não de helideck offshore.
2. **Floodlights que ofuscam o piloto:** Projetores no 3D que jogam luz direta para cima ou contra a câmera/aproximação. O cone deve ser estritamente orientado para baixo e para o convés.
3. **Inverter as cores de TD/PM e "H":** O círculo TD/PM é **amarelo**; a letra "H" interna é **verde**. Nunca faça o "H" amarelo e o círculo verde.
4. **Usar PointLights pontuais para cada baliza:** Em mobile, 16 a 40 `PointLights` quebram o limite de uniformes do WebGL ou derrubam a taxa de quadros (*fillrate* e custo por fragmento). A ilusão noturna deve vir de **materiais emissivos + sprites aditivos**, não de fontes de luz reais da engine.
5. **Esquecer as luzes de obstrução dos pontos altos:** Um navio sonda tem a torre de perfuração (*derrick*) a poucos metros do helideck. Não ter as luzes vermelhas fixas no topo e braços do derrick e dos guindastes tira todo o realismo náutico e regulatório offshore.
