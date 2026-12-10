# Hardware opcional: ESP32 (Wokwi) controlando o Lab Virtual

Objetivo (Passo 1): fazer um dado de um dispositivo chegar na página web.

```
Potenciômetro / Botão (ESP32 no Wokwi)
        │  MQTT (porta 1883)
        ▼
 Broker público HiveMQ  (broker.hivemq.com)
        │  MQTT sobre WebSocket seguro (wss, porta 8884)
        ▼
 Lab Virtual (GitHub Pages) — biblioteca mqtt.js no navegador
```

## Conceitos rápidos
- **MQTT**: protocolo leve de mensagens do tipo *publicar/assinar*. Quem publica envia um valor para um **tópico** (ex.: `senai-iiot-lab/ABC123/freq`); quem assinou o tópico recebe.
- **Broker**: o "correio" que recebe e distribui as mensagens (aqui, o público `broker.hivemq.com`).
- **WebSocket**: forma de o navegador falar MQTT (navegador não abre conexão TCP crua).
- **Wokwi**: simulador online de ESP32/Arduino (https://wokwi.com).

## Passo a passo
1. No site, abra **🔌 Hardware** (na tela inicial ou na barra de cima) e clique em **Conectar**. Anote o **código da sala** (6 caracteres).
2. Em https://wokwi.com crie um projeto **ESP32** (Start from scratch → ESP32).
3. Copie os conteúdos para as abas do projeto Wokwi:
   - `sketch.ino` → aba `sketch.ino`
   - `diagram.json` → aba `diagram.json` (monta o potenciômetro, botão e LEDs)
   - `libraries.txt` → aba `libraries.txt` (instala o PubSubClient)
4. No `sketch.ino`, troque `ROOM = "TROQUE1"` pelo **código da sala** mostrado no site.
5. Clique em **▶ Play**. No Monitor Serial deve aparecer `Conectando ao broker MQTT... OK`.
6. No painel 🔌 do site, o selo muda para **ESP32 enviando dados**. Abra a **Missão 3** de um capítulo:
   - Gire o **potenciômetro** → a frequência da IHM muda (20–65 Hz; fora de 40–50 Hz dispara o alerta).
   - Clique no **botão** → aciona/rearma a **emergência** na IHM.
   - Os **LEDs** do Wokwi mostram o estado do jogo (verde = operando; vermelho = falha/emergência).

## Se o diagrama não montar
Monte à mão no Wokwi (pinos do ESP32):
| Peça | Ligação |
| --- | --- |
| Potenciômetro | VCC→3V3, GND→GND, SIG→GPIO34 |
| Botão | um lado→GPIO25, outro→GND |
| LED verde | ânodo→GPIO26, cátodo→GND |
| LED vermelho | ânodo→GPIO27, cátodo→GND |

## Segurança
O broker é público e didático: quem souber o código da sala consegue enviar sinais. O site limita a frequência a 20–65 Hz e ignora valores inválidos. **Nunca** use isso para comandar máquina real.
