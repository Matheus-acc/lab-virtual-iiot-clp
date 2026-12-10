(function (global) {
  const Lab = global.LabIIoT;

  /* =========================================================================
     CAPÍTULO 2 • MISSÃO 1 — QUADRO NR-12 & VÁLVULA DE SUCÇÃO (SKID TQ-02)
     ========================================================================= */
  function mountMission1(slot, ctx) {
    Lab.Engines.mountInteractivePanelNR12(slot, ctx, {
      title: "Missão 1 — Quadro do Skid Hidráulico & NR-12",
      panelCode: "QUADRO SKID-02 • TANQUE TQ-02",
      topicPrefix: "senai/linha2",
      introSpeech:
        "No Skid do Tanque TQ-02, cuidado redobrado: destrave o cogumelo B0, gire o volante da Válvula de Sucção V_SUC para não queimar a bomba a seco, acione a chave geral Q1 e pressione o botão azul do relé até energizar I0.0 no CLP!",
      fieldDevice: {
        type: "valve",
        tag: "V_SUC SUCÇÃO",
        shortTag: "ZS1_SUC",
        name: "Válvula de Sucção",
        actionLabel: "Fechada • Girar Volante",
        okLabel: "Aberta c/ Água (CH2 OK)",
        dropSpeech:
          "Você fechou o volante de sucção V_SUC! A chave fim de curso ZS1 derrubou imediatamente o relé K_NR12 e o borne I0.0 do CLP para salvar a motobomba de girar a seco."
      },
      q1Name: "Disjuntor Geral + 24Vcc",
      q1BlockTitle: "Risco de Cavitação e Giro a Seco (Q1)",
      q1BlockFieldDetail:
        "A <strong>Válvula de Sucção (V_SUC)</strong> ainda está fechada! Energizar o skid sem água na linha de entrada destrói o selo mecânico da motobomba. Gire o volante antes de ligar Q1.",
      q1BlockB0Detail:
        "O <strong>Botão Cogumelo (B0)</strong> do skid ainda está travado! Destrave B0 antes de manobrar Q1.",
      completeModalHtml:
        "<h3>Skid Hidráulico Conectado ao CLP!</h3><p>Linha escorvada com água e borne seguro <code>I0.0 = 1</code> ativo na CPU. Vamos programar a histerese de nível passo a passo!</p>"
    });
  }

  /* =========================================================================
     CAPÍTULO 2 • MISSÃO 2 — PROGRAMAÇÃO CLP PASSO A PASSO (HISTERESE LSL/LSH)
     ========================================================================= */
  function mountMission2(slot, ctx) {
    const TAGS = [
      { v: "NONE", label: "-- Escolher Sinal --" },
      { v: "I0.0", label: "I0.0 (NR-12 + Sucção OK)" },
      { v: "I0.1", label: "I0.1 (Nível Baixo LSL 25%)" },
      { v: "I0.2", label: "I0.2 (Nível Alto LSH 85%)" },
      { v: "Q0.0", label: "Q0.0 (Motobomba P1)" },
      { v: "Q0.1", label: "Q0.1 (Válvula XV1)" }
    ];

    const selTag = (id, cur) =>
      `<select id="${id}">${TAGS.map((o) => `<option value="${o.v}" ${o.v === cur ? "selected" : ""}>${o.label}</option>`).join("")}</select>`;
    const selType = (id, cur) =>
      `<select id="${id}"><option value="NA" ${cur === "NA" ? "selected" : ""}>─┤ ├─ (NA)</option><option value="NF" ${cur === "NF" ? "selected" : ""}>─┤/├─ (NF)</option></select>`;

    const state = {
      n1LowTag: "NONE",
      n1LowType: "NA",
      n1SealTag: "NONE",
      n1SealType: "NA",
      n1SafeTag: "NONE",
      n1SafeType: "NA",
      n1HighTag: "NONE",
      n1HighType: "NA",
      n2SafeTag: "NONE",
      n2SafeType: "NA",
      n2MinTag: "NONE",
      n2MinType: "NA",
      n3Min: "30",
      n3Op: "AND",
      n3Max: "60"
    };

    Lab.Engines.mountStepByStepPLC(slot, ctx, {
      title: "Missão 2 — Programação do CLP (Controle de Nível)",
      plcCode: "CLP TANQUE TQ-02 • OB1",
      topicPrefix: "senai/linha2",
      state,
      ioList: [
        { tag: "I0.0", desc: "NR-12 + Sucção OK", alwaysOn: true },
        { tag: "I0.1", desc: "Sensor LSL (1 = >25%)" },
        { tag: "I0.2", desc: "Sensor LSH (1 = 85%)" },
        { tag: "Q0.0", desc: "Motobomba P1" },
        { tag: "Q0.1", desc: "Libera Válvula XV1" },
        { tag: "M0.1", desc: "Alerta Pressão/Hz" }
      ],
      completeModalHtml:
        "<h3>Malha de Nível Carregada!</h3><p>Histerese <code>LSL / LSH</code> e proteções hidráulicas em modo <strong>RUN</strong>. Vamos operar o tanque TQ-02 na fábrica!</p>",
      steps: [
        {
          tabLabel: "Histerese da Bomba",
          coilTag: "Q0.0",
          highlightTags: ["I0.0", "I0.1", "I0.2", "Q0.0"],
          heading: "Enchimento Automático com Histerese (LSL 25% até LSH 85%)",
          goal: "Parta a bomba Q0.0 quando o tanque estiver vazio (I0.1 = 0, logo NF), mantenha pelo selo Q0.0 (NA), exija I0.0 (NA) e desligue ao bater no topo LSH I0.2 (NF).",
          coachIntro:
            "Passo 1: Histerese clássica! Quando o tanque está vazio (<25%), o sensor I0.1 vale 0 — então use I0.1 em NF para ligar a bomba, Q0.0 (NA) em paralelo como selo, I0.0 (NA) para segurança e I0.2 (NF) para cortar em 85%!",
          renderRung: (s) => `
            <div class="branch-group">
              <span class="branch-label">Nível Baixo + Selo Bomba</span>
              <div class="contact-slot">${selTag("t1-low-tag", s.n1LowTag)} ${selType("t1-low-type", s.n1LowType)}</div>
              <div class="contact-slot">${selTag("t1-seal-tag", s.n1SealTag)} ${selType("t1-seal-type", s.n1SealType)}</div>
            </div>
            <span class="wire"></span>
            <div class="contact-slot">${selTag("t1-safe-tag", s.n1SafeTag)} ${selType("t1-safe-type", s.n1SafeType)}</div>
            <span class="wire"></span>
            <div class="contact-slot">${selTag("t1-high-tag", s.n1HighTag)} ${selType("t1-high-type", s.n1HighType)}</div>
            <span class="wire"></span>
            <div class="coil-node">( Q0.0 • Bomba P1 )</div>
          `,
          bindRung: (s, onEdit) => {
            [
              ["t1-low-tag", "n1LowTag"],
              ["t1-low-type", "n1LowType"],
              ["t1-seal-tag", "n1SealTag"],
              ["t1-seal-type", "n1SealType"],
              ["t1-safe-tag", "n1SafeTag"],
              ["t1-safe-type", "n1SafeType"],
              ["t1-high-tag", "n1HighTag"],
              ["t1-high-type", "n1HighType"]
            ].forEach(([id, k]) => {
              const el = document.getElementById(id);
              if (el) el.onchange = (e) => { s[k] = e.target.value; onEdit(); };
            });
          },
          validate: (s) => {
            const p1 = `${s.n1LowTag}:${s.n1LowType}`;
            const p2 = `${s.n1SealTag}:${s.n1SealType}`;
            const hasLow = p1 === "I0.1:NF" || p2 === "I0.1:NF";
            const hasSeal = p1 === "Q0.0:NA" || p2 === "Q0.0:NA";
            const s1 = `${s.n1SafeTag}:${s.n1SafeType}`;
            const s2 = `${s.n1HighTag}:${s.n1HighType}`;
            const hasSafe = s1 === "I0.0:NA" || s2 === "I0.0:NA";
            const hasHigh = s1 === "I0.2:NF" || s2 === "I0.2:NF";
            if (!hasLow) return { ok: false, msg: "No bloco paralelo, use I0.1 (Nível Baixo LSL) em contato NF ─┤/├─ para fechar quando o tanque estiver abaixo de 25% (I0.1 = 0)." };
            if (!hasSeal) return { ok: false, msg: "Falta o selo de histerese! No segundo ramo paralelo, coloque Q0.0 (Motobomba P1) em modo NA ─┤ ├─ para continuar enchendo até 85%." };
            if (!hasSafe) return { ok: false, msg: "Inclua I0.0 (NR-12 + Sucção OK) em modo NA ─┤ ├─ em série para proteger a bomba!" };
            if (!hasHigh) return { ok: false, msg: "Para evitar transbordo em 85%, coloque I0.2 (Nível Alto LSH) em contato NF ─┤/├─ em série!" };
            return { ok: true, msg: "Histerese perfeita: liga abaixo de 25%, segura pelo selo e corta cravado em 85%!" };
          }
        },
        {
          tabLabel: "Bloqueio Válvula XV1",
          coilTag: "Q0.1",
          highlightTags: ["I0.0", "I0.1", "Q0.1"],
          heading: "Proteção da Válvula de Descarga XV1",
          goal: "Só libere a abertura da válvula de envio Q0.1 quando houver Segurança OK (I0.0 NA) E nível acima do mínimo LSL (I0.1 NA).",
          coachIntro:
            "Passo 2: Se a válvula XV1 abrir com o tanque vazio, entra ar na linha da fábrica! Exija I0.0 (NA) e I0.1 (NA) para liberar Q0.1.",
          renderRung: (s) => `
            <div class="contact-slot">${selTag("t2-safe-tag", s.n2SafeTag)} ${selType("t2-safe-type", s.n2SafeType)}</div>
            <span class="wire"></span>
            <div class="contact-slot">${selTag("t2-min-tag", s.n2MinTag)} ${selType("t2-min-type", s.n2MinType)}</div>
            <span class="wire"></span>
            <div class="coil-node">( Q0.1 • Libera XV1 )</div>
          `,
          bindRung: (s, onEdit) => {
            [
              ["t2-safe-tag", "n2SafeTag"],
              ["t2-safe-type", "n2SafeType"],
              ["t2-min-tag", "n2MinTag"],
              ["t2-min-type", "n2MinType"]
            ].forEach(([id, k]) => {
              const el = document.getElementById(id);
              if (el) el.onchange = (e) => { s[k] = e.target.value; onEdit(); };
            });
          },
          validate: (s) => {
            const a = `${s.n2SafeTag}:${s.n2SafeType}`;
            const b = `${s.n2MinTag}:${s.n2MinType}`;
            if (!((a === "I0.0:NA" || b === "I0.0:NA") && (a === "I0.1:NA" || b === "I0.1:NA"))) {
              return { ok: false, msg: "Combine I0.0 (NR-12 + Sucção OK) em NA ─┤ ├─ com I0.1 (Nível Baixo LSL) em NA ─┤ ├─ para só permitir descarga quando houver água acima de 25%!" };
            }
            return { ok: true, msg: "Válvula XV1 protegida contra descarga a vazio!" };
          }
        },
        {
          tabLabel: "Pressão 40–50 Hz",
          coilTag: "M0.1",
          highlightTags: ["Q0.0", "M0.1"],
          heading: "Supervisão Hidráulica do Inversor (40 a 50 Hz)",
          goal: "Dispare o alerta M0.1 se a bomba operar em baixa pressão (< 40 Hz) OU sobrepressão (> 50 Hz).",
          coachIntro:
            "Passo 3: Abaixo de 40 Hz a bomba não vence a coluna d'água; acima de 50 Hz força os flanges. Monte a janela com OU (OR)!",
          renderRung: (s) => `
            <div class="contact-fixed">─┤ ├─ &nbsp;Q0.0</div>
            <span class="wire"></span>
            <div class="contact-slot">
              <span>FREQ &lt;</span>
              <select id="t3-min">
                <option value="30" ${s.n3Min === "30" ? "selected" : ""}>30 Hz</option>
                <option value="40" ${s.n3Min === "40" ? "selected" : ""}>40 Hz</option>
                <option value="45" ${s.n3Min === "45" ? "selected" : ""}>45 Hz</option>
              </select>
            </div>
            <div class="contact-slot">
              <select id="t3-op">
                <option value="AND" ${s.n3Op === "AND" ? "selected" : ""}>E (AND)</option>
                <option value="OR" ${s.n3Op === "OR" ? "selected" : ""}>OU (OR)</option>
              </select>
            </div>
            <div class="contact-slot">
              <span>FREQ &gt;</span>
              <select id="t3-max">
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
              ["t3-min", "n3Min"],
              ["t3-op", "n3Op"],
              ["t3-max", "n3Max"]
            ].forEach(([id, k]) => {
              const el = document.getElementById(id);
              if (el) el.onchange = (e) => { s[k] = e.target.value; onEdit(); };
            });
          },
          validate: (s) => {
            if (s.n3Min !== "40" || s.n3Max !== "50") return { ok: false, msg: "Ajuste os limites para < 40 Hz e > 50 Hz." };
            if (s.n3Op !== "OR") return { ok: false, msg: "Troque E (AND) por OU (OR) para detectar desvios nos dois extremos da faixa!" };
            return { ok: true, msg: "Supervisão hidráulica 40–50 Hz validada!" };
          }
        }
      ]
    });
  }

  /* =========================================================================
     CAPÍTULO 2 • MISSÃO 3 — OPERAÇÃO NA FÁBRICA (TANQUE AMPLIADO, SEM LOG)
     ========================================================================= */
  function mountMission3(slot, ctx) {
    ctx.clearLogs();

    const st = {
      pumpRunning: false,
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
      role: "Professor de Automação",
      text:
        "Tanque TQ-02 na tela! Ligue a motobomba P1 entre 40 e 50 Hz para encher até o corte automático em 85% (LSH), abra a válvula XV1 para enviar líquido à linha e teste a proteção fora da faixa segura!",
      autoHideMs: 9000
    });

    slot.innerHTML = `
      <div class="hmi-layout">
        <div class="hmi-tablet">
          <div class="hmi-header">
            <div class="hmi-title-group">
              <strong>Estação Linha 02 — Bombeamento e Tanque TQ-02</strong>
              <small>MOTOBOMBA P1 + SENSORES LSL/LSH + VÁLVULA XV1</small>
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

              <!-- Torre Andon -->
              <g transform="translate(52, 22)">
                <rect x="-7" y="54" width="14" height="50" fill="#334155"/>
                <rect x="-11" y="0" width="22" height="56" rx="5" fill="#0f172a" stroke="#475569" stroke-width="1.5"/>
                <circle id="c2-andon-r" cx="0" cy="11" r="6" fill="#3f1515"/>
                <circle id="c2-andon-y" cx="0" cy="28" r="6" fill="#42320d"/>
                <circle id="c2-andon-g" cx="0" cy="45" r="6" fill="#0d3828"/>
              </g>

              <!-- Tubulação de Recalque -->
              <path d="M 145 202 L 205 202 L 205 32 L 348 32 L 348 56" fill="none" stroke="#334155" stroke-width="15" stroke-linejoin="round"/>
              <path id="c2-pipe-in" d="M 145 202 L 205 202 L 205 32 L 348 32 L 348 56" fill="none" stroke="#0f172a" stroke-width="8" stroke-dasharray="12 10"/>

              <!-- Tubulação de Descarga -->
              <path d="M 476 232 L 680 232" fill="none" stroke="#334155" stroke-width="15"/>
              <path id="c2-pipe-out" d="M 476 232 L 680 232" fill="none" stroke="#0f172a" stroke-width="8" stroke-dasharray="12 10"/>

              <!-- Motobomba Centrífuga P1 Ampliada -->
              <rect x="60" y="246" width="94" height="18" rx="4" fill="#334155"/>
              <circle cx="107" cy="206" r="38" fill="#1e3a8a" stroke="#60a5fa" stroke-width="3"/>
              <g id="c2-pump-rotor" transform="translate(107, 206)">
                <circle r="24" fill="#0b1324" stroke="#38bdf8" stroke-width="2"/>
                <line x1="-18" y1="0" x2="18" y2="0" stroke="#38bdf8" stroke-width="3.5" stroke-linecap="round"/>
                <line x1="0" y1="-18" x2="0" y2="18" stroke="#38bdf8" stroke-width="3.5" stroke-linecap="round"/>
                <circle r="5" fill="#ffffff"/>
              </g>
              <text x="107" y="284" fill="#93c5fd" font-size="11" font-weight="bold" font-family="monospace" text-anchor="middle">MOTOBOMBA P1</text>

              <!-- Tanque Industrial TQ-02 (x=256..476, y=54..252 -> altura líquida 190px, base y=248) -->
              <rect x="256" y="54" width="220" height="200" rx="12" fill="url(#tankMetal)" stroke="#64748b" stroke-width="3"/>
              <rect id="c2-water-rect" x="261" y="214" width="210" height="34" rx="5" fill="url(#waterGrad)"/>

              <!-- LSH 85% (y = 248 - 0.85*188 = 88) -->
              <line x1="261" y1="88" x2="471" y2="88" stroke="#f59e0b" stroke-width="1.8" stroke-dasharray="6 4"/>
              <circle id="c2-led-lsh" cx="494" cy="88" r="7" fill="#334155" stroke="#94a3b8" stroke-width="1.5"/>
              <text x="508" y="92" fill="#fcd34d" font-size="11" font-weight="bold" font-family="monospace">LSH 85% (TOPO)</text>

              <!-- LSL 25% (y = 248 - 0.25*188 = 201) -->
              <line x1="261" y1="201" x2="471" y2="201" stroke="#38bdf8" stroke-width="1.8" stroke-dasharray="6 4"/>
              <circle id="c2-led-lsl" cx="494" cy="201" r="7" fill="#334155" stroke="#94a3b8" stroke-width="1.5"/>
              <text x="508" y="205" fill="#7dd3fc" font-size="11" font-weight="bold" font-family="monospace">LSL 25% (MÍN.)</text>

              <!-- Mostrador Digital no Tanque -->
              <rect x="312" y="128" width="108" height="46" rx="8" fill="rgba(6,11,22,0.86)" stroke="#38bdf8" stroke-width="1.5"/>
              <text id="c2-svg-level" x="366" y="158" fill="#ffffff" font-size="21" font-weight="bold" font-family="monospace" text-anchor="middle">18%</text>

              <!-- Válvula Solenoide XV1 -->
              <g transform="translate(585, 232)">
                <rect x="-16" y="-38" width="32" height="20" rx="4" fill="#1e293b" stroke="#60a5fa" stroke-width="1.8"/>
                <line x1="0" y1="-18" x2="0" y2="0" stroke="#94a3b8" stroke-width="3"/>
                <polygon id="c2-valve-body" points="-18,-12 0,0 -18,12 18,-12 0,0 18,12" fill="#ef4444" stroke="#ffffff" stroke-width="1.4"/>
              </g>
              <text id="c2-valve-lbl" x="585" y="257" fill="#fca5a5" font-size="11" font-weight="bold" font-family="monospace" text-anchor="middle">XV1: FECHADA</text>
            </svg>
          </div>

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
                    <span class="quest-sub">Opere a bomba entre 40 e 50 Hz até atingir LSH</span>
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
                    <span class="quest-sub">Envie líquido para a fábrica (nível &gt; 25%) ou E-Stop</span>
                  </div>
                </div>
              </div>
            </div>

            <button id="c2-btn-finish" class="btn-cta" style="width:100%;justify-content:center;padding:15px" disabled>
              🏆 Concluir Capítulo 2 (+120 XP) →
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

    const isSafe = (f) => f >= 40 && f <= 50;

    function updateGoals() {
      const doneCount = [st.goalFilledHigh, st.goalBandHandled, st.goalValveOrEstop].filter(Boolean).length;
      document.getElementById("c2-goal-count").textContent = `${doneCount} / 3`;
      document.getElementById("c2-goal-1").classList.toggle("done", st.goalFilledHigh);
      document.getElementById("c2-goal-2").classList.toggle("done", st.goalBandHandled);
      document.getElementById("c2-goal-3").classList.toggle("done", st.goalValveOrEstop);
      elBtnFinish.disabled = doneCount < 3;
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
      elValveLbl.textContent = st.valveOpen ? "XV1: ABERTA" : "XV1: FECHADA";
      elValveLbl.setAttribute("fill", st.valveOpen ? "#6ee7b7" : "#fca5a5");

      const m01 = st.pumpRunning && !safe;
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
        elAlert.innerHTML = `<span>🛑 <strong>EMERGÊNCIA ATUADA!</strong> Bomba desligada e válvula XV1 fechada imediatamente.</span>`;
      } else if (st.faultTrip) {
        elBadge.className = "plc-badge fault";
        elBadge.textContent = "DESARME PRESSÃO";
        elBtnEstop.textContent = "🛑 Emergência";
        elBtnEstop.classList.remove("active-estop");
        elAlert.className = "hmi-alert-banner crit";
        elAlert.innerHTML = `
          <span>⚠️ <strong>PROTEÇÃO DA BOMBA ATUOU:</strong> Ajuste a frequência para <strong>40–50 Hz</strong> e clique em Rearmar.</span>
          <button id="c2-reset-trip" class="btn-primary btn-sm">Rearmar Bomba</button>`;
        const btnR = document.getElementById("c2-reset-trip");
        if (btnR) {
          btnR.onclick = () => {
            if (!isSafe(st.freq)) {
              ctx.showModal({
                tag: "AJUSTE O SETPOINT",
                html: "<h3>Frequência fora de 40–50 Hz!</h3><p>Volte o controle para a faixa nominal antes de rearmar a motobomba.</p>"
              });
              return;
            }
            st.faultTrip = false;
            st.outBandSec = 0;
            st.wasOutBand = false;
            st.goalBandHandled = true;
            updateGoals();
            updateUI();
          };
        }
      } else if (st.pumpRunning && !safe) {
        elBadge.className = "plc-badge warn";
        elBadge.textContent = "ALERTA PRESSÃO";
        elBtnEstop.textContent = "🛑 Emergência";
        elBtnEstop.classList.remove("active-estop");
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
      if (st.pumpRunning && !safe) {
        st.wasOutBand = true;
      } else if (safe && st.wasOutBand) {
        st.wasOutBand = false;
        st.outBandSec = 0;
        st.goalBandHandled = true;
      }
      updateGoals();
      updateUI();
    }

    document.getElementById("c2-btn-start").onclick = () => {
      if (st.estop || st.faultTrip) return;
      if (st.level >= 85) {
        ctx.setDialogue({
          speaker: "samuel",
          role: "Professor de Automação",
          text: "O tanque já bateu em 85% (LSH) e o seu CLP bloqueou o transbordo! Abra a Válvula XV1 para consumir um pouco de água antes de religar a bomba.",
          autoHideMs: 6500
        });
        return;
      }
      st.pumpRunning = true;
      if (!isSafe(st.freq)) st.wasOutBand = true;
      updateUI();
    };

    document.getElementById("c2-btn-pause").onclick = () => {
      if (st.pumpRunning) {
        st.pumpRunning = false;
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
      if (!st.valveOpen && st.level < 25) {
        ctx.setDialogue({
          speaker: "samuel",
          role: "Professor de Automação",
          text: "Intertravamento atuou! Como o nível está abaixo de 25% (LSL), o CLP impediu abrir a válvula XV1 para não mandar ar para a tubulação. Encha o tanque primeiro!",
          autoHideMs: 6500
        });
        return;
      }
      st.valveOpen = !st.valveOpen;
      st.goalValveOrEstop = true;
      updateGoals();
      updateUI();
    };

    elBtnEstop.onclick = () => {
      if (!st.estop) {
        st.estop = true;
        st.pumpRunning = false;
        st.valveOpen = false;
        st.outBandSec = 0;
        st.goalValveOrEstop = true;
      } else {
        st.estop = false;
      }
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
        getStatus: () => ({ chapter: 2, running: st.pumpRunning, freq: st.freq, estop: st.estop, fault: st.faultTrip })
      });
    }

    elBtnFinish.onclick = () => {
      ctx.complete(
        120,
        "<h3>🏆 Capítulo 2 Dominado!</h3><p>Tanque TQ-02 estabilizado sem transbordo e sem giro a seco! O desafio final — <strong>Capítulo 3 (Partida e Reversão Trifásica)</strong> — está liberado!</p>"
      );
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

        const fillRate = (st.freq / 45) * 15.0;
        st.level = Math.min(96, st.level + fillRate * dt);

        if (!isSafe(st.freq)) {
          st.outBandSec += dt;
          if (st.outBandSec >= 4.5) {
            st.pumpRunning = false;
            st.faultTrip = true;
            updateUI();
          }
        } else {
          st.outBandSec = Math.max(0, st.outBandSec - dt * 2);
        }

        if (st.level >= 85) {
          st.level = 85.2;
          st.pumpRunning = false;
          if (isSafe(st.freq)) st.goalFilledHigh = true;
          updateGoals();
          updateUI();
        }
      } else {
        elPipeIn.setAttribute("stroke", "#0f172a");
      }

      if (st.valveOpen && !st.estop) {
        st.level = Math.max(0, st.level - 12.0 * dt);
        elPipeOut.setAttribute("stroke", "#38bdf8");
        elPipeOut.setAttribute("stroke-dashoffset", ((-now / 20) % 22).toFixed(1));
        if (st.level < 24.5) {
          st.valveOpen = false;
          updateUI();
        }
      } else {
        elPipeOut.setAttribute("stroke", "#0f172a");
      }

      const h = Math.max(3, (st.level / 100) * 188);
      const y = 248 - h;
      elWater.setAttribute("y", y.toFixed(1));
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

    updateGoals();
    updateUI();
    rafId = requestAnimationFrame(step);

    ctx.onCleanup(() => {
      if (rafId) cancelAnimationFrame(rafId);
    });
  }

  /* =========================================================================
     REGISTRO DO CENÁRIO 2
     ========================================================================= */
  Lab.Scenarios.register({
    id: "tank",
    chapter: 2,
    title: "Bombeamento e Nível de Tanque",
    subtitle: "Sensores LSL/LSH • Motobomba • Válvula XV1",
    summary: "Controle o enchimento do tanque industrial sem transbordar e sem operar a bomba a seco.",
    tags: ["Histerese LSL/LSH", "Motobomba", "Válvula XV1", "NR-12"],
    scene: "assets/scenes/cap2-tanque.jpg",
    character: "assets/characters/samuel-apresentando.png",
    speech: "O tanque TQ-02 transbordou duas vezes essa semana. Vamos implementar controle de nível com histerese!",
    lead: "Alinhe a sucção no quadro NR-12, programe a histerese passo a passo e opere o tanque TQ-02.",
    briefing: {
      speaker: "samuel",
      role: "Professor de Automação",
      text: "Vamos proteger a motobomba P1 e automatizar o nível entre 25% e 85%."
    },
    missions: [
      { id: "m1", title: "Quadro NR-12", subtitle: "Cogumelo, sucção V_SUC, chave geral e relé", etapa: 4, mount: mountMission1 },
      { id: "m2", title: "Programação CLP", subtitle: "3 passos lógicos de histerese", etapa: 4, mount: mountMission2 },
      { id: "m3", title: "Operação na Fábrica", subtitle: "Supervisório do tanque TQ-02", etapa: 4, mount: mountMission3 }
    ]
  });
})(window);
