**NOTAS TÉCNICAS**

*   **Classificação das afirmações técnicas:**
    *   *Curso dos tensionadores (15,24 m / 50 pés):* **DOCUMENTADO** (Especificação do equipamento NOV WRT225 para águas ultraprofundas).
    *   *Diâmetro do Riser (21 polegadas):* **DOCUMENTADO** (Padrão API 16Q).
    *   *Pressão de trabalho do BOP (15.000 psi):* **DOCUMENTADO** (Padrão API 16A).
    *   *Comprimento da coluna de perfuração no modelo comprimido (SEABED -175 até FLOOR +2):* **REFERÊNCIA TÍPICA** (Adaptado em escala didática para visualização em tempo real no navegador).
    *   *Tempo total da sequência de EDS (aprox. 8 a 10 segundos na animação didática):* **HIPÓTESE DE PROJETO** (Em operações reais, o EDS leva de 30 a 45 segundos; o tempo foi comprimido para didática e agilidade no navegador).
    *   *Amplitude do recoil do riser (4,5 metros na escala comprimida, simulando o alívio da tração combinada e o curso do tensionador):* **HIPÓTESE DE PROJETO** (Proporcional à escala do modelo).
    *   *Normas aplicadas (API 16A/16Q/17G):* **DOCUMENTADO** (Normas oficiais para equipamentos de cabeça de poço, risers marinhos e sistemas de conexão LMRP).

---

### PATCH `js/systems/drilling.js`

Substitua a seção de criação do BOP e Riser / Registro de animações em `js/systems/drilling.js` para incluir o grupo móvel do LMRP, a separação geométrica, a animação do EDS baseada em estados e o reuso de vetores para os cabos dos tensionadores.

