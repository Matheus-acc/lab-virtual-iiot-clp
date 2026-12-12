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
        "1ª parada: LogiTech Minas! Siga os 4 passos NR-12 no card à direita (ou clique direto nas peças 3D) para destravar B0, fechar a grade S_NR12, ligar Q1 e rearmar o relé!",
      fieldDevice: {
        type: "guard",
        tag: "S_NR12 PROTEÇÃO",
        shortTag: "S_NR12",
        name: "Proteção Acrílica da Esteira",
        actionLabel: "⬇ Fechar Proteção Acrílica",
        okLabel: "Fechada e Travada (CH2 OK)",
        dropSpeech: "Proteção acrílica aberta! O sensor S_NR12 cortou I0.0 imediatamente para proteger o operador."
      },
      q1Name: "Seccionadora + Fonte 24V",
      q1BlockTitle: "Risco na Energização da Esteira (Q1)",
      q1BlockFieldDetail: "A <strong>Proteção Acrílica da Esteira (S_NR12)</strong> está levantada! Feche a tampa de segurança antes de ligar Q1.",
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
        "Fundamento nº 1: Lógica de Selo! Clique no ponto 1 do CLP 3D para configurar as tags, depois no ponto 2 para montar a Network 1 (Selo do Motor) e a Network 2 (Pistão Y1)!",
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
          <div class="hmi-header" style="margin-bottom:0;padding-bottom:10px">
            <div class="hmi-title-group">
              <strong>LogiTech Minas — Fábrica 3D (Esteira &amp; Lógica de Selo)</strong>
              <small>TAGS OB1: MOTOR=${motorAddr} • S1=${sensorAddr} • PISTÃO Y1=${pusherAddr}</small>
            </div>
            <span id="c1-plc-badge" class="plc-badge stop">PARADA</span>
          </div>

          <div id="c1-alert-box" class="hmi-alert-banner warn hidden" style="margin-bottom:0"></div>

          <div id="c1-3d-host"></div>

          <div class="hmi-controls" id="c1-controls-tour" style="margin-bottom:0">
            <button id="c1-btn-start" class="hmi-btn start">▶ Iniciar</button>
            <button id="c1-btn-pause" class="hmi-btn pause">⏸ Pausar</button>
            <button id="c1-btn-invert" class="hmi-btn invert">⇄ Inverter</button>
            <button id="c1-btn-estop" class="hmi-btn estop">🛑 Emergência</button>
          </div>

          <div id="c1-tag-strip" class="plc-io-strip"></div>
        </div>

        <div class="hmi-sidebar">
          <div class="freq-control">
            <div class="freq-top">
              <span>Velocidade do Inversor (Hz / RPM)</span>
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
            <div id="c1-live-summary" class="live-summary-line">0 RPM • 41.5 °C • Peças: 0 / 4</div>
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
    const elFreqReadout = document.getElementById("c1-freq-readout");
    const elFreqSlider = document.getElementById("c1-freq-slider");
    const elLiveSummary = document.getElementById("c1-live-summary");
    const elBtnEstop = document.getElementById("c1-btn-estop");
    const elBtnFinish = document.getElementById("c1-btn-finish");
    const tagStrip = plc.mountTagStrip(document.getElementById("c1-tag-strip"));

    let plant3d = null;
    if (Lab.Models3D && Lab.Models3D.mountPlant3D) {
      plant3d = Lab.Models3D.mountPlant3D(document.getElementById("c1-3d-host"), "conveyor", {
        mode: "factory",
        fill: true,
        insetRight: 400
      });
    }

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

    let lastM3CoachKey = "";
    function syncM3LiveCoach() {
      const btnStart = document.getElementById("c1-btn-start");
      const btnInvert = document.getElementById("c1-btn-invert");
      const btnFreqPlus = document.getElementById("c1-freq-plus");
      const btnFreqMinus = document.getElementById("c1-freq-minus");
      const btnResetTrip = document.getElementById("c1-btn-reset-trip");
      [btnStart, btnInvert, btnFreqPlus, btnFreqMinus, btnResetTrip, elBtnEstop].forEach((b) => {
        if (b) b.classList.remove("btn-pulse-guide");
      });

      const safe = isSafeFreq(st.freq);
      let stepKey = "";
      let mood = "apresentando";
      let text = "";
      let pulseEl = null;

      if (st.estop) {
        stepKey = "estop";
        mood = "decepcionado";
        text = "Emergência acionada! Clique em <strong>↻ Rearmar</strong> para liberar a esteira novamente.";
        pulseEl = elBtnEstop;
      } else if (st.faultTrip) {
        if (!safe) {
          stepKey = "trip_fix_hz";
          mood = "decepcionado";
          text = `O inversor desarmou (F007)! Primeiro traga a frequência de volta para <strong>40–50 Hz</strong>.`;
          pulseEl = st.freq > 50 ? btnFreqMinus : btnFreqPlus;
        } else {
          stepKey = "trip_rearm";
          mood = "apresentando";
          text = `Frequência segura! Agora clique em <strong>Rearmar Inversor</strong> no alerta lá em cima!`;
          pulseEl = btnResetTrip;
        }
      } else if (st.goalSorted && st.goalBandHandled && st.goalSafetyOrRev) {
        stepKey = "all_done";
        mood = "vibrando";
        text = "Mandou muito bem! Todas as 3 metas concluídas — clique no botão pulsante para finalizar o Capítulo 1!";
      } else if (!st.goalSorted && !st.running) {
        stepKey = "need_start";
        mood = "apresentando";
        text = "1º passo na fábrica: clique em <strong>▶ Iniciar</strong> para ligar a esteira!";
        pulseEl = btnStart;
      } else if (!st.goalSorted && st.running && safe) {
        stepKey = "sorting";
        mood = "vibrando";
        text = "Olha que legal, a esteira ligou e já está separando as peças! Acompanhe até completar <strong>4/4 peças</strong>.";
      } else if (!st.goalBandHandled && !safe && st.running) {
        stepKey = "out_band";
        mood = "decepcionado";
        text = "Inversor em alerta fora de 40–50 Hz! Corrija a frequência de volta para a zona verde (ou aguarde desarmar para rearmar).";
        pulseEl = st.freq > 50 ? btnFreqMinus : btnFreqPlus;
      } else if (st.goalSorted && !st.goalBandHandled) {
        stepKey = "need_band_test";
        mood = "vibrando";
        text = "Lote de 4 peças concluído! Agora clique em <strong>+5 Hz</strong> (acima de 50 Hz) para testar a proteção de sobrecarga!";
        pulseEl = st.running ? btnFreqPlus : btnStart;
      } else if (!st.goalSafetyOrRev) {
        stepKey = "need_invert";
        mood = "vibrando";
        text = "Proteção validada! Agora teste a última manobra clicando em <strong>⇄ Inverter</strong> (ou 🛑 Emergência)!";
        pulseEl = btnInvert;
      }

      if (pulseEl) pulseEl.classList.add("btn-pulse-guide");
      if (!stepKey || stepKey === lastM3CoachKey) return;
      lastM3CoachKey = stepKey;
      ctx.setDialogue({
        speaker: "samuel",
        mood,
        role: "Professor de Automação",
        text,
        autoHideMs: 0
      });
    }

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
        syncM3LiveCoach();
      }
    }

    function updateControlsUI() {
      const safe = isSafeFreq(st.freq);
      const rpm = st.running ? st.freq * 30 : 0;
      elFreqReadout.textContent = `${st.freq} Hz • ${st.freq * 30} RPM`;
      elFreqReadout.classList.toggle("danger", !safe);
      elFreqSlider.value = String(st.freq);

      const dirTxt = st.dir === 1 ? "AVANÇO →" : "← REVERSO";
      elLiveSummary.textContent = `${rpm} RPM (${dirTxt}) • ${st.temp.toFixed(1)} °C • Aço: ${st.metalSorted} | Pol: ${st.plasticSorted} (${st.metalSorted + st.plasticSorted}/4)`;

      if (plant3d) {
        plant3d.setFactoryState({
          running: st.running,
          dir: st.dir,
          freq: st.freq,
          estop: st.estop,
          faultTrip: st.faultTrip,
          sensorActive: st.sensorActive,
          pusherExt: st.pusherExt,
          parts: st.parts,
          safe
        });
      }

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
      syncM3LiveCoach();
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

    function step(now) {
      const dt = Math.min(0.08, (now - lastTs) / 1000);
      lastTs = now;

      if (st.running && !st.estop && !st.faultTrip) {
        const speedPx = st.freq * 2.35 * st.dir;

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
        st.sensorActive = metalUnderSensor;
        runPlcScan();
        const targetExt = activeDivert ? 32 : 0;
        st.pusherExt += (targetExt - st.pusherExt) * Math.min(1, dt * 16);
      } else {
        st.sensorActive = false;
        runPlcScan();
        st.temp += (41.5 - st.temp) * dt * 0.4;
        st.pusherExt += (0 - st.pusherExt) * Math.min(1, dt * 10);
      }

      const isActive = st.running || st.pusherExt > 0.2 || st.parts.length > 0;
      if (plant3d && isActive) {
        plant3d.setFactoryState({
          running: st.running,
          dir: st.dir,
          freq: st.freq,
          estop: st.estop,
          faultTrip: st.faultTrip,
          sensorActive: st.sensorActive,
          pusherExt: st.pusherExt,
          parts: st.parts,
          safe: isSafeFreq(st.freq)
        });
      }

      if (isActive) {
        uiTick += dt;
        if (uiTick >= 0.22) {
          uiTick = 0;
          updateGoalsUI();
          updateControlsUI();
        }
      }

      rafId = requestAnimationFrame(step);
    }

    runPlcScan();
    updateGoalsUI();
    updateControlsUI();
    rafId = requestAnimationFrame(step);

    ctx.onCleanup(() => {
      if (rafId) cancelAnimationFrame(rafId);
      if (plant3d && plant3d.dispose) plant3d.dispose();
    });

    if (ctx.registerTour) {
      ctx.registerTour("m3_factory", [
        {
          target: "#c1-controls-tour",
          speaker: "samuel",
          mood: "apresentando",
          text: "Hora do teste real, {nome}! Controle a máquina por aqui — tudo responde ao seu Ladder."
        },
        {
          target: "#c1-goals-tour",
          speaker: "samuel",
          mood: "vibrando",
          text: "Complete os 3 objetivos aqui na direita para encerrar esta visita!"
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
    scene: "assets/scenes/cap1-esteira.webp",
    character: "assets/characters/samuel-apresentando.webp",
    speech: "Bem-vindo à LogiTech Minas! Aqui vamos treinar o primeiro pilar do CLP: Lógica de Selo com segurança NR-12.",
    lead: "Ambientação 3D da esteira, programação da Lógica de Selo no TIA Portal e teste em campo.",
    briefing: {
      speaker: "samuel",
      role: "Professor de Automação",
      text: "Vamos colocar a esteira da LogiTech Minas em operação segura!"
    },
    missions: [
      {
        id: "m1",
        title: "3D & Segurança NR-12",
        subtitle: "Esteira 3D, cogumelo, proteção e relé",
        story: {
          speaker: "samuel",
          kicker: "LOGITECH MINAS • MISSÃO 1",
          title: "Por que ligar a segurança primeiro?",
          text: "A esteira de triagem da LogiTech Minas foi parada após uma manutenção. Antes de programar ou ligar qualquer motor, a norma NR-12 exige validar a segurança física: destravar a emergência, fechar a proteção acrílica, energizar o painel em 24V e armar o relé de segurança."
        },
        mount: mountMission1
      },
      {
        id: "m2",
        title: "IDE CLP (Selo)",
        subtitle: "Tags manuais e Ladder no TIA Portal",
        story: {
          speaker: "matheus",
          kicker: "LOGITECH MINAS • MISSÃO 2",
          pages: [
            {
              title: "Agora vamos ligar o cérebro da esteira!",
              text: "Mandou bem! Na etapa anterior tiramos as travas de segurança e ligamos a energia do painel. Agora vamos configurar o <strong>CLP</strong> (o computador industrial) e conectar os botões e sensores dele à esteira da fábrica."
            },
            {
              title: "O que vamos programar no CLP?",
              text: "Na <strong>Network 1</strong>, criamos a <strong>Lógica de Selo</strong> para a esteira continuar girando depois que você solta o botão Ligar. Na <strong>Network 2</strong>, quando o sensor detectar uma peça de metal indesejada, o pistão vai empurrá-la para fora da linha!"
            }
          ]
        },
        mount: mountMission2
      },
      { id: "m3", title: "Operação na Fábrica", subtitle: "Esteira ao vivo e metas de campo", mount: mountMission3 }
    ]
  });
})(window);
