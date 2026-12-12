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
        "3ª e última parada: HidraQuímica Industrial! Siga os 4 passos no card à direita (ou clique no tanque 3D) para destravar B0, abrir a sucção V_SUC, ligar Q1 e rearmar o relé!",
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
        "<h3>Skid HidraQuímica Conectado!</h3><p>Linha escorvada e <code>I0.0 = 1</code> no CLP. Vamos ao CLP 3D juntar <strong>Selo + Intertravamento + Comparador</strong> no processo completo!</p>"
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
        "Desafio final de programação! Clique no ponto 1 do CLP 3D para definir as tags (incluindo a Memória %M do alarme) e no ponto 2 monte a histerese LSL/LSH, a válvula XV1 e o comparador 40–50 Hz!",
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
        "Tanque TQ-02 na tela! 1º ligue a bomba entre 40–50 Hz para encher até 85%, 2º clique em Esvaziar (XV1) para escoar o líquido e 3º teste o alerta fora da faixa!",
      autoHideMs: 9000
    });

    slot.innerHTML = `
      <div class="hmi-layout">
        <div class="hmi-tablet">
          <div class="hmi-header" style="margin-bottom:0;padding-bottom:10px">
            <div class="hmi-title-group">
              <strong>HidraQuímica — Fábrica 3D (Tanque TQ-02 &amp; Processo Completo)</strong>
              <small>TAGS OB1: BOMBA P1=${pumpAddr} • XV1=${valveAddr} • LSL=${lslAddr} • LSH=${lshAddr} • ALARME=${alarmAddr}</small>
            </div>
            <span id="c2-plc-badge" class="plc-badge stop">BOMBA PARADA</span>
          </div>

          <div id="c2-alert-box" class="hmi-alert-banner warn hidden" style="margin-bottom:0"></div>

          <div id="c2-3d-host"></div>

          <div class="hmi-controls" id="c2-controls-tour" style="margin-bottom:0">
            <button id="c2-btn-start" class="hmi-btn start">▶ Ligar Bomba</button>
            <button id="c2-btn-pause" class="hmi-btn pause">⏸ Pausar</button>
            <button id="c2-btn-valve" class="hmi-btn invert">🚰 Esvaziar (XV1)</button>
            <button id="c2-btn-estop" class="hmi-btn estop">🛑 Emergência</button>
          </div>

          <div id="c2-tag-strip" class="plc-io-strip"></div>
        </div>

        <div class="hmi-sidebar">
          <div class="freq-control">
            <div class="freq-top">
              <span>Rotação da Motobomba P1 (Hz / Pressão)</span>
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
            <div id="c2-live-summary" class="live-summary-line">180 L (18%) • 0.0 bar • LSL=0 • LSH=0</div>
          </div>

          <div class="mission-goal-box" id="c2-goals-tour">
            <div>
              <div class="goal-header-row">
                <strong>Missões de Operação</strong>
                <span id="c2-goal-count" class="goal-counter-pill">0 / 3</span>
              </div>
              <div class="quest-list" style="margin-top:14px">
                <div id="c2-goal-1" class="quest-item">
                  <span class="quest-check">✓</span>
                  <div class="quest-copy">
                    <span class="quest-title">1. Encher o tanque até 85%</span>
                    <span class="quest-sub">Ligue a bomba (40–50 Hz) até o corte automático</span>
                  </div>
                </div>

                <div id="c2-goal-3" class="quest-item">
                  <span class="quest-check">✓</span>
                  <div class="quest-copy">
                    <span class="quest-title">2. Esvaziar pela Válvula XV1</span>
                    <span class="quest-sub">Acima de 25%, clique em Esvaziar (XV1) para escoar</span>
                  </div>
                </div>

                <div id="c2-goal-2" class="quest-item">
                  <span class="quest-check">✓</span>
                  <div class="quest-copy">
                    <span class="quest-title">3. Testar alerta fora de faixa</span>
                    <span class="quest-sub">Leve abaixo de 40 ou acima de 50 Hz e corrija</span>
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
    const elFreqRead = document.getElementById("c2-freq-readout");
    const elFreqSlider = document.getElementById("c2-freq-slider");
    const elLiveSummary = document.getElementById("c2-live-summary");
    const elBtnEstop = document.getElementById("c2-btn-estop");
    const elBtnValve = document.getElementById("c2-btn-valve");
    const elBtnFinish = document.getElementById("c2-btn-finish");
    const tagStrip = plc.mountTagStrip(document.getElementById("c2-tag-strip"));

    let plant3d = null;
    if (Lab.Models3D && Lab.Models3D.mountPlant3D) {
      plant3d = Lab.Models3D.mountPlant3D(document.getElementById("c2-3d-host"), "tank", {
        mode: "factory",
        fill: true,
        insetRight: 400
      });
    }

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

      elLiveSummary.textContent = `${Math.round(st.level * 10)} L (${Math.round(st.level)}%) • ${barEst} bar • LSL=${lsl} • LSH=${lsh} • XV1=${st.valveOpen ? "ABERTA" : "FECHADA"}`;
      if (elBtnValve) elBtnValve.textContent = st.valveOpen ? "🚰 Fechar XV1" : "🚰 Esvaziar (XV1)";

      if (plant3d) {
        plant3d.setFactoryState({
          pumpRunning: st.pumpRunning,
          valveOpen: st.valveOpen,
          level: st.level,
          freq: st.freq,
          estop: st.estop,
          faultTrip: st.faultTrip,
          safe
        });
      }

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
      if (!safe) {
        st.wasOutBand = true;
      } else if (safe && st.wasOutBand) {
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
      }

      const wasOpen = st.valveOpen;
      if (st.valveOpen && !st.estop) {
        st.level = Math.max(0, st.level - 12.0 * dt);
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

      const isActive = st.pumpRunning || st.valveOpen;
      if (plant3d && isActive) {
        plant3d.setFactoryState({
          pumpRunning: st.pumpRunning,
          valveOpen: st.valveOpen,
          level: st.level,
          freq: st.freq,
          estop: st.estop,
          faultTrip: st.faultTrip,
          safe: isSafe(st.freq)
        });
      }

      if (isActive) {
        uiAcc += dt;
        if (uiAcc >= 0.22) {
          uiAcc = 0;
          updateGoals();
          updateUI();
        }
      }

      rafId = requestAnimationFrame(step);
    }

    runPlcScan();
    updateGoals();
    updateUI();
    rafId = requestAnimationFrame(step);

    ctx.onCleanup(() => {
      if (rafId) cancelAnimationFrame(rafId);
      if (plant3d && plant3d.dispose) plant3d.dispose();
    });

    if (ctx.registerTour) {
      ctx.registerTour("m3_factory_tank_v5", [
        {
          target: "#c2-controls-tour",
          speaker: "samuel",
          mood: "apresentando",
          text: "Hora do teste real, {nome}! Ligue a bomba, abra a válvula e ajuste a frequência: tudo responde ao seu Ladder."
        },
        {
          target: "#c2-goals-tour",
          speaker: "samuel",
          mood: "vibrando",
          text: "Complete os 3 objetivos aqui na direita para encerrar a jornada e liberar seu diploma!"
        }
      ]);
    }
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
    scene: "assets/scenes/cap2-tanque.webp",
    character: "assets/characters/samuel-apresentando.webp",
    speech: "Chegamos à HidraQuímica! Vamos combinar Selo, Intertravamento e Comparador de frequência no tanque TQ-02!",
    lead: "Alinhe a sucção no tanque 3D, programe as 3 Networks no TIA Portal e opere a planta.",
    briefing: {
      speaker: "samuel",
      role: "Professor de Automação",
      text: "Vamos integrar todo o conhecimento no Tanque TQ-02!"
    },
    missions: [
      {
        id: "m1",
        title: "3D & Skid NR-12",
        subtitle: "Tanque 3D, sucção V_SUC e relé",
        story: {
          speaker: "samuel",
          kicker: "HIDRAQUÍMICA INDUSTRIAL • MISSÃO 1",
          title: "Protegendo a bomba antes de ligar",
          text: "O tanque químico TQ-02 está com a válvula de sucção fechada. Se ligarmos a motobomba a seco, ela cavita e queima! Primeiro vamos destravar a emergência, abrir o volante da sucção para encher a tubulação, ligar o disjuntor e armar o relé NR-12."
        },
        mount: mountMission1
      },
      {
        id: "m2",
        title: "IDE CLP (Processo)",
        subtitle: "Histerese, XV1 e faixa 40–50 Hz",
        story: {
          speaker: "matheus",
          kicker: "HIDRAQUÍMICA INDUSTRIAL • MISSÃO 2",
          pages: [
            {
              title: "Linha pronta — vamos automatizar o tanque!",
              text: "Perfeito! A válvula de sucção já está aberta e o painel energizado. Agora vamos conectar o <strong>CLP</strong> aos sensores de nível, à motobomba e à válvula de saída para que o tanque encha e esvazie sozinho sem riscos."
            },
            {
              title: "Automação completa do Tanque TQ-02",
              text: "Na <strong>Network 1</strong>, a bomba enche o tanque e corta sozinha em 85% para não transbordar. Na <strong>Network 2</strong>, a válvula de esvaziamento XV1 só abre se houver líquido. Na <strong>Network 3</strong>, vigiamos a faixa segura (40–50 Hz) com alarme!"
            }
          ]
        },
        mount: mountMission2
      },
      { id: "m3", title: "Operação na Fábrica", subtitle: "Tanque TQ-02 ao vivo", mount: mountMission3 }
    ]
  });
})(window);
