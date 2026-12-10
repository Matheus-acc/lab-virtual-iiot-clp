(function (global) {
  const Lab = global.LabIIoT;

  /* =========================================================================
     CAPÍTULO 3 • MISSÃO 1 — QUADRO CCM TRIFÁSICO 380V & RELÉ TÉRMICO FT1
     ========================================================================= */
  function mountMission1(slot, ctx) {
    Lab.Engines.mountInteractivePanelNR12(slot, ctx, {
      title: "Missão 1 — Gaveta CCM Trifásica 380V & NR-12",
      panelCode: "QUADRO CCM-03 • MOTOR 380Vca",
      topicPrefix: "senai/linha3",
      introSpeech:
        "Esta é a gaveta do Motor Trifásico M3! O curto da semana passada desarmou o relé térmico. Destrave o cogumelo B0, aperte o pino azul do Relé Térmico FT1, gire a seccionadora 380V Q1 para I e rearme o relé NR-12 até acender I0.0 no CLP!",
      fieldDevice: {
        type: "thermal",
        tag: "FT1 TÉRMICO",
        shortTag: "FT1_95_96",
        name: "Relé Térmico FT1",
        actionLabel: "Desarmado • Rearmar FT1",
        okLabel: "95-96 Fechado (CH2 OK)",
        dropSpeech:
          "Disparo térmico simulado em FT1! O contato auxiliar 95-96 abriu e cortou imediatamente o relé K_NR12 e o borne I0.0 do CLP para salvar o motor de queimar."
      },
      q1Name: "Seccionadora 380V + 24V",
      q1BlockTitle: "Energização 380Vca Bloqueada (Q1)",
      q1BlockFieldDetail:
        "O <strong>Relé Térmico Bimetálico (FT1)</strong> ainda está em estado de TRIP! Rearme e inspecione FT1 antes de energizar a chave geral trifásica Q1.",
      q1BlockB0Detail:
        "O <strong>Botão Cogumelo (B0)</strong> da porta do CCM ainda está travado! Gire B0 antes de ligar Q1.",
      completeModalHtml:
        "<h3>CCM Trifásico Conectado ao CLP!</h3><p>Proteção térmica <code>FT1</code> íntegra e permissão <code>I0.0 = 1</code> confirmada no borne da CPU. Vamos programar o intertravamento anti-curto passo a passo!</p>"
    });
  }

  /* =========================================================================
     CAPÍTULO 3 • MISSÃO 2 — PROGRAMAÇÃO CLP PASSO A PASSO (K1 ⊗ K2)
     ========================================================================= */
  function mountMission2(slot, ctx) {
    const TAGS = [
      { v: "NONE", label: "-- Escolher Sinal --" },
      { v: "I0.0", label: "I0.0 (NR-12 + Térmico OK)" },
      { v: "I0.1", label: "I0.1 (Partida Horária)" },
      { v: "I0.2", label: "I0.2 (Partida Reversa)" },
      { v: "Q0.0", label: "Q0.0 (Contator K1 Hor.)" },
      { v: "Q0.1", label: "Q0.1 (Contator K2 Rev.)" }
    ];

    const selTag = (id, cur) =>
      `<select id="${id}">${TAGS.map((o) => `<option value="${o.v}" ${o.v === cur ? "selected" : ""}>${o.label}</option>`).join("")}</select>`;
    const selType = (id, cur) =>
      `<select id="${id}"><option value="NA" ${cur === "NA" ? "selected" : ""}>─┤ ├─ (NA)</option><option value="NF" ${cur === "NF" ? "selected" : ""}>─┤/├─ (NF)</option></select>`;

    const state = {
      n1SealTag: "NONE",
      n1SealType: "NA",
      n1LockTag: "NONE",
      n1LockType: "NA",
      n1SafeTag: "NONE",
      n1SafeType: "NA",
      n2SealTag: "NONE",
      n2SealType: "NA",
      n2LockTag: "NONE",
      n2LockType: "NA",
      n3Min: "30",
      n3Op: "AND",
      n3Max: "60"
    };

    Lab.Engines.mountStepByStepPLC(slot, ctx, {
      title: "Missão 2 — Programação do CLP (Intertravamento Trifásico)",
      plcCode: "CLP CCM-03 • OB1",
      topicPrefix: "senai/linha3",
      state,
      ioList: [
        { tag: "I0.0", desc: "NR-12 + Térmico FT1", alwaysOn: true },
        { tag: "I0.1", desc: "Pulso Horário (FWD)" },
        { tag: "I0.2", desc: "Pulso Reverso (REV)" },
        { tag: "I0.3", desc: "Comando Parar (Stop)" },
        { tag: "Q0.0", desc: "Contator K1 (Horário)" },
        { tag: "Q0.1", desc: "Contator K2 (Reverso)" },
        { tag: "M0.1", desc: "Alerta Sobrecarga Hz" }
      ],
      completeModalHtml:
        "<h3>Intertravamento K1 ⊗ K2 Ativo!</h3><p>Curto-circuito entre fases bloqueado por software! Vamos operar a reversão do Motor Trifásico M3 na fábrica!</p>",
      steps: [
        {
          tabLabel: "Contator K1 (Horário)",
          coilTag: "Q0.0",
          highlightTags: ["I0.0", "I0.1", "Q0.0", "Q0.1"],
          heading: "Partida Horária K1 com Intertravamento Contra K2",
          goal: "Configure o selo de K1 (Q0.0 NA), exija Segurança OK (I0.0 NA) e bloqueie K1 caso o contator reverso K2 esteja ligado (Q0.1 NF).",
          coachIntro:
            "Passo 1: Para o Contator Horário K1 (Q0.0) nunca bater junto com K2, monte o selo Q0.0 (NA), a segurança I0.0 (NA) e o INTERTRAVAMENTO usando Q0.1 (Contator K2) em modo NF ─┤/├─!",
          renderRung: (s) => `
            <div class="branch-group">
              <span class="branch-label">Horário + Selo K1</span>
              <div class="contact-fixed">─┤ ├─ &nbsp;I0.1 (Horário)</div>
              <div class="contact-slot">${selTag("m1-seal-tag", s.n1SealTag)} ${selType("m1-seal-type", s.n1SealType)}</div>
            </div>
            <span class="wire"></span>
            <div class="contact-slot">${selTag("m1-lock-tag", s.n1LockTag)} ${selType("m1-lock-type", s.n1LockType)}</div>
            <span class="wire"></span>
            <div class="contact-slot">${selTag("m1-safe-tag", s.n1SafeTag)} ${selType("m1-safe-type", s.n1SafeType)}</div>
            <span class="wire"></span>
            <div class="contact-fixed">─┤/├─ &nbsp;I0.3</div>
            <span class="wire"></span>
            <div class="coil-node">( Q0.0 • Contator K1 )</div>
          `,
          bindRung: (s, onEdit) => {
            [
              ["m1-seal-tag", "n1SealTag"],
              ["m1-seal-type", "n1SealType"],
              ["m1-lock-tag", "n1LockTag"],
              ["m1-lock-type", "n1LockType"],
              ["m1-safe-tag", "n1SafeTag"],
              ["m1-safe-type", "n1SafeType"]
            ].forEach(([id, k]) => {
              const el = document.getElementById(id);
              if (el) el.onchange = (e) => { s[k] = e.target.value; onEdit(); };
            });
          },
          validate: (s) => {
            const sealOk = s.n1SealTag === "Q0.0" && s.n1SealType === "NA";
            const a = `${s.n1LockTag}:${s.n1LockType}`;
            const b = `${s.n1SafeTag}:${s.n1SafeType}`;
            const hasK2Lock = a === "Q0.1:NF" || b === "Q0.1:NF";
            const hasSafe = a === "I0.0:NA" || b === "I0.0:NA";
            if (!sealOk) return { ok: false, msg: "Em paralelo com I0.1, coloque o contato de selo Q0.0 (Contator K1) em modo NA ─┤ ├─!" };
            if (!hasK2Lock) return { ok: false, msg: "PERIGO DE CURTO L1-L3! Inclua Q0.1 (Contator K2) em contato NF ─┤/├─ em série para impedir que K1 ligue se K2 estiver fechado!" };
            if (!hasSafe) return { ok: false, msg: "Adicione I0.0 (NR-12 + Térmico OK) em contato NA ─┤ ├─ em série para proteger o motor!" };
            return { ok: true, msg: "Contator K1 protegido com selo, segurança I0.0 e bloqueio cruzado contra K2!" };
          }
        },
        {
          tabLabel: "Contator K2 (Reverso)",
          coilTag: "Q0.1",
          highlightTags: ["I0.2", "Q0.0", "Q0.1"],
          heading: "Partida Reversa K2 com Intertravamento Cruzado Contra K1",
          goal: "Feche o par de proteção: monte o selo de K2 (Q0.1 NA) e bloqueie K2 sempre que K1 estiver energizado (Q0.0 NF).",
          coachIntro:
            "Passo 2: Agora proteja o lado inverso! Na linha do Contator Reverso K2 (Q0.1), coloque o selo Q0.1 (NA) e o bloqueio cruzado Q0.0 (Contator K1) em modo NF ─┤/├─!",
          renderRung: (s) => `
            <div class="branch-group">
              <span class="branch-label">Reverso + Selo K2</span>
              <div class="contact-fixed">─┤ ├─ &nbsp;I0.2 (Reverso)</div>
              <div class="contact-slot">${selTag("m2-seal-tag", s.n2SealTag)} ${selType("m2-seal-type", s.n2SealType)}</div>
            </div>
            <span class="wire"></span>
            <div class="contact-slot">${selTag("m2-lock-tag", s.n2LockTag)} ${selType("m2-lock-type", s.n2LockType)}</div>
            <span class="wire"></span>
            <div class="contact-fixed">─┤ ├─ &nbsp;I0.0</div>
            <span class="wire"></span>
            <div class="contact-fixed">─┤/├─ &nbsp;I0.3</div>
            <span class="wire"></span>
            <div class="coil-node">( Q0.1 • Contator K2 )</div>
          `,
          bindRung: (s, onEdit) => {
            [
              ["m2-seal-tag", "n2SealTag"],
              ["m2-seal-type", "n2SealType"],
              ["m2-lock-tag", "n2LockTag"],
              ["m2-lock-type", "n2LockType"]
            ].forEach(([id, k]) => {
              const el = document.getElementById(id);
              if (el) el.onchange = (e) => { s[k] = e.target.value; onEdit(); };
            });
          },
          validate: (s) => {
            if (!(s.n2SealTag === "Q0.1" && s.n2SealType === "NA")) {
              return { ok: false, msg: "O selo do ramo reverso precisa usar a própria bobina Q0.1 (Contator K2) em modo NA ─┤ ├─!" };
            }
            if (!(s.n2LockTag === "Q0.0" && s.n2LockType === "NF")) {
              return { ok: false, msg: "CURTO FASE-FASE! No contato em série, use Q0.0 (Contator K1) em modo NF ─┤/├─ para bloquear K2 quando K1 estiver ativo!" };
            }
            return { ok: true, msg: "Intertravamento cruzado K1 ⊗ K2 100% fechado! Zero chance de curto entre fases." };
          }
        },
        {
          tabLabel: "Faixa 40–50 Hz",
          coilTag: "M0.1",
          highlightTags: ["Q0.0", "Q0.1", "M0.1"],
          heading: "Supervisão Térmica de Rotação Nominal (40 a 50 Hz)",
          goal: "Ative o alerta M0.1 caso o motor trifásico opere abaixo de 40 Hz OU acima de 50 Hz.",
          coachIntro:
            "Passo 3: Feche a proteção de faixa nominal (40 a 50 Hz = 1200 a 1500 RPM) usando lógica OU (OR)!",
          renderRung: (s) => `
            <div class="contact-fixed">─┤ ├─ &nbsp;MOTOR</div>
            <span class="wire"></span>
            <div class="contact-slot">
              <span>FREQ &lt;</span>
              <select id="m3-min">
                <option value="30" ${s.n3Min === "30" ? "selected" : ""}>30 Hz</option>
                <option value="40" ${s.n3Min === "40" ? "selected" : ""}>40 Hz</option>
                <option value="45" ${s.n3Min === "45" ? "selected" : ""}>45 Hz</option>
              </select>
            </div>
            <div class="contact-slot">
              <select id="m3-op">
                <option value="AND" ${s.n3Op === "AND" ? "selected" : ""}>E (AND)</option>
                <option value="OR" ${s.n3Op === "OR" ? "selected" : ""}>OU (OR)</option>
              </select>
            </div>
            <div class="contact-slot">
              <span>FREQ &gt;</span>
              <select id="m3-max">
                <option value="45" ${s.n3Max === "45" ? "selected" : ""}>45 Hz</option>
                <option value="50" ${s.n3Max === "50" ? "selected" : ""}>50 Hz</option>
                <option value="60" ${s.n3Max === "60" ? "selected" : ""}>60 Hz</option>
              </select>
            </div>
            <span class="wire"></span>
            <div class="coil-node">( M0.1 • Alerta )</div>
          `,
          bindRung: (s, onEdit) => {
            [
              ["m3-min", "n3Min"],
              ["m3-op", "n3Op"],
              ["m3-max", "n3Max"]
            ].forEach(([id, k]) => {
              const el = document.getElementById(id);
              if (el) el.onchange = (e) => { s[k] = e.target.value; onEdit(); };
            });
          },
          validate: (s) => {
            if (s.n3Min !== "40" || s.n3Max !== "50") return { ok: false, msg: "Configure os limites para < 40 Hz e > 50 Hz." };
            if (s.n3Op !== "OR") return { ok: false, msg: "Use o operador OU (OR) para cobrir tanto subfrequência quanto sobrevelocidade!" };
            return { ok: true, msg: "Supervisão nominal 40–50 Hz pronta para o chão de fábrica!" };
          }
        }
      ]
    });
  }

  /* =========================================================================
     CAPÍTULO 3 • MISSÃO 3 — OPERAÇÃO NA FÁBRICA (MOTOR TRIFÁSICO AMPLIADO)
     ========================================================================= */
  function mountMission3(slot, ctx) {
    ctx.clearLogs();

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
      role: "Professor de Automação",
      text:
        "Desafio final na fábrica! Ligue o Motor Trifásico M3 na faixa segura (40–50 Hz), clique em Inverter para ver o intertravamento K1 ↔ K2 fazer a rampa segura sem curto e valide a proteção de sobrecarga ou emergência!",
      autoHideMs: 9000
    });

    slot.innerHTML = `
      <div class="hmi-layout">
        <div class="hmi-tablet">
          <div class="hmi-header">
            <div class="hmi-title-group">
              <strong>Estação Linha 03 — Motor Trifásico M3 (380V • 4 Polos)</strong>
              <small>CONTATORES REVERSORES INTERTRAVADOS K1 ⊗ K2</small>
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

              <!-- Torre Andon -->
              <g transform="translate(338, 20)">
                <rect x="-7" y="54" width="14" height="40" fill="#334155"/>
                <rect x="-11" y="0" width="22" height="56" rx="5" fill="#0f172a" stroke="#475569" stroke-width="1.5"/>
                <circle id="c3-andon-r" cx="0" cy="11" r="6" fill="#3f1515"/>
                <circle id="c3-andon-y" cx="0" cy="28" r="6" fill="#42320d"/>
                <circle id="c3-andon-g" cx="0" cy="45" r="6" fill="#0d3828"/>
              </g>

              <!-- Barramento Trifásico 380V -->
              <text x="32" y="26" fill="#93c5fd" font-size="10.5" font-weight="bold" font-family="monospace">REDE TRIFÁSICA 380Vca (L1 • L2 • L3)</text>
              <line x1="32" y1="40" x2="306" y2="40" stroke="#ef4444" stroke-width="3"/>
              <line x1="32" y1="51" x2="306" y2="51" stroke="#eab308" stroke-width="3"/>
              <line x1="32" y1="62" x2="306" y2="62" stroke="#38bdf8" stroke-width="3"/>

              <!-- Contator K1 -->
              <rect id="c3-k1-box" x="38" y="96" width="108" height="86" rx="10" fill="#0f172a" stroke="#475569" stroke-width="2.2"/>
              <text x="92" y="122" fill="#ffffff" font-size="13" font-weight="bold" font-family="monospace" text-anchor="middle">K1 (Q0.0)</text>
              <text x="92" y="140" fill="#94a3b8" font-size="10" font-family="monospace" text-anchor="middle">HORÁRIO ↻</text>
              <text id="c3-k1-st" x="92" y="164" fill="#64748b" font-size="11" font-weight="bold" font-family="monospace" text-anchor="middle">ABERTO</text>

              <!-- Símbolo Intertravamento -->
              <line x1="146" y1="139" x2="192" y2="139" stroke="#38bdf8" stroke-width="2" stroke-dasharray="4 3"/>
              <circle cx="169" cy="139" r="13" fill="#09101d" stroke="#38bdf8" stroke-width="1.8"/>
              <text x="169" y="143" fill="#38bdf8" font-size="12" font-family="monospace" text-anchor="middle">⊗</text>

              <!-- Contator K2 -->
              <rect id="c3-k2-box" x="192" y="96" width="108" height="86" rx="10" fill="#0f172a" stroke="#475569" stroke-width="2.2"/>
              <text x="246" y="122" fill="#ffffff" font-size="13" font-weight="bold" font-family="monospace" text-anchor="middle">K2 (Q0.1)</text>
              <text x="246" y="140" fill="#94a3b8" font-size="10" font-family="monospace" text-anchor="middle">REVERSO ↺</text>
              <text id="c3-k2-st" x="246" y="164" fill="#64748b" font-size="11" font-weight="bold" font-family="monospace" text-anchor="middle">ABERTO</text>

              <!-- Cabos de Força até o Motor -->
              <path id="c3-power-cable" d="M 92 182 L 92 224 L 418 224 M 246 182 L 246 224" fill="none" stroke="#334155" stroke-width="5"/>
              <text x="170" y="246" fill="#7dd3fc" font-size="10" font-family="monospace" text-anchor="middle">EXCLUSÃO MÚTUA ANTI-CURTO</text>

              <!-- Grande Motor Trifásico Industrial M3 -->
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

          <div class="hmi-controls">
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
                    <span class="quest-sub">Opere o motor M3 entre 40 e 50 Hz (1200–1500 RPM)</span>
                  </div>
                </div>

                <div id="c3-goal-2" class="quest-item">
                  <span class="quest-check">✓</span>
                  <div class="quest-copy">
                    <span class="quest-title">Executar Reversão Segura K1 ↔ K2</span>
                    <span class="quest-sub">Inverta o sentido em operação com rampa por zero</span>
                  </div>
                </div>

                <div id="c3-goal-3" class="quest-item">
                  <span class="quest-check">✓</span>
                  <div class="quest-copy">
                    <span class="quest-title">Testar proteção térmica ou Emergência</span>
                    <span class="quest-sub">Simule frequência fora de faixa e corrija (ou E-Stop)</span>
                  </div>
                </div>
              </div>
            </div>

            <button id="c3-btn-finish" class="btn-cta" style="width:100%;justify-content:center;padding:15px" disabled>
              🏆 Concluir Laboratório (+120 XP) →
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

    const isSafe = (f) => f >= 40 && f <= 50;

    function updateGoals() {
      const doneCount = [st.goalNominalRun, st.goalSafeReversal, st.goalBandOrEstop].filter(Boolean).length;
      document.getElementById("c3-goal-count").textContent = `${doneCount} / 3`;
      document.getElementById("c3-goal-1").classList.toggle("done", st.goalNominalRun);
      document.getElementById("c3-goal-2").classList.toggle("done", st.goalSafeReversal);
      document.getElementById("c3-goal-3").classList.toggle("done", st.goalBandOrEstop);
      elBtnFinish.disabled = doneCount < 3;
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
              ctx.showModal({
                tag: "AJUSTE A FREQUÊNCIA",
                html: "<h3>Ainda fora de 40–50 Hz!</h3><p>Traga a frequência para a faixa nominal antes de rearmar o relé térmico FT1.</p>"
              });
              return;
            }
            st.faultTrip = false;
            st.outBandSec = 0;
            st.wasOutBand = false;
            st.goalBandOrEstop = true;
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
        elAlert.innerHTML = `<span>⚠️ <strong>FORA DE FAIXA (${st.freq} Hz):</strong> Risco térmico nos enrolamentos! Disparo FT1 em <strong>${rem}s</strong>.</span>`;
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
      if (running && !safe) {
        st.wasOutBand = true;
      } else if (safe && st.wasOutBand) {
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
        st.activeContactor = "K1";
        if (!isSafe(st.freq)) st.wasOutBand = true;
        updateUI();
      }
    };

    document.getElementById("c3-btn-pause").onclick = () => {
      if (st.activeContactor !== "NONE" || st.reversingTo) {
        st.activeContactor = "NONE";
        st.reversingTo = null;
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
        st.activeContactor = "K2";
      } else {
        const target = st.activeContactor === "K1" ? "K2" : "K1";
        st.activeContactor = "NONE";
        st.reversingTo = target;
        st.rampTimer = 1.2;
      }
      updateUI();
    };

    elBtnEstop.onclick = () => {
      if (!st.estop) {
        st.estop = true;
        st.activeContactor = "NONE";
        st.reversingTo = null;
        st.outBandSec = 0;
        st.goalBandOrEstop = true;
      } else {
        st.estop = false;
      }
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
        getStatus: () => ({ chapter: 3, running: st.activeContactor !== "NONE", freq: st.freq, estop: st.estop, fault: st.faultTrip })
      });
    }

    elBtnFinish.onclick = () => {
      ctx.complete(
        120,
        "<h3>🏆 Jornada Completa no Lab Virtual IIoT / CLP!</h3><p>Você dominou os <strong>3 Capítulos Industriais</strong> (Esteira de Seleção, Bombeamento com Histerese e Reversão Trifásica Anti-Curto)!</p>"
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
          st.activeContactor = nextK;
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
        dir === 0
          ? 0
          : st.freq > 50
          ? 12.5 + (st.freq - 50) * 0.65
          : st.freq < 40
          ? 10.8 + (40 - st.freq) * 0.25
          : 9.4 + (st.freq - 40) * 0.12;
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
            st.activeContactor = "NONE";
            st.faultTrip = true;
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

    updateGoals();
    updateUI();
    rafId = requestAnimationFrame(step);

    ctx.onCleanup(() => {
      if (rafId) cancelAnimationFrame(rafId);
    });
  }

  /* =========================================================================
     REGISTRO DO CENÁRIO 3
     ========================================================================= */
  Lab.Scenarios.register({
    id: "motor",
    chapter: 3,
    title: "Partida e Reversão de Motor Trifásico",
    subtitle: "Intertravamento Cruzado K1 ⊗ K2 • CCM 380V",
    summary: "Implemente partida segura e reversão trifásica sem curto-circuito entre contatores.",
    tags: ["Trifásico 380V", "Intertravamento K1/K2", "Relé Térmico FT1", "NR-12"],
    scene: "assets/scenes/cap3-motor.jpg",
    character: "assets/characters/samuel-apresentando.png",
    speech: "Dois contatores fecharam juntos e queimaram um painel na semana passada. Precisamos de intertravamento cruzado!",
    lead: "Rearme o CCM trifásico, programe o intertravamento passo a passo e opere a reversão segura.",
    briefing: {
      speaker: "samuel",
      role: "Professor de Automação",
      text: "Vamos blindar o CCM 380V com proteção térmica FT1 e intertravamento cruzado K1 ⊗ K2."
    },
    missions: [
      { id: "m1", title: "Quadro NR-12", subtitle: "Cogumelo, relé térmico FT1, chave 380V e relé", etapa: 4, mount: mountMission1 },
      { id: "m2", title: "Programação CLP", subtitle: "3 passos lógicos anti-curto", etapa: 4, mount: mountMission2 },
      { id: "m3", title: "Operação na Fábrica", subtitle: "Reversão segura do motor M3", etapa: 4, mount: mountMission3 }
    ]
  });
})(window);
