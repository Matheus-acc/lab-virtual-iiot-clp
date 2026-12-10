(function (global) {
  const Lab = global.LabIIoT;

  /* =========================================================================
     CAPÍTULO 3 (EMPRESA 3: HIDRAQUÍMICA) • MISSÃO 1 — 3D TANQUE + SUCÇÃO
     ========================================================================= */
  function mountMission1(slot, ctx) {
    Lab.Engines.mountInteractivePanelNR12(slot, ctx, {
      modelType: "tank",
      title: "Missão 1 — Ambientação 3D & Skid TQ-02 (HidraQuímica Industrial)",
      panelCode: "SKID-02 • TANQUE TQ-02",
      topicPrefix: "senai/linha3",
      introSpeech:
        "3ª e última parada: HidraQuímica Industrial! Gire o Tanque TQ-02 em 3D, destrave B0, abra o volante da Válvula de Sucção V_SUC para escorvar a bomba, ligue Q1 e rearme o relé NR-12!",
      fieldDevice: {
        type: "valve",
        tag: "V_SUC SUCÇÃO",
        shortTag: "ZS1_SUC",
        name: "Válvula de Sucção",
        actionLabel: "Fechada • Girar Volante",
        okLabel: "Aberta c/ Água (CH2 OK)",
        dropSpeech: "Você fechou V_SUC! A chave ZS1 derrubou I0.0 para proteger a motobomba contra giro a seco."
      },
      q1Name: "Disjuntor Geral + 24Vcc",
      q1BlockTitle: "Risco de Cavitação a Seco (Q1)",
      q1BlockFieldDetail: "A <strong>Válvula de Sucção (V_SUC)</strong> está fechada no 3D! Gire o volante vermelho antes de ligar Q1.",
      q1BlockB0Detail: "O <strong>Cogumelo (B0)</strong> ainda está travado! Destrave B0 antes de manobrar Q1.",
      completeModalHtml:
        "<h3>Skid HidraQuímica Conectado!</h3><p>Linha escorvada e <code>I0.0 = 1</code> no CLP. Vamos ao TIA Portal juntar <strong>Selo + Intertravamento + Comparador</strong> no processo completo!</p>"
    });
  }

  /* =========================================================================
     CAPÍTULO 3 • MISSÃO 2 — IDE TIA PORTAL (PROCESSO COMPLETO)
     ========================================================================= */
  function mountMission2(slot, ctx) {
    function hasBranchPair(net, k1, op1, k2, op2) {
      if (net.branch.length !== 2) return false;
      const a = `${net.branch[0].tagKey}:${net.branch[0].op}`;
      const b = `${net.branch[1].tagKey}:${net.branch[1].op}`;
      return (a === `${k1}:${op1}` && b === `${k2}:${op2}`) || (a === `${k2}:${op2}` && b === `${k1}:${op1}`);
    }
    function hasSeries(net, key, op) {
      return net.series.some((s) => s.kind === "contact" && s.tagKey === key && s.op === op);
    }

    Lab.TiaIDE.mount(slot, ctx, {
      plcCode: "CLP HIDRAQUÍMICA • OB1",
      topicPrefix: "senai/linha3",
      introSpeech:
        "Desafio final de programação! Aqui combinamos tudo: vincule as tags em 'PLC tags' (inclusive uma Memória %M para o alarme!), monte a histerese LSL/LSH da bomba P1, o intertravamento da válvula XV1 e o comparador de 40–50 Hz!",
      tags: [
        { key: "nr12", kind: "I", name: "Seguranca_Succao_OK", hardwareNote: "Relé K_NR12 + chave ZS1", defaultSimOn: true },
        { key: "lsl", kind: "I", name: "Nivel_Baixo_LSL", hardwareNote: "Sensor capacitivo 25% (1 = com água)" },
        { key: "lsh", kind: "I", name: "Nivel_Alto_LSH", hardwareNote: "Sensor topo 85% (1 = tanque cheio)" },
        { key: "pump", kind: "Q", name: "Motobomba_P1", hardwareNote: "Acionamento da motobomba P1" },
        { key: "valve", kind: "Q", name: "Valvula_Descarga_XV1", hardwareNote: "Solenoide XV1 de envio à fábrica" },
        { key: "alarm", kind: "M", name: "Alerta_Faixa_Hz", hardwareNote: "Memória interna de alerta 40–50 Hz" }
      ],
      networks: [
        {
          id: 1,
          title: "Processo Completo — Histerese da Motobomba P1",
          hint: "Ramo paralelo: Nivel_Baixo_LSL (NF) + Selo Motobomba_P1 (NA). Série: Seguranca_Succao_OK (NA) + Nivel_Alto_LSH (NF) → Motobomba_P1.",
          supportsBranch: true,
          validate: (net) => {
            if (!net.coil || net.coil.tagKey !== "pump") return { ok: false, msg: "A bobina da Network 1 deve acionar 'Motobomba_P1'." };
            if (!hasBranchPair(net, "lsl", "NF", "pump", "NA")) return { ok: false, msg: "No ramo paralelo (Selo/Histerese), use Nivel_Baixo_LSL (NF) e Motobomba_P1 (NA)!" };
            if (!hasSeries(net, "nr12", "NA")) return { ok: false, msg: "Falta Seguranca_Succao_OK (NA) em série!" };
            if (!hasSeries(net, "lsh", "NF")) return { ok: false, msg: "Para evitar transbordo em 85%, coloque Nivel_Alto_LSH em contato NF ─┤/├─!" };
            return { ok: true, msg: "Histerese LSL/LSH da motobomba P1 validada!" };
          }
        },
        {
          id: 2,
          title: "Intertravamento da Válvula de Descarga XV1",
          hint: "Em série: Seguranca_Succao_OK (NA) + Nivel_Baixo_LSL (NA) → Bobina Valvula_Descarga_XV1.",
          supportsBranch: false,
          validate: (net) => {
            if (!net.coil || net.coil.tagKey !== "valve") return { ok: false, msg: "A bobina da Network 2 deve acionar 'Valvula_Descarga_XV1'." };
            if (!hasSeries(net, "nr12", "NA") || !hasSeries(net, "lsl", "NA")) {
              return { ok: false, msg: "Coloque Seguranca_Succao_OK (NA) e Nivel_Baixo_LSL (NA) em série para proteger contra esvaziamento!" };
            }
            return { ok: true, msg: "Válvula XV1 protegida!" };
          }
        },
        {
          id: 3,
          title: "Supervisão Analógica / Frequência (40–50 Hz)",
          hint: "Série: Motobomba_P1 (NA) + [CMP] (< 40 Hz OU > 50 Hz) → Bobina Alerta_Faixa_Hz (%M).",
          supportsBranch: false,
          supportsCmp: true,
          validate: (net) => {
            if (!net.coil || net.coil.tagKey !== "alarm") return { ok: false, msg: "A bobina da Network 3 deve ativar a memória 'Alerta_Faixa_Hz'." };
            if (!hasSeries(net, "pump", "NA")) return { ok: false, msg: "Coloque Motobomba_P1 (NA) em série com o comparador!" };
            const cmp = net.series.find((s) => s.kind === "cmp");
            if (!cmp) return { ok: false, msg: "Adicione o bloco '[CMP] Faixa Hz' da barra superior!" };
            if (cmp.minHz !== "40" || cmp.maxHz !== "50") return { ok: false, msg: "Ajuste o comparador para < 40 Hz e > 50 Hz." };
            if (cmp.op !== "OR") return { ok: false, msg: "Use operador OU (OR) no comparador — nunca pode ser <40 e >50 ao mesmo tempo!" };
            return { ok: true, msg: "Comparador 40–50 Hz validado!" };
          }
        }
      ],
      completeModalHtml:
        "<h3>Processo Completo no CLP!</h3><p>Selo, Intertravamento e Comparador carregados na CPU da HidraQuímica! Vamos operar o tanque TQ-02 em campo!</p>"
    });
  }

  /* =========================================================================
     CAPÍTULO 3 • MISSÃO 3 — OPERAÇÃO NA FÁBRICA (TANQUE TQ-02)
     ========================================================================= */
  function mountMission3(slot, ctx) {
    ctx.clearLogs();
    const DEFAULT_OB1 = {
      ip: "192.168.0.1",
      tags: [
        { key: "nr12", kind: "I", name: "Seguranca_Succao_OK", addr: "%I0.0" },
        { key: "lsl", kind: "I", name: "Nivel_Baixo_LSL", addr: "%I0.1" },
        { key: "lsh", kind: "I", name: "Nivel_Alto_LSH", addr: "%I0.2" },
        { key: "pump", kind: "Q", name: "Motobomba_P1", addr: "%Q0.0" },
        { key: "valve", kind: "Q", name: "Valvula_Descarga_XV1", addr: "%Q0.1" },
        { key: "alarm", kind: "M", name: "Alerta_Faixa_Hz", addr: "%M0.0" }
      ],
      networks: [
        {
          id: 1,
          branch: [{ op: "NF", tagKey: "lsl" }, { op: "NA", tagKey: "pump" }],
          series: [{ kind: "contact", op: "NA", tagKey: "nr12" }, { kind: "contact", op: "NF", tagKey: "lsh" }],
          coil: { tagKey: "pump" }
        },
        {
          id: 2,
          branch: [],
          series: [{ kind: "contact", op: "NA", tagKey: "nr12" }, { kind: "contact", op: "NA", tagKey: "lsl" }],
          coil: { tagKey: "valve" }
        },
        {
          id: 3,
          branch: [],
          series: [{ kind: "contact", op: "NA", tagKey: "pump" }, { kind: "cmp", minHz: "40", op: "OR", maxHz: "50" }],
          coil: { tagKey: "alarm" }
        }
      ]
    };

    const plc = Lab.PlcRuntime.createPlantLink(ctx.scenarioId, DEFAULT_OB1);
    const pumpAddr = plc.addrOf("pump", "%Q0.0");
    const valveAddr = plc.addrOf("valve", "%Q0.1");
    const lslAddr = plc.addrOf("lsl", "%I0.1");
    const lshAddr = plc.addrOf("lsh", "%I0.2");
    const alarmAddr = plc.addrOf("alarm", "%M0.0");

    const st = {
      autoEnabled: false,
      pumpRunning: false,
      alarmMem: false,
      valveOpen: false,
      estop: false,
      faultTrip: false,
      freq: 45,
      level: 18.0,
      rotorAngle: 0,
      flowOffset: 0,
      outBandSec: 0,
      wasOutBand: false,
      goalFilledHigh: false,
      goalBandHandled: false,
      goalValveOrEstop: false
    };

    ctx.setDialogue({
      speaker: "samuel",
      mood: "apresentando",
      role: "Professor de Automação",
      text:
        "Tanque TQ-02 da HidraQuímica na tela! Encha o tanque em 40–50 Hz até o corte LSH (85%), simule um desvio de frequência e abra a válvula XV1!",
      autoHideMs: 9000
    });

    slot.innerHTML = `
      <div class="hmi-layout">
        <div class="hmi-tablet">
          <div class="hmi-header">
            <div class="hmi-title-group">
              <strong>HidraQuímica — Tanque TQ-02 (Processo Completo)</strong>
              <small>TAGS: BOMBA P1=${pumpAddr} • XV1=${valveAddr} • ALARME=${alarmAddr}</small>
            </div>
            <span id="c2-plc-badge" class="plc-badge stop">BOMBA PARADA</span>
          </div>

          <div id="c2-alert-box" class="hmi-alert-banner warn hidden"></div>

          <div class="plant-canvas-wrap">
            <svg id="c2-svg" class="plant-svg" viewBox="0 0 720 300" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <linearGradient id="c2Bg" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="#0b1528"/>
                  <stop offset="100%" stop-color="#060a14"/>
                </linearGradient>
                <linearGradient id="waterGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.92"/>
                  <stop offset="100%" stop-color="#0284c7" stop-opacity="0.98"/>
                </linearGradient>
                <linearGradient id="tankMetal" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stop-color="#24344d"/>
                  <stop offset="50%" stop-color="#0f172a"/>
                  <stop offset="100%" stop-color="#24344d"/>
                </linearGradient>
              </defs>

              <rect width="720" height="300" fill="url(#c2Bg)"/>
              <line x1="0" y1="264" x2="720" y2="264" stroke="#1e3a5f" stroke-width="3"/>

              <g transform="translate(52, 22)">
                <rect x="-7" y="54" width="14" height="50" fill="#334155"/>
                <rect x="-11" y="0" width="22" height="56" rx="5" fill="#0f172a" stroke="#475569" stroke-width="1.5"/>
                <circle id="c2-andon-r" cx="0" cy="11" r="6" fill="#3f1515"/>
                <circle id="c2-andon-y" cx="0" cy="28" r="6" fill="#42320d"/>
                <circle id="c2-andon-g" cx="0" cy="45" r="6" fill="#0d3828"/>
              </g>

              <path d="M 145 202 L 205 202 L 205 32 L 348 32 L 348 56" fill="none" stroke="#334155" stroke-width="15" stroke-linejoin="round"/>
              <path id="c2-pipe-in" d="M 145 202 L 205 202 L 205 32 L 348 32 L 348 56" fill="none" stroke="#0f172a" stroke-width="8" stroke-dasharray="12 10"/>

              <path d="M 476 232 L 680 232" fill="none" stroke="#334155" stroke-width="15"/>
              <path id="c2-pipe-out" d="M 476 232 L 680 232" fill="none" stroke="#0f172a" stroke-width="8" stroke-dasharray="12 10"/>

              <rect x="60" y="246" width="94" height="18" rx="4" fill="#334155"/>
              <circle cx="107" cy="206" r="38" fill="#1e3a8a" stroke="#60a5fa" stroke-width="3"/>
              <g id="c2-pump-rotor" transform="translate(107, 206)">
                <circle r="24" fill="#0b1324" stroke="#38bdf8" stroke-width="2"/>
                <line x1="-18" y1="0" x2="18" y2="0" stroke="#38bdf8" stroke-width="3.5" stroke-linecap="round"/>
                <line x1="0" y1="-18" x2="0" y2="18" stroke="#38bdf8" stroke-width="3.5" stroke-linecap="round"/>
                <circle r="5" fill="#ffffff"/>
              </g>
              <text x="107" y="284" fill="#93c5fd" font-size="11" font-weight="bold" font-family="monospace" text-anchor="middle">P1 (${pumpAddr})</text>

              <rect x="256" y="54" width="220" height="200" rx="12" fill="url(#tankMetal)" stroke="#64748b" stroke-width="3"/>
              <rect id="c2-water-rect" x="261" y="214" width="210" height="34" rx="5" fill="url(#waterGrad)"/>

              <line x1="261" y1="88" x2="471" y2="88" stroke="#f59e0b" stroke-width="1.8" stroke-dasharray="6 4"/>
              <circle id="c2-led-lsh" cx="494" cy="88" r="7" fill="#334155" stroke="#94a3b8" stroke-width="1.5"/>
              <text x="508" y="92" fill="#fcd34d" font-size="11" font-weight="bold" font-family="monospace">LSH 85% (${lshAddr})</text>

              <line x1="261" y1="201" x2="471" y2="201" stroke="#38bdf8" stroke-width="1.8" stroke-dasharray="6 4"/>
              <circle id="c2-led-lsl" cx="494" cy="201" r="7" fill="#334155" stroke="#94a3b8" stroke-width="1.5"/>
              <text x="508" y="205" fill="#7dd3fc" font-size="11" font-weight="bold" font-family="monospace">LSL 25% (${lslAddr})</text>

              <rect x="312" y="128" width="108" height="46" rx="8" fill="rgba(6,11,22,0.86)" stroke="#38bdf8" stroke-width="1.5"/>
              <text id="c2-svg-level" x="366" y="158" fill="#ffffff" font-size="21" font-weight="bold" font-family="monospace" text-anchor="middle">18%</text>

              <g transform="translate(585, 232)">
                <rect x="-16" y="-38" width="32" height="20" rx="4" fill="#1e293b" stroke="#60a5fa" stroke-width="1.8"/>
                <line x1="0" y1="-18" x2="0" y2="0" stroke="#94a3b8" stroke-width="3"/>
                <polygon id="c2-valve-body" points="-18,-12 0,0 -18,12 18,-12 0,0 18,12" fill="#ef4444" stroke="#ffffff" stroke-width="1.4"/>
              </g>
              <text id="c2-valve-lbl" x="585" y="257" fill="#fca5a5" font-size="11" font-weight="bold" font-family="monospace" text-anchor="middle">XV1 (${valveAddr})</text>
            </svg>
          </div>

          <div id="c2-tag-strip" class="plc-io-strip"></div>

          <div class="hmi-controls">
            <button id="c2-btn-start" class="hmi-btn start">▶ Ligar Bomba</button>
            <button id="c2-btn-pause" class="hmi-btn pause">⏸ Pausar</button>
            <button id="c2-btn-valve" class="hmi-btn invert">⇄ Válvula XV1</button>
            <button id="c2-btn-estop" class="hmi-btn estop">🛑 Emergência</button>
          </div>

          <div class="freq-control">
            <div class="freq-top">
              <span>Rotação da Motobomba P1 (Frequência / Pressão)</span>
              <span id="c2-freq-readout" class="freq-value">45 Hz • 3.2 bar</span>
            </div>
            <div class="freq-slider-row">
              <button id="c2-freq-minus" class="btn-secondary btn-sm">-5 Hz</button>
              <input id="c2-freq-slider" type="range" min="20" max="65" step="1" value="45" />
              <button id="c2-freq-plus" class="btn-secondary btn-sm">+5 Hz</button>
            </div>
            <div class="freq-scale-bar"></div>
            <div class="safe-band-hint">
              <span>&lt;40 Hz: Refluxo</span>
              <b>Zona Segura: 40 a 50 Hz</b>
              <span>&gt;50 Hz: Sobrepressão</span>
            </div>
          </div>
        </div>

        <div class="hmi-sidebar">
          <div class="kpi-grid">
            <div class="kpi-card">
              <div class="kpi-label">Volume Tanque</div>
              <div id="c2-kpi-lvl" class="kpi-val">180 L (18%)</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Pressão Linha</div>
              <div id="c2-kpi-bar" class="kpi-val">0.0 bar</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Sensores Nível</div>
              <div id="c2-kpi-sens" class="kpi-val">LSL=0 • LSH=0</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Faixa 40–50 Hz</div>
              <div id="c2-kpi-alarm" class="kpi-val" style="color:#34d399">SEGURA</div>
            </div>
          </div>

          <div class="mission-goal-box">
            <div>
              <div class="goal-header-row">
                <strong>Missões de Operação</strong>
                <span id="c2-goal-count" class="goal-counter-pill">0 / 3</span>
              </div>
              <div class="quest-list" style="margin-top:14px">
                <div id="c2-goal-1" class="quest-item">
                  <span class="quest-check">✓</span>
                  <div class="quest-copy">
                    <span class="quest-title">Encher até o corte automático (85%)</span>
                    <span class="quest-sub">Opere entre 40 e 50 Hz até atingir LSH</span>
                  </div>
                </div>

                <div id="c2-goal-2" class="quest-item">
                  <span class="quest-check">✓</span>
                  <div class="quest-copy">
                    <span class="quest-title">Simular alerta hidráulico fora de faixa</span>
                    <span class="quest-sub">Teste abaixo de 40 ou acima de 50 Hz e corrija</span>
                  </div>
                </div>

                <div id="c2-goal-3" class="quest-item">
                  <span class="quest-check">✓</span>
                  <div class="quest-copy">
                    <span class="quest-title">Acionar Válvula XV1 ou Emergência</span>
                    <span class="quest-sub">Envie líquido para a linha (&gt;25%) ou E-Stop</span>
                  </div>
                </div>
              </div>
            </div>

            <button id="c2-btn-finish" class="btn-cta" style="width:100%;justify-content:center;padding:15px" disabled>
              🎁 Concluir Visita &amp; Receber Diploma (+120 XP) →
            </button>
          </div>
        </div>
      </div>
    `;

    const elBadge = document.getElementById("c2-plc-badge");
    const elAlert = document.getElementById("c2-alert-box");
    const elSvg = document.getElementById("c2-svg");
    const elRotor = document.getElementById("c2-pump-rotor");
    const elPipeIn = document.getElementById("c2-pipe-in");
    const elPipeOut = document.getElementById("c2-pipe-out");
    const elWater = document.getElementById("c2-water-rect");
    const elSvgLvl = document.getElementById("c2-svg-level");
    const elLedLsl = document.getElementById("c2-led-lsl");
    const elLedLsh = document.getElementById("c2-led-lsh");
    const elValveBody = document.getElementById("c2-valve-body");
    const elValveLbl = document.getElementById("c2-valve-lbl");
    const elAndonR = document.getElementById("c2-andon-r");
    const elAndonY = document.getElementById("c2-andon-y");
    const elAndonG = document.getElementById("c2-andon-g");
    const elFreqRead = document.getElementById("c2-freq-readout");
    const elFreqSlider = document.getElementById("c2-freq-slider");
    const elKpiLvl = document.getElementById("c2-kpi-lvl");
    const elKpiBar = document.getElementById("c2-kpi-bar");
    const elKpiSens = document.getElementById("c2-kpi-sens");
    const elKpiAlarm = document.getElementById("c2-kpi-alarm");
    const elBtnEstop = document.getElementById("c2-btn-estop");
    const elBtnFinish = document.getElementById("c2-btn-finish");
    const tagStrip = plc.mountTagStrip(document.getElementById("c2-tag-strip"));

    function runPlcScan() {
      const inState = {
        nr12: !st.estop && !st.faultTrip,
        lsl: st.level >= 25,
        lsh: st.level >= 85
      };
      if (!st.autoEnabled) plc.forceOutput("pump", false);
      const out = plc.scan(inState, st.freq);
      if (!st.autoEnabled) {
        plc.forceOutput("pump", false);
        if (out.alarm) plc.forceOutput("alarm", false);
      } else if (!plc.outputs.pump && st.level >= 85) {
        st.autoEnabled = false;
      }
      st.pumpRunning = !!plc.outputs.pump;
      st.alarmMem = !!plc.outputs.alarm;
      if (!plc.outputs.valve) st.valveOpen = false;
      tagStrip.update(inState, plc.outputs);
      return plc.outputs;
    }

    const isSafe = (f) => f >= 40 && f <= 50;

    function updateGoals() {
      const doneCount = [st.goalFilledHigh, st.goalBandHandled, st.goalValveOrEstop].filter(Boolean).length;
      document.getElementById("c2-goal-count").textContent = `${doneCount} / 3`;
      document.getElementById("c2-goal-1").classList.toggle("done", st.goalFilledHigh);
      document.getElementById("c2-goal-2").classList.toggle("done", st.goalBandHandled);
      document.getElementById("c2-goal-3").classList.toggle("done", st.goalValveOrEstop);
      const wasDis = elBtnFinish.disabled;
      elBtnFinish.disabled = doneCount < 3;
      elBtnFinish.classList.toggle("btn-pulse-guide", doneCount === 3);
      if (wasDis && doneCount === 3) {
        ctx.setDialogue({
          speaker: "samuel",
          mood: "vibrando",
          role: "Professor de Automação",
          text: "Processo 100% aprovado na HidraQuímica! Clique no botão pulsante para receber seu prêmio!"
        });
      }
    }

    function updateUI() {
      const safe = isSafe(st.freq);
      const lsl = st.level >= 25 ? 1 : 0;
      const lsh = st.level >= 85 ? 1 : 0;
      const barEst = st.pumpRunning ? (st.freq * 0.072).toFixed(1) : "0.0";

      elFreqRead.textContent = `${st.freq} Hz • ${(st.freq * 0.072).toFixed(1)} bar`;
      elFreqRead.classList.toggle("danger", !safe);
      elFreqSlider.value = String(st.freq);

      elKpiLvl.textContent = `${Math.round(st.level * 10)} L (${Math.round(st.level)}%)`;
      elKpiBar.textContent = `${barEst} bar`;
      elKpiSens.textContent = `LSL=${lsl} • LSH=${lsh}`;

      elLedLsl.setAttribute("fill", lsl ? "#38bdf8" : "#334155");
      elLedLsh.setAttribute("fill", lsh ? "#f59e0b" : "#334155");

      elValveBody.setAttribute("fill", st.valveOpen ? "#10b981" : "#ef4444");
      elValveLbl.textContent = st.valveOpen ? `XV1: ABERTA` : `XV1 (${valveAddr})`;
      elValveLbl.setAttribute("fill", st.valveOpen ? "#6ee7b7" : "#fca5a5");

      const m01 = st.alarmMem || (st.pumpRunning && !safe);
      elKpiAlarm.textContent = st.faultTrip ? "DESARME!" : m01 ? "ALERTA!" : "SEGURA";
      elKpiAlarm.style.color = st.faultTrip || m01 ? "#f87171" : "#34d399";
      elSvg.classList.toggle("motor-vibrate", st.pumpRunning && st.freq > 50);

      const isRed = st.estop || st.faultTrip;
      const isYellow = !isRed && (!st.pumpRunning || m01);
      const isGreen = !isRed && st.pumpRunning && safe;
      elAndonR.setAttribute("fill", isRed ? "#ef4444" : "#3f1515");
      elAndonY.setAttribute("fill", isYellow ? "#f59e0b" : "#42320d");
      elAndonG.setAttribute("fill", isGreen ? "#10b981" : "#0d3828");

      if (st.estop) {
        elBadge.className = "plc-badge estop";
        elBadge.textContent = "EMERGÊNCIA ATIVA";
        elBtnEstop.textContent = "↻ Rearmar";
        elBtnEstop.classList.add("active-estop");
        elAlert.className = "hmi-alert-banner crit";
        elAlert.innerHTML = `<span>🛑 <strong>EMERGÊNCIA ATUADA!</strong> Bomba desligada e válvula XV1 fechada.</span>`;
      } else if (st.faultTrip) {
        elBadge.className = "plc-badge fault";
        elBadge.textContent = "DESARME PRESSÃO";
        elBtnEstop.textContent = "🛑 Emergência";
        elBtnEstop.classList.remove("active-estop");
        elAlert.className = "hmi-alert-banner crit";
        elAlert.innerHTML = `
          <span>⚠️ <strong>PROTEÇÃO DA BOMBA ATUOU:</strong> Volte para <strong>40–50 Hz</strong> e clique em Rearmar.</span>
          <button id="c2-reset-trip" class="btn-primary btn-sm">Rearmar Bomba</button>`;
        const btnR = document.getElementById("c2-reset-trip");
        if (btnR) {
          btnR.onclick = () => {
            if (!isSafe(st.freq)) {
              ctx.showModal({ tag: "AJUSTE O SETPOINT", html: "<h3>Frequência fora de 40–50 Hz!</h3><p>Volte para a zona verde antes de rearmar a motobomba.</p>" });
              return;
            }
            st.faultTrip = false;
            st.outBandSec = 0;
            st.wasOutBand = false;
            st.goalBandHandled = true;
            runPlcScan();
            updateGoals();
            updateUI();
          };
        }
      } else if (st.pumpRunning && !safe) {
        elBadge.className = "plc-badge warn";
        elBadge.textContent = "ALERTA PRESSÃO";
        const rem = Math.max(0, 4.5 - st.outBandSec).toFixed(1);
        elAlert.className = "hmi-alert-banner warn";
        elAlert.innerHTML = `<span>⚠️ <strong>PRESSÃO FORA DE FAIXA (${st.freq} Hz):</strong> Corrija para 40–50 Hz! Desarme em <strong>${rem}s</strong>.</span>`;
      } else {
        elAlert.classList.add("hidden");
        elBtnEstop.textContent = "🛑 Emergência";
        elBtnEstop.classList.remove("active-estop");
        elBadge.className = "plc-badge " + (st.pumpRunning ? "run" : "stop");
        elBadge.textContent = st.pumpRunning ? "ENCHENDO TANQUE" : st.level >= 85 ? "TANQUE CHEIO (85%)" : "BOMBA PARADA";
      }
    }

    function setFreq(val) {
      const f = Math.max(20, Math.min(65, Number(val)));
      if (f === st.freq) return;
      st.freq = f;
      const safe = isSafe(st.freq);
      if (st.pumpRunning && !safe) st.wasOutBand = true;
      else if (safe && st.wasOutBand) {
        st.wasOutBand = false;
        st.outBandSec = 0;
        st.goalBandHandled = true;
      }
      runPlcScan();
      updateGoals();
      updateUI();
    }

    document.getElementById("c2-btn-start").onclick = () => {
      if (st.estop || st.faultTrip) return;
      if (st.level >= 85) {
        ctx.setDialogue({
          speaker: "samuel",
          mood: "decepcionado",
          role: "Professor de Automação",
          text: "Tanque em 85% (LSH)! Seu CLP bloqueou o transbordo — abra a Válvula XV1 primeiro."
        });
        return;
      }
      st.autoEnabled = true;
      plc.forceOutput("pump", true);
      runPlcScan();
      if (st.pumpRunning && !isSafe(st.freq)) st.wasOutBand = true;
      updateUI();
    };

    document.getElementById("c2-btn-pause").onclick = () => {
      if (st.pumpRunning || st.autoEnabled) {
        st.autoEnabled = false;
        plc.forceOutput("pump", false);
        runPlcScan();
        if (st.wasOutBand) {
          st.wasOutBand = false;
          st.outBandSec = 0;
          st.goalBandHandled = true;
        }
        updateGoals();
        updateUI();
      }
    };

    document.getElementById("c2-btn-valve").onclick = () => {
      if (st.estop) return;
      const out = runPlcScan();
      if (!st.valveOpen && !out.valve) {
        ctx.setDialogue({
          speaker: "samuel",
          mood: "decepcionado",
          role: "Professor de Automação",
          text: "Intertravamento atuou! Nível abaixo de 25% (LSL) impede abrir XV1 para não entrar ar na linha."
        });
        return;
      }
      st.valveOpen = !st.valveOpen;
      st.goalValveOrEstop = true;
      runPlcScan();
      updateGoals();
      updateUI();
    };

    elBtnEstop.onclick = () => {
      if (!st.estop) {
        st.estop = true;
        st.autoEnabled = false;
        st.valveOpen = false;
        st.outBandSec = 0;
        st.goalValveOrEstop = true;
      } else st.estop = false;
      runPlcScan();
      updateGoals();
      updateUI();
    };

    elFreqSlider.oninput = (e) => setFreq(e.target.value);
    document.getElementById("c2-freq-minus").onclick = () => setFreq(st.freq - 5);
    document.getElementById("c2-freq-plus").onclick = () => setFreq(st.freq + 5);

    if (Lab.Hardware) {
      Lab.Hardware.bindToMission(ctx, {
        setFreq: (hz) => setFreq(hz),
        isEstop: () => st.estop,
        toggleEstop: () => elBtnEstop.onclick(),
        getStatus: () => ({ chapter: 3, running: st.pumpRunning, freq: st.freq, estop: st.estop, fault: st.faultTrip })
      });
      const offHwStatus = Lab.Hardware.on("status", () => runPlcScan());
      ctx.onCleanup(offHwStatus);
    }

    elBtnFinish.onclick = () => {
      ctx.complete(120, "<h3>🏆 Visita 3 Concluída!</h3>");
    };

    let rafId = null;
    let lastTs = performance.now();
    let uiAcc = 0;

    function step(now) {
      const dt = Math.min(0.08, (now - lastTs) / 1000);
      lastTs = now;

      if (st.pumpRunning && !st.estop && !st.faultTrip) {
        st.rotorAngle = (st.rotorAngle + dt * st.freq * 8) % 360;
        st.flowOffset = (st.flowOffset - dt * st.freq * 1.9) % 22;
        elRotor.setAttribute("transform", `translate(107, 206) rotate(${st.rotorAngle.toFixed(1)})`);
        elPipeIn.setAttribute("stroke", "#38bdf8");
        elPipeIn.setAttribute("stroke-dashoffset", st.flowOffset.toFixed(1));

        st.level = Math.min(96, st.level + (st.freq / 45) * 15.0 * dt);

        if (!isSafe(st.freq)) {
          st.outBandSec += dt;
          if (st.outBandSec >= 4.5) {
            st.autoEnabled = false;
            st.faultTrip = true;
            runPlcScan();
            ctx.setDialogue({
              speaker: "samuel",
              mood: "decepcionado",
              role: "Professor de Automação",
              text: "Trip hidráulico por operar fora de 40–50 Hz! Corrija a frequência e rearme a bomba."
            });
            updateUI();
          }
        } else st.outBandSec = Math.max(0, st.outBandSec - dt * 2);
      } else {
        elPipeIn.setAttribute("stroke", "#0f172a");
      }

      const wasOpen = st.valveOpen;
      if (st.valveOpen && !st.estop) {
        st.level = Math.max(0, st.level - 12.0 * dt);
        elPipeOut.setAttribute("stroke", "#38bdf8");
        elPipeOut.setAttribute("stroke-dashoffset", ((-now / 20) % 22).toFixed(1));
      } else {
        elPipeOut.setAttribute("stroke", "#0f172a");
      }

      const wasPumping = st.pumpRunning;
      runPlcScan();
      if (wasPumping && !st.pumpRunning && st.level >= 85) {
        st.level = 85.2;
        if (isSafe(st.freq)) st.goalFilledHigh = true;
        updateGoals();
        updateUI();
      }
      if (wasOpen && !st.valveOpen) {
        updateUI();
      }

      const h = Math.max(3, (st.level / 100) * 188);
      elWater.setAttribute("y", (248 - h).toFixed(1));
      elWater.setAttribute("height", h.toFixed(1));
      elSvgLvl.textContent = `${Math.round(st.level)}%`;

      uiAcc += dt;
      if (uiAcc >= 0.22) {
        uiAcc = 0;
        updateGoals();
        updateUI();
      }

      rafId = requestAnimationFrame(step);
    }

    runPlcScan();
    updateGoals();
    updateUI();
    rafId = requestAnimationFrame(step);

    ctx.onCleanup(() => {
      if (rafId) cancelAnimationFrame(rafId);
    });
  }

  /* =========================================================================
     REGISTRO DO CAPÍTULO 3 — EMPRESA 3: HIDRAQUÍMICA (PROCESSO COMPLETO)
     ========================================================================= */
  Lab.Scenarios.register({
    id: "tank",
    chapter: 3,
    company: "HidraQuímica Industrial",
    title: "Bombeamento e Tanque TQ-02",
    subtitle: "Fundamento 3: Processo Completo (Selo + Intertravamento + Comparador)",
    summary: "Empresa 3 — HidraQuímica Industrial. Una todos os conceitos para automatizar o Tanque TQ-02 sem transbordo.",
    tags: ["3D Tanque TQ-02", "Histerese LSL/LSH", "Comparador Hz", "TIA Portal"],
    scene: "assets/scenes/cap2-tanque.jpg",
    character: "assets/characters/samuel-apresentando.png",
    speech: "Chegamos à HidraQuímica! Vamos combinar Selo, Intertravamento e Comparador de frequência no tanque TQ-02!",
    lead: "Alinhe a sucção no tanque 3D, programe as 3 Networks no TIA Portal e opere a planta.",
    briefing: {
      speaker: "samuel",
      role: "Professor de Automação",
      text: "Vamos integrar todo o conhecimento no Tanque TQ-02!"
    },
    missions: [
      { id: "m1", title: "3D & Skid NR-12", subtitle: "Tanque 3D, sucção V_SUC e relé", mount: mountMission1 },
      { id: "m2", title: "IDE CLP (Processo)", subtitle: "Histerese, XV1 e faixa 40–50 Hz", mount: mountMission2 },
      { id: "m3", title: "Operação na Fábrica", subtitle: "Tanque TQ-02 ao vivo", mount: mountMission3 }
    ]
  });
})(window);
