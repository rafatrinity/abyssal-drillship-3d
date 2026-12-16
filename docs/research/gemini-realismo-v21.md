Aqui está a proposta técnica e a implementação em JavaScript puro para a v2.1 do projeto **NS Abissal** (Three.js 0.170, sem bundler, focado em mobile).

---

### 1. CÓDIGO JS PRONTO PARA COMPLEMENTAR/SUBSTITUIR (Modular / Extensível)

#### Parte A: Gerador de Texturas Procedurais via Canvas & Solução de Escala
**Estratégia de Escala Sem UVs Personalizados `[HIPÓTESE / PRÁTICA REGULAR]`:** Como a mesma biblioteca de materiais (`M`) é compartilhada entre a chapa do convés principal (200m) e pequenos guinchos/caixas (0.5m), alterar o `.repeat` diretamente no material global quebrará os objetos pequenos. A solução pragmática e performática sem shaders customizados é:
1. Criar texturas procedurais com ruído de alta frequência e padrão sutil de painéis (que não geram artefatos visíveis de *tiling* em grandes superfícies).
2. Exportar variações no dicionário `M` (ex: `M.deck` para peças médias/pequenas e `M.deckMacro` clonado com `.repeat` ajustado para os grandes planos do convés e casco).

```javascript
// js/textures.js - Gerador Procedural de Texturas
import * as THREE from 'three';

export function createProceduralTextures() {
  // 1. TEXTURA DE CONVÉS (Chapa Antiderrapante / Solda)
  const canvasDeck = document.createElement('canvas');
  canvasDeck.width = 512;
  canvasDeck.height = 512;
  const ctxD = canvasDeck.getContext('2d');

  // Cor base convés (0x3d4a52)
  ctxD.fillStyle = '#3d4a52';
  ctxD.fillRect(0, 0, 512, 512);

  // Ruído / Desgaste
  const imgDataD = ctxD.getImageData(0, 0, 512, 512);
  const dataD = imgDataD.data;
  for (let i = 0; i < dataD.length; i += 4) {
    const noise = (Math.random() - 0.5) * 18;
    dataD[i] = Math.min(255, Math.max(0, dataD[i] + noise));
    dataD[i + 1] = Math.min(255, Math.max(0, dataD[i + 1] + noise));
    dataD[i + 2] = Math.min(255, Math.max(0, dataD[i + 2] + noise));
  }
  ctxD.putImageData(imgDataD, 0, 0);

  // Linhas de painel / solda (Grid)
  ctxD.strokeStyle = 'rgba(20, 25, 30, 0.4)';
  ctxD.lineWidth = 4;
  for (let x = 0; x <= 512; x += 64) {
    ctxD.beginPath(); ctxD.moveTo(x, 0); ctxD.lineTo(x, 512); ctxD.stroke();
  }
  for (let y = 0; y <= 512; y += 64) {
    ctxD.beginPath(); ctxD.moveTo(0, y); ctxD.lineTo(512, y); ctxD.stroke();
  }

  // Map de Roughness (Convés)
  const canvasDeckRough = document.createElement('canvas');
  canvasDeckRough.width = 512;
  canvasDeckRough.height = 512;
  const ctxDR = canvasDeckRough.getContext('2d');
  ctxDR.fillStyle = '#b0b0b0'; // Roughness médio-alto (~0.7)
  ctxDR.fillRect(0, 0, 512, 512);
  const imgDataDR = ctxDR.getImageData(0, 0, 512, 512);
  const dataDR = imgDataDR.data;
  for (let i = 0; i < dataDR.length; i += 4) {
    const rNoise = (Math.random() - 0.5) * 40;
    const val = Math.min(255, Math.max(0, 176 + rNoise));
    dataDR[i] = val; dataDR[i+1] = val; dataDR[i+2] = val;
  }
  ctxDR.putImageData(imgDataDR, 0, 0);

  // 2. TEXTURA DO CASCO (Variação de Pintura e Escorridos)
  const canvasHull = document.createElement('canvas');
  canvasHull.width = 512;
  canvasHull.height = 512;
  const ctxH = canvasHull.getContext('2d');
  ctxH.fillStyle = '#16324f';
  ctxH.fillRect(0, 0, 512, 512);

  // Sujeira sutil vertical (escorridos de água/sal)
  for (let i = 0; i < 80; i++) {
    const x = Math.random() * 512;
    const w = 2 + Math.random() * 6;
    const alpha = 0.02 + Math.random() * 0.05;
    ctxH.fillStyle = `rgba(0, 0, 0, ${alpha})`;
    ctxH.fillRect(x, 0, w, 512);
  }

  // Instantiação das Texturas no Three.js 0.170
  const mapDeck = new THREE.CanvasTexture(canvasDeck);
  mapDeck.wrapS = THREE.RepeatWrapping;
  mapDeck.wrapT = THREE.RepeatWrapping;
  mapDeck.colorSpace = THREE.SRGBColorSpace; // [DOCUMENTADO]

  const roughDeck = new THREE.CanvasTexture(canvasDeckRough);
  roughDeck.wrapS = THREE.RepeatWrapping;
  roughDeck.wrapT = THREE.RepeatWrapping;
  roughDeck.colorSpace = THREE.NoColorSpace; // [DOCUMENTADO]

  const mapHull = new THREE.CanvasTexture(canvasHull);
  mapHull.wrapS = THREE.RepeatWrapping;
  mapHull.wrapT = THREE.RepeatWrapping;
  mapHull.colorSpace = THREE.SRGBColorSpace; // [DOCUMENTADO]

  return { mapDeck, roughDeck, mapHull };
}

export function applyTexturesToMaterials(M, textures) {
  // Configuração nos materiais padrão (Micro / Peças gerais)
  M.deck.map = textures.mapDeck;
  M.deck.roughnessMap = textures.roughDeck;
  M.deck.roughness = 0.8;
  M.deck.needsUpdate = true;

  M.hull.map = textures.mapHull;
  M.hull.roughness = 0.5;
  M.hull.needsUpdate = true;

  // Criar variação MACRO para os grandes planos sem estragar micro-objetos
  const mapDeckMacro = textures.mapDeck.clone();
  mapDeckMacro.repeat.set(12, 48); // Repetição adequada para ~220m
  mapDeckMacro.needsUpdate = true;

  const roughDeckMacro = textures.roughDeck.clone();
  roughDeckMacro.repeat.set(12, 48);
  roughDeckMacro.needsUpdate = true;

  M.deckMacro = M.deck.clone();
  M.deckMacro.map = mapDeckMacro;
  M.deckMacro.roughnessMap = roughDeckMacro;

  const mapHullMacro = textures.mapHull.clone();
  mapHullMacro.repeat.set(24, 4);
  mapHullMacro.needsUpdate = true;

  M.hullMacro = M.hull.clone();
  M.hullMacro.map = mapHullMacro;
}
```

