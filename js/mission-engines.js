(function (global) {
  const Lab = (global.LabIIoT = global.LabIIoT || {});

  /* =========================================================================
     WIDGETS VISUAIS SVG DO DISPOSITIVO DE CAMPO (QUADRO NR-12)
     ========================================================================= */
  function renderFieldDeviceSvg(type, isOk) {
    if (type === "guard") {
      // Grade de proteção acrílica deslizante + sensor magnético S_NR12
      const doorX = isOk ? 14 : 44;
      const led = isOk ? "#10b981" : "#f59e0b";
      return `
        <svg width="88" height="84" viewBox="0 0 92 86" xmlns="http://www.w3.org/2000/svg">
          <rect x="8" y="12" width="76" height="62" rx="6" fill="#0b1322" stroke="#475569" stroke-width="2"/>
          <!-- Zona interna da máquina -->
          <circle cx="46" cy="43" r="14" fill="#1e293b" stroke="#64748b" stroke-width="1.5" stroke-dasharray="4 3"/>
          <!-- Porta / Grade Acrílica Móvel -->
          <rect x="${doorX}" y="16" width="38" height="54" rx="4" fill="rgba(56,189,248,0.22)" stroke="#38bdf8" stroke-width="2"/>
          <line x1="${doorX + 12}" y1="18" x2="${doorX + 12}" y2="68" stroke="rgba(56,189,248,0.45)" stroke-width="1.5"/>
          <line x1="${doorX + 25}" y1="18" x2="${doorX + 25}" y2="68" stroke="rgba(56,189,248,0.45)" stroke-width="1.5"/>
          <!-- Sensor Magnético Codificado no batente esquerdo -->
          <rect x="8" y="28" width="9" height="28" rx="2" fill="#facc15" stroke="#713f12" stroke-width="1"/>
          <circle cx="12.5" cy="35" r="3" fill="${led}"/>
        </svg>`;
    }

    if (type === "valve") {
      // Volante hidráulico de sucção V_SUC + tubulação com água
      const pipeColor = isOk ? "#38bdf8" : "#1e293b";
      const rot = isOk ? 90 : 0;
      return `
        <svg width="88" height="84" viewBox="0 0 92 86" xmlns="http://www.w3.org/2000/svg">
          <!-- Tubo -->
          <rect x="6" y="48" width="80" height="16" rx="3" fill="#0f172a" stroke="#64748b" stroke-width="2"/>
          <rect x="10" y="51" width="72" height="10" rx="2" fill="${pipeColor}"/>
          <!-- Haste -->
          <rect x="43" y="28" width="6" height="22" fill="#94a3b8"/>
          <!-- Volante -->
          <g transform="translate(46, 26) rotate(${rot})">
            <circle r="18" fill="none" stroke="${isOk ? "#10b981" : "#ef4444"}" stroke-width="5"/>
            <line x1="-16" y1="0" x2="16" y2="0" stroke="#cbd5e1" stroke-width="3"/>
            <line x1="0" y1="-16" x2="0" y2="16" stroke="#cbd5e1" stroke-width="3"/>
            <circle r="5" fill="#f8fafc"/>
          </g>
        </svg>`;
    }

    // type === "thermal" -> Relé Térmico Bimetálico FT1 (95-96)
    const pinY = isOk ? 42 : 34;
    return `
      <svg width="88" height="84" viewBox="0 0 92 86" xmlns="http://www.w3.org/2000/svg">
        <rect x="16" y="10" width="60" height="66" rx="7" fill="#1e293b" stroke="${isOk ? "#10b981" : "#f59e0b"}" stroke-width="2"/>
        <!-- Pinos trifásicos topo -->
        <line x1="28" y1="4" x2="28" y2="10" stroke="#94a3b8" stroke-width="3"/>
        <line x1="46" y1="4" x2="46" y2="10" stroke="#94a3b8" stroke-width="3"/>
        <line x1="64" y1="4" x2="64" y2="10" stroke="#94a3b8" stroke-width="3"/>
        <!-- Dial de ajuste Amperes -->
        <circle cx="34" cy="36" r="10" fill="#0f172a" stroke="#64748b" stroke-width="1.5"/>
        <line x1="34" y1="36" x2="40" y2="30" stroke="#facc15" stroke-width="2"/>
        <!-- Botão Azul Reset FT1 -->
        <rect x="52" y="${pinY}" width="14" height="14" rx="3" fill="#2563eb" stroke="#93c5fd" stroke-width="1.5"/>
        <text x="46" y="68" fill="${isOk ? "#6ee7b7" : "#fcd34d"}" font-size="9" font-weight="bold" font-family="monospace" text-anchor="middle">${
          isOk ? "95-96 NF OK" : "TRIP ABERTO"
        }</text>
      </svg>`;
  }

  /* =========================================================================
     MOTOR 1: QUADRO ELÉTRICO FÍSICO INTERATIVO (MISSÃO 1 — NR-12)
     ========================================================================= */
  function mountInteractivePanelNR12(slot, ctx, spec) {
    const st = {
      b0Ok: false,
      fieldOk: false,
      q1On: false,
      relayOk: false
    };

    ctx.setDialogue({
      speaker: "samuel",
      role: "Professor de Automação",
      text: spec.introSpeech
    });

    function denyAction(moduleId, title, detail, tag) {
      const el = document.getElementById(moduleId);
      if (el) {
        el.classList.remove("shake-deny");
        void el.offsetWidth;
        el.classList.add("shake-deny");
      }
      ctx.publish({
        topic: `${spec.topicPrefix}/nr12/block`,
        tag: tag || "NR12_INTERLOCK",
        value: "DENIED",
        level: "WARN",
        message: title
      });
      ctx.setDialogue({
        speaker: "samuel",
        role: "Professor de Automação",
        text: `${title}: ${detail.replace(/<[^>]+>/g, "")}`
      });
      ctx.showModal({
        tag: "BLOQUEIO DE SEGURANÇA NR-12",
        html: `<h3>${title}</h3><p style="margin-top:8px">${detail}</p>`
      });
    }

    function nextStepHint() {
      if (!st.b0Ok) return "Passo 1 de 4: Clique no <strong>Botão Cogumelo Vermelho (B0)</strong> para girar e destravar a emergência.";
      if (!st.fieldOk) return `Passo 2 de 4: Clique em <strong>${spec.fieldDevice.name} (${spec.fieldDevice.tag})</strong> para garantir condição segura na máquina.`;
      if (!st.q1On) return "Passo 3 de 4: Gire a <strong>Chave Seccionadora Rotativa (Q1)</strong> da posição 0 para I (energizar 24Vcc e o CLP).";
      if (!st.relayOk) return "Passo 4 de 4: Pressione o <strong>Botão Luminoso Azul (RESET)</strong> no Relé de Segurança K_NR12 para liberar I0.0 no CLP.";
      return "✅ Quadro elétrico energizado e saída segura <strong>I0.0 = 1</strong> confirmada no CLP! Avance para a programação.";
    }

    function render() {
      const allReady = st.b0Ok && st.fieldOk && st.q1On && st.relayOk;
      const nextIdx = !st.b0Ok ? 1 : !st.fieldOk ? 2 : !st.q1On ? 3 : !st.relayOk ? 4 : 5;

      slot.innerHTML = `
        <div class="lab-board">
          <div class="board-header">
            <div>
              <div class="board-title">${spec.title}</div>
              <div class="board-sub">Interaja diretamente com os componentes físicos do quadro até energizar a entrada segura <code>I0.0</code> do CLP.</div>
            </div>
            <span class="tag-code">${spec.panelCode}</span>
          </div>

          <div class="cabinet-frame">
            <span class="cabinet-bolt tl"></span>
            <span class="cabinet-bolt tr"></span>
            <span class="cabinet-bolt bl"></span>
            <span class="cabinet-bolt br"></span>

            <div class="cabinet-step-hint">
              <span>🔧 ${nextStepHint()}</span>
              <span class="tag-code">${allReady ? "STATUS: SEGURO" : "INTERTRAVADO"}</span>
            </div>

            <div class="cabinet-grid">
              <!-- 1. BOTÃO COGUMELO B0 -->
              <div id="hw-b0" class="hw-module ${st.b0Ok ? "energized" : ""} ${nextIdx === 1 ? "next-target" : ""}" role="button" tabindex="0">
                <span class="hw-tag">1 • B0 EMERGÊNCIA</span>
                <div class="estop-plate">
                  <div class="estop-head ${st.b0Ok ? "released" : "pressed"}" title="Girar cogumelo">↻</div>
                </div>
                <div class="hw-name">Cogumelo NR-12</div>
                <div class="hw-action-lbl">${st.b0Ok ? "✓ Destravado (NF)" : "Travado • Clique p/ Girar"}</div>
              </div>

              <!-- 2. DISPOSITIVO FÍSICO DE CAMPO -->
              <div id="hw-field" class="hw-module ${st.fieldOk ? "energized" : ""} ${nextIdx === 2 ? "next-target" : ""}" role="button" tabindex="0">
                <span class="hw-tag">2 • ${spec.fieldDevice.tag}</span>
                <div class="field-widget">
                  ${renderFieldDeviceSvg(spec.fieldDevice.type, st.fieldOk)}
                </div>
                <div class="hw-name">${spec.fieldDevice.name}</div>
                <div class="hw-action-lbl">${st.fieldOk ? `✓ ${spec.fieldDevice.okLabel}` : spec.fieldDevice.actionLabel}</div>
              </div>

              <!-- 3. CHAVE SECCIONADORA ROTATIVA Q1 -->
              <div id="hw-q1" class="hw-module ${st.q1On ? "energized" : ""} ${nextIdx === 3 ? "next-target" : ""}" role="button" tabindex="0">
                <span class="hw-tag">3 • Q1 CHAVE GERAL</span>
                <div class="rotary-base">
                  <span class="rotary-mark-0">0</span>
                  <span class="rotary-mark-1">I</span>
                  <div class="rotary-knob ${st.q1On ? "on" : "off"}"></div>
                </div>
                <div class="hw-name">${spec.q1Name || "Seccionadora + 24Vcc"}</div>
                <div class="hw-action-lbl">${st.q1On ? "✓ Posição I (24Vcc ON)" : "Posição 0 • Girar p/ I"}</div>
              </div>

              <!-- 4. RELÉ DE SEGURANÇA K_NR12 + BOTÃO AZUL -->
              <div id="hw-relay" class="hw-module ${st.relayOk ? "energized" : ""} ${nextIdx === 4 ? "next-target" : ""}" role="button" tabindex="0">
                <span class="hw-tag">4 • K_NR12 CAT. 4</span>
                <div class="safety-relay-box">
                  <div class="relay-leds">
                    <span class="r-led ${st.q1On ? "on" : ""}"><i></i>PWR</span>
                    <span class="r-led ${st.q1On && st.b0Ok ? "on" : ""}"><i></i>CH1</span>
                    <span class="r-led ${st.q1On && st.fieldOk ? "on" : ""}"><i></i>CH2</span>
                    <span class="r-led ${st.relayOk ? "on" : ""}"><i></i>OUT</span>
                  </div>
                  <div class="blue-reset-btn">RST</div>
                </div>
                <div class="hw-name">Relé de Segurança</div>
                <div class="hw-action-lbl">${st.relayOk ? "✓ Armado (OUT ON)" : "Pressionar Botão Azul"}</div>
              </div>

              <!-- 5. MÓDULO CLP CONECTADO NO TRILHO DIN -->
              <div class="plc-din-unit ${allReady ? "online" : ""}">
                <div class="plc-brand-bar">
                  <strong>CLP CPU-1214C</strong>
                  <span>24VDC</span>
                </div>
                <div class="plc-oled-screen ${allReady ? "ready" : st.q1On ? "powered" : ""}">
                  ${
                    !st.q1On
                      ? "SEM ENERGIA (0V)<br>AGUARDANDO Q1..."
                      : !st.relayOk
                      ? "CPU 24V: ONLINE<br>WAIT I0.0 (K_NR12)"
                      : "CPU: PRONTA ✓<br>SAFE IN I0.0 = 1"
                  }
                </div>
                <div class="plc-bornes">
                  <div class="borne-row"><span>L+ / M (24Vcc)</span><span class="borne-dot ${st.q1On ? "live" : ""}"></span></div>
                  <div class="borne-row"><span>CANAL B0 (NF)</span><span class="borne-dot ${st.b0Ok ? "live" : ""}"></span></div>
                  <div class="borne-row"><span>CANAL ${spec.fieldDevice.shortTag}</span><span class="borne-dot ${st.fieldOk ? "live" : ""}"></span></div>
                  <div class="borne-row"><span><strong>CLP I0.0 (NR-12)</strong></span><span class="borne-dot ${st.relayOk ? "live" : ""}"></span></div>
                </div>
              </div>
            </div>

            <!-- Fiação visual energizando etapa por etapa até o CLP -->
            <div class="wiring-bus" aria-hidden="true">
              <div class="wire-segment ${st.b0Ok ? "live" : ""}"></div>
              <div class="wire-segment ${st.b0Ok && st.fieldOk ? "live" : ""}"></div>
              <div class="wire-segment ${st.b0Ok && st.fieldOk && st.q1On ? "live" : ""}"></div>
              <div class="wire-segment ${allReady ? "live" : ""}"></div>
            </div>
          </div>

          <div class="board-footer">
            <span style="font-size:.88rem;color:var(--text-300)">
              ${allReady ? "🟢 Conexão física entre painel NR-12 e CLP estabelecida!" : "Siga os 4 componentes iluminados no quadro da esquerda para a direita."}
            </span>
            <button id="btn-finish-nr12" class="${allReady ? "btn-cta" : "btn-secondary"}" style="padding:13px 28px">
              Abrir Programação do CLP →
            </button>
          </div>
        </div>
      `;

      document.getElementById("hw-b0").onclick = () => {
        st.b0Ok = !st.b0Ok;
        if (!st.b0Ok && st.relayOk) {
          st.relayOk = false;
          ctx.setDialogue({
            speaker: "samuel",
            role: "Professor de Automação",
            text: "Você bateu no cogumelo B0! Veja no quadro: o LED OUT do relé K_NR12 apagou na hora e cortou o borne I0.0 do CLP. Destrave B0 e aperte o botão azul RST de novo."
          });
        } else if (st.b0Ok) {
          ctx.publish({ topic: `${spec.topicPrefix}/nr12/b0`, tag: "B0_NF", value: 1, level: "INFO", message: "Cogumelo B0 destravado" });
        }
        render();
      };

      document.getElementById("hw-field").onclick = () => {
        st.fieldOk = !st.fieldOk;
        if (!st.fieldOk && st.relayOk) {
          st.relayOk = false;
          ctx.setDialogue({
            speaker: "samuel",
            role: "Professor de Automação",
            text: spec.fieldDevice.dropSpeech
          });
        } else if (st.fieldOk) {
          ctx.publish({ topic: `${spec.topicPrefix}/nr12/field`, tag: spec.fieldDevice.shortTag, value: 1, level: "INFO", message: `${spec.fieldDevice.name} normalizado` });
        }
        render();
      };

      document.getElementById("hw-q1").onclick = () => {
        if (!st.q1On) {
          if (!st.b0Ok || !st.fieldOk) {
            return denyAction(
              "hw-q1",
              spec.q1BlockTitle,
              !st.fieldOk && st.b0Ok ? spec.q1BlockFieldDetail : spec.q1BlockB0Detail,
              "Q1_DENIED"
            );
          }
          st.q1On = true;
          ctx.publish({ topic: `${spec.topicPrefix}/power/q1`, tag: "Q1_ON", value: 24, unit: "V", level: "OK", message: "Chave Q1 na posição I — CLP energizado em 24Vcc" });
          ctx.setDialogue({
            speaker: "samuel",
            role: "Professor de Automação",
            text: "Olha a tela do CLP acendendo! Temos 24Vcc e os canais CH1 e CH2 verdes no relé vermelho, mas o borne I0.0 ainda está apagado. Pressione o botão azul RST!"
          });
        } else {
          st.q1On = false;
          st.relayOk = false;
        }
        render();
      };

      document.getElementById("hw-relay").onclick = () => {
        if (st.relayOk) return;
        if (!st.q1On) {
          return denyAction(
            "hw-relay",
            "Relé K_NR12 Desenergizado (0V)",
            "Repare nos LEDs do relé vermelho: todos estão apagados porque a <strong>Chave Seccionadora Q1</strong> ainda está na posição <strong>0 (OFF)</strong>. Ligue Q1 antes de dar o Reset.",
            "RELAY_NO_24V"
          );
        }
        if (!st.b0Ok || !st.fieldOk) {
          return denyAction(
            "hw-relay",
            "Canais de Segurança Abertos (CH1 / CH2)",
            `O relé Categoria 4 recusou o Rearme porque ${!st.b0Ok ? "o cogumelo <strong>B0</strong> está afundado (CH1 apagado)" : `<strong>${spec.fieldDevice.name}</strong> não está na condição segura (CH2 apagado)`}.`,
            "RELAY_CH_OPEN"
          );
        }
        st.relayOk = true;
        ctx.publish({ topic: `${spec.topicPrefix}/nr12/relay`, tag: "I0.0_SAFE", value: 1, level: "OK", message: "Relé K_NR12 armado — borne I0.0 energizado no CLP" });
        ctx.setDialogue({
          speaker: "samuel",
          role: "Professor de Automação",
          text: "Show de bola! O LED OUT acendeu e o fio energizou o borne I0.0 do CLP! Clique em Abrir Programação do CLP para continuar com o Prof. Matheus."
        });
        render();
      };

      document.getElementById("btn-finish-nr12").onclick = () => {
        if (!allReady) {
          return denyAction(
            nextIdx === 1 ? "hw-b0" : nextIdx === 2 ? "hw-field" : nextIdx === 3 ? "hw-q1" : "hw-relay",
            "CLP ainda sem permissão I0.0",
            "Complete a sequência física nos 4 módulos do quadro elétrico até o visor do CLP indicar <strong>SAFE IN I0.0 = 1</strong>.",
            "NR12_PENDING"
          );
        }
        ctx.complete(60, spec.completeModalHtml);
      };
    }

    render();
  }

  /* =========================================================================
     MOTOR 2: PROGRAMAÇÃO CLP PASSO A PASSO (1 NETWORK POR VEZ + CLP VISUAL)
     ========================================================================= */
  function mountStepByStepPLC(slot, ctx, spec) {
    let stepIndex = 0; // 0, 1, 2 (uma Network por vez!)
    const stepStatus = [null, null, null]; // null | { ok: boolean, msg: string }

    ctx.setDialogue({
      speaker: "matheus",
      role: "Professor de Informática",
      text: spec.steps[0].coachIntro
    });

    function render() {
      const curStep = spec.steps[stepIndex];
      const curResult = stepStatus[stepIndex];
      const isStepPassed = curResult && curResult.ok;
      const allPassed = stepStatus.every((s) => s && s.ok);

      const tabsHtml = spec.steps
        .map((stItem, idx) => {
          const passed = stepStatus[idx] && stepStatus[idx].ok;
          const cls = idx === stepIndex ? "current" : passed ? "passed" : "";
          return `
            <button type="button" class="net-step-tab ${cls}" data-goto-step="${idx}" ${passed || idx <= stepIndex ? "" : "disabled"}>
              <span>${passed ? "✓" : idx + 1}</span>
              <span>Passo ${idx + 1}: ${stItem.tabLabel}</span>
            </button>`;
        })
        .join("");

      const ioRowsHtml = spec.ioList
        .map((io) => {
          const usedHere = curStep.highlightTags && curStep.highlightTags.includes(io.tag);
          const isCoilLit = isStepPassed && curStep.coilTag === io.tag;
          return `
            <div class="plc-io-row ${usedHere ? "highlight" : ""}">
              <span><b>${io.tag}</b> ${io.desc}</span>
              <span class="borne-dot ${io.alwaysOn || isCoilLit ? "live" : ""}"></span>
            </div>`;
        })
        .join("");

      slot.innerHTML = `
        <div class="lab-board">
          <div class="board-header">
            <div>
              <div class="board-title">${spec.title}</div>
              <div class="board-sub">Programe uma etapa lógica de cada vez e observe a resposta nos bornes do CLP ao lado.</div>
            </div>
            <span class="tag-code">ETAPA ${stepIndex + 1} DE ${spec.steps.length} • ${spec.plcCode}</span>
          </div>

          <div class="plc-step-layout">
            <!-- ESQUERDA: UNIDADE FÍSICA DO CLP -->
            <aside class="plc-unit-large">
              <div>
                <div class="plc-unit-top">
                  <strong style="font-size:.86rem">CLP INDUSTRIAL</strong>
                  <div class="plc-status-leds">
                    <span class="plc-led-item pwr"><i></i>PWR</span>
                    <span class="plc-led-item ${isStepPassed ? "run" : ""}"><i></i>RUN</span>
                    <span class="plc-led-item ${curResult && !curResult.ok ? "err" : ""}"><i></i>ERR</span>
                  </div>
                </div>
                <div class="plc-lcd-big" style="margin-top:10px">
                  BLOCO: OB1 • NETWORK 0${stepIndex + 1}<br>
                  SAÍDA ALVO: <strong>${curStep.coilTag}</strong><br>
                  STATUS: ${isStepPassed ? '<span style="color:#34d399">VALIDADA ✓</span>' : curResult ? '<span style="color:#f87171">AJUSTAR LÓGICA</span>' : "AGUARDANDO TESTE"}
                </div>
              </div>

              <div class="plc-io-rack">
                <div class="plc-io-title">Bornes Conectados na Máquina</div>
                ${ioRowsHtml}
              </div>
            </aside>

            <!-- DIREITA: APENAS A NETWORK ATUAL EM DESTAQUE -->
            <div class="single-net-card">
              <div>
                <div class="net-stepper-bar">${tabsHtml}</div>
                <div style="margin-top:16px">
                  <div class="net-focus-title">Passo ${stepIndex + 1} de ${spec.steps.length} — ${curStep.heading}</div>
                  <div class="net-focus-desc">${curStep.goal}</div>
                </div>
              </div>

              <div class="ladder-rail-big ${isStepPassed ? "energized-rung" : ""}">
                ${curStep.renderRung(spec.state)}
              </div>

              ${
                curResult
                  ? `<div class="step-feedback-banner ${curResult.ok ? "ok" : "err"}">
                       <strong>${curResult.ok ? "✓ Teste de Bancada Aprovado:" : "✕ Diagnóstico do CLP:"}</strong> ${curResult.msg}
                     </div>`
                  : `<div style="font-size:.84rem;color:var(--text-500)">
                       💡 Dica: Os bornes destacados em azul no CLP à esquerda são os sinais envolvidos neste passo.
                     </div>`
              }

              <div class="board-footer" style="padding-top:14px">
                <button type="button" id="btn-test-rung" class="${isStepPassed ? "btn-secondary" : "btn-primary"}">
                  ⚡ Testar Passo ${stepIndex + 1} no CLP
                </button>

                ${
                  isStepPassed && stepIndex < spec.steps.length - 1
                    ? `<button type="button" id="btn-next-rung" class="btn-cta" style="padding:12px 28px">
                         Avançar para o Passo ${stepIndex + 2} →
                       </button>`
                    : allPassed
                    ? `<button type="button" id="btn-finish-plc" class="btn-cta" style="padding:12px 28px">
                         🚀 Transferir p/ CLP e Operar Máquina →
                       </button>`
                    : `<button type="button" class="btn-secondary" disabled>
                         Valide este passo para avançar →
                       </button>`
                }
              </div>
            </div>
          </div>
        </div>
      `;

      // Bind dos selects apenas do passo atual
      curStep.bindRung(spec.state, () => {
        // Se alterar após já ter testado, limpa status atual para novo teste
        if (stepStatus[stepIndex]) {
          stepStatus[stepIndex] = null;
          render();
        }
      });

      // Navegação entre abas já liberadas
      slot.querySelectorAll("[data-goto-step]").forEach((btn) => {
        btn.onclick = () => {
          const idx = Number(btn.dataset.gotoStep);
          if (idx !== stepIndex && (idx < stepIndex || (stepStatus[idx] && stepStatus[idx].ok))) {
            stepIndex = idx;
            render();
          }
        };
      });

      document.getElementById("btn-test-rung").onclick = () => {
        const res = curStep.validate(spec.state);
        stepStatus[stepIndex] = res;
        ctx.publish({
          topic: `${spec.topicPrefix}/plc/net${stepIndex + 1}`,
          tag: curStep.coilTag,
          value: res.ok ? "PASS" : "ERR",
          level: res.ok ? "OK" : "WARN",
          message: res.msg
        });

        if (res.ok) {
          const isLast = stepIndex === spec.steps.length - 1;
          ctx.setDialogue({
            speaker: "matheus",
            role: "Professor de Informática",
            text: isLast
              ? "Mandou muito bem! As 3 etapas do programa Ladder estão verdinhas e validadas. Clique em Transferir p/ CLP para ir direto operar a máquina na fábrica!"
              : `Boa! O Passo ${stepIndex + 1} energizou certinho a saída ${curStep.coilTag}. Clique em Avançar para montarmos o Passo ${stepIndex + 2}!`,
            autoHideMs: 6500
          });
        } else {
          ctx.setDialogue({
            speaker: "matheus",
            role: "Professor de Informática",
            text: res.msg,
            autoHideMs: 11000
          });
        }
        render();
      };

      const btnNext = document.getElementById("btn-next-rung");
      if (btnNext) {
        btnNext.onclick = () => {
          stepIndex++;
          ctx.setDialogue({
            speaker: "matheus",
            role: "Professor de Informática",
            text: spec.steps[stepIndex].coachIntro,
            autoHideMs: 8500
          });
          render();
        };
      }

      const btnFinish = document.getElementById("btn-finish-plc");
      if (btnFinish) {
        btnFinish.onclick = () => {
          ctx.complete(90, spec.completeModalHtml);
        };
      }
    }

    render();
  }

  Lab.Engines = {
    mountInteractivePanelNR12,
    mountStepByStepPLC
  };
})(window);
