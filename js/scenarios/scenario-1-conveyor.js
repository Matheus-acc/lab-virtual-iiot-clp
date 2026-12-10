(function (global) {
  const Lab = global.LabIIoT;

  /* =========================================================================
     CAPÍTULO 1 • MISSÃO 1 — QUADRO ELÉTRICO FÍSICO NR-12 (ESTEIRA)
     ========================================================================= */
  function mountMission1(slot, ctx) {
    Lab.Engines.mountInteractivePanelNR12(slot, ctx, {
      title: "Missão 1 — Quadro de Comando & Segurança NR-12",
      panelCode: "QUADRO QGBT-01 • LINHA ESTEIRA",
      topicPrefix: "senai/linha1",
      introSpeech:
        "Aqui está o quadro real da Esteira! Destrave o cogumelo vermelho B0, deslize a grade acrílica do desviador até fechar o sensor S_NR12, gire a chave geral Q1 para I e aperte o botão azul do relé para enviar 24V ao borne I0.0 do CLP!",
      fieldDevice: {
        type: "guard",
        tag: "S_NR12 GRADE",
        shortTag: "S_NR12",
        name: "Grade do Desviador",
        actionLabel: "Aberta • Clique p/ Fechar",
        okLabel: "Trancada (CH2 OK)",
        dropSpeech:
          "A grade móvel S_NR12 foi aberta! Veja que o canal CH2 apagou e o relé cortou imediatamente o borne I0.0 do CLP para ninguém se machucar no pistão."
      },
      q1Name: "Seccionadora + Fonte 24V",
      q1BlockTitle: "Risco na Energização da Esteira (Q1)",
      q1BlockFieldDetail:
        "A <strong>Grade Acrílica do Desviador (S_NR12)</strong> ainda está aberta! Feche a barreira física antes de girar a chave geral Q1 para a posição I.",
      q1BlockB0Detail:
        "O <strong>Botão Cogumelo de Emergência (B0)</strong> ainda está afundado/travado! Gire e destrave B0 antes de energizar o quadro.",
      completeModalHtml:
        "<h3>Quadro NR-12 Conectado ao CLP!</h3><p>O barramento 24Vcc energizou a CPU e o sinal seguro <code>I0.0 = 1</code> já está aceso no borne de entrada. Vamos programar o CLP passo a passo!</p>"
    });
  }

  /* =========================================================================
     CAPÍTULO 1 • MISSÃO 2 — PROGRAMAÇÃO CLP (1 NETWORK POR VEZ)
     ========================================================================= */
  function mountMission2(slot, ctx) {
    const TAG_OPTIONS = [
      { v: "NONE", label: "-- Escolher Sinal --" },
      { v: "I0.0", label: "I0.0 (NR-12 Segura)" },
      { v: "I0.1", label: "I0.1 (Botão Iniciar)" },
      { v: "I0.2", label: "I0.2 (Botão Pausar)" },
      { v: "I0.3", label: "I0.3 (Sensor Metal S1)" },
      { v: "Q0.0", label: "Q0.0 (Motor Esteira)" },
      { v: "Q0.1", label: "Q0.1 (Pistão Y1)" }
    ];

    const selTag = (id, cur) =>
      `<select id="${id}">${TAG_OPTIONS.map((o) => `<option value="${o.v}" ${o.v === cur ? "selected" : ""}>${o.label}</option>`).join("")}</select>`;
    const selType = (id, cur) =>
      `<select id="${id}"><option value="NA" ${cur === "NA" ? "selected" : ""}>─┤ ├─ (NA)</option><option value="NF" ${cur === "NF" ? "selected" : ""}>─┤/├─ (NF)</option></select>`;

    const state = {
      n1SealTag: "NONE",
      n1SealType: "NA",
      n1SafeTag: "NONE",
      n1SafeType: "NA",
      n1StopTag: "NONE",
      n1StopType: "NA",
      n2RunTag: "NONE",
      n2RunType: "NA",
      n2SensTag: "NONE",
      n2SensType: "NA",
      n3Min: "30",
      n3Op: "AND",
      n3Max: "60"
    };

    Lab.Engines.mountStepByStepPLC(slot, ctx, {
      title: "Missão 2 — Programação do CLP (Passo a Passo)",
      plcCode: "CLP ESTEIRA • OB1",
      topicPrefix: "senai/linha1",
      state,
      ioList: [
        { tag: "I0.0", desc: "Relé NR-12 OK", alwaysOn: true },
        { tag: "I0.1", desc: "Pulso Iniciar" },
        { tag: "I0.2", desc: "Comando Pausar" },
        { tag: "I0.3", desc: "Sensor Indutivo S1" },
        { tag: "Q0.0", desc: "Motor / Inversor" },
        { tag: "Q0.1", desc: "Pistão Desviador Y1" },
        { tag: "M0.1", desc: "Alerta Fora de Faixa" }
      ],
      completeModalHtml:
        "<h3>Programa Carregado na CPU!</h3><p>As 3 etapas lógicas entraram em modo <strong>RUN</strong>. Agora assuma a operação da Esteira na fábrica!</p>",
      steps: [
        {
          tabLabel: "Partida do Motor",
          coilTag: "Q0.0",
          highlightTags: ["I0.0", "I0.1", "I0.2", "Q0.0"],
          heading: "Acionamento do Motor com Selo e Segurança",
          goal: "Mantenha o motor Q0.0 ligado após o pulso de I0.1 (contato de selo), exigindo NR-12 ativa (I0.0) e desligando ao pausar (I0.2).",
          coachIntro:
            "Vamos programar uma etapa de cada vez! Primeiro o Motor da Esteira (Q0.0): coloque o selo de Q0.0 em paralelo com o botão Iniciar, exija a segurança I0.0 (NA) e corte com Pausar I0.2 (NF).",
          renderRung: (s) => `
            <div class="branch-group">
              <span class="branch-label">Partida + Retenção (Selo)</span>
              <div class="contact-fixed">─┤ ├─ &nbsp;I0.1 (Iniciar)</div>
              <div class="contact-slot">${selTag("s1-seal-tag", s.n1SealTag)} ${selType("s1-seal-type", s.n1SealType)}</div>
            </div>
            <span class="wire"></span>
            <div class="contact-slot">${selTag("s1-safe-tag", s.n1SafeTag)} ${selType("s1-safe-type", s.n1SafeType)}</div>
            <span class="wire"></span>
            <div class="contact-slot">${selTag("s1-stop-tag", s.n1StopTag)} ${selType("s1-stop-type", s.n1StopType)}</div>
            <span class="wire"></span>
            <div class="coil-node">( Q0.0 • Motor )</div>
          `,
          bindRung: (s, onEdit) => {
            [
              ["s1-seal-tag", "n1SealTag"],
              ["s1-seal-type", "n1SealType"],
              ["s1-safe-tag", "n1SafeTag"],
              ["s1-safe-type", "n1SafeType"],
              ["s1-stop-tag", "n1StopTag"],
              ["s1-stop-type", "n1StopType"]
            ].forEach(([id, k]) => {
              const el = document.getElementById(id);
              if (el) el.onchange = (e) => { s[k] = e.target.value; onEdit(); };
            });
          },
          validate: (s) => {
            const sealOk = s.n1SealTag === "Q0.0" && s.n1SealType === "NA";
            const a = `${s.n1SafeTag}:${s.n1SafeType}`;
            const b = `${s.n1StopTag}:${s.n1StopType}`;
            const hasSafe = a === "I0.0:NA" || b === "I0.0:NA";
            const hasStop = a === "I0.2:NF" || b === "I0.2:NF";
            if (!sealOk) return { ok: false, msg: "Falta o contato de selo! Em paralelo com I0.1, selecione Q0.0 (Motor Esteira) em modo NA ─┤ ├─ para a esteira não parar ao soltar o botão." };
            if (!hasSafe) return { ok: false, msg: "Cadê a proteção NR-12? Em um dos contatos em série, coloque I0.0 (NR-12 Segura) em modo NA ─┤ ├─." };
            if (!hasStop) return { ok: false, msg: "Para o comando Pausar (I0.2) desligar o selo do motor, selecione I0.2 em contato Normalmente Fechado ─┤/├─ (NF)!" };
            return { ok: true, msg: "Partida com selo Q0.0, permissão I0.0 e corte por pausa I0.2 funcionando perfeitamente!" };
          }
        },
        {
          tabLabel: "Seleção de Metal",
          coilTag: "Q0.1",
          highlightTags: ["I0.3", "Q0.0", "Q0.1"],
          heading: "Atuação do Pistão Desviador de Metais (Y1)",
          goal: "Acione o cilindro desviador Q0.1 somente quando a esteira estiver em movimento (Q0.0) E o sensor indutivo S1 (I0.3) detectar metal.",
          coachIntro:
            "Passo 2! Agora programe o pistão desviador Y1 (Q0.1): ele só deve empurrar quando o motor Q0.0 estiver rodando E o sensor indutivo I0.3 detectar peça metálica!",
          renderRung: (s) => `
            <div class="contact-slot">${selTag("s2-run-tag", s.n2RunTag)} ${selType("s2-run-type", s.n2RunType)}</div>
            <span class="wire"></span>
            <div class="contact-slot">${selTag("s2-sens-tag", s.n2SensTag)} ${selType("s2-sens-type", s.n2SensType)}</div>
            <span class="wire"></span>
            <div class="coil-node">( Q0.1 • Pistão Y1 )</div>
          `,
          bindRung: (s, onEdit) => {
            [
              ["s2-run-tag", "n2RunTag"],
              ["s2-run-type", "n2RunType"],
              ["s2-sens-tag", "n2SensTag"],
              ["s2-sens-type", "n2SensType"]
            ].forEach(([id, k]) => {
              const el = document.getElementById(id);
              if (el) el.onchange = (e) => { s[k] = e.target.value; onEdit(); };
            });
          },
          validate: (s) => {
            const a = `${s.n2RunTag}:${s.n2RunType}`;
            const b = `${s.n2SensTag}:${s.n2SensType}`;
            const hasMotor = a === "Q0.0:NA" || b === "Q0.0:NA";
            const hasSensor = a === "I0.3:NA" || b === "I0.3:NA";
            if (!hasMotor) return { ok: false, msg: "Inclua Q0.0 (Motor Esteira) em contato NA ─┤ ├─ para impedir que o pistão dispare com a esteira parada!" };
            if (!hasSensor) return { ok: false, msg: "Inclua I0.3 (Sensor Metal S1) em contato NA ─┤ ├─ para desviar apenas as peças metálicas!" };
            return { ok: true, msg: "Seleção indutiva calibrada! Plásticos seguem reto e metais são desviados por Q0.1." };
          }
        },
        {
          tabLabel: "Proteção 40–50 Hz",
          coilTag: "M0.1",
          highlightTags: ["Q0.0", "M0.1"],
          heading: "Proteção de Faixa Segura do Inversor (40 a 50 Hz)",
          goal: "Ative o alerta M0.1 caso o inversor opere abaixo de 40 Hz OU acima de 50 Hz.",
          coachIntro:
            "Último passo! O motor só trabalha redondo entre 40 e 50 Hz. Configure os limites e escolha com cuidado entre E (AND) e OU (OR)!",
          renderRung: (s) => `
            <div class="contact-fixed">─┤ ├─ &nbsp;Q0.0</div>
            <span class="wire"></span>
            <div class="contact-slot">
              <span>FREQ &lt;</span>
              <select id="s3-min">
                <option value="30" ${s.n3Min === "30" ? "selected" : ""}>30 Hz</option>
                <option value="40" ${s.n3Min === "40" ? "selected" : ""}>40 Hz</option>
                <option value="45" ${s.n3Min === "45" ? "selected" : ""}>45 Hz</option>
              </select>
            </div>
            <div class="contact-slot">
              <select id="s3-op">
                <option value="AND" ${s.n3Op === "AND" ? "selected" : ""}>E (AND)</option>
                <option value="OR" ${s.n3Op === "OR" ? "selected" : ""}>OU (OR)</option>
              </select>
            </div>
            <div class="contact-slot">
              <span>FREQ &gt;</span>
              <select id="s3-max">
                <option value="45" ${s.n3Max === "45" ? "selected" : ""}>45 Hz</option>
                <option value="50" ${s.n3Max === "50" ? "selected" : ""}>50 Hz</option>
                <option value="60" ${s.n3Max === "60" ? "selected" : ""}>60 Hz</option>
              </select>
            </div>
            <span class="wire"></span>
            <div class="coil-node">( M0.1 • Alerta Hz )</div>
          `,
          bindRung: (s, onEdit) => {
            [
              ["s3-min", "n3Min"],
              ["s3-op", "n3Op"],
              ["s3-max", "n3Max"]
            ].forEach(([id, k]) => {
              const el = document.getElementById(id);
              if (el) el.onchange = (e) => { s[k] = e.target.value; onEdit(); };
            });
          },
          validate: (s) => {
            if (s.n3Min !== "40" || s.n3Max !== "50") {
              return { ok: false, msg: "Ajuste os dois comparadores exatamente para os limites da faixa nominal segura: < 40 Hz e > 50 Hz." };
            }
            if (s.n3Op !== "OR") {
              return { ok: false, msg: "Pegadinha clássica! Com E (AND), a frequência teria que ser menor que 40 e maior que 50 ao mesmo tempo (impossível!). Use OU (OR)." };
            }
            return { ok: true, msg: "Proteção de janela 40–50 Hz validada com lógica OU (OR)!" };
          }
        }
      ]
    });
  }

  /* =========================================================================
     CAPÍTULO 1 • MISSÃO 3 — OPERAÇÃO NA FÁBRICA (ESTEIRA AMPLIADA, SEM LOG)
     ========================================================================= */
  function mountMission3(slot, ctx) {
    ctx.clearLogs();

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
      role: "Professor de Automação",
      text:
        "Estamos diante da Esteira na fábrica! Ligue o sistema entre 40 e 50 Hz para separar 4 peças, faça um teste tirando a frequência da faixa segura (e corrigindo antes do desarme!) e experimente a reversão ou emergência.",
      autoHideMs: 9000
    });

    slot.innerHTML = `
      <div class="hmi-layout">
        <!-- ESTAÇÃO PRINCIPAL COM A MÁQUINA EM DESTAQUE -->
        <div class="hmi-tablet">
          <div class="hmi-header">
            <div class="hmi-title-group">
              <strong>Estação Linha 01 — Esteira de Seleção Industrial</strong>
              <small>INVERSOR DE FREQUÊNCIA • SENSOR S1 + DESVIADOR Y1</small>
            </div>
            <span id="c1-plc-badge" class="plc-badge stop">PARADA</span>
          </div>

          <div id="c1-alert-box" class="hmi-alert-banner warn hidden"></div>

          <!-- PLANTA INDUSTRIAL SVG AMPLIADA -->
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

              <!-- Ambiente de Galpão Industrial -->
              <rect width="720" height="300" fill="url(#c1Bg)"/>
              <line x1="0" y1="262" x2="720" y2="262" stroke="#1e3a5f" stroke-width="3"/>
              <!-- Vigas de fundo do galpão -->
              <line x1="110" y1="0" x2="110" y2="262" stroke="#111e36" stroke-width="8"/>
              <line x1="360" y1="0" x2="360" y2="262" stroke="#111e36" stroke-width="8"/>
              <line x1="610" y1="0" x2="610" y2="262" stroke="#111e36" stroke-width="8"/>

              <!-- Torre Luminosa Andon da Máquina -->
              <g transform="translate(82, 22)">
                <rect x="-8" y="54" width="16" height="46" fill="#334155"/>
                <rect x="-11" y="0" width="22" height="56" rx="5" fill="#0f172a" stroke="#475569" stroke-width="1.5"/>
                <circle id="c1-andon-r" cx="0" cy="11" r="6" fill="#3f1515"/>
                <circle id="c1-andon-y" cx="0" cy="28" r="6" fill="#42320d"/>
                <circle id="c1-andon-g" cx="0" cy="45" r="6" fill="#0d3828"/>
              </g>

              <!-- Pés / Cavaletes Metálicos da Esteira -->
              <line x1="190" y1="176" x2="175" y2="262" stroke="#334155" stroke-width="7"/>
              <line x1="550" y1="176" x2="565" y2="262" stroke="#334155" stroke-width="7"/>

              <!-- Coletor de Metais (Desvio Y1) -->
              <rect x="380" y="206" width="116" height="54" rx="8" fill="#0f1b31" stroke="#38bdf8" stroke-width="2"/>
              <text x="438" y="226" fill="#7dd3fc" font-size="11" font-weight="bold" font-family="monospace" text-anchor="middle">LOTE METÁLICO</text>
              <text id="c1-svg-metal-cnt" x="438" y="248" fill="#ffffff" font-size="18" font-weight="bold" font-family="monospace" text-anchor="middle">0 pçs</text>

              <!-- Coletor de Polímeros (Final da Esteira) -->
              <rect x="602" y="180" width="102" height="80" rx="8" fill="#0d1f26" stroke="#10b981" stroke-width="2"/>
              <text x="653" y="206" fill="#6ee7b7" font-size="11" font-weight="bold" font-family="monospace" text-anchor="middle">POLÍMEROS</text>
              <text id="c1-svg-plastic-cnt" x="653" y="238" fill="#ffffff" font-size="18" font-weight="bold" font-family="monospace" text-anchor="middle">0 pçs</text>

              <!-- Cilindro Pneumático Desviador Y1 (Q0.1) -->
              <rect x="415" y="18" width="46" height="54" rx="6" fill="#1e293b" stroke="#60a5fa" stroke-width="2"/>
              <text x="438" y="13" fill="#93c5fd" font-size="10.5" font-family="monospace" text-anchor="middle">PISTÃO Y1 (Q0.1)</text>
              <g id="c1-pusher" transform="translate(0, 0)">
                <rect x="432" y="72" width="12" height="36" fill="#cbd5e1"/>
                <rect x="418" y="104" width="40" height="12" rx="3" fill="#f59e0b"/>
              </g>

              <!-- Sensor Indutivo S1 (I0.3) -->
              <rect x="322" y="46" width="30" height="48" rx="5" fill="#1e293b" stroke="#38bdf8" stroke-width="2"/>
              <circle id="c1-sensor-led" cx="337" cy="60" r="6" fill="#334155"/>
              <line id="c1-sensor-beam" x1="337" y1="94" x2="337" y2="140" stroke="#334155" stroke-width="3" stroke-dasharray="5 4"/>
              <text x="337" y="38" fill="#38bdf8" font-size="10.5" font-weight="bold" font-family="monospace" text-anchor="middle">SENSOR S1</text>

              <!-- Estrutura da Esteira Ampliada -->
              <rect x="144" y="138" width="446" height="40" rx="20" fill="url(#beltGrad)" stroke="#64748b" stroke-width="2.5"/>
              <line id="c1-belt-top" x1="164" y1="138" x2="570" y2="138" stroke="#38bdf8" stroke-width="3.5" stroke-dasharray="16 12"/>
              <line id="c1-belt-bot" x1="164" y1="178" x2="570" y2="178" stroke="#475569" stroke-width="2.5" stroke-dasharray="16 12"/>

              <!-- Roletes -->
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

              <!-- Camada das Peças -->
              <g id="c1-parts-layer"></g>

              <!-- Motor Trifásico Industrial em Destaque -->
              <rect x="26" y="192" width="100" height="70" rx="4" fill="#172033" stroke="#334155" stroke-width="1.5"/>
              <rect x="28" y="118" width="90" height="76" rx="10" fill="#1e3a8a" stroke="#60a5fa" stroke-width="2.5"/>
              <line x1="40" y1="130" x2="106" y2="130" stroke="#93c5fd" stroke-width="1.8" opacity="0.45"/>
              <line x1="40" y1="142" x2="106" y2="142" stroke="#93c5fd" stroke-width="1.8" opacity="0.45"/>
              <line x1="40" y1="172" x2="106" y2="172" stroke="#93c5fd" stroke-width="1.8" opacity="0.45"/>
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

          <!-- BOTOEIRAS DE OPERAÇÃO -->
          <div class="hmi-controls">
            <button id="c1-btn-start" class="hmi-btn start">▶ Iniciar</button>
            <button id="c1-btn-pause" class="hmi-btn pause">⏸ Pausar</button>
            <button id="c1-btn-invert" class="hmi-btn invert">⇄ Inverter</button>
            <button id="c1-btn-estop" class="hmi-btn estop">🛑 Emergência</button>
          </div>

          <!-- CONTROLE DE FREQUÊNCIA -->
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

        <!-- PAINEL DIREITO LIMPO: KPIs + CHECKLIST GAMIFICADA GRANDE -->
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

          <div class="mission-goal-box">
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
              🏆 Concluir Capítulo 1 (+120 XP) →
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

      elBtnFinish.disabled = doneCount < 3;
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

      // Torre Luminosa Andon da Fábrica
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
                html: "<h3>Ainda fora de 40–50 Hz!</h3><p>Traga o controle deslizante de volta para a zona verde (<strong>40 a 50 Hz</strong>) antes de rearmar o inversor.</p>"
              });
              return;
            }
            st.faultTrip = false;
            st.outBandSec = 0;
            st.wasOutBand = false;
            st.goalBandHandled = true;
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
        ctx.publish({ topic: "senai/linha1/drive/freq", tag: "M0.1_WARN", value: st.freq, unit: "Hz", level: "WARN", message: "Fora da faixa 40-50 Hz" });
      } else if (nowSafe && st.wasOutBand) {
        st.wasOutBand = false;
        st.outBandSec = 0;
        st.goalBandHandled = true;
        ctx.publish({ topic: "senai/linha1/drive/freq", tag: "FREQ_OK", value: st.freq, unit: "Hz", level: "OK", message: "Frequência corrigida" });
      }
      updateGoalsUI();
      updateControlsUI();
    }

    document.getElementById("c1-btn-start").onclick = () => {
      if (st.estop || st.faultTrip) return;
      if (!st.running) {
        st.running = true;
        if (!isSafeFreq(st.freq)) st.wasOutBand = true;
        ctx.publish({ topic: "senai/linha1/plc/cmd", tag: "Q0.0", value: 1, level: "OK", message: "Esteira ligada" });
        updateControlsUI();
      }
    };

    document.getElementById("c1-btn-pause").onclick = () => {
      if (st.running) {
        st.running = false;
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
        st.running = false;
        st.outBandSec = 0;
        st.goalSafetyOrRev = true;
      } else {
        st.estop = false;
      }
      updateGoalsUI();
      updateControlsUI();
    };

    elFreqSlider.oninput = (e) => setFrequency(e.target.value);
    document.getElementById("c1-freq-minus").onclick = () => setFrequency(st.freq - 5);
    document.getElementById("c1-freq-plus").onclick = () => setFrequency(st.freq + 5);

    // Hardware opcional (ESP32 / Wokwi): potenciômetro -> Hz, botão -> emergência
    if (Lab.Hardware) {
      Lab.Hardware.bindToMission(ctx, {
        setFreq: (hz) => setFrequency(hz),
        isEstop: () => st.estop,
        toggleEstop: () => elBtnEstop.onclick(),
        getStatus: () => ({ chapter: 1, running: st.running, freq: st.freq, estop: st.estop, fault: st.faultTrip })
      });
    }

    elBtnFinish.onclick = () => {
      ctx.complete(
        120,
        "<h3>🏆 Capítulo 1 Dominado!</h3><p>A linha da Esteira Transportadora está rodando redonda! O <strong>Capítulo 2 (Bombeamento e Nível de Tanque)</strong> acaba de ser desbloqueado para você.</p>"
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
            st.running = false;
            st.faultTrip = true;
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
            st.parts.push({
              id: st.nextPartId++,
              type: isMetal ? "METAL" : "PLASTIC",
              x: 180,
              y: 124,
              diverting: false,
              done: false
            });
            st.spawnTimer = 1.85;
          }
        }

        let metalUnderSensor = false;
        let activeDivert = false;

        st.parts.forEach((p) => {
          if (!p.diverting) {
            p.x += speedPx * dt;
            if (p.type === "METAL" && p.x >= 318 && p.x <= 356) {
              metalUnderSensor = true;
            }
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

    updateGoalsUI();
    updateControlsUI();
    rafId = requestAnimationFrame(step);

    ctx.onCleanup(() => {
      if (rafId) cancelAnimationFrame(rafId);
    });
  }

  /* =========================================================================
     REGISTRO DO CENÁRIO 1
     ========================================================================= */
  Lab.Scenarios.register({
    id: "conveyor",
    chapter: 1,
    title: "Esteira Transportadora",
    subtitle: "Seleção de peças • Sensor + Motor + Inversor",
    summary: "Energize o quadro NR-12, programe o CLP passo a passo e opere a esteira de seleção na fábrica.",
    tags: ["NR-12", "Sensor indutivo", "Inversor de frequência", "Lógica CLP"],
    scene: "assets/scenes/cap1-esteira.jpg",
    character: "assets/characters/samuel-apresentando.png",
    speech: "Vamos configurar a esteira e garantir que as peças sejam transportadas e separadas com segurança!",
    lead: "Arme o quadro elétrico NR-12, programe o CLP passo a passo e opere a esteira na fábrica.",
    briefing: {
      speaker: "samuel",
      role: "Professor de Automação",
      text: "A esteira da Linha 1 precisa separar metais e polímeros sem falha. Vamos armar o quadro, programar o CLP e testar na fábrica!"
    },
    missions: [
      { id: "m1", title: "Quadro NR-12", subtitle: "Cogumelo, grade, chave geral e relé", etapa: 2, mount: mountMission1 },
      { id: "m2", title: "Programação CLP", subtitle: "3 passos lógicos no CLP", etapa: 2, mount: mountMission2 },
      { id: "m3", title: "Operação na Fábrica", subtitle: "Supervisório da esteira e metas", etapa: 3, mount: mountMission3 }
    ]
  });
})(window);
