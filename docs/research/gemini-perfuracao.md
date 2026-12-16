Esta pesquisa técnica compila dados métricos, mecânicos e funcionais de pacotes de perfuração *Ultra-Deepwater* (UDW - 6ª a 8ª geração) típicos de fabricantes como NOV (National Oilwell Varco), Cameron (SLB), GE VetcoGray (Baker Hughes) e MH Wirth.

---

### 1. Conjunto BOP Submarino 18-3/4" 15.000 psi + LMRP

Regido pelas normas **API Spec 16A** (equipamento de BOP), **API Spec 16D** (sistemas de controle) e **API RP 53** (sistemas de prevenção de erupção para perfuração submarina).

```
[ TOPO: Para o Riser / Flex Joint ]
         |
    +---------+
    |  LMRP   | -> 1-2 Preventores Anulares + Painéis ROV/Mux Pods + Colunas de Acumuladores
    +---------+
         |      -> Conector Hidráulico LMRP-to-Lower BOP (Mandril H4/DWH-HD)
    +---------+
    |  LOWER  | -> 4 a 6 Gavetas (Cego-Cisalhante, Tubo, Variável) + Saídas Choke/Kill
    |   BOP   |
    +---------+
         |      -> Conector de Cabeça de Poço (Wellhead Connector 18-3/4" 15k)
[ FUNDO: Cabeça de Poço Submarina ]
```

#### Dimensões e Massas Típicas
*   **Altura total (Stack completo + LMRP):** 14,5 m a 17,5 m (ex.: Cameron DWH ou NOV SeaPrime).
    *   *LMRP isolado:* ~5,5 m a 6,5 m.
    *   *Lower Stack isolado:* ~9,0 m a 11,0 m.
*   **Pegada de base (*footprint* / *envelope*):** ~4,5 m × 4,5 m a 5,2 m × 5,2 m (incluindo quadro de proteção contra impacto e painéis de ROV).
*   **Peso total no ar:** 380 t a 460 t (LMRP: 110 t a 140 t; Lower Stack: 270 t a 320 t).
*   **Peso na água (submerso):** ~85% do peso no ar (densidade do aço vs. água do mar; ~320 t a 390 t).
*   *Nota de Incerteza:* Pilhas mais modernas de 20.000 psi (ex.: Chevron Anchor/Shenandoah) ultrapassam 550 t e 19 m; aqui mantemos o padrão universal de 15.000 psi (15k).

#### Componentes de Baixo para Cima (Lower Stack)
1.  **Conector de Cabeça de Poço (Wellhead Connector):**
    *   Perfil interno 18-3/4" 15k psi (ex.: Vetco H4 HD/EHD ou Cameron DWH-HD).
    *   Mecanismo de travamento hidráulico tipo cão (*dog-style*) ou collet sobre o mandril da cabeça de poço.
