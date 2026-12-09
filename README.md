# Lab Virtual IIoT / CLP — SENAI Trilhas de Futuro

Plataforma web educacional e gamificada para prática de **Segurança Industrial (NR-12)**, **Programação de CLP (Ladder IEC 61131-3)** e **Operação de IHM / Supervisório Web com Telemetria IIoT**, desenvolvida para integração entre cursos técnicos de **Desenvolvimento de Sistemas / Informática** e **Automação Industrial**, além de laboratório de campo em **Indústria 4.0 (IIoT)**.

---

## 1. Como Executar (Zero Dependências)

O projeto foi construído em **HTML5, CSS3, SVG e JavaScript puro modular** (via namespace `window.LabIIoT`, sem `bundler` e sem `CORS` em `file://`):

- **Localmente (Laboratório / PC):** Basta abrir `index.html` diretamente no navegador (Chrome, Edge, Firefox) com duplo clique.
- **GitHub Pages (Celular / Tablet / QR Code em Sala):**
  1. Suba o conteúdo desta pasta `lab-virtual-iiot-clp` para um repositório no GitHub.
  2. Em **Settings → Pages**, selecione a branch `main` (pasta `/root`) e salve.
  3. Gere um QR Code apontando para a URL `https://<seu-usuario>.github.io/<repositorio>/` para os alunos acessarem instantaneamente pelo celular ou PC.

---

## 2. Estrutura dos 3 Capítulos Industriais (9 Missões)

Todo aluno começa do zero (apenas o **Capítulo 1** liberado), digita seu nome na entrada e avança desbloqueando um capítulo por vez.
- **Atalho de Demonstração (Para Professores):** Adicione `?demo=1` ao final da URL (ex.: `.../index.html?demo=1`) para abrir todos os capítulos liberados imediatamente sem expor nenhum botão na tela do aluno.

### Capítulo 1 — Esteira Transportadora com Seleção de Peças
1. **Missão 1 (NR-12):** Destravar Emergência `B0` → Fechar Grade Móvel `S_NR12` → Energizar Seccionadora `Q1 (24Vcc)` → Rearme Manual do Relé Categoria 4 `K_NR12`.
2. **Missão 2 (Lógica CLP):**
   - *Network 01 (`Q0.0` Motor):* Selo `Q0.0 (NA)` em paralelo com `I0.1`, em série com `I0.0 (NA)` e corte de pausa `I0.2 (NF)`.
   - *Network 02 (`Q0.1` Desviador `Y1`):* `Q0.0 (NA)` em série com sensor indutivo `I0.3 (NA)`.
   - *Network 03 (`M0.1` Faixa Segura):* `< 40 Hz` **OU (`OR`)** `> 50 Hz`.
3. **Missão 3 (IHM / Supervisório):** Operação animada da esteira, separação automática de peças metálicas (`FE`) e poliméricas (`PL`), supervisão térmica fora da faixa `40–50 Hz`, reversão e parada de emergência.

### Capítulo 2 — Sistema de Bombeamento e Nível de Tanque (`TQ-02`)
1. **Missão 1 (NR-12 & Hidráulica):** Destravar `B0` → Abrir Válvula de Sucção `V_SUC (ZS1)` contra cavitação a seco → Ligar `Q1` → Rearmar `K_NR12`.
2. **Missão 2 (Lógica CLP — Histerese `LSL`/`LSH`):**
   - *Network 01 (`Q0.0` Motobomba `P1`):* Gatilho de nível baixo `I0.1 (NF)` em paralelo com selo `Q0.0 (NA)`, em série com `I0.0 (NA)` e corte anti-transbordo `I0.2 (NF - LSH 85%)`.
   - *Network 02 (`Q0.1` Válvula `XV1`):* `I0.0 (NA)` em série com `I0.1 (NA)` (bloqueia descarga abaixo de `25%`).
   - *Network 03 (`M0.1` Faixa Hidráulica):* `< 40 Hz` **OU (`OR`)** `> 50 Hz`.
