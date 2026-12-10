// Lab Virtual IIoT / CLP — ESP32 (Wokwi) -> MQTT -> site
// Potenciômetro (GPIO34)  -> frequência 20..65 Hz  -> tópico <base>/freq
// Botão (GPIO25)          -> emergência travada    -> tópico <base>/estop  ("1" / "0")
// LED verde (GPIO26)      <- site: máquina operando normalmente
// LED vermelho (GPIO27)   <- site: falha/emergência (ou botão local acionado)
//
// <base> = senai-iiot-lab/<ROOM>   (use o MESMO código que aparece no site, em "🔌 Hardware")

#include <WiFi.h>
#include <PubSubClient.h>

// ====== CONFIGURE AQUI ======
const char* ROOM = "TROQUE1";   // <- copie o código da sala mostrado no site
// ============================

const char* WIFI_SSID = "Wokwi-GUEST";   // rede virtual do Wokwi (sem senha)
const char* WIFI_PASS = "";
const char* MQTT_HOST = "broker.hivemq.com";
const int   MQTT_PORT = 1883;

const int PIN_POT   = 34;
const int PIN_BTN   = 25;
const int PIN_LED_G = 26;
const int PIN_LED_R = 27;

WiFiClient wifiClient;
PubSubClient mqtt(wifiClient);

String tFreq, tEstop, tStatus, tHello;

int  lastHzSent = -1;
unsigned long lastFreqPub = 0;

bool estopLatched = false;
int  lastBtnRead = HIGH;
unsigned long lastBtnChange = 0;

bool siteRunning = false, siteFault = false, siteEstop = false;

void onMessage(char* topic, byte* payload, unsigned int len) {
  if (String(topic) != tStatus) return;
  String s;
  for (unsigned int i = 0; i < len; i++) s += (char)payload[i];
  siteRunning = s.indexOf("\"running\":true") >= 0;
  siteFault   = s.indexOf("\"fault\":true") >= 0;
  siteEstop   = s.indexOf("\"estop\":true") >= 0;
}

void connectWifi() {
  Serial.print("Conectando ao WiFi");
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) {
    delay(300);
    Serial.print(".");
  }
  Serial.println(" OK");
}

void connectMqtt() {
  while (!mqtt.connected()) {
    String clientId = "esp32-" + String(ROOM) + "-" + String(random(0xffff), HEX);
    Serial.print("Conectando ao broker MQTT... ");
    if (mqtt.connect(clientId.c_str())) {
      Serial.println("OK");
      mqtt.subscribe(tStatus.c_str());
      mqtt.publish(tHello.c_str(), "esp32-online");
      mqtt.publish(tEstop.c_str(), estopLatched ? "1" : "0");
    } else {
      Serial.print("falhou, rc=");
      Serial.println(mqtt.state());
      delay(2000);
    }
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_BTN, INPUT_PULLUP);
  pinMode(PIN_LED_G, OUTPUT);
  pinMode(PIN_LED_R, OUTPUT);

  String base = String("senai-iiot-lab/") + ROOM;
  tFreq   = base + "/freq";
  tEstop  = base + "/estop";
  tStatus = base + "/status";
  tHello  = base + "/hello";

  connectWifi();
  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  mqtt.setCallback(onMessage);
  Serial.println("Sala: " + String(ROOM));
}

void loop() {
  if (!mqtt.connected()) connectMqtt();
  mqtt.loop();

  // --- Potenciômetro -> frequência (publica só se mudou, no máx. 5x/s) ---
  int raw = analogRead(PIN_POT);            // 0..4095
  int hz = map(raw, 0, 4095, 20, 65);       // 20..65 Hz
  if (hz != lastHzSent && millis() - lastFreqPub > 200) {
    lastHzSent = hz;
    lastFreqPub = millis();
    mqtt.publish(tFreq.c_str(), String(hz).c_str());
  }

  // --- Botão -> emergência travada (liga/desliga a cada clique) ---
  int btn = digitalRead(PIN_BTN);
  if (btn != lastBtnRead && millis() - lastBtnChange > 50) {
    lastBtnChange = millis();
    lastBtnRead = btn;
    if (btn == LOW) {                       // pressionou
      estopLatched = !estopLatched;
      mqtt.publish(tEstop.c_str(), estopLatched ? "1" : "0");
      Serial.println(estopLatched ? "EMERGENCIA ACIONADA" : "Emergencia rearmada");
    }
  }

  // --- LEDs refletem o estado do jogo ---
  bool red = estopLatched || siteEstop || siteFault;
  bool green = siteRunning && !red;
  digitalWrite(PIN_LED_R, red ? HIGH : LOW);
  digitalWrite(PIN_LED_G, green ? HIGH : LOW);

  delay(10);
}
