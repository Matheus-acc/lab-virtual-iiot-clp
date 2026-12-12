(function (global) {
  const Lab = (global.LabIIoT = global.LabIIoT || {});

  /**
   * Ponte de Hardware (MQTT sobre WebSocket seguro).
   *
   *   ESP32 (Wokwi)  --MQTT 1883-->  Broker público HiveMQ  --WSS 8884-->  Esta página (mqtt.js)
   *
   * Tópicos (base = senai-iiot-lab/<CÓDIGO DA SALA>):
   *   <base>/freq    ESP32 -> site   potenciômetro em Hz (20..65), texto: "45"
   *   <base>/estop   ESP32 -> site   botão de emergência, "1" (acionada) ou "0" (rearmada)
   *   <base>/hello   ESP32 -> site   aviso de que o ESP32 conectou
   *   <base>/status  site  -> ESP32  JSON {"running":true,"freq":45,"estop":false,"fault":false}
   *
   * ATENÇÃO: o broker é público (didático). Qualquer pessoa que souber o código da sala
   * consegue publicar nos mesmos tópicos. Por isso o código é aleatório e os valores recebidos
   * são sempre validados (limitados à faixa 20..65 Hz). Não use para controlar máquina real.
   */
  const BROKER_URL = "wss://broker.hivemq.com:8884/mqtt";
  const KEY_CODE = "lab_hw_code";
  const KEY_ENABLED = "lab_hw_enabled";
  const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sem O/0/I/1 para não confundir

  const listeners = {}; // evento -> Set(callbacks)
  const hw = {
    status: "off", // off | connecting | online | error
    client: null,
    code: "",
    lastFreq: null,
    lastEstop: null,
    lastSeen: 0,
    lastError: ""
  };

  function randomCode() {
    let out = "";
    for (let i = 0; i < 6; i++) out += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
    return out;
  }

  function sanitizeCode(raw) {
    return String(raw || "")
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 12);
  }

  function loadCode() {
    let c = "";
    try {
      c = sanitizeCode(localStorage.getItem(KEY_CODE));
    } catch {}
    if (!c) {
      c = randomCode();
      try {
        localStorage.setItem(KEY_CODE, c);
      } catch {}
    }
    return c;
  }

  hw.code = loadCode();

  function base() {
    return `senai-iiot-lab/${hw.code}`;
  }

  function emit(evt, payload) {
    (listeners[evt] || []).forEach((cb) => {
      try {
        cb(payload);
      } catch (e) {
        console.error(e);
      }
    });
    (listeners.any || []).forEach((cb) => {
      try {
        cb(evt, payload);
      } catch (e) {
        console.error(e);
      }
    });
  }

  function setStatus(s, err) {
    hw.status = s;
    hw.lastError = err || "";
    emit("status", s);
  }

  function handleMessage(topic, buf) {
    const text = buf.toString().trim();
    hw.lastSeen = Date.now();
    const sub = topic.replace(base() + "/", "");
    if (sub === "freq") {
      const n = Number(text);
      if (!Number.isFinite(n)) return;
      const hz = Math.max(20, Math.min(65, Math.round(n)));
      hw.lastFreq = hz;
      emit("freq", hz);
    } else if (sub === "estop") {
      const v = text === "1" || text.toLowerCase() === "true" ? 1 : 0;
      hw.lastEstop = v;
      emit("estop", v);
    } else if (sub === "hello") {
      emit("hello", text);
    }
    emit("seen", hw.lastSeen);
  }

  const MQTT_CDN = "https://cdn.jsdelivr.net/npm/mqtt@5.10.1/dist/mqtt.min.js";
  let mqttPromise = null;

  function ensureMqtt() {
    if (typeof global.mqtt !== "undefined") return Promise.resolve(global.mqtt);
    if (mqttPromise) return mqttPromise;
    mqttPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = MQTT_CDN;
      s.async = true;
      s.onload = () => resolve(global.mqtt);
      s.onerror = () => {
        mqttPromise = null;
        reject(new Error("MQTT_LOAD_FAIL"));
      };
      document.head.appendChild(s);
    });
    return mqttPromise;
  }

  function connect() {
    if (typeof global.mqtt === "undefined") {
      setStatus("connecting");
      ensureMqtt()
        .then(() => connect())
        .catch(() => setStatus("error", "Biblioteca mqtt.js não carregou (sem internet?)."));
      return;
    }
    if (hw.client) disconnect(true);
    try {
      localStorage.setItem(KEY_ENABLED, "1");
    } catch {}
    setStatus("connecting");
    const clientId = "lab-site-" + Math.random().toString(16).slice(2, 10);
    const client = global.mqtt.connect(BROKER_URL, {
      clientId,
      clean: true,
      reconnectPeriod: 3000,
      connectTimeout: 8000
    });
    hw.client = client;

    client.on("connect", () => {
      const b = base();
      client.subscribe([`${b}/freq`, `${b}/estop`, `${b}/hello`], { qos: 0 }, (err) => {
        if (err) setStatus("error", "Falha ao assinar tópicos: " + err.message);
        else setStatus("online");
      });
    });
    client.on("message", handleMessage);
    client.on("reconnect", () => {
      if (hw.status !== "online") setStatus("connecting");
    });
    client.on("close", () => {
      if (hw.client === client && hw.status === "online") setStatus("connecting");
    });
    client.on("error", (err) => {
      setStatus("error", err && err.message ? err.message : "Erro de conexão");
    });
  }

  function disconnect(silent) {
    if (hw.client) {
      try {
        hw.client.end(true);
      } catch {}
      hw.client = null;
    }
    if (!silent) {
      try {
        localStorage.setItem(KEY_ENABLED, "0");
      } catch {}
      setStatus("off");
    }
  }

  function setCode(newCode) {
    const c = sanitizeCode(newCode);
    if (!c || c === hw.code) return hw.code;
    const wasOn = hw.status !== "off";
    if (wasOn) disconnect(true);
    hw.code = c;
    hw.lastFreq = null;
    hw.lastEstop = null;
    try {
      localStorage.setItem(KEY_CODE, c);
    } catch {}
    emit("code", c);
    if (wasOn) connect();
    return c;
  }

  function publishStatus(obj) {
    if (!hw.client || hw.status !== "online") return;
    try {
      hw.client.publish(`${base()}/status`, JSON.stringify(obj), { qos: 0 });
    } catch {}
  }

  function on(evt, cb) {
    (listeners[evt] = listeners[evt] || new Set()).add(cb);
    return () => listeners[evt].delete(cb);
  }

  /**
   * Liga uma missão (IHM) ao hardware.
   * opts = { setFreq(hz), isEstop(), toggleEstop(), getStatus() }
   * Retorna função de limpeza (já registrada em ctx.onCleanup).
   */
  function bindToMission(ctx, opts) {
    const offs = [
      on("freq", (hz) => opts.setFreq(hz)),
      on("estop", (v) => {
        if ((v === 1) !== !!opts.isEstop()) opts.toggleEstop();
      })
    ];
    const timer = setInterval(() => publishStatus(opts.getStatus()), 1000);
    const cleanup = () => {
      offs.forEach((o) => o());
      clearInterval(timer);
    };
    if (ctx && ctx.onCleanup) ctx.onCleanup(cleanup);
    return cleanup;
  }

  /* ---------------- Painel (modal) ---------------- */
  const STATUS_TXT = {
    off: "Desconectado",
    connecting: "Conectando ao broker...",
    online: "Conectado ao broker",
    error: "Erro de conexão"
  };

  function esp32Online() {
    return hw.lastSeen && Date.now() - hw.lastSeen < 15000;
  }

  function updateTopbarBtn() {
    const btn = document.getElementById("btn-hw");
    if (!btn) return;
    btn.dataset.state = hw.status;
  }

  function openPanel() {
    const old = document.getElementById("hw-overlay");
    if (old) old.remove();
    const wrap = document.createElement("div");
    wrap.id = "hw-overlay";
    wrap.className = "hw-overlay";
    wrap.innerHTML = `
      <div class="hw-modal" role="dialog" aria-modal="true" aria-label="Conexão de hardware">
        <div class="hw-top">
          <h3>🔌 Conexão com Hardware (ESP32 / Wokwi)</h3>
          <button type="button" id="hw-close" class="btn-icon" aria-label="Fechar">✕</button>
        </div>
        <p class="hw-lead">
          Conecte um ESP32 (real ou simulado no Wokwi) ao laboratório: o <strong>potenciômetro</strong> controla a frequência
          e o <strong>botão</strong> aciona a emergência nas IHMs. É opcional — o jogo funciona normal sem isso.
        </p>

        <div class="hw-row">
          <span id="hw-status-pill" class="hw-pill"></span>
          <span id="hw-esp-pill" class="hw-pill"></span>
        </div>

        <label class="hw-label" for="hw-code">Código da sala (o mesmo no sketch do ESP32)</label>
        <div class="hw-code-row">
          <input id="hw-code" class="hw-input" maxlength="12" autocomplete="off" spellcheck="false" value="${hw.code}" />
          <button type="button" id="hw-newcode" class="btn-secondary btn-sm">Gerar novo</button>
          <button type="button" id="hw-copy" class="btn-secondary btn-sm">Copiar</button>
        </div>

        <div class="hw-live">
          <div class="hw-live-card"><span>Frequência (pot.)</span><strong id="hw-live-freq">—</strong></div>
          <div class="hw-live-card"><span>Botão emergência</span><strong id="hw-live-estop">—</strong></div>
          <div class="hw-live-card"><span>Último sinal</span><strong id="hw-live-seen">—</strong></div>
        </div>

        <div class="hw-topics">
          <div><b>ESP32 → site</b> <code id="hw-t1"></code></div>
          <div><b>ESP32 → site</b> <code id="hw-t2"></code></div>
          <div><b>site → ESP32</b> <code id="hw-t3"></code></div>
        </div>

        <p id="hw-error" class="hw-error"></p>
        <p class="hw-note">
          ⚠ Broker público e didático (HiveMQ): quem souber o código da sala pode enviar sinais. Nunca use para comandar máquina real.
        </p>

        <div class="hw-actions">
          <a class="btn-ghost btn-sm" href="https://github.com/Matheus-acc/lab-virtual-iiot-clp/tree/main/hardware" target="_blank" rel="noopener">📘 Guia do Wokwi</a>
          <button type="button" id="hw-toggle" class="btn-primary"></button>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);

    const $ = (id) => document.getElementById(id);

    function refresh() {
      if (!document.getElementById("hw-overlay")) return;
      const pill = $("hw-status-pill");
      pill.textContent = "● " + STATUS_TXT[hw.status];
      pill.className = "hw-pill " + hw.status;
      const esp = $("hw-esp-pill");
      const online = esp32Online();
      esp.textContent = online ? "● ESP32 enviando dados" : "○ ESP32 sem sinal";
      esp.className = "hw-pill " + (online ? "online" : "off");
      $("hw-live-freq").textContent = hw.lastFreq == null ? "—" : hw.lastFreq + " Hz";
      $("hw-live-estop").textContent = hw.lastEstop == null ? "—" : hw.lastEstop ? "ACIONADA" : "normal";
      $("hw-live-seen").textContent = hw.lastSeen ? Math.round((Date.now() - hw.lastSeen) / 1000) + " s atrás" : "—";
      $("hw-t1").textContent = base() + "/freq";
      $("hw-t2").textContent = base() + "/estop";
      $("hw-t3").textContent = base() + "/status";
      $("hw-toggle").textContent = hw.status === "off" ? "Conectar" : "Desconectar";
      $("hw-toggle").className = hw.status === "off" ? "btn-primary" : "btn-secondary";
      $("hw-error").textContent = hw.lastError || "";
    }

    const off = on("any", refresh);
    const tick = setInterval(refresh, 1000);
    const close = () => {
      off();
      clearInterval(tick);
      wrap.remove();
    };
    $("hw-close").onclick = close;
    wrap.onclick = (e) => {
      if (e.target === wrap) close();
    };
    $("hw-toggle").onclick = () => {
      if (hw.status === "off") connect();
      else disconnect(false);
      refresh();
    };
    $("hw-newcode").onclick = () => {
      $("hw-code").value = randomCode();
      setCode($("hw-code").value);
      refresh();
    };
    $("hw-code").onchange = (e) => {
      e.target.value = setCode(e.target.value);
      refresh();
    };
    $("hw-copy").onclick = () => {
      if (navigator.clipboard) navigator.clipboard.writeText(hw.code);
      $("hw-copy").textContent = "Copiado ✓";
      setTimeout(() => {
        const b = $("hw-copy");
        if (b) b.textContent = "Copiar";
      }, 1400);
    };
    refresh();
  }

  document.addEventListener("click", (e) => {
    const t = e.target.closest && e.target.closest("[data-open-hw]");
    if (t) openPanel();
  });

  on("status", updateTopbarBtn);
  document.addEventListener("DOMContentLoaded", () => {
    updateTopbarBtn();
    let enabled = false;
    try {
      enabled = localStorage.getItem(KEY_ENABLED) === "1";
    } catch {}
    if (enabled) connect();
  });

  Lab.Hardware = {
    get status() {
      return hw.status;
    },
    get code() {
      return hw.code;
    },
    get lastFreq() {
      return hw.lastFreq;
    },
    get lastEstop() {
      return hw.lastEstop;
    },
    connect,
    disconnect: () => disconnect(false),
    setCode,
    publishStatus,
    on,
    bindToMission,
    openPanel
  };
})(window);
