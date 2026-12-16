### 1. Comparativo Técnico de Engines e Frameworks

| Tecnologia | Prós | Contras | Teto de Realismo | Tamanho / Performance Web | Facilidade para IA gerar código | Licença / Custo |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Three.js (Vite + TS)** | Mínimo overhead; modular; ecossistema gigantesco; renderizador WebGL/WebGPU maduro; controle total de shaders customizados (fluxos X-Ray). | Não é uma "game engine" out-of-the-box (requer arquitetar culling, física e loops manuais). | **Alto** (PBR avançado, suporte a WebGPU, bloom seletivo, screen-space reflections via shaders). | **Excelente** (Core ~600KB; 60fps estável em mobile com otimização adequada). | **Máxima** (Maior volume de dados nos treinos de LLMs; APIs estáveis e modulares). | MIT / Gratuito. |
| **Babylon.js** | Engine completa; inspetor de cena nativo no browser; suporte WebGPU de primeira classe; PBR enterprise pronto; sistema de nós de shader excelente. | Bundle base mais pesado; arquitetura mais opinativa; manipulação de baixo nível um pouco mais burocrática que Three.js puro. | **Alto a Muito Alto** (Renderizador PBR padrão de alta fidelidade cinematográfica e sub-surface scattering nativo). | **Bom** (Engine core ~3MB+; bom desempenho, mas penaliza carregamento inicial em 4G/mobile). | **Alta** (Excelente documentação e forte presença em LLMs, mas ligeiramente inferior a Three.js). | Apache 2.0 / Gratuito. |
| **PlayCanvas** | Editor visual web excelente; foco estrito em WebGL/WebGPU; carregamento super rápido; pipeline de shaders otimizado para mobile. | Dependência do ecossistema e editor na nuvem para extrair produtividade máxima; menor controle do código-fonte puro via git local. | **Alto** (Iluminação estática excelente, clustered lighting dinâmico de ponta). | **Excelente** (Engine core leve ~200-400KB; alta performance em mobile). | **Média** (Menor volume de código público no treino de LLMs comparado a Three/Babylon). | Engine: MIT / Editor: Freemium (planos pagos para privacidade/espaço). |
| **Unity (WebGL)** | Ferramentas de cena consolidadas; pipeline gráfico robusto; ecossistema de assets gigantesco. | Wasm pesado; consome muita VRAM; suporte instável/lento em mobile web; ciclo de build lento para GitHub Actions; integração DOM/UI complexa. | **Alto** (URP para WebGL), mas severamente limitado pelo gargalo do WebGL em mobile. | **Péssimo a Regular** (Builds raramente abaixo de 15-30MB; engasgos frequentes de GC no mobile). | **Baixa para Web** (IA gera C# facilmente, mas não orquestra o pipeline de build/editor sem intervenção humana). | Proprietário (Gratuito até limites de receita/Personal). |
| **Godot (Export Web)** | Open-source real; nós e cenas bem estruturados; sem custos ou royalties. | Export WebGPU/WebGL no Godot 4 exige `SharedArrayBuffer` (problemas de CORS no GitHub Pages); mobile web ainda instável; carregamento lento. | **Médio a Alto** (Renderizador Compatibility/Mobile bom, mas instável em navegadores móveis). | **Regular** (Binários Wasm entre 15MB e 40MB; inicialização lenta). | **Média a Baixa** (GDScript é compreendido por IAs, mas exportação e ajustes web demandam debug manual contínuo). | MIT / Gratuito. |
| **Unreal Engine (Pixel Streaming)** | Fotorrealismo absoluto sem compromisso (Lumen, Nanite). | **Inviável para o escopo**: Requer servidor dedicado com GPU rodando instâncias em nuvem (AWS/Azure). Não roda estático no GitHub Pages. | **Fotorrealismo** (Topo absoluto da indústria). | **Não se aplica** (Streaming de vídeo; latência alta em conexões móveis fracas). | **Baixa** (Pipeline de C++/Blueprints e DevOps de streaming muito complexos para automação total por IA). | Royalty 5% após US$ 1M. **Custo de servidor inviabiliza zero-cost.** |

---

### 2. Pipeline de Modelagem: Blender + glTF/GLB

O padrão industrial absoluto para este projeto é o **glTF 2.0 binário (`.glb`)**.

*   **Exportação estruturada:**
    *   Separação estrita de hierarquia: `NavioSonda_Root -> Sistema_X -> Subsistema_Y -> Peca_Z`.
    *   Uso extensivo de instâncias vinculadas (`Alt+D` no Blender) para parafusos, tubulações padronizadas, risers e grades. O exportador glTF do Blender converte instâncias diretamente na extensão `EXT_mesh_gpu_instancing`.
*   **Otimização de Geometria e Texturas:**
    *   Compressão geométrica via **Meshopt** ou **Draco** integrada ao pipeline de exportação. (Nota: Meshopt descomprime até 10x mais rápido que Draco na thread principal de celulares).
    *   Texturas PBR compactadas no formato **KTX2 / Basis Universal** (diminui o consumo de VRAM de ~1GB para ~150MB no mobile).
*   **Dados Técnicos nos Objetos (Metadados):**
    *   Uso do painel *Custom Properties* no Blender. No glTF, essas propriedades são injetadas diretamente no nó `extras` de cada mesh:
      ```json
      "extras": {
        "tag": "BOP-RAM-01",
        "system": "BOP_Stack",
        "material": "Aço Forjado AISI 4130",
        "weight_ton": 12.5,
        "pressure_psi": 15000,
        "dimensions": [1200, 850, 400]
      }
      ```

---

### 3. Bibliotecas Auxiliares (Ecosistema Web 3D)

*   **Pós-Processamento:** `postprocessing` (da comunidade pmndrs). É ordens de magnitude mais performática que o `EffectComposer` nativo do Three.js, permitindo encadear Selective Bloom (para o raio-X) em um único pass de renderização.
*   **Oceano / Água:** Shaders customizados via GLSL ou TSL (Three Shading Language) baseados em **Gerstner Waves**. Evitar simulação física de Fourier (FFT) em mobile. Para o efeito marinho: gradiente de profundidade (Depth Fade) comparando profundidade da água com a malha do casco submerso.
*   **Física:** `@dimforge/rapier3d-compat` (Compilado em Wasm). Leve, determinístico e suporta multi-thread. Usar apenas se houver necessidade de simulação de cabos/risers pendurados; caso contrário, animações procedurais via código/curvas economizam bateria do celular.
*   **UI / Interface 2D:** **Svelte** ou **SolidJS** injetados sobre o Canvas WebGL. Extremamente leves (<15KB), sem o overhead de virtual DOM pesado do React, atualizando tags e metadados instantaneamente por reatividade fina.
*   **Carregamento de Assets:** `gltf-transform` (via CLI/Node no pipeline de build) para automatizar o LOD, KTX2 e quantização das malhas antes do deploy.

---

### 4. Recomendação Única de Stack

*   **Core:** **Three.js** com **TypeScript** e empacotamento via **Vite**.
*   **Linguagem de Shaders:** GLSL (compatível WebGL2) com migração estruturada para TSL (Three Shading Language / WebGPU).
*   **UI Overlay:** HTML5/CSS (TailwindCSS) com Vanilla TS ou SolidJS.
*   **Pipeline 3D:** Blender $\to$ Export glTF/GLB $\to$ Script de automação CLI `gltf-transform` $\to$ Compressão KTX2/Meshopt $\to$ Vite `public/`.
*   **Hospedagem:** GitHub Pages com GitHub Actions automatizando otimização de malhas e build TS.

**Caminho de Evolução:**
Começar 100% focado no renderizador WebGL2 do Three.js para garantir suporte universal (99% dos celulares Android). Migrar o renderizador para `WebGPURenderer` do Three.js (sem alterar a lógica do projeto) assim que a adoção do WebGPU estabilizar no ecossistema Android/Chrome (previsto para estabilização industrial global ao longo de 2025/2026). Não migrar de engine: Three.js oferece o menor atrito com LLMs e a menor pegada de bytes para o GitHub Pages.

---

### 5. Arquitetura Modular do Código

Organização modular para que agentes de IA possam atuar em pastas isoladas sem degradar outros subsistemas:

```text
drillship-3d/
├── .github/workflows/deploy.yml       # Deploy estático para GitHub Pages
├── pipeline/                          # Scripts Node de automação de 3D
│   └── optimize-assets.ts             # gltf-transform (Meshopt + KTX2)
├── public/
│   ├── assets/
│   │   ├── env/                       # HDRI, skybox, texturas de ruído da água
│   │   └── systems/                   # Modelos .glb divididos por sistema
│   │       ├── hull_core.glb          # Casco básico + superestrutura
│   │       ├── flare.glb              # Sistema de queima/flare
│   │       ├── bop_riser.glb          # BOP, LMRP e riser
│   │       └── mud_system.glb         # Tanques, bombas e tubulação de lama
├── src/
│   ├── core/                          # Setup imutável do Three.js
│   │   ├── Engine.ts                  # Loop RAF, Renderer, Resize, WebGL2/WebGPU
│   │   ├── CameraManager.ts           # OrbitControls + Tweening cinemático
│   │   ├── RaycasterManager.ts        # Detecção de cliques em peças técnicas
│   │   └── PostProcessing.ts          # Selective Bloom (para o X-Ray)
│   ├── environment/                   # Cenário
│   │   ├── Ocean.ts                   # Shader de água (Gerstner Waves)
│   │   ├── Sky.ts                     # Atmosfera/Iluminação
│   │   └── MarineLife.ts              # Cardume/peixes (InstancedMesh)
│   ├── systems/                       # Submódulos mantidos individualmente por IAs
│   │   ├── BaseSystem.ts              # Classe abstrata (carregar, raiox, normal)
│   │   ├── HullSystem.ts
│   │   ├── FlareSystem.ts
│   │   ├── BOPSystem.ts
│   │   └── MudSystem.ts
│   ├── shaders/                       # GLSL/TSL reutilizável
│   │   ├── XRayMaterial.ts            # Casco translúcido + Fresnel escuro
│   │   └── FlowShader.ts              # Textura procedural animada de fluxo interno
│   ├── ui/                            # Interface gráfica
│   │   ├── SpecSheet.ts               # Painel flutuante com dados da peça
│   │   └── SystemSelector.ts          # Checkbox para ligar/desligar sistemas
│   ├── main.ts                        # Bootstrap
│   └── types.ts                       # Interfaces de metadados
```

---

### 6. Estrutura de Metadados das Peças Técnicas

No código, as peças são tipadas via TypeScript. Ao carregar o `.glb`, o `RaycasterManager` lê as informações vindas de `mesh.userData`:

```typescript
export interface TechnicalSpecs {
  tag: string;                    // Ex: "VLV-LMRP-004"
  systemId: string;               // Ex: "BOP_STACK"
  subsystem: string;              // Ex: "Linha de Controle Hidráulico"
  name: string;                   // Ex: "Válvula Gaveta de Controle Submarina"
  description: string;            // Resumo do funcionamento
  material: string;               // Ex: "Inconel 625 / Super Duplex"
  dimensionsMM: {                 // Dimensões físicas reais
    length: number;
    width: number;
    height: number;
    outerDiameter?: number;
  };
  weightKg: number;
  operationalPressurePSI?: number;
  flowMedium?: 'FLUIDO_PERFURACAO' | 'OLEO' | 'GAS' | 'HIDRAULICO' | 'AGUA';
  maintenanceIntervalHours?: number;
  drawingReference?: string;      // ID da planta técnica de engenharia
}
```

---

### 7. Estratégia de LOD, Instancing e Gestão de VRAM

Com milhares de componentes no drillship, o pipeline não pode estourar 250MB de VRAM em celulares intermediários.

1.  **Instanciação em Massa (`InstancedMesh`):**
    *   Tornar obrigatório o uso de `InstancedMesh` para elementos repetidos: parafusos, flanges, degraus, corrimões, pisos de grade serrilhada (*gratings*) e tubulações modulares da torre de perfuração.
    *   Um drillship pode conter 50.000 parafusos com **1 único Draw Call** usando uma matriz de transformação (`Matrix4`) compartilhada.

2.  **Hierarchical LOD (HLOD) e Distância:**
    *   **Nível 0 (0-15m):** Peça de alta densidade (chanfros, detalhes, parafusos visíveis).
    *   **Nível 1 (15-60m):** Peça simplificada, malha sem furos internos e materiais sem normais detalhados.
    *   **Nível 2 (>60m):** Geometrias de sistemas inteiros fundidas (*Merged Geometry*) em uma única malha de baixo polígono (Low Poly Bounding Silhouette). O Three.js processa isso via classe `THREE.LOD`.

3.  **Implementação Técnica dos Modos de Visualização:**
    *   **Modo Realista:** As malhas usam `MeshStandardMaterial` com mapas de Rugosidade, Metálico e Normais gerados via KTX2.
    *   **Modo Raio-X:** 
        *   O casco principal do navio troca dinamicamente para um material com mistura aditiva/transparente, `depthWrite = false`, aplicando um shader de efeito **Fresnel invertido** (bordas visíveis em cinza escuro azulado, centro totalmente transparente).
        *   Os sistemas ativos recebem um material emissivo com shader customizado contendo uma coordenada de textura animada baseada em tempo (`uniform float uTime`). Esse shader desloca uma onda senoidal ao longo da coordenada UV (`fract(vUv.x - uTime * speed)`), desenhando o fluxo de fluido/gás pulsante.
        *   O bloom seletivo pós-processado atua **apenas** nas camadas (*layers*) Three.js dos sistemas selecionados, impedindo que a tela inteira estoure a luz.

4.  **Culling e Orçamento de Recursos (Budget):**
    *   **Frustum Culling:** Nativo, mantido ativo para todas as malhas.
    *   **Subdivisão Espacial:** Estruturar o navio em Octrees ou BVH (`three-mesh-bvh`). Peças dentro de compartimentos fechados têm a renderização desativada (`mesh.visible = false`) até a câmera se aproximar ou o modo raio-X ser ligado.
    *   **Target Mobile:** Máximo de 150 Draw Calls por frame e limite estrito de 600.000 polígonos visíveis simultaneamente na tela.