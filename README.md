# Lab Virtual IIoT / CLP — SENAI Trilhas de Futuro

Plataforma web educacional e gamificada para prática de **Segurança Industrial (NR-12)**, **Programação de CLP (Ladder IEC 61131-3)** e **Operação de IHM / Supervisório Web estilo Factory I/O** com integração real de hardware (**ESP32 / Wokwi via MQTT**), desenvolvida para integração entre cursos técnicos de **Desenvolvimento de Sistemas / Informática** e **Automação Industrial**, além de laboratório de campo em **Indústria 4.0 (IIoT)**.

---

## 1. Como Executar

O projeto foi construído em **HTML5, CSS3 (com Bootstrap 5), SVG, Three.js (modelos 3D interativos), mqtt.js e JavaScript puro modular** via namespace `window.LabIIoT` (sem `bundler`):

- **Localmente (Laboratório / PC):** Abra `index.html` diretamente no navegador (Chrome, Edge, Firefox) ou sirva por HTTP local (`npx serve .` / extensão Live Server).
- **GitHub Pages (Publicado):**
  - **Modo Aluno (Sequencial):** `https://matheus-acc.github.io/lab-virtual-iiot-clp/`
  - **Modo Demonstração / Professor (`?demo=1`):** `https://matheus-acc.github.io/lab-virtual-iiot-clp/?demo=1` (libera todos os capítulos e permite pular direto entre Missão 1, Missão 2 e Missão 3 durante explicações em aula).

---

## 2. Estrutura Pedagógica — Visita Técnica Virtual (3 Empresas, 9 Missões)

Todo aluno inicia do zero (somente o **Capítulo 1** liberado), registra seu nome completo no início e desbloqueia as próximas empresas em sequência até receber seu **Certificado Digital** em cerimônia interativa.

### Capítulo 1 — LogiTech Minas (`Esteira Transportadora` • Fundamento 1: Lógica de Selo)
1. **Missão 1 (3D & NR-12):** Inspeção do modelo **3D interativo da Esteira**, destravamento de emergência `B0`, fechamento da grade `S_NR12`, energização `Q1 (24Vcc)` e rearme do relé `K_NR12`.
2. **Missão 2 (IDE TIA Portal — Lógica de Selo):**
   - Vinculação manual dos endereços físicos (`%I`, `%Q`, `%M`) em **PLC tags**.
   - **Main [OB1] — Network 1:** Selo paralelo (`Botao_Liga` + `Motor_Esteira`) em série com `Relé_NR12_OK (NA)` e `Botao_Desliga (NF)`.
   - **Main [OB1] — Network 2:** `Motor_Esteira (NA)` + `Sensor_Metal_S1 (NA)` acionando `Pistao_Desviador_Y1`.
   - Compilação, Download com LED `RUN` no **CLP 3D (CPU 1215C)** e bancada **Factory I/O Live**.
3. **Missão 3 (Fábrica ao Vivo vinculada ao OB1):** A esteira executa em tempo real o programa Ladder compilado pelo aluno (com barra visual das tags `%I`/`%Q` acendendo ao vivo), separando peças metálicas e poliméricas na faixa segura `40–50 Hz`.

### Capítulo 2 — MetalForça Motores (`Motor Trifásico 380V` • Fundamento 2: Intertravamento Cruzado)
1. **Missão 1 (3D & CCM NR-12):** Modelo **3D do Motor + CCM**, rearme do relé térmico `FT1 (95-96)`, chave `380V` e `K_NR12`.
2. **Missão 2 (IDE TIA Portal — Intertravamento `K1 ⊗ K2`):** Selos independentes para `Contator_K1_Hor` e `Contator_K2_Rev` com contato NF cruzado impedindo curto-circuito entre fases.
3. **Missão 3 (Fábrica ao Vivo vinculada ao OB1):** Painel trifilar `380V`, reversão segura com rampa por zero executada pelas bobinas do OB1 do aluno e proteção térmica `FT1`.

### Capítulo 3 — HidraQuímica Industrial (`Tanque TQ-02` • Fundamento 3: Processo Completo)
1. **Missão 1 (3D & Skid NR-12):** Modelo **3D do Tanque + Motobomba**, abertura da válvula de sucção `V_SUC (ZS1)`, `Q1` e `K_NR12`.
2. **Missão 2 (IDE TIA Portal — Selo + Intertravamento + Comparador):** Histerese `LSL/LSH` da motobomba `P1`, intertravamento `LSL` da válvula de descarga `XV1` e comparador `[CMP]` `40–50 Hz` ligado à memória `%M` (`Alerta_Faixa_Hz`).
3. **Missão 3 (Fábrica ao Vivo vinculada ao OB1):** Operação contínua do Tanque `TQ-02` comandada pelo OB1 baixado, descarga via `XV1` e alarme `%M` ao vivo fora da faixa nominal.

---

## 3. Arquitetura Modular e Integração ESP32 / Wokwi (MQTT)

```text
lab-virtual-iiot-clp/
├── index.html                    # Shell SPA (Bootstrap 5 + Three.js + mqtt.js + módulos)
├── assets/
│   ├── characters/               # Sprites PNG transparentes (Prof. Samuel e Prof. Matheus)
│   └── scenes/                   # Cenários industriais de cada capítulo
├── css/                          # Estilos temáticos, 3D, tutorial spotlight, TIA Portal e IHM
├── hardware/                     # Sketch ESP32 + diagram.json do Wokwi + guia MQTT
└── js/
    ├── state.js                  # Estado, XP, progressão, tags e programas OB1 salvos
    ├── plc-runtime.js            # Motor de scan Ladder OB1 compartilhado + barra de tags I/Q/M
    ├── tia-portal-ide.js         # IDE estilo TIA Portal (Project Tree, Tags manuais, OB1, Factory I/O)
    ├── models-3d.js              # Cena 3D interativa de planta e CLP CPU 1215C (Three.js)
    ├── hardware-bridge.js        # Ponte MQTT over WSS (broker.hivemq.com) para ESP32 / Wokwi
    ├── tutorial-tour.js          # Tutorial guiado estilo spotlight com desfoque de fundo
    ├── certificate.js            # Cerimônia gamificada + emissão de certificado PNG/PDF
    ├── iiot-telemetry.js         # Barramento de eventos IIoT
    ├── ui-sprites.js             # Diálogos e expressões dinâmicas dos professores
    ├── mission-engines.js        # Motor interativo 3D + Quadro NR-12
    ├── app.js                    # Roteador principal e ciclo de vida
    └── scenarios/                # Capítulos 1, 2 e 3 modulares
```

### Integração com ESP32 / Wokwi (Tempo Real)
Pelo botão **🔌 Hardware** no topo (ou dentro da aba **Factory I/O Live** e da barra de I/O da Missão 3), o laboratório conecta-se via **MQTT sobre WebSocket (`wss://broker.hivemq.com:8884/mqtt`)** usando o código da sala (`senai-iiot-lab/<CÓDIGO>`):
- `<base>/freq` (ESP32 → site): potenciômetro ajusta a frequência (`20–65 Hz`) no Factory I/O Live e na Missão 3.
- `<base>/estop` (ESP32 → site): botão físico aciona/rearma emergência (`NR-12`).
- `<base>/status` (site → ESP32): envia estado operacional para os LEDs do hardware físico.
