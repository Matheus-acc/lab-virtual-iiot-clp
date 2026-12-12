(function (global) {
  const Lab = global.LabIIoT;

  /* =========================================================================
     CAPÍTULO 2 (EMPRESA 2: METALFORÇA MOTORES) • MISSÃO 1 — 3D MOTOR + CCM
     ========================================================================= */
  function mountMission1(slot, ctx) {
    Lab.Engines.mountInteractivePanelNR12(slot, ctx, {
      modelType: "motor",
      title: "Missão 1 — Ambientação 3D & CCM Trifásico (MetalForça Motores)",
      panelCode: "CCM-03 • MOTOR 380Vca",
      topicPrefix: "senai/linha2",
      introSpeech:
        "2ª parada: MetalForça Motores! O curto anterior desarmou o Relé Térmico FT1. Siga os 4 passos no card à direita (ou clique nas peças 3D) para liberar o CCM 380V!",
      fieldDevice: {
        type: "thermal",
        tag: "FT1 TÉRMICO",
        shortTag: "FT1_95_96",
        name: "Relé Térmico FT1",
        actionLabel: "Desarmado • Rearmar FT1",
        okLabel: "95-96 Fechado (CH2 OK)",
        dropSpeech: "Disparo térmico simulado em FT1! O contato 95-96 abriu e cortou I0.0 para proteger o motor 380V."
      },
      q1Name: "Seccionadora 380V + 24V",
      q1BlockTitle: "Energização 380Vca Bloqueada (Q1)",
      q1BlockFieldDetail: "O <strong>Relé Térmico (FT1)</strong> ainda está em TRIP! Rearme FT1 no modelo 3D ou no card antes de ligar Q1.",
      q1BlockB0Detail: "O <strong>Cogumelo (B0)</strong> do CCM ainda está travado! Destrave B0 antes de manobrar Q1.",
      completeModalHtml:
        "<h3>CCM MetalForça Liberado!</h3><p>Proteção térmica <code>FT1</code> íntegra e <code>I0.0 = 1</code> na CPU. Agora vamos configurar o CLP 3D com <strong>Intertravamento Cruzado K1 ⊗ K2</strong>!</p>"
    });
  }

  /* =========================================================================
     CAPÍTULO 2 • MISSÃO 2 — IDE TIA PORTAL (FOCO: INTERTRAVAMENTO CRUZADO)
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
      plcCode: "CLP METALFORÇA • OB1",
      topicPrefix: "senai/linha2",
      introSpeech:
        "Fundamento nº 2: Intertravamento Cruzado! Clique no ponto 1 do CLP 3D para vincular as tags de K1 e K2, e no ponto 2 garanta o contato NF do contator oposto para evitar curto!",
      tags: [
        { key: "nr12", kind: "I", name: "NR12_Termico_OK", hardwareNote: "Relé K_NR12 + contato 95-96 FT1", defaultSimOn: true },
        { key: "fwd", kind: "I", name: "Botao_Horario", hardwareNote: "Botoeira sentido Horário (K1)" },
        { key: "rev", kind: "I", name: "Botao_Reverso", hardwareNote: "Botoeira sentido Anti-horário (K2)" },
        { key: "stop", kind: "I", name: "Botao_Parar", hardwareNote: "Botoeira de parada geral" },
        { key: "k1", kind: "Q", name: "Contator_K1_Hor", hardwareNote: "Bobina do contator K1 (L1-L2-L3)" },
        { key: "k2", kind: "Q", name: "Contator_K2_Rev", hardwareNote: "Bobina do contator K2 (inversão L1-L3)" }
      ],
      networks: [
        {
          id: 1,
          title: "Intertravamento Contator Horário K1",
          hint: "Ramo paralelo: Botao_Horario (NA) + Contator_K1_Hor (NA). Série: Contator_K2_Rev (NF) + NR12_Termico_OK (NA) + Botao_Parar (NF) → Contator_K1_Hor.",
          supportsBranch: true,
          validate: (net) => {
            if (!net.coil || net.coil.tagKey !== "k1") return { ok: false, msg: "A bobina desta Network deve ser 'Contator_K1_Hor'." };
            if (!hasBranchPair(net, "fwd", "NA", "k1", "NA")) return { ok: false, msg: "Monte o selo de K1 com Botao_Horario (NA) e Contator_K1_Hor (NA) em paralelo!" };
            if (!hasSeries(net, "k2", "NF")) return { ok: false, msg: "PERIGO DE CURTO L1-L3! Falta o intertravamento com Contator_K2_Rev em contato NF ─┤/├─ em série!" };
            if (!hasSeries(net, "nr12", "NA") || !hasSeries(net, "stop", "NF")) return { ok: false, msg: "Inclua NR12_Termico_OK (NA) e Botao_Parar (NF) em série!" };
            return { ok: true, msg: "K1 blindado com selo e intertravamento cruzado contra K2!" };
          }
        },
        {
          id: 2,
          title: "Intertravamento Contator Reverso K2",
          hint: "Ramo paralelo: Botao_Reverso (NA) + Contator_K2_Rev (NA). Série: Contator_K1_Hor (NF) + NR12_Termico_OK (NA) + Botao_Parar (NF) → Contator_K2_Rev.",
          supportsBranch: true,
          validate: (net) => {
            if (!net.coil || net.coil.tagKey !== "k2") return { ok: false, msg: "A bobina da Network 2 deve ser 'Contator_K2_Rev'." };
            if (!hasBranchPair(net, "rev", "NA", "k2", "NA")) return { ok: false, msg: "Monte o selo de K2 com Botao_Reverso (NA) e Contator_K2_Rev (NA) em paralelo!" };
            if (!hasSeries(net, "k1", "NF")) return { ok: false, msg: "CURTO FASE-FASE! Coloque Contator_K1_Hor em contato NF ─┤/├─ para bloquear K2 quando K1 estiver ativo!" };
            if (!hasSeries(net, "nr12", "NA") || !hasSeries(net, "stop", "NF")) return { ok: false, msg: "Inclua NR12_Termico_OK (NA) e Botao_Parar (NF) em série!" };
            return { ok: true, msg: "Exclusão mútua K1 ⊗ K2 100% garantida!" };
          }
        }
      ],
      completeModalHtml:
        "<h3>Intertravamento K1 ⊗ K2 no CLP!</h3><p>Zero risco de curto entre fases! Vamos testar a partida e reversão do Motor Trifásico na fábrica.</p>"
    });
  }

  /* =========================================================================
     CAPÍTULO 2 • MISSÃO 3 — OPERAÇÃO NA FÁBRICA (MOTOR TRIFÁSICO M3)
     ========================================================================= */
  function mountMission3(slot, ctx) {
    ctx.clearLogs();
    const DEFAULT_OB1 = {
      ip: "192.168.0.1",
      tags: [
        { key: "nr12", kind: "I", name: "NR12_Termico_OK", addr: "%I0.0" },
        { key: "fwd", kind: "I", name: "Botao_Horario", addr: "%I0.1" },
        { key: "rev", kind: "I", name: "Botao_Reverso", addr: "%I0.2" },
        { key: "stop", kind: "I", name: "Botao_Parar", addr: "%I0.3" },
        { key: "k1", kind: "Q", name: "Contator_K1_Hor", addr: "%Q0.0" },
        { key: "k2", kind: "Q", name: "Contator_K2_Rev", addr: "%Q0.1" }
      ],
      networks: [
        {
          id: 1,
          branch: [{ op: "NA", tagKey: "fwd" }, { op: "NA", tagKey: "k1" }],
          series: [
            { kind: "contact", op: "NF", tagKey: "k2" },
            { kind: "contact", op: "NA", tagKey: "nr12" },
            { kind: "contact", op: "NF", tagKey: "stop" }
          ],
          coil: { tagKey: "k1" }
        },
        {
          id: 2,
          branch: [{ op: "NA", tagKey: "rev" }, { op: "NA", tagKey: "k2" }],
          series: [
            { kind: "contact", op: "NF", tagKey: "k1" },
            { kind: "contact", op: "NA", tagKey: "nr12" },
            { kind: "contact", op: "NF", tagKey: "stop" }
          ],
          coil: { tagKey: "k2" }
        }
      ]
    };

    const plc = Lab.PlcRuntime.createPlantLink(ctx.scenarioId, DEFAULT_OB1);
    const k1Addr = plc.addrOf("k1", "%Q0.0");
    const k2Addr = plc.addrOf("k2", "%Q0.1");

    const st = {
      activeContactor: "NONE",
      reversingTo: null,
      rampTimer: 0,
      estop: false,
      faultTrip: false,
      freq: 45,
      actualRpm: 0,
      currentAmp: 0,
      rotorAngle: 0,
      outBandSec: 0,
      wasOutBand: false,
      stableSec: 0,
      goalNominalRun: false,
      goalSafeReversal: false,
      goalBandOrEstop: false
    };

    ctx.setDialogue({
      speaker: "samuel",
      mood: "apresentando",
      role: "Professor de Automação",
      text:
        "Motor M3 na fábrica! Parta em 40–50 Hz, clique em Inverter para ver o intertravamento K1 ↔ K2 fazer a rampa segura por zero e valide a proteção térmica ou emergência!",
      autoHideMs: 9000
    });

    slot.innerHTML = `
      <div class="hmi-layout">
        <div class="hmi-tablet">
          <div class="hmi-header" style="margin-bottom:0;padding-bottom:10px">
            <div class="hmi-title-group">
              <strong>MetalForça Motores — Fábrica 3D (Motor Trifásico &amp; CCM K1 ⊗ K2)</strong>
              <small>TAGS OB1: K1=${k1Addr} • K2=${k2Addr}</small>
            </div>
            <span id="c3-plc-badge" class="plc-badge stop">MOTOR PARADO</span>
          </div>

          <div id="c3-alert-box" class="hmi-alert-banner warn hidden" style="margin-bottom:0"></div>

          <div id="c3-3d-host"></div>

          <div class="hmi-controls" id="c3-controls-tour" style="margin-bottom:0">
            <button id="c3-btn-start" class="hmi-btn start">▶ Iniciar (K1)</button>
            <button id="c3-btn-pause" class="hmi-btn pause">⏸ Parar Motor</button>
            <button id="c3-btn-invert" class="hmi-btn invert">⇄ Inverter (K1↔K2)</button>
            <button id="c3-btn-estop" class="hmi-btn estop">🛑 Emergência</button>
          </div>

          <div id="c3-tag-strip" class="plc-io-strip"></div>
        </div>

        <div class="hmi-sidebar">
          <div class="freq-control">
            <div class="freq-top">
              <span>Frequência / Rotação Síncrona (Motor 4 Polos)</span>
              <span id="c3-freq-readout" class="freq-value">45 Hz • 1350 RPM</span>
            </div>
            <div class="freq-slider-row">
              <button id="c3-freq-minus" class="btn-secondary btn-sm">-5 Hz</button>
              <input id="c3-freq-slider" type="range" min="20" max="65" step="1" value="45" />
              <button id="c3-freq-plus" class="btn-secondary btn-sm">+5 Hz</button>
            </div>
            <div class="freq-scale-bar"></div>
            <div class="safe-band-hint">
              <span>&lt;40 Hz: Subventilação</span>
              <b>Zona Segura: 40 a 50 Hz</b>
              <span>&gt;50 Hz: Sobrecarga FT1</span>
            </div>
            <div id="c3-live-summary" class="live-summary-line">K1=0 • K2=0 • 0.0 A • 0 RPM</div>
          </div>

          <div class="mission-goal-box" id="c3-goals-tour">
            <div>
              <div class="goal-header-row">
                <strong>Missões de Operação</strong>
                <span id="c3-goal-count" class="goal-counter-pill">0 / 3</span>
              </div>
              <div class="quest-list" style="margin-top:14px">
                <div id="c3-goal-1" class="quest-item">
                  <span class="quest-check">✓</span>
                  <div class="quest-copy">
                    <span class="quest-title">Estabilizar rotação nominal</span>
                    <span class="quest-sub">Opere o motor M3 entre 40 e 50 Hz</span>
                  </div>
                </div>

                <div id="c3-goal-2" class="quest-item">
                  <span class="quest-check">✓</span>
                  <div class="quest-copy">
                    <span class="quest-title">Executar Reversão Segura K1 ↔ K2</span>
                    <span class="quest-sub">Inverta o sentido com rampa por zero</span>
                  </div>
                </div>

                <div id="c3-goal-3" class="quest-item">
                  <span class="quest-check">✓</span>
                  <div class="quest-copy">
                    <span class="quest-title">Testar proteção térmica ou Emergência</span>
                    <span class="quest-sub">Simule fora de faixa e corrija (ou E-Stop)</span>
                  </div>
                </div>
              </div>
            </div>

            <button id="c3-btn-finish" class="btn-cta" style="width:100%;justify-content:center;padding:15px" disabled>
              🏆 Concluir Visita 2 (+120 XP) →
            </button>
          </div>
        </div>
      </div>
    `;

    const elBadge = document.getElementById("c3-plc-badge");
    const elAlert = document.getElementById("c3-alert-box");
    const elFreqRead = document.getElementById("c3-freq-readout");
    const elFreqSlider = document.getElementById("c3-freq-slider");
    const elLiveSummary = document.getElementById("c3-live-summary");
    const elBtnEstop = document.getElementById("c3-btn-estop");
    const elBtnFinish = document.getElementById("c3-btn-finish");
    const tagStrip = plc.mountTagStrip(document.getElementById("c3-tag-strip"));

    let plant3d = null;
    if (Lab.Models3D && Lab.Models3D.mountPlant3D) {
      plant3d = Lab.Models3D.mountPlant3D(document.getElementById("c3-3d-host"), "motor", {
        mode: "factory",
        fill: true,
        insetRight: 400
      });
    }

    function runPlcScan(pulseFwd = false, pulseRev = false, pulseStop = false) {
      const inState = {
        nr12: !st.estop && !st.faultTrip,
        fwd: !!pulseFwd,
        rev: !!pulseRev,
        stop: !!pulseStop
      };
      const out = plc.scan(inState, st.freq);
      st.activeContactor = out.k1 ? "K1" : out.k2 ? "K2" : "NONE";
      tagStrip.update(inState, out);
      return out;
    }

    const isSafe = (f) => f >= 40 && f <= 50;

    function updateGoals() {
      const doneCount = [st.goalNominalRun, st.goalSafeReversal, st.goalBandOrEstop].filter(Boolean).length;
      document.getElementById("c3-goal-count").textContent = `${doneCount} / 3`;
      document.getElementById("c3-goal-1").classList.toggle("done", st.goalNominalRun);
      document.getElementById("c3-goal-2").classList.toggle("done", st.goalSafeReversal);
      document.getElementById("c3-goal-3").classList.toggle("done", st.goalBandOrEstop);
      const wasDis = elBtnFinish.disabled;
      elBtnFinish.disabled = doneCount < 3;
      elBtnFinish.classList.toggle("btn-pulse-guide", doneCount === 3);
      if (wasDis && doneCount === 3) {
        ctx.setDialogue({
          speaker: "samuel",
          mood: "vibrando",
          role: "Professor de Automação",
          text: "Reversão segura dominada! Clique no botão pulsante para seguir para a 3ª e última empresa!"
        });
      }
    }

    function updateUI() {
      const safe = isSafe(st.freq);
      const k1 = st.activeContactor === "K1" ? 1 : 0;
      const k2 = st.activeContactor === "K2" ? 1 : 0;
      const running = k1 === 1 || k2 === 1;

      elFreqRead.textContent = `${st.freq} Hz • ${st.freq * 30} RPM`;
      elFreqRead.classList.toggle("danger", !safe);
      elFreqSlider.value = String(st.freq);

      const dirTxt = st.reversingTo ? `RAMPA → ${st.reversingTo}` : k1 ? "HORÁRIO ↻" : k2 ? "ANTI-HORÁRIO ↺" : "PARADO";
      elLiveSummary.textContent = `K1=${k1} • K2=${k2} • ${st.currentAmp.toFixed(1)} A • ${Math.round(Math.abs(st.actualRpm))} RPM (${dirTxt})`;

      if (plant3d) {
        plant3d.setFactoryState({
          k1: k1 === 1,
          k2: k2 === 1,
          reversingTo: st.reversingTo,
          actualRpm: st.actualRpm,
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
        elAlert.innerHTML = `<span>🛑 <strong>EMERGÊNCIA CCM ATUADA!</strong> Contatores K1 e K2 abertos na hora.</span>`;
      } else if (st.faultTrip) {
        elBadge.className = "plc-badge fault";
        elBadge.textContent = "TRIP TÉRMICO FT1";
        elBtnEstop.textContent = "🛑 Emergência";
        elBtnEstop.classList.remove("active-estop");
        elAlert.className = "hmi-alert-banner crit";
        elAlert.innerHTML = `
          <span>⚠️ <strong>RELÉ TÉRMICO FT1 DESARMOU:</strong> Volte a frequência para <strong>40–50 Hz</strong> e clique em Rearmar FT1.</span>
          <button id="c3-reset-trip" class="btn-primary btn-sm">Rearmar FT1</button>`;
        const btnR = document.getElementById("c3-reset-trip");
        if (btnR) {
          btnR.onclick = () => {
            if (!isSafe(st.freq)) {
              ctx.showModal({ tag: "AJUSTE A FREQUÊNCIA", html: "<h3>Ainda fora de 40–50 Hz!</h3><p>Traga a frequência para a faixa nominal antes de rearmar FT1.</p>" });
              return;
            }
            st.faultTrip = false;
            st.outBandSec = 0;
            st.wasOutBand = false;
            st.goalBandOrEstop = true;
            runPlcScan();
            updateGoals();
            updateUI();
          };
        }
      } else if (st.reversingTo) {
        elBadge.className = "plc-badge warn";
        elBadge.textContent = `REVERTENDO → ${st.reversingTo}`;
        elAlert.className = "hmi-alert-banner warn";
        elAlert.innerHTML = `<span>🔄 <strong>INTERTRAVAMENTO K1 ⊗ K2:</strong> Aguardando frenagem do eixo antes de fechar <strong>${st.reversingTo}</strong>...</span>`;
      } else if (running && !safe) {
        elBadge.className = "plc-badge warn";
        elBadge.textContent = "SOBRECARGA!";
        const rem = Math.max(0, 4.5 - st.outBandSec).toFixed(1);
        elAlert.className = "hmi-alert-banner warn";
        elAlert.innerHTML = `<span>⚠️ <strong>FORA DE FAIXA (${st.freq} Hz):</strong> Risco térmico! Disparo FT1 em <strong>${rem}s</strong>.</span>`;
      } else {
        elAlert.classList.add("hidden");
        elBtnEstop.textContent = "🛑 Emergência";
        elBtnEstop.classList.remove("active-estop");
        elBadge.className = "plc-badge " + (running ? "run" : "stop");
        elBadge.textContent = k1 ? "OPERANDO • K1 HORÁRIO" : k2 ? "OPERANDO • K2 REVERSO" : "MOTOR PARADO";
      }
    }

    function setFreq(val) {
      const f = Math.max(20, Math.min(65, Number(val)));
      if (f === st.freq) return;
      st.freq = f;
      const running = st.activeContactor !== "NONE";
      const safe = isSafe(st.freq);
      if (running && !safe) st.wasOutBand = true;
      else if (safe && st.wasOutBand) {
        st.wasOutBand = false;
        st.outBandSec = 0;
        st.goalBandOrEstop = true;
      }
      updateGoals();
      updateUI();
    }

    document.getElementById("c3-btn-start").onclick = () => {
      if (st.estop || st.faultTrip || st.reversingTo) return;
      if (st.activeContactor === "NONE") {
        runPlcScan(true, false, false);
        if (st.activeContactor !== "NONE" && !isSafe(st.freq)) st.wasOutBand = true;
        updateUI();
      }
    };

    document.getElementById("c3-btn-pause").onclick = () => {
      if (st.activeContactor !== "NONE" || st.reversingTo) {
        st.reversingTo = null;
        runPlcScan(false, false, true);
        if (st.wasOutBand) {
          st.wasOutBand = false;
          st.outBandSec = 0;
          st.goalBandOrEstop = true;
        }
        updateGoals();
        updateUI();
      }
    };

    document.getElementById("c3-btn-invert").onclick = () => {
      if (st.estop || st.faultTrip || st.reversingTo) return;
      if (st.activeContactor === "NONE") {
        runPlcScan(false, true, false);
      } else {
        const target = st.activeContactor === "K1" ? "K2" : "K1";
        runPlcScan(false, false, true);
        st.reversingTo = target;
        st.rampTimer = 1.2;
      }
      updateUI();
    };

    elBtnEstop.onclick = () => {
      if (!st.estop) {
        st.estop = true;
        st.reversingTo = null;
        st.outBandSec = 0;
        st.goalBandOrEstop = true;
      } else st.estop = false;
      runPlcScan();
      updateGoals();
      updateUI();
    };

    elFreqSlider.oninput = (e) => setFreq(e.target.value);
    document.getElementById("c3-freq-minus").onclick = () => setFreq(st.freq - 5);
    document.getElementById("c3-freq-plus").onclick = () => setFreq(st.freq + 5);

    if (Lab.Hardware) {
      Lab.Hardware.bindToMission(ctx, {
        setFreq: (hz) => setFreq(hz),
        isEstop: () => st.estop,
        toggleEstop: () => elBtnEstop.onclick(),
        getStatus: () => ({ chapter: 2, running: st.activeContactor !== "NONE", freq: st.freq, estop: st.estop, fault: st.faultTrip })
      });
      const offHwStatus = Lab.Hardware.on("status", () => runPlcScan());
      ctx.onCleanup(offHwStatus);
    }

    elBtnFinish.onclick = () => {
      ctx.complete(
        120,
        "<h3>🏆 Visita 2 Concluída — MetalForça Motores!</h3><p>Você dominou <strong>Intertravamento Cruzado K1 ⊗ K2</strong>! Última parada: <strong>HidraQuímica Industrial (Processo Completo no Tanque TQ-02)</strong>.</p>"
      );
    };

    let rafId = null;
    let lastTs = performance.now();
    let uiAcc = 0;

    function step(now) {
      const dt = Math.min(0.08, (now - lastTs) / 1000);
      lastTs = now;

      if (st.reversingTo && !st.estop && !st.faultTrip) {
        st.rampTimer -= dt;
        if (st.rampTimer <= 0 && Math.abs(st.actualRpm) < 230) {
          const nextK = st.reversingTo;
          st.reversingTo = null;
          runPlcScan(nextK === "K1", nextK === "K2", false);
          st.goalSafeReversal = true;
          updateGoals();
          updateUI();
        }
      }

      const dir = st.activeContactor === "K1" ? 1 : st.activeContactor === "K2" ? -1 : 0;
      const targetRpm = dir * st.freq * 30;
      st.actualRpm += (targetRpm - st.actualRpm) * Math.min(1, dt * 3.8);
      if (Math.abs(st.actualRpm) < 3 && dir === 0) st.actualRpm = 0;

      const targetAmp =
        dir === 0 ? 0 : st.freq > 50 ? 12.5 + (st.freq - 50) * 0.65 : st.freq < 40 ? 10.8 + (40 - st.freq) * 0.25 : 9.4 + (st.freq - 40) * 0.12;
      st.currentAmp += (targetAmp - st.currentAmp) * Math.min(1, dt * 5);

      const isActive = dir !== 0 || !!st.reversingTo || Math.abs(st.actualRpm) > 0.5;
      if (plant3d && isActive) {
        plant3d.setFactoryState({
          k1: st.activeContactor === "K1",
          k2: st.activeContactor === "K2",
          reversingTo: st.reversingTo,
          actualRpm: st.actualRpm,
          freq: st.freq,
          estop: st.estop,
          faultTrip: st.faultTrip,
          safe: isSafe(st.freq)
        });
      }

      if (dir !== 0 && !st.estop && !st.faultTrip) {
        if (isSafe(st.freq)) {
          st.stableSec += dt;
          if (st.stableSec >= 1.6) st.goalNominalRun = true;
          st.outBandSec = Math.max(0, st.outBandSec - dt * 2);
        } else {
          st.outBandSec += dt;
          if (st.outBandSec >= 4.5) {
            st.faultTrip = true;
            runPlcScan();
            ctx.setDialogue({
              speaker: "samuel",
              mood: "decepcionado",
              role: "Professor de Automação",
              text: "Disparo do relé térmico FT1 por operar fora de 40–50 Hz! Corrija a frequência e clique em Rearmar FT1."
            });
            updateUI();
          }
        }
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
      ctx.registerTour("m3_factory_motor_v5", [
        {
          target: "#c3-controls-tour",
          speaker: "samuel",
          mood: "apresentando",
          text: "Hora do teste real, {nome}! Parta, inverta o sentido e ajuste a frequência — o intertravamento K1 ⊗ K2 protege o motor."
        },
        {
          target: "#c3-goals-tour",
          speaker: "samuel",
          mood: "vibrando",
          text: "Complete os 3 objetivos aqui na direita para encerrar a visita na MetalForça!"
        }
      ]);
    }
  }

  /* =========================================================================
     REGISTRO DO CAPÍTULO 2 — EMPRESA 2: METALFORÇA (INTERTRAVAMENTO)
     ========================================================================= */
  Lab.Scenarios.register({
    id: "motor",
    chapter: 2,
    company: "MetalForça Motores",
    title: "Partida e Reversão Trifásica",
    subtitle: "Fundamento 2: Intertravamento Cruzado K1 ⊗ K2",
    summary: "Empresa 2 — MetalForça Motores. Programe o intertravamento cruzado para reverter o motor 380V sem curto-circuito.",
    tags: ["3D CCM 380V", "Intertravamento K1/K2", "Relé FT1", "TIA Portal"],
    scene: "assets/scenes/cap3-motor.webp",
    character: "assets/characters/samuel-apresentando.webp",
    speech: "Bem-vindo à MetalForça! Semana passada dois contatores fecharam juntos. Hoje você vai blindar a reversão com Intertravamento!",
    lead: "Inspecione o motor 3D, programe o intertravamento cruzado no TIA Portal e teste a reversão.",
    briefing: {
      speaker: "samuel",
      role: "Professor de Automação",
      text: "Vamos garantir exclusão mútua entre K1 e K2!"
    },
    missions: [
      {
        id: "m1",
        title: "3D & CCM NR-12",
        subtitle: "Motor 3D, térmico FT1 e chave 380V",
        story: {
          speaker: "samuel",
          kicker: "METALFORÇA MOTORES • MISSÃO 1",
          title: "Por que o motor parou?",
          text: "Na semana passada, um operador tentou inverter este motor 380V direto e o relé térmico FT1 desarmou para evitar a queima. Vamos destravar a emergência, rearmar o relé térmico FT1, energizar o CCM e liberar o sinal seguro para o CLP."
        },
        mount: mountMission1
      },
      {
        id: "m2",
        title: "IDE CLP (Intertravamento)",
        subtitle: "Tags e K1 ⊗ K2 no TIA Portal",
        story: {
          speaker: "matheus",
          kicker: "METALFORÇA MOTORES • MISSÃO 2",
          pages: [
            {
              title: "Segurança OK — hora de programar o motor!",
              text: "Ótimo! Já liberamos a proteção térmica e energizamos o painel elétrico. Agora vamos conectar o <strong>CLP</strong> aos botões de comando para controlar quando o motor gira para um lado ou para o outro com segurança."
            },
            {
              title: "Evitando curto-circuito no CLP",
              text: "Se os contatores Horário (K1) e Reverso (K2) fecharem juntos, dá curto entre fases! Vamos programar o <strong>Intertravamento Cruzado</strong>: na <strong>Network 1</strong>, K1 só liga se K2 estiver desligado; na <strong>Network 2</strong>, fazemos a trava inversa para K2!"
            }
          ]
        },
        mount: mountMission2
      },
      { id: "m3", title: "Operação na Fábrica", subtitle: "Reversão segura e rampa por zero", mount: mountMission3 }
    ]
  });
})(window);