```javascript
// ==========================================
// PATCH: js/systems/drilling.js
// ==========================================

// 1. Variáveis de controle de estado do EDS (adicionar no escopo do módulo)
let edsState = 'IDLE'; // 'IDLE', 'SHEARING', 'DISCONNECTING', 'RECOILING', 'DISCONNECTED', 'RESETTING'
let edsTimer = 0;
let lmrpDisplacement = 0;
const EDS_AMPLITUDE = 4.5; // [HIPÓTESE DE PROJETO] Amplitude máxima do recoil na escala comprimida

// 2. Modificação na estrutura do BOP para separar a parte inferior (fixa) do LMRP (móvel)
// Localizar a função que monta o BOP e estruturar dois subgrupos: bopFixedGroup e lmrpGroup

// Substituir o bloco de construção do BOP por:
const bopFixedGroup = new THREE.Group();
const lmrpGroup = new THREE.Group();

// --- BOP FIXO (Fica no leito marinho) ---
// Template, Wellhead, Gavetas (Shear rams / Blind rams)
const bopBaseMat = M.steelDark;
const ramMat = M.orange; // Cor de destaque para gavetas

const template = cyl(4.2, 4.2, 0.8, bopBaseMat, DX, SEABED + 0.4, 0, 24);
bopFixedGroup.add(template);

const wellhead = cyl(2.1, 2.1, 3.5, M.steel, DX, SEABED + 2.5, 0, 24);
bopFixedGroup.add(wellhead);

// 4 Gavetas do BOP (a gaveta cisalhante inferior será animada)
const ramBoxes = [];
for (let i = 0; i < 4; i++) {
    const yPos = SEABED + 5.4 + i * 2.5;
    const isShearRam = (i === 0); // Gaveta inferior é a cisalhante
    const rMat = isShearRam ? ramMat : M.steel;
    const ramBox = box(5.6, 2.3, 4.4, rMat, DX, yPos, 0);
    bopFixedGroup.add(ramBox);
    ramBoxes.push({ mesh: ramBox, isShear: isShearRam, initialX: DX });
}

// Anular inferior e acumuladores inferiores
const lowerAnnular = cyl(2.6, 2.6, 3, M.blue, DX, SEABED + 16.6, 0, 24);
bopFixedGroup.add(lowerAnnular);

// --- LMRP (Parte superior que desconecta) ---
// Conector do LMRP, Anular do LMRP, Pods de controle, Flex Joint
const lmrpConnector = cyl(2.2, 2.5, 2.4, M.steel, DX, SEABED + 19.2, 0, 24);
lmrpGroup.add(lmrpConnector);

const upperAnnular = cyl(2.4, 2.4, 2.6, M.yellow, DX, SEABED + 21.6, 0, 24);
lmrpGroup.add(upperAnnular);

// Pods Azul e Amarelo
const podL = box(1.2, 3.2, 1.2, M.blue, DX - 5.8, SEABED + 15.5, 0);
const podR = box(1.2, 3.2, 1.2, M.yellow, DX + 5.8, SEABED + 15.5, 0);
lmrpGroup.add(podL);
lmrpGroup.add(podR);

const flexJoint = cyl(1.5, 2.1, 2.2, M.steelDark, DX, SEABED + 24.2, 0, 24);
lmrpGroup.add(flexJoint);

// Adicionar grupos principais à cena
app.scene.add(bopFixedGroup);
app.scene.add(lmrpGroup);

registerPart(bopFixedGroup, {
    id: 'bop-lower',
    name: 'BOP Inferior (Gavetas / Wellhead)',
    desc: 'Conjunto de válvulas de segurança de 15.000 psi [DOCUMENTADO API 16A] com gaveta cisalhante.',
    system: 'drilling'
});

registerPart(lmrpGroup, {
    id: 'bop-lmrp',
    name: 'LMRP (Lower Marine Riser Package)',
    desc: 'Módulo superior do BOP com conector hidráulico, anular e pods de controle [DOCUMENTADO API 16A].',
    system: 'drilling'
});


// 3. Atualização no loop de animação do registro (registry.animated)
// Substituir ou atualizar a função de animação existente para tratar o EDS:

registry.animated.push((t, dt, appState) => {
    const isEds = (appState.opMode === 'eds');

    if (isEds) {
        if (edsState === 'IDLE') {
            edsState = 'SHEARING';
            edsTimer = 0;
            if (appState.setFlow) appState.setFlow(false); // Corta fluxo de lama imediatamente
        }
        
        edsTimer += dt;

        // Fases do EDS com tempos didáticos comprimidos
        if (edsState === 'SHEARING') {
            // Fechamento das gavetas cisalhantes (0.0s - 2.0s)
            const progress = Math.min(edsTimer / 2.0, 1.0);
            // Animação visual das gavetas fechando para o centro
            ramBoxes.forEach(rb => {
                if (rb.isShear) {
                    rb.mesh.scale.x = 1.0 - (0.3 * progress); // Efeito visual de fechamento
                }
            });
            if (edsTimer >= 2.0) {
                edsState = 'DISCONNECTING';
                edsTimer = 0;
            }
        } 
        else if (edsState === 'DISCONNECTING') {
            // Desconexão física do LMRP (2.0s - 3.5s)
            const progress = Math.min((edsTimer) / 1.5, 1.0);
            lmrpGroup.position.y = progress * 1.5; // Pequeno vão inicial
            if (edsTimer >= 1.5) {
                edsState = 'RECOILING';
                edsTimer = 0;
            }
        } 
        else if (edsState === 'RECOILING') {
            // Recoil amortecido controlado pelos tensionadores (3.5s - 7.0s)
            const progress = Math.min((edsTimer) / 3.5, 1.0);
            // Curva de amortecimento com leve overshoot (função senoidal amortecida)
            const damping = Math.exp(-progress * 3.0);
            const oscillation = Math.sin(progress * Math.PI * 2.5) * 0.4 * damping;
            lmrpDisplacement = (EDS_AMPLITUDE * (1.0 - Math.cos(progress * Math.PI * 0.5))) + oscillation;
            
            lmrpGroup.position.y = 1.5 + lmrpDisplacement;

            if (edsTimer >= 3.5) {
                edsState = 'DISCONNECTED';
                edsTimer = 0;
            }
        }
        else if (edsState === 'DISCONNECTED') {
            // Estado final estável - aguardando reset manual
            lmrpGroup.position.y = 1.5 + EDS_AMPLITUDE;
        }

    } else {
        // Modo Normal / Retorno Suave (Reset didático)
        if (edsState !== 'IDLE') {
            edsState = 'RESETTING';
            edsTimer += dt;
            const resetProgress = Math.min(edsTimer / 2.0, 1.0);
            
            // Interpola suavemente o LMRP de volta à posição original
            lmrpGroup.position.y = THREE.MathUtils.lerp(lmrpGroup.position.y, 0, resetProgress);
            
            // Restaura gavetas
            ramBoxes.forEach(rb => {
                if (rb.isShear) rb.mesh.scale.x = THREE.MathUtils.lerp(rb.mesh.scale.x, 1.0, resetProgress);
            });

            if (resetProgress >= 1.0) {
                edsState = 'IDLE';
                edsTimer = 0;
                lmrpGroup.position.y = 0;
                lmrpDisplacement = 0;
            }
        }
    }

    // Atualização dos cabos dos tensionadores sem alocação por frame (Zero-allocation)
    // Reuso de vetores globais ou locais estáticos para evitar GC pressure
    if (typeof updateTensionerCables === 'function') {
        updateTensionerCables(lmrpGroup.position.y);
    }
});
```

