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
        "2ª parada: MetalForça Motores! Gire o Motor Trifásico 3D acima. O curto anterior desarmou o Relé Térmico FT1: destrave B0, rearme FT1, feche a chave 380V Q1 e aperte o botão azul RST do relé!",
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
      q1BlockFieldDetail: "O <strong>Relé Térmico (FT1)</strong> ainda está em TRIP! Rearme FT1 no modelo 3D ou no quadro antes de ligar Q1.",
      q1BlockB0Detail: "O <strong>Cogumelo (B0)</strong> do CCM ainda está travado! Destrave B0 antes de manobrar Q1.",
      completeModalHtml:
        "<h3>CCM MetalForça Liberado!</h3><p>Proteção térmica <code>FT1</code> íntegra e <code>I0.0 = 1</code> na CPU. Agora vamos ao TIA Portal programar o <strong>Intertravamento Cruzado K1 ⊗ K2</strong>!</p>"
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
        "Fundamento nº 2: Intertravamento Cruzado! Vincule as tags das botoeiras e contatores K1 e K2 em 'PLC tags'. No Main [OB1], além do selo, garanta que o contato NF do contator oposto bloqueie o fechamento simultâneo!",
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
          <div class="hmi-header">
            <div class="hmi-title-group">
              <strong>MetalForça Motores — Motor Trifásico 380V (Intertravamento)</strong>
              <small>TAGS VINCULADAS: K1=${k1Addr} • K2=${k2Addr}</small>
            </div>
            <span id="c3-plc-badge" class="plc-badge stop">MOTOR PARADO</span>
          </div>

          <div id="c3-alert-box" class="hmi-alert-banner warn hidden"></div>

          <div class="plant-canvas-wrap">
            <svg id="c3-svg" class="plant-svg" viewBox="0 0 720 300" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <linearGradient id="c3Bg" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="#0b1528"/>
                  <stop offset="100%" stop-color="#060a14"/>
                </linearGradient>
              </defs>

              <rect width="720" height="300" fill="url(#c3Bg)"/>
              <line x1="0" y1="266" x2="720" y2="266" stroke="#1e3a5f" stroke-width="3"/>

              <g transform="translate(338, 20)">
                <rect x="-7" y="54" width="14" height="40" fill="#334155"/>
                <rect x="-11" y="0" width="22" height="56" rx="5" fill="#0f172a" stroke="#475569" stroke-width="1.5"/>
                <circle id="c3-andon-r" cx="0" cy="11" r="6" fill="#3f1515"/>
                <circle id="c3-andon-y" cx="0" cy="28" r="6" fill="#42320d"/>
                <circle id="c3-andon-g" cx="0" cy="45" r="6" fill="#0d3828"/>
              </g>

              <text x="32" y="26" fill="#93c5fd" font-size="10.5" font-weight="bold" font-family="monospace">REDE TRIFÁSICA 380Vca (L1 • L2 • L3)</text>
              <line x1="32" y1="40" x2="306" y2="40" stroke="#ef4444" stroke-width="3"/>
              <line x1="32" y1="51" x2="306" y2="51" stroke="#eab308" stroke-width="3"/>
              <line x1="32" y1="62" x2="306" y2="62" stroke="#38bdf8" stroke-width="3"/>

              <rect id="c3-k1-box" x="38" y="96" width="108" height="86" rx="10" fill="#0f172a" stroke="#475569" stroke-width="2.2"/>
              <text x="92" y="122" fill="#ffffff" font-size="13" font-weight="bold" font-family="monospace" text-anchor="middle">K1 (${k1Addr})</text>
              <text x="92" y="140" fill="#94a3b8" font-size="10" font-family="monospace" text-anchor="middle">HORÁRIO ↻</text>
              <text id="c3-k1-st" x="92" y="164" fill="#64748b" font-size="11" font-weight="bold" font-family="monospace" text-anchor="middle">ABERTO</text>

              <line x1="146" y1="139" x2="192" y2="139" stroke="#38bdf8" stroke-width="2" stroke-dasharray="4 3"/>
              <circle cx="169" cy="139" r="13" fill="#09101d" stroke="#38bdf8" stroke-width="1.8"/>
              <text x="169" y="143" fill="#38bdf8" font-size="12" font-family="monospace" text-anchor="middle">⊗</text>

              <rect id="c3-k2-box" x="192" y="96" width="108" height="86" rx="10" fill="#0f172a" stroke="#475569" stroke-width="2.2"/>
              <text x="246" y="122" fill="#ffffff" font-size="13" font-weight="bold" font-family="monospace" text-anchor="middle">K2 (${k2Addr})</text>
              <text x="246" y="140" fill="#94a3b8" font-size="10" font-family="monospace" text-anchor="middle">REVERSO ↺</text>
              <text id="c3-k2-st" x="246" y="164" fill="#64748b" font-size="11" font-weight="bold" font-family="monospace" text-anchor="middle">ABERTO</text>

              <path id="c3-power-cable" d="M 92 182 L 92 224 L 418 224 M 246 182 L 246 224" fill="none" stroke="#334155" stroke-width="5"/>
              <text x="170" y="246" fill="#7dd3fc" font-size="10" font-family="monospace" text-anchor="middle">INTERTRAVAMENTO K1 ⊗ K2</text>

              <rect x="430" y="248" width="210" height="18" rx="4" fill="#334155"/>
              <circle cx="535" cy="150" r="96" fill="#172554" stroke="#3b82f6" stroke-width="3.5"/>
              <circle cx="535" cy="150" r="78" fill="#0b1324" stroke="#334155" stroke-width="2.2"/>

              <g id="c3-motor-disc" transform="translate(535, 150)">
                <circle r="62" fill="#0f172a" stroke="#38bdf8" stroke-width="2.2" stroke-dasharray="20 12"/>
                <line x1="-56" y1="0" x2="56" y2="0" stroke="#38bdf8" stroke-width="5.5" stroke-linecap="round"/>
                <line x1="0" y1="-56" x2="0" y2="56" stroke="#38bdf8" stroke-width="5.5" stroke-linecap="round"/>
                <line x1="-39" y1="-39" x2="39" y2="39" stroke="#1d4ed8" stroke-width="4" stroke-linecap="round"/>
                <line x1="-39" y1="39" x2="39" y2="-39" stroke="#1d4ed8" stroke-width="4" stroke-linecap="round"/>
                <circle cx="0" cy="-44" r="6" fill="#f59e0b"/>
                <circle r="16" fill="#e2e8f0" stroke="#0f172a" stroke-width="2.5"/>
              </g>

              <text id="c3-svg-rpm" x="535" y="286" fill="#7dd3fc" font-size="12" font-weight="bold" font-family="monospace" text-anchor="middle">0 RPM • PARADO</text>
            </svg>
          </div>

          <div id="c3-tag-strip" class="plc-io-strip"></div>

          <div class="hmi-controls" id="c3-controls-tour">
            <button id="c3-btn-start" class="hmi-btn start">▶ Iniciar (K1)</button>
            <button id="c3-btn-pause" class="hmi-btn pause">⏸ Parar Motor</button>
            <button id="c3-btn-invert" class="hmi-btn invert">⇄ Inverter (K1↔K2)</button>
            <button id="c3-btn-estop" class="hmi-btn estop">🛑 Emergência</button>
          </div>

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
          </div>
        </div>

        <div class="hmi-sidebar">
          <div class="kpi-grid">
            <div class="kpi-card">
              <div class="kpi-label">Contatores</div>
              <div id="c3-kpi-k" class="kpi-val">K1=0 • K2=0</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Corrente Fase</div>
              <div id="c3-kpi-amp" class="kpi-val">0.0 A</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Rotação Eixo</div>
              <div id="c3-kpi-rpm" class="kpi-val">0 RPM</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Faixa 40–50 Hz</div>
              <div id="c3-kpi-alarm" class="kpi-val" style="color:#34d399">SEGURA</div>
            </div>
          </div>

          <div class="mission-goal-box">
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
    const elSvg = document.getElementById("c3-svg");
    const elK1Box = document.getElementById("c3-k1-box");
    const elK2Box = document.getElementById("c3-k2-box");
    const elK1St = document.getElementById("c3-k1-st");
    const elK2St = document.getElementById("c3-k2-st");
    const elCable = document.getElementById("c3-power-cable");
    const elDisc = document.getElementById("c3-motor-disc");
    const elSvgRpm = document.getElementById("c3-svg-rpm");
    const elAndonR = document.getElementById("c3-andon-r");
    const elAndonY = document.getElementById("c3-andon-y");
    const elAndonG = document.getElementById("c3-andon-g");
    const elFreqRead = document.getElementById("c3-freq-readout");
    const elFreqSlider = document.getElementById("c3-freq-slider");
    const elKpiK = document.getElementById("c3-kpi-k");
    const elKpiAmp = document.getElementById("c3-kpi-amp");
    const elKpiRpm = document.getElementById("c3-kpi-rpm");
    const elKpiAlarm = document.getElementById("c3-kpi-alarm");
    const elBtnEstop = document.getElementById("c3-btn-estop");
    const elBtnFinish = document.getElementById("c3-btn-finish");
    const tagStrip = plc.mountTagStrip(document.getElementById("c3-tag-strip"));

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

      elK1Box.setAttribute("stroke", k1 ? "#10b981" : "#475569");
      elK1Box.setAttribute("fill", k1 ? "rgba(16,185,129,0.16)" : "#0f172a");
      elK1St.textContent = k1 ? "FECHADO (ON)" : "ABERTO";
      elK1St.setAttribute("fill", k1 ? "#34d399" : "#64748b");

      elK2Box.setAttribute("stroke", k2 ? "#38bdf8" : "#475569");
      elK2Box.setAttribute("fill", k2 ? "rgba(56,189,248,0.16)" : "#0f172a");
      elK2St.textContent = k2 ? "FECHADO (ON)" : "ABERTO";
      elK2St.setAttribute("fill", k2 ? "#38bdf8" : "#64748b");

      elCable.setAttribute("stroke", k1 ? "#10b981" : k2 ? "#38bdf8" : "#334155");

      elKpiK.textContent = `K1=${k1} • K2=${k2}`;
      elKpiAmp.textContent = `${st.currentAmp.toFixed(1)} A`;
      elKpiRpm.textContent = `${Math.round(Math.abs(st.actualRpm))} RPM`;
      elSvgRpm.textContent = st.reversingTo
        ? `RAMPA ZERO → ${st.reversingTo} (${Math.round(Math.abs(st.actualRpm))} RPM)`
        : running
        ? `${Math.round(Math.abs(st.actualRpm))} RPM • ${k1 ? "HORÁRIO ↻" : "ANTI-HORÁRIO ↺"}`
        : "0 RPM • PARADO";

      const m01 = running && !safe;
      elKpiAlarm.textContent = st.faultTrip ? "TRIP FT1!" : m01 ? "ALERTA!" : "SEGURA";
      elKpiAlarm.style.color = st.faultTrip || m01 ? "#f87171" : "#34d399";
      elSvg.classList.toggle("motor-vibrate", running && st.freq > 50);

      const isRed = st.estop || st.faultTrip;
      const isYellow = !isRed && (!running || m01 || !!st.reversingTo);
      const isGreen = !isRed && running && safe && !st.reversingTo;
      elAndonR.setAttribute("fill", isRed ? "#ef4444" : "#3f1515");
      elAndonY.setAttribute("fill", isYellow ? "#f59e0b" : "#42320d");
      elAndonG.setAttribute("fill", isGreen ? "#10b981" : "#0d3828");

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

      st.rotorAngle = (st.rotorAngle + dt * (st.actualRpm / 60) * 95) % 360;
      elDisc.setAttribute("transform", `translate(535, 150) rotate(${st.rotorAngle.toFixed(1)})`);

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
    scene: "assets/scenes/cap3-motor.jpg",
    character: "assets/characters/samuel-apresentando.png",
    speech: "Bem-vindo à MetalForça! Semana passada dois contatores fecharam juntos. Hoje você vai blindar a reversão com Intertravamento!",
    lead: "Inspecione o motor 3D, programe o intertravamento cruzado no TIA Portal e teste a reversão.",
    briefing: {
      speaker: "samuel",
      role: "Professor de Automação",
      text: "Vamos garantir exclusão mútua entre K1 e K2!"
    },
    missions: [
      { id: "m1", title: "3D & CCM NR-12", subtitle: "Motor 3D, térmico FT1 e chave 380V", mount: mountMission1 },
      { id: "m2", title: "IDE CLP (Intertravamento)", subtitle: "Tags e K1 ⊗ K2 no TIA Portal", mount: mountMission2 },
      { id: "m3", title: "Operação na Fábrica", subtitle: "Reversão segura e rampa por zero", mount: mountMission3 }
    ]
  });
})(window);