3. **Missão 3 (IHM / Supervisório):** Simulação contínua de enchimento com corte automático em `LSH (85%)`, descarga por válvula solenoide `XV1`, pressão em `bar` e proteção hidráulica.

### Capítulo 3 — Partida Segura e Reversão de Motor Trifásico (`CCM 380V`)
1. **Missão 1 (NR-12 & CCM):** Destravar `B0` → Rearmar Relé Térmico `FT1 (95-96)` → Fechar Seccionadora `Q1 (380Vca / 24Vcc)` → Rearmar `K_NR12`.
2. **Missão 2 (Lógica CLP — Intertravamento Cruzado `K1 ⊗ K2`):**
   - *Network 01 (`Q0.0` Contator Horário `K1`):* Selo `Q0.0 (NA)` + Intertravamento cruzado `Q0.1 (NF)` + Segurança `I0.0 (NA)`.
   - *Network 02 (`Q0.1` Contator Reverso `K2`):* Selo `Q0.1 (NA)` + Intertravamento cruzado `Q0.0 (NF)`.
   - *Network 03 (`M0.1` Faixa Nominal):* `< 40 Hz` **OU (`OR`)** `> 50 Hz`.
3. **Missão 3 (IHM / Supervisório):** Painel trifilar `380V`, reversão segura com rampa de passagem por zero (`K1 → 0 RPM → K2`), leitura de corrente (`A`) e disparo térmico `FT1`.

---

## 3. Arquitetura Modular e Integração Futura com CLP Real (IIoT)

```text
lab-virtual-iiot-clp/
├── index.html                    # Shell SPA leve (funciona em file:// e HTTP/HTTPS)
├── assets/
│   ├── characters/               # Ilustrações PNG transparentes (Prof. Samuel e Prof. Matheus)
│   └── scenes/                   # Cenários industriais 16:9 de cada capítulo
├── css/
│   ├── theme.css                 # Tokens visuais, tipografia, botões e modais
│   ├── scenes.css                # Palcos full-screen, capítulos e balões de diálogo
│   ├── missions.css              # Painéis NR-12 e editor Ladder IEC 61131-3
│   └── hmi.css                   # Tablet IHM/Supervisório, SVG animado e console IIoT
└── js/
    ├── state.js                  # Estado, XP, progressão sequencial e Modo Professor
    ├── iiot-telemetry.js         # Barramento IIoT desacoplado (pronto para WebSocket / Node-RED / MQTT)
    ├── ui-sprites.js             # Renderizador de diálogos dos professores
    ├── app.js                    # Roteador de telas e gerenciamento de ciclo de vida (cleanups)
    └── scenarios/
        ├── scenario-registry.js  # Registro extensível de capítulos
        ├── scenario-1-conveyor.js
        ├── scenario-2-tank.js
        └── scenario-3-motor.js
```

### Conectando a um CLP Físico (Node-RED / MQTT / OPC-UA)
Toda telemetria e comando das missões passa por `js/iiot-telemetry.js` no formato:
```json
{
  "timestamp": "14:30:12",
  "topic": "senai/linha1/drive/freq",
  "tag": "FREQ_SETPOINT",
  "value": 45,
  "unit": "Hz",
  "level": "INFO",
  "message": "Setpoint do inversor ajustado para 45 Hz (1350 RPM)"
}
```
Para integrar com hardware real na Especialização em Indústria 4.0, basta alterar `transport.mode = "WEBSOCKET"` em `js/iiot-telemetry.js` apontando `transport.socket` para um endpoint WebSocket do **Node-RED** (`ws://<ip-gateway>:1880/ws/iiot`), fazendo ponte direta com **MQTT (Mosquitto)**, **Modbus TCP** ou **OPC-UA** no CLP da bancada.
