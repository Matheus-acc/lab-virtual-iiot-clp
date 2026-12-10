(function (global) {
  const Lab = global.LabIIoT;

  /* =========================================================================
     CAPÍTULO 1 (EMPRESA 1: LOGITECH MINAS) • MISSÃO 1 — 3D + QUADRO NR-12
     ========================================================================= */
  function mountMission1(slot, ctx) {
    Lab.Engines.mountInteractivePanelNR12(slot, ctx, {
      modelType: "conveyor",
      title: "Missão 1 — Ambientação 3D & Segurança NR-12 (LogiTech Minas)",
      panelCode: "QGBT-01 • ESTEIRA LOGITECH",
      topicPrefix: "senai/linha1",
      introSpeech:
        "Bem-vindo à 1ª parada da nossa visita técnica: LogiTech Minas! Gire a Esteira em 3D acima, destrave o cogumelo B0, feche a grade acrílica S_NR12, ligue a chave geral Q1 e aperte o botão azul RST do relé!",
      fieldDevice: {
        type: "guard",
        tag: "S_NR12 GRADE",
        shortTag: "S_NR12",
        name: "Grade do Desviador",
        actionLabel: "Aberta • Clique p/ Fechar",
        okLabel: "Trancada (CH2 OK)",
        dropSpeech: "Grade aberta! O canal CH2 caiu e cortou I0.0 imediatamente para proteger o operador."
      },
      q1Name: "Seccionadora + Fonte 24V",
      q1BlockTitle: "Risco na Energização da Esteira (Q1)",
      q1BlockFieldDetail: "A <strong>Grade Acrílica (S_NR12)</strong> está aberta no modelo 3D! Feche a barreira física antes de girar Q1 para I.",
      q1BlockB0Detail: "O <strong>Cogumelo de Emergência (B0)</strong> ainda está travado! Destrave B0 antes de ligar Q1.",
      completeModalHtml:
        "<h3>LogiTech Minas — NR-12 Validada!</h3><p>Planta 3D segura e sinal <code>I0.0 = 1</code> entregue ao CLP. Agora vamos abrir a IDE TIA Portal para programar a <strong>Lógica de Selo</strong>!</p>"
    });
  }

  /* =========================================================================
     CAPÍTULO 1 • MISSÃO 2 — IDE TIA PORTAL (FOCO: LÓGICA DE SELO + SENSOR)
     ========================================================================= */
  function mountMission2(slot, ctx) {
    function hasBranchPair(net, k1, op1, k2, op2) {
      if (net.branch.length !== 2) return false;
      const a = `${net.branch[0].tagKey}:${net.branch[0].op}`;
      const b = `${net.branch[1].tagKey}:${net.branch[1].op}`;
      return (a === `${k1}:${op1}` && b === `${k2}:${op2}`) || (a === `${k2}:${op2}` && b === `${k1}:${op1}`);
    }

    function hasSeriesContact(net, key, op) {
      return net.series.some((s) => s.kind === "contact" && s.tagKey === key && s.op === op);
    }

    Lab.TiaIDE.mount(slot, ctx, {
      plcCode: "CLP LOGITECH • OB1",
      topicPrefix: "senai/linha1",
      introSpeech:
        "Aqui trabalhamos o fundamento nº 1 da automação: Lógica de Selo! Primeiro mapeie manualmente cada botoeira, sensor e saída em 'PLC tags'. Depois monte a Network 1 (Selo do Motor) e a Network 2 (Pistão Y1) no 'Main [OB1]'!",
      tags: [
        { key: "nr12", kind: "I", name: "Relé_NR12_OK", hardwareNote: "Entrada vinda do relé K_NR12 (borne 0)", defaultSimOn: true },
        { key: "start", kind: "I", name: "Botao_Liga", hardwareNote: "Botoeira Verde NA (pulso de partida)" },
        { key: "stop", kind: "I", name: "Botao_Desliga", hardwareNote: "Botoeira Pausar / Parada de ciclo" },
        { key: "sensor", kind: "I", name: "Sensor_Metal_S1", hardwareNote: "Sensor Indutivo S1 (detecta aço)" },
        { key: "motor", kind: "Q", name: "Motor_Esteira", hardwareNote: "Contator / Inversor da Esteira" },
        { key: "pusher", kind: "Q", name: "Pistao_Desviador_Y1", hardwareNote: "Solenoide do cilindro desviador Y1" }
      ],
      networks: [
        {
          id: 1,
          title: "Lógica de Selo — Acionamento do Motor da Esteira",
          hint: "No Ramo Paralelo: Botao_Liga (NA) + Selo de Motor_Esteira (NA). Em série: Relé_NR12_OK (NA) + Botao_Desliga (NF) → Bobina Motor_Esteira.",
          supportsBranch: true,
          validate: (net) => {
            if (!net.coil || net.coil.tagKey !== "motor") {
              return { ok: false, msg: "A bobina ─( )─ desta Network precisa acionar 'Motor_Esteira'." };
            }
            if (!hasBranchPair(net, "start", "NA", "motor", "NA")) {
              return { ok: false, msg: "Monte a Lógica de Selo usando '┬ Selo / Paralelo' com Botao_Liga (NA) e Motor_Esteira (NA) em paralelo!" };
            }
            if (!hasSeriesContact(net, "nr12", "NA")) {
              return { ok: false, msg: "Falta a trava de segurança em série: adicione Relé_NR12_OK em contato NA ─┤ ├─." };
            }
            if (!hasSeriesContact(net, "stop", "NF")) {
              return { ok: false, msg: "Para desligar o selo ao pausar, coloque Botao_Desliga em contato NF ─┤/├─ em série!" };
            }
            return { ok: true, msg: "Lógica de Selo do Motor compilada com retenção e segurança NR-12!" };
          }
        },
        {
          id: 2,
          title: "Seleção de Peças Metálicas (Sensor Indutivo S1)",
          hint: "Em série: Motor_Esteira (NA) + Sensor_Metal_S1 (NA) → Bobina Pistao_Desviador_Y1.",
          supportsBranch: false,
          validate: (net) => {
            if (!net.coil || net.coil.tagKey !== "pusher") {
              return { ok: false, msg: "A bobina ─( )─ da Network 2 deve acionar 'Pistao_Desviador_Y1'." };
            }
            if (!hasSeriesContact(net, "motor", "NA") || !hasSeriesContact(net, "sensor", "NA")) {
              return { ok: false, msg: "Coloque Motor_Esteira (NA) e Sensor_Metal_S1 (NA) em série para o pistão só agir com a esteira rodando!" };
            }
            return { ok: true, msg: "Seleção automática de peças metálicas validada!" };
          }
        }
      ],
      completeModalHtml:
        "<h3>Programa Baixado na LogiTech Minas!</h3><p>Suas tags personalizadas e a <strong>Lógica de Selo</strong> estão rodando na CPU. Hora de testar a esteira em operação real!</p>"
    });
  }

  /* =========================================================================
     CAPÍTULO 1 • MISSÃO 3 — OPERAÇÃO NA FÁBRICA (ESTEIRA + TAGS DO ALUNO)
     ========================================================================= */
  function mountMission3(slot, ctx) {
    ctx.clearLogs();
    const DEFAULT_OB1 = {
      ip: "192.168.0.1",
      tags: [
        { key: "nr12", kind: "I", name: "Relé_NR12_OK", addr: "%I0.0" },
        { key: "start", kind: "I", name: "Botao_Liga", addr: "%I0.1" },
        { key: "stop", kind: "I", name: "Botao_Desliga", addr: "%I0.2" },
        { key: "sensor", kind: "I", name: "Sensor_Metal_S1", addr: "%I0.3" },
        { key: "motor", kind: "Q", name: "Motor_Esteira", addr: "%Q0.0" },
        { key: "pusher", kind: "Q", name: "Pistao_Desviador_Y1", addr: "%Q0.1" }
      ],
      networks: [
        {
          id: 1,
          branch: [{ op: "NA", tagKey: "start" }, { op: "NA", tagKey: "motor" }],
          series: [{ kind: "contact", op: "NA", tagKey: "nr12" }, { kind: "contact", op: "NF", tagKey: "stop" }],
          coil: { tagKey: "motor" }
        },
        {
          id: 2,
          branch: [],
          series: [{ kind: "contact", op: "NA", tagKey: "motor" }, { kind: "contact", op: "NA", tagKey: "sensor" }],
          coil: { tagKey: "pusher" }
        }
      ]
    };

    const plc = Lab.PlcRuntime.createPlantLink(ctx.scenarioId, DEFAULT_OB1);
    const motorAddr = plc.addrOf("motor", "%Q0.0");
    const pusherAddr = plc.addrOf("pusher", "%Q0.1");
    const sensorAddr = plc.addrOf("sensor", "%I0.3");

    const st = {
      running: false,
      estop: false,
      faultTrip: false,
      dir: 1,
      freq: 45,
      temp: 41.5,
      rotorAngle: 0,
      beltOffset: 0,
      outBandSec: 0,
      wasOutBand: false,
      spawnTimer: 0.5,
      nextPartId: 1,
      parts: [],
      metalSorted: 0,
      plasticSorted: 0,
      pusherExt: 0,
      sensorActive: false,
      goalSorted: false,
      goalBandHandled: false,
      goalSafetyOrRev: false
    };

    ctx.setDialogue({
      speaker: "samuel",
      mood: "apresentando",
      role: "Professor de Automação",
      text:
        "Estação LogiTech Minas ligada às suas tags! Inicie a esteira entre 40 e 50 Hz para separar 4 peças, faça um teste fora da faixa segura e corrija, e teste a reversão ou emergência.",
      autoHideMs: 9000
    });

    slot.innerHTML = `
      <div class="hmi-layout">
        <div class="hmi-tablet">
          <div class="hmi-header">
            <div class="hmi-title-group">
              <strong>LogiTech Minas — Esteira de Seleção (Lógica de Selo)</strong>
              <small>TAGS VINCULADAS: MOTOR=${motorAddr} • S1=${sensorAddr} • PISTÃO Y1=${pusherAddr}</small>
            </div>
            <span id="c1-plc-badge" class="plc-badge stop">PARADA</span>
          </div>

          <div id="c1-alert-box" class="hmi-alert-banner warn hidden"></div>

          <div class="plant-canvas-wrap">
            <svg id="c1-svg" class="plant-svg" viewBox="0 0 720 300" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <linearGradient id="c1Bg" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="#0b1528"/>
                  <stop offset="100%" stop-color="#060a14"/>
                </linearGradient>
                <linearGradient id="beltGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="#24344d"/>
                  <stop offset="100%" stop-color="#0f172a"/>
                </linearGradient>
                <linearGradient id="metalGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stop-color="#f8fafc"/>
                  <stop offset="100%" stop-color="#64748b"/>
                </linearGradient>
                <linearGradient id="plasticGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stop-color="#38bdf8"/>
                  <stop offset="100%" stop-color="#0369a1"/>
                </linearGradient>
              </defs>

              <rect width="720" height="300" fill="url(#c1Bg)"/>
              <line x1="0" y1="262" x2="720" y2="262" stroke="#1e3a5f" stroke-width="3"/>
              <line x1="110" y1="0" x2="110" y2="262" stroke="#111e36" stroke-width="8"/>
              <line x1="360" y1="0" x2="360" y2="262" stroke="#111e36" stroke-width="8"/>
              <line x1="610" y1="0" x2="610" y2="262" stroke="#111e36" stroke-width="8"/>

              <g transform="translate(82, 22)">
                <rect x="-8" y="54" width="16" height="46" fill="#334155"/>
                <rect x="-11" y="0" width="22" height="56" rx="5" fill="#0f172a" stroke="#475569" stroke-width="1.5"/>
                <circle id="c1-andon-r" cx="0" cy="11" r="6" fill="#3f1515"/>
                <circle id="c1-andon-y" cx="0" cy="28" r="6" fill="#42320d"/>
                <circle id="c1-andon-g" cx="0" cy="45" r="6" fill="#0d3828"/>
              </g>

              <line x1="190" y1="176" x2="175" y2="262" stroke="#334155" stroke-width="7"/>
              <line x1="550" y1="176" x2="565" y2="262" stroke="#334155" stroke-width="7"/>

              <rect x="380" y="206" width="116" height="54" rx="8" fill="#0f1b31" stroke="#38bdf8" stroke-width="2"/>
              <text x="438" y="226" fill="#7dd3fc" font-size="11" font-weight="bold" font-family="monospace" text-anchor="middle">LOTE METÁLICO</text>
              <text id="c1-svg-metal-cnt" x="438" y="248" fill="#ffffff" font-size="18" font-weight="bold" font-family="monospace" text-anchor="middle">0 pçs</text>

              <rect x="602" y="180" width="102" height="80" rx="8" fill="#0d1f26" stroke="#10b981" stroke-width="2"/>
              <text x="653" y="206" fill="#6ee7b7" font-size="11" font-weight="bold" font-family="monospace" text-anchor="middle">POLÍMEROS</text>
              <text id="c1-svg-plastic-cnt" x="653" y="238" fill="#ffffff" font-size="18" font-weight="bold" font-family="monospace" text-anchor="middle">0 pçs</text>

              <rect x="415" y="18" width="46" height="54" rx="6" fill="#1e293b" stroke="#60a5fa" stroke-width="2"/>
              <text x="438" y="13" fill="#93c5fd" font-size="10.5" font-family="monospace" text-anchor="middle">Y1 (${pusherAddr})</text>
              <g id="c1-pusher" transform="translate(0, 0)">
                <rect x="432" y="72" width="12" height="36" fill="#cbd5e1"/>
                <rect x="418" y="104" width="40" height="12" rx="3" fill="#f59e0b"/>
              </g>

              <rect x="322" y="46" width="30" height="48" rx="5" fill="#1e293b" stroke="#38bdf8" stroke-width="2"/>
              <circle id="c1-sensor-led" cx="337" cy="60" r="6" fill="#334155"/>
              <line id="c1-sensor-beam" x1="337" y1="94" x2="337" y2="140" stroke="#334155" stroke-width="3" stroke-dasharray="5 4"/>
              <text x="337" y="38" fill="#38bdf8" font-size="10.5" font-weight="bold" font-family="monospace" text-anchor="middle">S1 (${sensorAddr})</text>

              <rect x="144" y="138" width="446" height="40" rx="20" fill="url(#beltGrad)" stroke="#64748b" stroke-width="2.5"/>
              <line id="c1-belt-top" x1="164" y1="138" x2="570" y2="138" stroke="#38bdf8" stroke-width="3.5" stroke-dasharray="16 12"/>
              <line id="c1-belt-bot" x1="164" y1="178" x2="570" y2="178" stroke="#475569" stroke-width="2.5" stroke-dasharray="16 12"/>

              <g id="c1-roller-l" transform="translate(166, 158)">
                <circle r="15" fill="#0f172a" stroke="#cbd5e1" stroke-width="2.2"/>
                <line x1="-11" y1="0" x2="11" y2="0" stroke="#38bdf8" stroke-width="2.5"/>
                <line x1="0" y1="-11" x2="0" y2="11" stroke="#38bdf8" stroke-width="2.5"/>
              </g>
              <g id="c1-roller-r" transform="translate(568, 158)">
                <circle r="15" fill="#0f172a" stroke="#cbd5e1" stroke-width="2.2"/>
                <line x1="-11" y1="0" x2="11" y2="0" stroke="#38bdf8" stroke-width="2.5"/>
                <line x1="0" y1="-11" x2="0" y2="11" stroke="#38bdf8" stroke-width="2.5"/>
              </g>

              <g id="c1-parts-layer"></g>

              <rect x="26" y="192" width="100" height="70" rx="4" fill="#172033" stroke="#334155" stroke-width="1.5"/>
              <rect x="28" y="118" width="90" height="76" rx="10" fill="#1e3a8a" stroke="#60a5fa" stroke-width="2.5"/>
              <rect x="118" y="153" width="28" height="10" fill="#94a3b8"/>
              <g id="c1-motor-rotor" transform="translate(73, 156)">
                <circle r="22" fill="#0b1324" stroke="#38bdf8" stroke-width="2.2"/>
                <line x1="-17" y1="0" x2="17" y2="0" stroke="#38bdf8" stroke-width="3.5" stroke-linecap="round"/>
                <line x1="0" y1="-17" x2="0" y2="17" stroke="#38bdf8" stroke-width="3.5" stroke-linecap="round"/>
                <circle r="5" fill="#ffffff"/>
              </g>
              <text id="c1-dir-label" x="76" y="218" fill="#7dd3fc" font-size="10.5" font-weight="bold" font-family="monospace" text-anchor="middle">AVANÇO →</text>
              <text id="c1-hz-badge" x="76" y="242" fill="#ffffff" font-size="14" font-weight="bold" font-family="monospace" text-anchor="middle">45 Hz</text>
            </svg>
          </div>

          <div id="c1-tag-strip" class="plc-io-strip"></div>

          <div class="hmi-controls" id="c1-controls-tour">
            <button id="c1-btn-start" class="hmi-btn start">▶ Iniciar</button>
            <button id="c1-btn-pause" class="hmi-btn pause">⏸ Pausar</button>
            <button id="c1-btn-invert" class="hmi-btn invert">⇄ Inverter</button>
            <button id="c1-btn-estop" class="hmi-btn estop">🛑 Emergência</button>
          </div>

          <div class="freq-control">
            <div class="freq-top">
              <span>Velocidade do Inversor (Frequência / Rotação)</span>
              <span id="c1-freq-readout" class="freq-value">45 Hz • 1350 RPM</span>
            </div>
            <div class="freq-slider-row">
              <button id="c1-freq-minus" class="btn-secondary btn-sm">-5 Hz</button>
              <input id="c1-freq-slider" type="range" min="20" max="65" step="1" value="45" />
              <button id="c1-freq-plus" class="btn-secondary btn-sm">+5 Hz</button>
            </div>
            <div class="freq-scale-bar"></div>
            <div class="safe-band-hint">
              <span>&lt;40 Hz: Aquecimento</span>
              <b>Zona Segura: 40 a 50 Hz</b>
              <span>&gt;50 Hz: Sobrecarga</span>
            </div>
          </div>
        </div>

        <div class="hmi-sidebar">
          <div class="kpi-grid">
            <div class="kpi-card">
              <div class="kpi-label">Rotação Motor</div>
              <div id="c1-kpi-rpm" class="kpi-val">0 RPM</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Temperatura</div>
              <div id="c1-kpi-temp" class="kpi-val">41.5 °C</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Peças Separadas</div>
              <div id="c1-kpi-total" class="kpi-val">0 / 4</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Faixa 40–50 Hz</div>
              <div id="c1-kpi-alarm" class="kpi-val" style="color:#34d399">SEGURA</div>
            </div>
          </div>

          <div class="mission-goal-box" id="c1-goals-tour">
            <div>
              <div class="goal-header-row">
                <strong>Missões de Operação</strong>
                <span id="c1-goal-count" class="goal-counter-pill">0 / 3</span>
              </div>
              <div class="quest-list" style="margin-top:14px">
                <div id="c1-goal-1" class="quest-item">
                  <span class="quest-check">✓</span>
                  <div class="quest-copy">
                    <span class="quest-title">Separar lote de 4 peças</span>
                    <span id="c1-goal-1-sub" class="quest-sub">Opere entre 40 e 50 Hz (0/4 separadas)</span>
                  </div>
                </div>

                <div id="c1-goal-2" class="quest-item">
                  <span class="quest-check">✓</span>
                  <div class="quest-copy">
                    <span class="quest-title">Testar proteção fora de faixa</span>
                    <span class="quest-sub">Leve abaixo de 40 ou acima de 50 Hz e corrija</span>
                  </div>
                </div>

                <div id="c1-goal-3" class="quest-item">
                  <span class="quest-check">✓</span>
                  <div class="quest-copy">
                    <span class="quest-title">Manobra de Reversão ou Emergência</span>
                    <span class="quest-sub">Teste a inversão de sentido ou botão E-Stop</span>
                  </div>
                </div>
              </div>
            </div>

            <button id="c1-btn-finish" class="btn-cta" style="width:100%;justify-content:center;padding:15px" disabled>
              🏆 Concluir Visita 1 (+120 XP) →
            </button>
          </div>
        </div>
      </div>
    `;

    const elBadge = document.getElementById("c1-plc-badge");
    const elAlert = document.getElementById("c1-alert-box");
    const elSvg = document.getElementById("c1-svg");
    const elRotor = document.getElementById("c1-motor-rotor");
    const elRollerL = document.getElementById("c1-roller-l");
    const elRollerR = document.getElementById("c1-roller-r");
    const elBeltTop = document.getElementById("c1-belt-top");
    const elBeltBot = document.getElementById("c1-belt-bot");
    const elParts = document.getElementById("c1-parts-layer");
    const elSensorLed = document.getElementById("c1-sensor-led");
    const elSensorBeam = document.getElementById("c1-sensor-beam");
    const elPusher = document.getElementById("c1-pusher");
    const elDirLabel = document.getElementById("c1-dir-label");
    const elHzBadge = document.getElementById("c1-hz-badge");
    const elAndonR = document.getElementById("c1-andon-r");
    const elAndonY = document.getElementById("c1-andon-y");
    const elAndonG = document.getElementById("c1-andon-g");
    const elMetalCnt = document.getElementById("c1-svg-metal-cnt");
    const elPlasticCnt = document.getElementById("c1-svg-plastic-cnt");
    const elFreqReadout = document.getElementById("c1-freq-readout");
    const elFreqSlider = document.getElementById("c1-freq-slider");
    const elKpiRpm = document.getElementById("c1-kpi-rpm");
    const elKpiTemp = document.getElementById("c1-kpi-temp");
    const elKpiTotal = document.getElementById("c1-kpi-total");
    const elKpiAlarm = document.getElementById("c1-kpi-alarm");
    const elBtnEstop = document.getElementById("c1-btn-estop");
    const elBtnFinish = document.getElementById("c1-btn-finish");
    const tagStrip = plc.mountTagStrip(document.getElementById("c1-tag-strip"));

    function runPlcScan(pulseStart = false, pulseStop = false) {
      const inState = {
        nr12: !st.estop && !st.faultTrip,
        start: !!pulseStart,
        stop: !!pulseStop,
        sensor: !!st.sensorActive
      };
      const out = plc.scan(inState, st.freq);
      st.running = !!out.motor;
      tagStrip.update(inState, out);
      return out;
    }

    const isSafeFreq = (f) => f >= 40 && f <= 50;

    function updateGoalsUI() {
      const total = st.metalSorted + st.plasticSorted;
      if (total >= 4) st.goalSorted = true;
      const doneCount = [st.goalSorted, st.goalBandHandled, st.goalSafetyOrRev].filter(Boolean).length;

      document.getElementById("c1-goal-count").textContent = `${doneCount} / 3`;
      document.getElementById("c1-goal-1").classList.toggle("done", st.goalSorted);
      document.getElementById("c1-goal-1-sub").textContent = st.goalSorted
        ? `Lote concluído (${total} peças separadas!)`
        : `Opere entre 40 e 50 Hz (${Math.min(total, 4)}/4 separadas)`;
      document.getElementById("c1-goal-2").classList.toggle("done", st.goalBandHandled);
      document.getElementById("c1-goal-3").classList.toggle("done", st.goalSafetyOrRev);

      const wasDisabled = elBtnFinish.disabled;
      elBtnFinish.disabled = doneCount < 3;
      elBtnFinish.classList.toggle("btn-pulse-guide", doneCount === 3);
      if (wasDisabled && doneCount === 3) {
        ctx.setDialogue({
          speaker: "samuel",
          mood: "vibrando",
          role: "Professor de Automação",
          text: "Show! Todas as metas da LogiTech Minas cumpridas! Clique no botão pulsante para concluirmos a 1ª visita!",
          autoHideMs: 8000
        });
      }
    }

    function updateControlsUI() {
      const safe = isSafeFreq(st.freq);
      const rpm = st.running ? st.freq * 30 : 0;
      elFreqReadout.textContent = `${st.freq} Hz • ${st.freq * 30} RPM`;
      elFreqReadout.classList.toggle("danger", !safe);
      elFreqSlider.value = String(st.freq);
      elHzBadge.textContent = `${st.freq} Hz`;

      elKpiRpm.textContent = `${rpm} RPM`;
      elKpiTemp.textContent = `${st.temp.toFixed(1)} °C`;
      elKpiTotal.textContent = `${st.metalSorted + st.plasticSorted} / 4`;
      elMetalCnt.textContent = `${st.metalSorted} pçs`;
      elPlasticCnt.textContent = `${st.plasticSorted} pçs`;
      elDirLabel.textContent = st.dir === 1 ? "AVANÇO →" : "← REVERSO";

      const m01 = st.running && !safe;
      elKpiAlarm.textContent = st.faultTrip ? "DESARME!" : m01 ? "ALERTA!" : "SEGURA";
      elKpiAlarm.style.color = st.faultTrip || m01 ? "#f87171" : "#34d399";

      const isRed = st.estop || st.faultTrip;
      const isYellow = !isRed && (!st.running || m01);
      const isGreen = !isRed && st.running && safe;
      elAndonR.setAttribute("fill", isRed ? "#ef4444" : "#3f1515");
      elAndonY.setAttribute("fill", isYellow ? "#f59e0b" : "#42320d");
      elAndonG.setAttribute("fill", isGreen ? "#10b981" : "#0d3828");

      elSvg.classList.toggle("motor-vibrate", st.running && st.freq > 50);

      if (st.estop) {
        elBadge.className = "plc-badge estop";
        elBadge.textContent = "EMERGÊNCIA ATIVA";
        elBtnEstop.textContent = "↻ Rearmar";
        elBtnEstop.classList.add("active-estop");
        elAlert.className = "hmi-alert-banner crit";
        elAlert.innerHTML = `<span>🛑 <strong>PARADA DE EMERGÊNCIA!</strong> Motor cortado na hora. Clique em Rearmar para voltar a operar.</span>`;
      } else if (st.faultTrip) {
        elBadge.className = "plc-badge fault";
        elBadge.textContent = "SOBRECARGA F007";
        elBtnEstop.textContent = "🛑 Emergência";
        elBtnEstop.classList.remove("active-estop");
        elAlert.className = "hmi-alert-banner crit";
        elAlert.innerHTML = `
          <span>⚠️ <strong>INVERSOR DESARMOU (SOBRECARGA):</strong> Volte a frequência para <strong>40–50 Hz</strong> e clique em Rearmar.</span>
          <button id="c1-btn-reset-trip" class="btn-primary btn-sm">Rearmar Inversor</button>`;
        const btnReset = document.getElementById("c1-btn-reset-trip");
        if (btnReset) {
          btnReset.onclick = () => {
            if (!isSafeFreq(st.freq)) {
              ctx.showModal({
                tag: "AJUSTE A FREQUÊNCIA",
                html: "<h3>Ainda fora de 40–50 Hz!</h3><p>Traga o controle deslizante para a zona verde (<strong>40 a 50 Hz</strong>) antes de rearmar.</p>"
              });
              return;
            }
            st.faultTrip = false;
            st.outBandSec = 0;
            st.wasOutBand = false;
            st.goalBandHandled = true;
            runPlcScan();
            updateGoalsUI();
            updateControlsUI();
          };
        }
      } else if (st.running && !safe) {
        elBadge.className = "plc-badge warn";
        elBadge.textContent = "FORA DE FAIXA!";
        elBtnEstop.textContent = "🛑 Emergência";
        elBtnEstop.classList.remove("active-estop");
        const rem = Math.max(0, 4.5 - st.outBandSec).toFixed(1);
        elAlert.className = "hmi-alert-banner warn";
        elAlert.innerHTML = `<span>⚠️ <strong>ALERTA DE OPERAÇÃO (${st.freq} Hz):</strong> Fora da faixa segura de 40–50 Hz! Desarme de proteção em <strong>${rem}s</strong> — corrija agora!</span>`;
      } else {
        elAlert.classList.add("hidden");
        elBtnEstop.textContent = "🛑 Emergência";
        elBtnEstop.classList.remove("active-estop");
        elBadge.className = "plc-badge " + (st.running ? "run" : "stop");
        elBadge.textContent = st.running ? (st.dir === 1 ? "OPERANDO (AVANÇO)" : "OPERANDO (REVERSO)") : "AGUARDANDO PARTIDA";
      }
    }

    function setFrequency(newFreq) {
      const clamped = Math.max(20, Math.min(65, Number(newFreq)));
      if (clamped === st.freq) return;
      st.freq = clamped;
      const nowSafe = isSafeFreq(st.freq);

      if (st.running && !nowSafe) {
        st.wasOutBand = true;
      } else if (nowSafe && st.wasOutBand) {
        st.wasOutBand = false;
        st.outBandSec = 0;
        st.goalBandHandled = true;
      }
      updateGoalsUI();
      updateControlsUI();
    }

    document.getElementById("c1-btn-start").onclick = () => {
      if (st.estop || st.faultTrip) return;
      if (!st.running) {
        runPlcScan(true, false);
        if (st.running && !isSafeFreq(st.freq)) st.wasOutBand = true;
        updateControlsUI();
      }
    };

    document.getElementById("c1-btn-pause").onclick = () => {
      if (st.running) {
        runPlcScan(false, true);
        if (st.wasOutBand) {
          st.wasOutBand = false;
          st.outBandSec = 0;
          st.goalBandHandled = true;
        }
        updateGoalsUI();
        updateControlsUI();
      }
    };

    document.getElementById("c1-btn-invert").onclick = () => {
      if (st.estop || st.faultTrip) return;
      st.dir = st.dir === 1 ? -1 : 1;
      st.goalSafetyOrRev = true;
      updateGoalsUI();
      updateControlsUI();
    };

    elBtnEstop.onclick = () => {
      if (!st.estop) {
        st.estop = true;
        st.outBandSec = 0;
        st.goalSafetyOrRev = true;
      } else {
        st.estop = false;
      }
      runPlcScan();
      updateGoalsUI();
      updateControlsUI();
    };

    elFreqSlider.oninput = (e) => setFrequency(e.target.value);
    document.getElementById("c1-freq-minus").onclick = () => setFrequency(st.freq - 5);
    document.getElementById("c1-freq-plus").onclick = () => setFrequency(st.freq + 5);

    if (Lab.Hardware) {
      Lab.Hardware.bindToMission(ctx, {
        setFreq: (hz) => setFrequency(hz),
        isEstop: () => st.estop,
        toggleEstop: () => elBtnEstop.onclick(),
        getStatus: () => ({ chapter: 1, running: st.running, freq: st.freq, estop: st.estop, fault: st.faultTrip })
      });
      const offHwStatus = Lab.Hardware.on("status", () => runPlcScan());
      ctx.onCleanup(offHwStatus);
    }

    elBtnFinish.onclick = () => {
      ctx.complete(
        120,
        "<h3>🏆 Visita 1 Concluída — LogiTech Minas!</h3><p>Você dominou a <strong>Lógica de Selo</strong>! Próxima parada: <strong>MetalForça Motores (Lógica de Intertravamento Cruzado)</strong>.</p>"
      );
    };

    let rafId = null;
    let lastTs = performance.now();
    let uiTick = 0;

    function renderPartsSvg() {
      elParts.innerHTML = st.parts
        .map((p) => {
          const isMetal = p.type === "METAL";
          const fill = isMetal ? "url(#metalGrad)" : "url(#plasticGrad)";
          const stroke = isMetal ? "#ffffff" : "#bae6fd";
          const lbl = isMetal ? "AÇO" : "POL";
          return `
            <g transform="translate(${p.x.toFixed(1)}, ${p.y.toFixed(1)})">
              <rect x="-17" y="-14" width="34" height="26" rx="5" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/>
              <text x="0" y="3" fill="#060c18" font-size="9.5" font-weight="bold" font-family="monospace" text-anchor="middle">${lbl}</text>
            </g>`;
        })
        .join("");
    }

    function step(now) {
      const dt = Math.min(0.08, (now - lastTs) / 1000);
      lastTs = now;

      if (st.running && !st.estop && !st.faultTrip) {
        const speedPx = st.freq * 2.35 * st.dir;
        st.rotorAngle = (st.rotorAngle + dt * st.freq * 7.5 * st.dir) % 360;
        st.beltOffset = (st.beltOffset - dt * speedPx) % 28;

        if (!isSafeFreq(st.freq)) {
          st.outBandSec += dt;
          st.temp = Math.min(92, st.temp + dt * (st.freq > 50 ? 4.2 : 2.8));
          if (st.outBandSec >= 4.5) {
            st.faultTrip = true;
            runPlcScan();
            ctx.setDialogue({
              speaker: "samuel",
              mood: "decepcionado",
              role: "Professor de Automação",
              text: "O inversor desarmou por sobrecarga F007! Traga a frequência para 40–50 Hz e clique em Rearmar Inversor."
            });
            updateControlsUI();
          }
        } else {
          st.outBandSec = Math.max(0, st.outBandSec - dt * 2);
          st.temp += (46.5 - st.temp) * dt * 0.9;
        }

        if (st.dir === 1) {
          st.spawnTimer -= dt;
          if (st.spawnTimer <= 0 && st.parts.length < 5) {
            const isMetal = st.nextPartId % 2 === 1;
            st.parts.push({ id: st.nextPartId++, type: isMetal ? "METAL" : "PLASTIC", x: 180, y: 124, diverting: false, done: false });
            st.spawnTimer = 1.85;
          }
        }

        let metalUnderSensor = false;
        let activeDivert = false;

        st.parts.forEach((p) => {
          if (!p.diverting) {
            p.x += speedPx * dt;
            if (p.type === "METAL" && p.x >= 318 && p.x <= 356) metalUnderSensor = true;
            if (p.type === "METAL" && st.dir === 1 && p.x >= 425 && p.x <= 452) {
              p.diverting = true;
              activeDivert = true;
            }
            if (p.x > 590) {
              p.done = true;
              if (isSafeFreq(st.freq) && p.type === "PLASTIC") st.plasticSorted++;
            }
            if (p.x < 165) p.done = true;
          } else {
            activeDivert = true;
            p.y += 165 * dt;
            if (p.y >= 210) {
              p.done = true;
              if (isSafeFreq(st.freq)) st.metalSorted++;
            }
          }
        });

        st.parts = st.parts.filter((p) => !p.done);

        if (metalUnderSensor !== st.sensorActive) {
          st.sensorActive = metalUnderSensor;
          elSensorLed.setAttribute("fill", metalUnderSensor ? "#10b981" : "#334155");
          elSensorBeam.setAttribute("stroke", metalUnderSensor ? "#10b981" : "#334155");
        }
        runPlcScan();
        const targetExt = activeDivert ? 32 : 0;
        st.pusherExt += (targetExt - st.pusherExt) * Math.min(1, dt * 16);

        elRotor.setAttribute("transform", `translate(73, 156) rotate(${st.rotorAngle.toFixed(1)})`);
        elRollerL.setAttribute("transform", `translate(166, 158) rotate(${st.rotorAngle.toFixed(1)})`);
        elRollerR.setAttribute("transform", `translate(568, 158) rotate(${st.rotorAngle.toFixed(1)})`);
        elBeltTop.setAttribute("stroke-dashoffset", st.beltOffset.toFixed(1));
        elBeltBot.setAttribute("stroke-dashoffset", (-st.beltOffset).toFixed(1));
        elPusher.setAttribute("transform", `translate(0, ${st.pusherExt.toFixed(1)})`);
        renderPartsSvg();
      } else {
        if (st.sensorActive) {
          st.sensorActive = false;
          elSensorLed.setAttribute("fill", "#334155");
          elSensorBeam.setAttribute("stroke", "#334155");
        }
        runPlcScan();
        st.temp += (41.5 - st.temp) * dt * 0.4;
        st.pusherExt += (0 - st.pusherExt) * Math.min(1, dt * 10);
        elPusher.setAttribute("transform", `translate(0, ${st.pusherExt.toFixed(1)})`);
      }

      uiTick += dt;
      if (uiTick >= 0.22) {
        uiTick = 0;
        updateGoalsUI();
        updateControlsUI();
      }

      rafId = requestAnimationFrame(step);
    }

    runPlcScan();
    updateGoalsUI();
    updateControlsUI();
    rafId = requestAnimationFrame(step);

    ctx.onCleanup(() => {
      if (rafId) cancelAnimationFrame(rafId);
    });

    if (ctx.registerTour) {
      ctx.registerTour("m3_factory", [
        {
          target: "#c1-controls-tour",
          speaker: "samuel",
          mood: "apresentando",
          title: "1. Botoeiras de Campo",
          text: "Agora é a hora divertida, {nome}! Use Iniciar, Pausar, Inverter ou Emergência — tudo ligado às tags que você programou no TIA Portal!"
        },
        {
          target: "#c1-goals-tour",
          speaker: "samuel",
          mood: "vibrando",
          title: "2. Missões da Visita",
          text: "Complete os 3 objetivos aqui na direita para liberar o botão de conclusão e avançar para a próxima empresa!"
        }
      ]);
    }
  }

  /* =========================================================================
     REGISTRO DO CAPÍTULO 1 — EMPRESA 1: LOGITECH MINAS (LÓGICA DE SELO)
     ========================================================================= */
  Lab.Scenarios.register({
    id: "conveyor",
    chapter: 1,
    company: "LogiTech Minas",
    title: "Esteira Transportadora",
    subtitle: "Fundamento 1: Lógica de Selo + Sensor Indutivo",
    summary: "Empresa 1 — LogiTech Minas. Domine a Lógica de Selo para manter a esteira rodando e selecionar peças metálicas.",
    tags: ["3D NR-12", "Lógica de Selo", "TIA Portal", "Sensor Indutivo"],
    scene: "assets/scenes/cap1-esteira.jpg",
    character: "assets/characters/samuel-apresentando.png",
    speech: "Bem-vindo à LogiTech Minas! Aqui vamos treinar o primeiro pilar do CLP: Lógica de Selo com segurança NR-12.",
    lead: "Ambientação 3D da esteira, programação da Lógica de Selo no TIA Portal e teste em campo.",
    briefing: {
      speaker: "samuel",
      role: "Professor de Automação",
      text: "Vamos colocar a esteira da LogiTech Minas em operação segura!"
    },
    missions: [
      { id: "m1", title: "3D & Segurança NR-12", subtitle: "Esteira 3D, cogumelo, grade e relé", mount: mountMission1 },
      { id: "m2", title: "IDE CLP (Selo)", subtitle: "Tags manuais e Ladder no TIA Portal", mount: mountMission2 },
      { id: "m3", title: "Operação na Fábrica", subtitle: "Esteira ao vivo e metas de campo", mount: mountMission3 }
    ]
  });
})(window);