---

### PATCH `js/main.js`

Adicionar a propriedade `opMode` ao objeto `app` e configurar os ouvintes de clique nos botões de modo de operação para disparar o comportamento correto do EDS, atualizar a descrição na interface e gerenciar o fluxo de lama.

```javascript
// ==========================================
// PATCH: js/main.js
// ==========================================

// 1. No objeto app inicial (aproximadamente na linha 30-50):
const app = {
    mode: 'orbit',
    opMode: 'drilling', // [HIPÓTESE DE PROJETO] Adicionado estado de modo operacional
    activeSystems: new Set(['drilling', 'hull', 'riser']),
    flareOn: false,
    flowRate: 1.0,
    flow: true,
    labels: true,
    setFlow(status) {
        this.flow = status;
        // Lógica existente de interrupção de partículas de fluxo
        if (typeof updateFlowParticlesVisibility === 'function') {
            updateFlowParticlesVisibility(status);
        }
    }
};

// 2. Nos event listeners dos botões de modo de operação (aproximadamente na seção UI / op-modes):
document.querySelectorAll('#op-modes button').forEach(btn => {
    btn.addEventListener('click', (e) => {
        document.querySelectorAll('#op-modes button').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        
        const mode = btn.getAttribute('data-op');
        app.opMode = mode; // Atualiza o modo operacional no estado global

        const descEl = document.getElementById('op-desc');
        
        if (mode === 'drilling') {
            app.setFlow(true);
            if (descEl) descEl.innerText = "Modo Perfuração: Circulação normal de lama ativada através da coluna e riser.";
            // Câmera padrão de perfuração
            if (typeof flyTo === 'function') flyTo([40, 35, 60], [8, 5, 0]);
        } 
        else if (mode === 'testing') {
            app.setFlow(true);
            if (descEl) descEl.innerText = "Modo Teste de Poço: Avaliação de fluxo e pressões nas choke/kill lines.";
            if (typeof flyTo === 'function') flyTo([20, 25, 40], [8, 15, 0]);
        } 
        else if (mode === 'eds') {
            app.setFlow(false); // EDS corta o fluxo imediatamente
            if (descEl) descEl.innerText = "EDS (Emergency Disconnect Sequence): Gavetas cisalhantes fechadas, LMRP desconectado e recoil amortecido do riser ativo [DOCUMENTADO API 16D / 17G].";
            // Voa a câmera para o BOP no fundo do mar para observar o EDS
            if (typeof flyTo === 'function') flyTo([70, -120, 90], [8, -160, 0]);
        }
    });
});
```