2.  **Gavetas Inferiores (Lower Pipe Rams):**
    *   Geralmente 2 a 3 cavidades (*cavities*) de gavetas de tubo fixas (*Fixed Pipe Rams*, ex.: 5", 5-1/2", 6-5/8") ou gavetas de diâmetro variável (*Variable Bore Rams* - VBRs, cobrindo 3-1/2" a 7").
3.  **Saídas de Choke e Kill (Outlets):**
    *   Duas saídas laterais redundantes abaixo e acima das gavetas de vedação principal. Diâmetro nominal de 3-1/16" ou 4-1/16" 15.000 psi com válvulas gaveta duplas operadas hidraulicamente (*fail-safe close*).
4.  **Gavetas de Cisalhamento (Shear Rams):**
    *   **BSR (Blind Shear Ram):** Vedação total do poço sem coluna presente ou corte de tubo convencional.
    *   **CSR (Casing Shear Ram):** Desenvolvida pós-Macondo para cortar revestimentos pesados (até 13-3/8" ou 16") e comandos de perfuração (*drill collars*). Força de cisalhamento gerada por operadores hidráulicos reforçados com *boosters* de até 22" ou 24" de diâmetro.
5.  **Gaveta Superior de Tubo (Upper Pipe/Test Ram):**
    *   Usada para teste e suspensão (*hang-off*) da coluna de perfuração.
6.  **Mandril do LMRP (LMRP Mandrel):**
    *   Perfil usinado idêntico ou similar à cabeça de poço para acomodar o conector do LMRP.

#### Componentes de Baixo para Cima (LMRP - *Lower Marine Riser Package*)
1.  **Conector Hidráulico do LMRP:**
    *   Permite a desconexão de emergência (*Emergency Disconnect Sequence* - EDS) mantendo o Lower Stack no leito marinho com o poço fechado.
2.  **Preventor Anular Inferior e Superior (Annular Preventers):**
    *   Configuração comum de duplo anular (ex.: 18-3/4" 10.000 psi de trabalho cada, modelo Cameron DL ou Hydril GX).
    *   Elemento de vedação elastomérico esférico ou cônico ativado hidraulicamente. Veda qualquer geometria no furo ou fecha o poço aberto (*open hole* sob limitação operacional).
3.  **Submarino de Conexão Flexível / Flex Joint:** (descrito na seção 2).

#### Sistemas Periféricos no BOP
*   **Garrafas de Acumuladores (Subsea Accumulators):**
    *   Bancos de garrafas montadas no chassi (geralmente 30 a 60 garrafas de 50 a 80 litros cada, pressão de trabalho de 3.000 a 5.000 psi, pré-carregadas com Nitrogênio $N_2$ ou tipo pistão sem gás solúvel). Garantem o tempo de resposta do fechamento segundo a API RP 53 (< 45 segundos para gavetas, < 60 segundos para anulares).
*   **Mux Control Pods (Multiplex Control Pods):**
    *   Dois módulos gêmeos (Azul e Amarelo), redundantes, dimensões aprox. de 1,2 m × 1,2 m × 2,5 m de altura cada. Processamento eletro-hidráulico de comandos enviados pela superfície via umbilical de fibra óptica/cobre.
*   **Painéis de Intervenção de ROV:**
    *   Receptáculos segundo a norma **API 17D / ISO 13628-8** para acionamento mecânico direto de válvulas por pontas de torque (*torque tools*), acionamento de travas manuais e portas de *hot stab* hidráulico para injeção de fluido de alta pressão pelo ROV para disparar o EDS ou fechar a gaveta de cisalhamento cego (*shear ram*).

---

### 2. Conjunto de Riser Marinho de Perfuração de 21"

Regido pelas normas **API Spec 16F** (equipamento de riser de perfuração marinho) e **API RP 16Q** (projeto, seleção e operação de sistemas de riser marinho).

```
[ PISO DO NAVIO / HANG-OFF ]
              |
     [ Tensionadores (Direct-Acting) ]
              |
    +-------------------+
    | Telescopic Joint  | (Tubo externo fixo ao navio via tension ring;
    | (Slip Joint)      |  Tubo interno conectado à Diverter / Hull)
    +-------------------+
              |
      [ Upper Flex Joint ] (Ângulo de articulação ± 10°)
              |
              | ~ 2.000 - 3.000 m de juntas de Riser de 21"
              | (Tubo principal + Flutuadores Sintáticos + Linhas Periféricas)
              |
      [ Lower Flex Joint ] (Acoplada ao topo do LMRP)
              |
          [ LMRP ]
```

#### Junta Típica de Riser (*Riser Joint*)
*   **Tubo Principal:**
    *   Diâmetro externo nominal: 21" (533,4 mm). Espessura de parede típica: 0,875" a 1,125" (22,2 a 28,6 mm). Aço alta resistência (ex.: X-80 ou proprietary grade com limite de escoamento $\ge$ 80.000 psi).
    *   Comprimento de junta: 75 pés (22,86 m) ou 90 pés (27,43 m).
*   **Módulos de Flutuação (Syntactic Foam Buoyancy Modules):**
    *   Material: Matriz de resina epóxi com microesferas ocas de vidro projetadas para pressões hidrostáticas de até 3.000 m (300 bar).
    *   Diâmetro externo total com flutuador: tipicamente 48" a 54" (1.219 mm a 1.371 mm).
    *   Dois semi-cascos (*clamshells*) fixados ao tubo principal por cintas de Kevlar/Inconel.
    *   Objetivo: Garantir uma perda de peso no mar (*net buoyancy*) de 90% a 98% do peso submerso do riser cheio de lama, minimizando a carga nos tensionadores.
*   **Linhas Auxiliares (Periféricas / Conduits):**
    *   Montadas concentricamente ao redor do tubo principal, transpassando os módulos de flutuação:
        *   **Choke Line:** 4-1/2" a 5" ID, 15.000 psi WP.
        *   **Kill Line:** 4-1/2" a 5" ID, 15.000 psi WP.
        *   **Mud Booster Line:** 4" a 4-1/2" ID, 5.000 a 7.500 psi WP (injeta lama no fundo do riser para aumentar a velocidade ascensional e evitar sedimentação de cascalhos).
        *   **Hydraulic Conduit Lines:** 2 linhas de 2" a 2-1/2", 3.000 a 5.000 psi WP (fluido de controle para carregar acumuladores do BOP).
*   **Conector de Riser:** Flangeado ou acoplamento rápido por anel mecânico (ex.: Cameron LK-80, GE Clip Riser, NOV FT-H).

#### Junta Telescópica (*Slip Joint / Telescopic Joint*)
*   Compensa o *heave* (arfagem) do navio de perfuração.
*   Composto por tubo interno móvel (*inner barrel*) conectado sob a mesa de perfuração/diverter e tubo externo (*outer barrel*) fixado aos cabos de tensão.
*   **Comprimento do curso (*stroke*):** tipicamente 50 a 65 pés (15,2 m a 19,8 m).
*   Contém conjunto de vedação pneumático/hidráulico duplo (*dual packing elements*) para evitar que a lama vaze sob pressão atmosférica ou hidrostática.
*   **Tensioner Ring:** Anel maciço instalado no tubo externo onde são conectados os olhais dos cilindros tensionadores.

#### Flex Joints (Superior e Inferior)
*   Conjunto de anéis elastoméricos de borracha nitrílica intercalados com calços de aço esféricos moldados.
*   Permite rotação angular elástica omnidirecional de **±10°** (operacional normal $\le$ 2° para evitar desgaste da coluna de perfuração no interior do tubo). Suporta tensão vertical de até 2 a 3 milhões de libras-força.

#### Sistema de Tensionamento do Riser
*   *Configuração UDW Moderna:* Sistema de Ação Direta (*Direct-Acting Wireline-less Tensioners* - DAT).
*   **Arranjo:** 6 a 8 pares de cilindros hidráulicos instalados diretamente entre o casco da embarcação (*moonpool*) e o anel de tensão da junta telescópica.
*   **Capacidade típica:** 8 cilindros de 250 kips a 300 kips cada (ou sistema equivalente a 6 × 400 kips). Capacidade instalada total: **2,4 a 3,6 milhões de libras-força (1.080 t a 1.630 t)**.
*   **Curso do cilindro:** ~50 pés (15,2 m).
*   Conectados a baterias maciças de vasos acumuladores de pressão ar-óleo (APVs - *Air Pressure Vessels*) localizados próximos ao moonpool.

#### Riser Spider e Gimbal
*   Instalados no piso da sonda (*drill floor*) sobre a abertura central da mesa rotativa durante a descida do riser.
*   **Spider:** Estrutura maciça com cunhas hidráulicas bipartidas capazes de sustentar o peso de toda a coluna de riser suspensa (capacidade nominal: 1.000 a 1.500 short tons / 900 a 1.360 t).
*   **Gimbal:** Plataforma oscilante sobre rolamentos elastoméricos instalada sob o spider para absorver a inclinação residual do navio e não transmitir momentos fletores críticos ao conector da junta do riser apoiada na cunha.

---

### 3. Drill Floor (Piso da Sonda)

Regido pelas normas **API Spec 4F** (estruturas de perfuração/torres) e **API Spec 7K** (equipamentos rotativos de perfuração).

```
                      [ DERRICK (Mastro / Torre API 4F) ]
                                      |
                     [ Top Drive (1.000 - 1.250 short tons) ]
                                      |
[ Pipe Handler ] ------> [ Centro do Poço (Well Center) ] <------ [ Iron Roughneck ]
(Manipulador de          [ Mesa Rotativa (Rotary Table) ]
 stands da cat-walk)                  |
                                 [ MOONPOOL ]
  +--------------------+                                   +--------------------+
  | Fingerboard        |                                   | Cabine do Sondador |
  | (Área dos Tubos)   |                                   | (Driller's Cabin)  |
  +--------------------+                                   +--------------------+
```

#### Dimensões e Capacidades Globais
*   **Dimensões do Drill Floor:** Navios UDW de 7ª geração possuem pisos de perfuração de grande porte, tipicamente entre **24 m × 26 m e 30 m × 32 m**, posicionados sobre o convés principal acima do moonpool.
*   **Derrick / Torre:** Geralmente tipo *Box/Derrick Tower* dupla (*Dual Activity*, ex.: NOV Multi-Machine Derrick), com base de 16 a 20 m de largura e altura livre de trabalho entre **60 m e 66 m** (210 a 220 pés), permitindo manobras com seções quádruplas (*quads* - ~40 m) ou triplas (*thribbles* - ~28 m). Carga estática máxima no gancho: **1.000 a 1.250 short tons** (900 a 1.130 t) no centro principal de perfuração; 750 a 1.000 short tons no centro auxiliar.

#### Componentes Principais
1.  **Mesa Rotativa (Rotary Table):**
    *   Abertura do furo central: **49-1/2"** (1.257 mm) ou **60-1/2"** (1.537 mm) para permitir a passagem direta de ferramentas de grande diâmetro, cabeças de poço e corpos de gavetas sem remover o piso estrutural.
    *   Capacidade de suporte de carga estática: 1.000 a 1.250 short tons.
    *   Geralmente acionada por motor elétrico AC (para acionamento de emergência de rotação da coluna e sustentação de cunhas pneumáticas/hidráulicas tipo *PS-30*).
2.  **Chave Automática de Tubulares (*Iron Roughneck*):**
    *   Modelo padrão de mercado: NOV ST-120 ou Cameron Iron HydraTong.
    *   Montado sobre trilhos para estender-se até o centro do poço.
    *   **Faixa de trabalho:** Tubos de 3-1/2" até comandos/ferramentas de 9-3/4" ou 10".
    *   **Torque de montagem (*make-up*):** até 120.000 a 140.000 ft-lbs (~160 a 190 kNm).
    *   **Torque de quebra (*break-out*):** até 150.000 a 200.000 ft-lbs (~200 a 270 kNm).
3.  **Manipulador de Tubulares e Catwalk:**
    *   **Horizontal-to-Vertical Pipe Handler (Catwalk Machine):** esteira automatizada no convés de tubos que empurra tubos individuais de até 20" de diâmetro para o plano do piso da sonda.
    *   **Vertical Pipe Racker (PRS - Pipe Racking System):** Braço montado na torre acionado por cremalheira e pinhão, com garras articuladas duplas (*lower and upper arms*) guiadas por controle numérico. Velocidade horizontal de ~1 m/s.
4.  **Guincho de Perfuração (*Drawworks*):**
    *   Acionamento direto (*Active Heave Compensating Drawworks* elétrico gear-driven), potência de **6.000 a 9.000 hp** (4 a 6 motores elétricos AC com regeneração de energia para a rede elétrica da embarcação).
    *   Trabalha com cabo de perfuração de 2" (50,8 mm) ou sistema acoplado sem fim.
5.  **Penteadeiras de Tubulares (*Fingerboard*):**
    *   Localizadas a meia altura da torre (~26 a 30 m de altura para triplos).
    *   Conjunto de trincos pneumáticos individuais controlados pelo PRS.
    *   Capacidade de estocagem (*setback capacity*): 10.000 a 12.000 m de tubos de perfuração 5-7/8" ou 6-5/8", além de revestimentos pesados e comandos, totalizando até 1.500 toneladas suspensas na estrutura da torre.
6.  **Cabine do Sondador (*Driller's Cyber Cabin*):**
    *   Ambiente termicamente e acusticamente isolado com janelas de vidro laminado blindado anti-impacto (espessura > 25 mm).
    *   Equipada com 2 a 3 cadeiras ergonômicas operacionais dotadas de *joysticks* multieixo integrados nos apoios de braço e telas touchscreen (sistemas NOV Amphion, Cameron OnTrac ou Kongsberg).
    *   Dimensões externas: aprox. 4,5 m × 3,0 m × 2,8 m de altura, posicionada com linha de visão direta desobstruída para os centros do poço principal e auxiliar.

---

### 4. Fundo do Mar e Sistema de Intervenção

Regido pelas normas **API Spec 17D / ISO 13628-4** (equipamentos submarinos de cabeça de poço e árvore de natal) e **API Spec 6A**.

#### Cabeça de Poço Submarina (*Subsea Wellhead*)
*   Padrão: **18-3/4" 15.000 psi** (sistemas Dril-Quip SS-15, GE VetcoGray MS-700 ou Cameron SpoolTree).
*   **Componentes verticais concêntricos:**
    1.  *Guia de Entrada e Alinhamento:* Estrutura de fundo tipo PGB (*Permanent Guide Base*) de 3 m × 3 m sem cabos (*guidelineless* - com funil de entrada em formato de sino de 45° de abertura).
    2.  *Low-Pressure Wellhead Housing (LPWH):* Receptáculo de 30" ou 36", cimentado junto com o condutor estrutural de 36" a ~70–100 m abaixo da linha de lama (*mudline*).
    3.  *High-Pressure Wellhead Housing (HPWH):* Alojador de alta pressão de 18-3/4", montado no topo do revestimento de superfície de 20" ou 22", cravado no interior do alojador de 36". Projetado para suportar cargas combinadas de flexão de até 8 a 10 milhões de ft-lbs provocadas pelo peso do BOP e dinâmica do riser.
    4.  *Casing Hangers (Suspensores de Revestimento):* Apoios concêntricos usinados internamente com perfis de vedação elastomérica/metal-metal (*packoffs*) para as colunas de 16", 13-3/8", 9-7/8" e liners.

#### Template e Manifolds Submarinos (Interação Educacional)
*   Em poços de exploração de águas profundas perfura-se diretamente com PGB individual (*satellite well*). Quando em campos em desenvolvimento, a perfuração pode ocorrer através de um *Drilling Template* (matriz de perfuração para 4 a 8 poços espaçados entre 2,5 m e 5 m entre centros de cabeça de poço).

#### WROV - Veículo de Operação Remota Classe de Trabalho (*Work-Class ROV*)
Equipamento padrão indispensável (geralmente duas unidades a bordo do navio, uma operando e uma em redundância, ex.: Schilling HD/UHD ou Forum Perry TXP).

```
          [ TMS (Tether Management System) ]
                         |
           (Tether Neutro flexível ~150-300 m)
                         |
           +-----------------------------+
           | WROV (Classe de Trabalho)   |
           | 3,0 m x 1,8 m x 1,9 m       |
           | [Braço 7-F]     [Braço 5-F] |
           +-----------------------------+
```

*   **Potência eletro-hidráulica instalada:** 150 a 250 hp.
*   **Dimensões externas típicas:**
    *   Comprimento: 2,8 m a 3,2 m.
    *   Largura: 1,6 m a 1,9 m.
    *   Altura: 1,8 m a 2,0 m.
*   **Massa no ar:** 3.800 kg a 5.000 kg.
*   **Carga útil (*payload*):** 200 a 300 kg.
*   **Manipuladores Robóticos (Braços):**
    *   *Braço mestre (7 funções / spatially correspondent):* Schilling Titan 4 (braço de precisão em titânio para inserção de stabs hidráulicos e giro milimétrico).
    *   *Braço auxiliar (5 funções / grabber):* RigMaster (garra para amarração estrutural no chassi do BOP para ancoragem).
*   **Ferramentas Padrão no Skid Inferior:**
    *   Cortador de cabos de aço hidráulico (até 1,5").
    *   Ponta de torque rotativa (*Class 1-4 Torque Tool*) para operação de válvulas da cabeça de poço e BOP.
    *   Bomba intensificadora de alta pressão (*High-Flow EHPU*) capaz de gerar até 5.000–10.000 psi para fechamento de emergência via *hot stab*.
*   **Umbilical e TMS (Tether Management System):**
    *   O ROV é lançado dentro de um TMS com guincho próprio via sistema de lançamento e recuperação (LARS - *Launch and Recovery System*) com cabo umbilical blindado de aço de tração com alma eletro-óptica (diâmetro de 35 a 45 mm, comprimento de 3.500 m).
    *   O ROV sai do TMS ligado por um *tether* neutro de 150 a 300 m, desacoplando o movimento da embarcação em relação ao robô.

---

### 5. Sistema de Circulação e Fluxo de Lama

Regido pelas normas **API Spec 7K** (mangueiras de lama e equipamentos de circulação), **API RP 13C** (equipamentos de controle de sólidos) e **API Spec 8C** (equipamentos de elevação).

```
[ Tanques de Lama ] 
       |
[ Bombas de Lama (7.500 psi) ] 
       |
[ Standpipe Manifold ] ===(Mangueira do Kelly)===> [ Top Drive ]
                                                         |
                                             [ Coluna de Perfuração ]
                                                         |
                                                [ Broca / Anular ]
                                                         |
                                                  [ Riser 21" ]
                                                         |
                                                 [ Telescopic J. ]
                                                         |
                                                    [ Diverter ]
                                                         |
[ Tanques / Tratamento ] <===[ Peneiras de Lama ] <===[ Linha de Retorno (Flowline) ]
```

#### Parâmetros Operacionais Típicos (Perfuração UDW)
*   **Pressão máxima de trabalho (*MAWP*):** 7.500 psi (51,7 MPa) no sistema de alta pressão de lama.
*   **Vazão típica em operação:** 800 a 1.200 gpm (3.000 a 4.550 l/min) para fases de perfuração de grande diâmetro (17-1/2" e 12-1/4"); 400 a 700 gpm para fases menores (8-1/2").
*   **Densidade típica da lama:** 9,5 a 14,5 lb/gal (ppg) (1,14 a 1,74 g/cm³) para cenários do pré-sal/águas profundas; pode atingir 16,5+ ppg em janelas operacionais de sobrepressão extrema.
*   **Volume de lama circulante a bordo:** 1.200 a 1.800 m³ (7.500 a 11.300 bbl) de capacidade ativa nos tanques do casco.

#### Passo a Passo do Circuito de Circulação

1.  **Bombas de Lama de Alta Pressão (*Mud Pumps*):**
    *   Arranjo: 4 bombas triplex independentes acionadas por motores AC (ex.: NOV 14-P-220 ou National 12-P-160), potência nominal de 2.200 hp cada.
    *   Diâmetro de camisas (*liners*): 6" a 7-1/2" com curso de 12" a 14".
    *   Pressão de descarga contínua: até 7.500 psi.
2.  **Linhas de Descarga e Standpipe:**
    *   Tubulação de aço forjado Schedule XXS (ID 4" a 5"), pressão nominal de 7.500 psi.
    *   Sobe pela estrutura da derrick até o piso intermediário (*standpipe manifold* com válvulas de manobra duplas).
3.  **Mangueira Rotativa / Kelly Hose:**
    *   Mangueira de alta pressão flexível de borracha reforçada com cabos trançados de aço de alta resistência segundo API Spec 7K.
    *   Diâmetro interno: 4" (101,6 mm); Comprimento: 23 m a 28 m; Curso vertical acoplado ao Top Drive.
4.  **Top Drive (TDS):**
    *   Modelo típico: NOV TDX-1250 ou Cameron Top Drive.
    *   Capacidade de içamento: **1.000 a 1.250 short tons**.
    *   Motor elétrico AC duplo: potência de 2.000 a 2.400 hp contínuos.
    *   Torque de perfuração contínuo: 70.000 a 100.000 ft-lbs (95 a 135 kNm).
    *   Contém o cabeçote de injeção de lama (*washpipe*) que recebe a lama sob 7.500 psi da mangueira estática e a transfere para a coluna em rotação sem vazamentos.
5.  **Coluna de Perfuração (*Drill String*):**
    *   Composta por juntas de *drill pipe* de 5-1/2", 5-7/8" ou 6-5/8" (especificação API Spec 5DP, grau S-135 com conexões de alto torque).
    *   Na base da coluna (BHA - *Bottom Hole Assembly*): comandos (*drill collars*), tubos pesados (*heavy-weight drill pipe*), ferramentas de telemetria/registro em tempo real (MWD/LWD) acionadas por pulsos de lama, e motor de fundo (*mud motor*) acoplado à broca.
6.  **Broca de Perfuração (*Drill Bit*):**
    *   Tipo PDC (*Polycrystalline Diamond Compact*) de 8-1/2" a 17-1/2" com bocais de carbeto de tungstênio intercambiáveis (diâmetros de 10/32" a 18/32").
    *   A lama sofre uma queda de pressão controlada de 1.500 a 3.000 psi através dos bocais para gerar jatos de alta velocidade (100 a 130 m/s), resfriando a broca e arrancando os cascalhos mecânicos (*cuttings*) do fundo do poço.
7.  **Espaço Anular e Riser:**
    *   A mistura de fluido e cascalhos sobe pelo anular formado entre a coluna de perfuração e as paredes do poço e, acima do leito marinho, pelo anular do riser marinho de 21" (área transversal interna de aprox. 0,22 m² descontada a coluna de perfuração).
8.  **Diverter de Superfície:**
    *   Instalado logo abaixo do rotary table e conectado ao topo do inner barrel da junta telescópica.
    *   Equipamento de segurança para baixa pressão (geralmente 500 a 1.000 psi WP, ex.: Hydril KFDS de 60" ou 75") com saídas laterais de 12" a 16" para desviar influxos repentinos de gás raso (*shallow gas*) para fora do bordo do navio a favor do vento.
9.  **Linha de Retorno (*Flowline*) e Controle de Sólidos:**
    *   A lama sai por gravidade do diverter através da linha de fluxo inclinada (*flowline*, diâmetro 16" a 20") e cai na calha de distribuição (*possum belly*) do conjunto de peneiras.
    *   **Peneiras de Lama (*Shale Shakers*):** Banco de 5 a 8 peneiras de movimento elíptico linear balanceado (ex.: NOV Brandt VSM-300 ou Derrick Dual Pool 600) equipadas com telas de malha 80 a 325 mesh (180 a 45 mícrons).
    *   Os sólidos perfurados são separados e lavados para descarte ambiental ou ensaque; o fluido filtrado passa para as câmaras de desengaseificação a vácuo (*degasser*), desareadores (*desanders*), dessiltadores (*desilters*) e centrífugas decantadoras, retornando purificado aos tanques ativos para reinsuflação pelas bombas de lama.

---

### Tabela Resumo para Dimensionamento e Modelagem 3D

| Componente | Dimensões Típicas (Modelagem) | Massa / Carga Real | Norma Principal |
| :--- | :--- | :--- | :--- |
| **BOP Stack Completo** | Altura: 16,0 m; Base: 4,8 m × 4,8 m | 420 toneladas | API Spec 16A / RP 53 |
| **LMRP Isolado** | Altura: 6,0 m; Base: 4,5 m × 4,5 m | 130 toneladas | API Spec 16A |
| **Junta de Riser (75 ft)** | Comp: 22,86 m; OD flutuador: 1,32 m (52") | ~12–14 t (seca no ar) | API Spec 16F |
| **Junta Telescópica** | Comp. Fechada: ~24 m; Curso: 18,3 m (60 ft) | ~40 toneladas | API Spec 16F |
| **Tensionadores DAT** | 8 cilindros verticais; Comp: ~17 m | 2,4 – 3,2 milhões lbs | API Spec 16F |
| **Mesa Rotativa** | Diâmetro de Abertura: 60-1/2" (1,54 m) | Carga: 1.250 short tons | API Spec 7K |
| **Iron Roughneck** | Altura: ~3,5 m; Extensão: ~4,0 m | ~8 toneladas | API Spec 7K |
| **Top Drive 1250t** | Altura: ~8,5 m; Largura: ~2,5 m | ~45 toneladas | API Spec 8C |
| **WROV (Classe de Trabalho)** | Comp: 3,0 m; Larg: 1,8 m; Alt: 1,9 m | ~4,5 toneladas | API 17D / ISO 13628-8 |
| **Wellhead HP Housing** | Diâmetro interno: 18-3/4"; Altura: ~3,8 m | ~6 toneladas | API Spec 17D / 6A |
| **Bomba de Lama Triplex** | Comp: 5,5 m; Larg: 2,8 m; Alt: 2,7 m | ~35 toneladas cada | API Spec 7K |