---

#### Parte B: Flare de Luz Barato (Substituto de Bloom para Mobile)
Evitamos `UnrealBloomPass` para preservar performance mobile `[REFERÊNCIA TÍPICA]`. Usaremos Sprites com `AdditiveBlending`.

```javascript
// js/lights.js - Helper para Glow de Iluminação
import * as THREE from 'three';

export function createGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');

  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255, 240, 200, 1.0)');
  gradient.addColorStop(0.2, 'rgba(255, 200, 120, 0.6)');
  gradient.addColorStop(0.5, 'rgba(255, 150, 50, 0.15)');
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace; // [DOCUMENTADO]
  return texture;
}

export function createFloodlightGroup(glowTexture) {
  const group = new THREE.Group();
  group.name = 'FloodlightsGroup';

  // Apenas 2 PointLights reais para toda a embarcação (Mobile Friendly) [REFERÊNCIA TÍPICA]
  const pLight1 = new THREE.PointLight(0xffb055, 0, 80, 1.5);
  pLight1.position.set(0, 35, 30); // Próximo à Torre / Convés Principal
  group.add(pLight1);

  const pLight2 = new THREE.PointLight(0xffb055, 0, 80, 1.5);
  pLight2.position.set(0, 25, -60); // Convés de Ré
  group.add(pLight2);

  // Sprites Emissivos (Flares visuais sem custo de render extra)
  const spriteMat = new THREE.SpriteMaterial({
    map: glowTexture,
    blending: THREE.AdditiveBlending, // [DOCUMENTADO]
    depthWrite: false,
    transparent: true,
    opacity: 0
  });

  const positions = [
    [ -15, 30,  40 ], [  15, 30,  40 ],
    [ -15, 30, -10 ], [  15, 30, -10 ],
    [ -12, 22, -70 ], [  12, 22, -70 ]
  ];

  const sprites = [];
  positions.forEach(pos => {
    const sprite = new THREE.Sprite(spriteMat);
    sprite.position.set(...pos);
    sprite.scale.set(12, 12, 1);
    group.add(sprite);
    sprites.push(sprite);
  });

  return { group, lights: [pLight1, pLight2], sprites, spriteMat };
}
```

---

#### Parte C: Gerenciador Dia/Noite & Compatibilidade com Raio-X

```javascript
// js/environment.js - Alternador Dia/Noite
import * as THREE from 'three';

export class DayNightManager {
  constructor(scene, sky, water, dirLight, hemiLight, renderer, floodlightData) {
    this.scene = scene;
    this.sky = sky;
    this.water = water;
    this.dirLight = dirLight;
    this.hemiLight = hemiLight;
    this.renderer = renderer;
    this.floodlights = floodlightData;
    
    this.isNight = false;
    this.sunVector = new THREE.Vector3();

    // Parâmetros de iluminação
    this.config = {
      day: {
        turbidity: 2,
        rayleigh: 3,
        elevation: 25,
        azimuth: 140,
        dirIntensity: 2.6,
        dirColor: 0xffffff,
        hemiIntensity: 0.85,
        hemiSkyColor: 0xffffff,
        hemiGroundColor: 0x444444,
        exposure: 0.62,
        fogColor: 0xd8e6f0,
        fogDensity: 0.0006,
        floodlightIntensity: 0,
        spriteOpacity: 0.0
      },
      night: {
        turbidity: 0.5,
        rayleigh: 0.1,
        elevation: -10, // Sol abaixo do horizonte
        azimuth: 140,
        dirIntensity: 0.25, // Lua
        dirColor: 0x8ab4f8,
        hemiIntensity: 0.1,
        hemiSkyColor: 0x0a1526,
        hemiGroundColor: 0x020408,
        exposure: 0.85,
        fogColor: 0x040814,
        fogDensity: 0.0012,
        floodlightIntensity: 4.0,
        spriteOpacity: 0.95
      }
    };
  }

  toggle() {
    this.isNight = !this.isNight;
    const cfg = this.isNight ? this.config.night : this.config.day;

    // 1. Sky & Sol/Lua
    const uniforms = this.sky.material.uniforms;
    uniforms['turbidity'].value = cfg.turbidity;
    uniforms['rayleigh'].value = cfg.rayleigh;

    const phi = THREE.MathUtils.degToRad(90 - cfg.elevation);
    const theta = THREE.MathUtils.degToRad(cfg.azimuth);
    this.sunVector.setFromSphericalCoords(1, phi, theta);
    uniforms['sunPosition'].value.copy(this.sunVector);

    if (this.water.material.uniforms['sunDirection']) {
      this.water.material.uniforms['sunDirection'].value.copy(this.sunVector).normalize();
    }

    // 2. Luzes Direcional e Hemisférica
    this.dirLight.position.copy(this.sunVector).multiplyScalar(1000);
    this.dirLight.intensity = cfg.dirIntensity;
    this.dirLight.color.setHex(cfg.dirColor);

    this.hemiLight.intensity = cfg.hemiIntensity;
    this.hemiLight.color.setHex(cfg.hemiSkyColor);
    this.hemiLight.groundColor.setHex(cfg.hemiGroundColor);

    // 3. Fog & Renderer Exposure
    if (this.scene.fog) {
      this.scene.fog.color.setHex(cfg.fogColor);
      this.scene.fog.density = cfg.fogDensity;
    }
    this.renderer.toneMappingExposure = cfg.exposure;

    // 4. Floodlights (Luzes Reais + Sprites)
    this.floodlights.lights.forEach(l => l.intensity = cfg.floodlightIntensity);
    this.floodlights.spriteMat.opacity = cfg.spriteOpacity;

    return this.isNight;
  }
}
```

---

#### Parte D: Ajuste no Sistema Raio-X Existente (`js/main.js`)
Para evitar que o Raio-X quebre o estado de transição Dia/Noite:

```javascript
// Função para ser chamada durante a troca do Modo Raio-X
export function toggleXRayMode(shipGroup, enableXRay, xrayMaterial) {
  shipGroup.traverse((child) => {
    if (!child.isMesh) return;

    if (enableXRay) {
      if (!child.userData.origMaterial) {
        child.userData.origMaterial = child.material;
      }
      child.material = xrayMaterial;
    } else {
      if (child.userData.origMaterial) {
        child.material = child.userData.origMaterial;
      }
    }
  });

  // Ocultar/Exibir Sprites de Luz durante Raio-X para evitar poluição visual
  const floodlightsGroup = shipGroup.parent.getObjectByName('FloodlightsGroup');
  if (floodlightsGroup) {
    floodlightsGroup.visible = !enableXRay;
  }
}
```

---

### 2. ANÁLISE DO BLOOM EM MOBILE

**Vale a pena usar `EffectComposer` + `UnrealBloomPass` neste projeto?**
*   **Resposta:** **NÃO.** `[REFERÊNCIA TÍPICA]`
*   **Justificativa:** 
    1. **Overhead de Fill-Rate em Mobile:** `UnrealBloomPass` executa múltiplos passes de renderização em resolução reduzida (downsampling/upsampling gaussiano). Em dispositivos móveis rodando a `devicePixelRatio: 2.0` na tela de 950m, isso gera queda abrupta de taxa de quadros (frequentemente caindo de 60 FPS para menos de 25 FPS).
    2. **Perda da Otimização do ToneMapping:** Requer renderizar a cena inteira em um `WebGLRenderTarget` com precisão de cor de ponto flutuante (`HalfFloatType`), desativando o MSAA nativo do navegador em muitas GPUs mobile `[DOCUMENTADO]`.
*   **Alternativa Adotada no Código (Item 1.B):** A combinação de **2 PointLights estratégicos sem sombra** + **Sprites Additive Blending** entrega o apelo visual de "faróis brilhantes" à noite com impacto de performance próximo de **zero MS** no frame time.

---

### 3. RISCOS, PITFALLS E CLASSIFICAÇÃO TÉCNICA

| Item / Risco | Impacto / Problema | Solução / Mitigação Implementada | Classificação |
| :--- | :--- | :--- | :--- |
| **ColorSpace em Texturas Procedurais** | Texturas diffuse parecendo desbotadas ou roughness atuando incorretamente se o espaço de cor for omisso. | Explicitado `map.colorSpace = THREE.SRGBColorSpace` para mapas de cor e `THREE.NoColorSpace` para roughness. | `[DOCUMENTADO]` |
| **Escala em Materiais Compartilhados** | Alterar `.repeat` em `M.deck` faz com que caixas de 0.5m recebam a textura ultra-comprimida. | Criado `M.deckMacro` e `M.hullMacro` clonando os materiais base e aplicando os repeats estendidos apenas nas geometrias grandes. | `[REFERÊNCIA TÍPICA]` |
| **Estado do Raio-X vs Dia/Noite** | Ativar o Raio-X à noite e desativá-lo faria o navio voltar ao material diurno caso a referência fosse sobrescrita. | `userData.origMaterial` armazena a referência estática da instância do material. A alternância Dia/Noite altera as luzes e o Sky globalmente sem sobrescrever `userData.origMaterial`. | `[HIPÓTESE / LÓGICA DE CÓDIGO]` |
| **Performance por acúmulo de PointLights** | Criar um `PointLight` para cada projetor de iluminação no convés trava a GPU mobile por estouro de uniformes de iluminação fragmentada. | Limitado a apenas 2 `PointLights` globais para cobrir o tom da luz, utilizando `THREE.Sprite` com `AdditiveBlending` para simuladores de lâmpadas. | `[REFERÊNCIA TÍPICA]` |
| **Vazamento de Memória ao Recriar Texturas Canvas** | Chamar a criação de canvas dentro do loop de animação estoura a VRAM. | A geração do canvas ocorre unicamente no bootstrap do sistema (`createProceduralTextures`), vinculada a instâncias persistentes de `THREE.CanvasTexture`. | `[DOCUMENTADO]` |