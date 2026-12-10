(function (global) {
  const Lab = (global.LabIIoT = global.LabIIoT || {});

  function renderFieldDeviceSvg(type, isOk) {
    if (type === "guard") {
      const doorX = isOk ? 14 : 44;
      const led = isOk ? "#10b981" : "#f59e0b";
      return `
        <svg width="88" height="84" viewBox="0 0 92 86" xmlns="http://www.w3.org/2000/svg">
          <rect x="8" y="12" width="76" height="62" rx="6" fill="#0b1322" stroke="#475569" stroke-width="2"/>
          <circle cx="46" cy="43" r="14" fill="#1e293b" stroke="#64748b" stroke-width="1.5" stroke-dasharray="4 3"/>
          <rect x="${doorX}" y="16" width="38" height="54" rx="4" fill="rgba(56,189,248,0.22)" stroke="#38bdf8" stroke-width="2"/>
          <line x1="${doorX + 12}" y1="18" x2="${doorX + 12}" y2="68" stroke="rgba(56,189,248,0.45)" stroke-width="1.5"/>
          <line x1="${doorX + 25}" y1="18" x2="${doorX + 25}" y2="68" stroke="rgba(56,189,248,0.45)" stroke-width="1.5"/>
          <rect x="8" y="28" width="9" height="28" rx="2" fill="#facc15" stroke="#713f12" stroke-width="1"/>
          <circle cx="12.5" cy="35" r="3" fill="${led}"/>
        </svg>`;
    }
    if (type === "valve") {
      const pipeColor = isOk ? "#38bdf8" : "#1e293b";
      const rot = isOk ? 90 : 0;
      return `
        <svg width="88" height="84" viewBox="0 0 92 86" xmlns="http://www.w3.org/2000/svg">
          <rect x="6" y="48" width="80" height="16" rx="3" fill="#0f172a" stroke="#64748b" stroke-width="2"/>
          <rect x="10" y="51" width="72" height="10" rx="2" fill="${pipeColor}"/>
          <rect x="43" y="28" width="6" height="22" fill="#94a3b8"/>
          <g transform="translate(46, 26) rotate(${rot})">
            <circle r="18" fill="none" stroke="${isOk ? "#10b981" : "#ef4444"}" stroke-width="5"/>
            <line x1="-16" y1="0" x2="16" y2="0" stroke="#cbd5e1" stroke-width="3"/>
            <line x1="0" y1="-16" x2="0" y2="16" stroke="#cbd5e1" stroke-width="3"/>
            <circle r="5" fill="#f8fafc"/>
          </g>
        </svg>`;
    }
    const pinY = isOk ? 42 : 34;
    return `
      <svg width="88" height="84" viewBox="0 0 92 86" xmlns="http://www.w3.org/2000/svg">
        <rect x="16" y="10" width="60" height="66" rx="7" fill="#1e293b" stroke="${isOk ? "#10b981" : "#f59e0b"}" stroke-width="2"/>
        <line x1="28" y1="4" x2="28" y2="10" stroke="#94a3b8" stroke-width="3"/>
        <line x1="46" y1="4" x2="46" y2="10" stroke="#94a3b8" stroke-width="3"/>
        <line x1="64" y1="4" x2="64" y2="10" stroke="#94a3b8" stroke-width="3"/>
        <circle cx="34" cy="36" r="10" fill="#0f172a" stroke="#64748b" stroke-width="1.5"/>
        <line x1="34" y1="36" x2="40" y2="30" stroke="#facc15" stroke-width="2"/>
        <rect x="52" y="${pinY}" width="14" height="14" rx="3" fill="#2563eb" stroke="#93c5fd" stroke-width="1.5"/>
        <text x="46" y="68" fill="${isOk ? "#6ee7b7" : "#fcd34d"}" font-size="9" font-weight="bold" font-family="monospace" text-anchor="middle">${
          isOk ? "95-96 NF OK" : "TRIP ABERTO"
        }</text>
      </svg>`;
  }

  /* =========================================================================
     MISSÃO 1 — AMBIENTAÇÃO 3D INTERATIVA + QUADRO ELÉTRICO NR-12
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
      mood: "apresentando",
      role: "Professor de Automação",
      text: spec.introSpeech
    });

    slot.innerHTML = `
      <div class="lab-board m1-board">
        <div class="board-header">
          <div>
            <div class="board-title">${spec.title}</div>
            <div class="board-sub">Inspecione e opere o equipamento principal em <strong>3D</strong> (arraste 360° e clique nas travas NR-12) até acender <code>I0.0 = 1</code> no CLP.</div>
          </div>
          <span class="tag-code">${spec.panelCode}</span>
        </div>

        <div class="m1-split">
          <div class="m1-main-3d">
            <div id="m1-step-hint-host"></div>
            <div id="m1-3d-host"></div>
          </div>
          <div id="m1-cabinet-host" class="m1-side-controls"></div>
        </div>

        <div id="m1-footer-host" class="board-footer"></div>
      </div>
    `;

    let plant3d = null;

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
        mood: "decepcionado",
        role: "Professor de Automação",
        text: `Cuidado! ${title}: ${detail.replace(/<[^>]+>/g, "")}`,
        autoHideMs: 11000
      });
      ctx.showModal({
        tag: "BLOQUEIO DE SEGURANÇA NR-12",
        html: `<h3>${title}</h3><p style="margin-top:8px">${detail}</p>`
      });
    }

    function nextStepHint() {
      if (!st.b0Ok) return "Passo 1 de 4: Destrave o <strong>Botão Cogumelo Vermelho (B0)</strong> no modelo 3D ou no quadro abaixo.";
      if (!st.fieldOk) return `Passo 2 de 4: Normalize <strong>${spec.fieldDevice.name} (${spec.fieldDevice.tag})</strong>.`;
      if (!st.q1On) return "Passo 3 de 4: Gire a <strong>Chave Seccionadora (Q1)</strong> da posição 0 para I.";
      if (!st.relayOk) return "Passo 4 de 4: Pressione o <strong>Botão Azul (RST)</strong> no Relé de Segurança K_NR12.";
      return "✅ Planta energizada e sinal seguro <strong>I0.0 = 1</strong> confirmado no CLP!";
    }

    function triggerPart(partId) {
      if (partId === "b0") {
        st.b0Ok = !st.b0Ok;
        if (!st.b0Ok && st.relayOk) {
          st.relayOk = false;
          ctx.setDialogue({
            speaker: "samuel",
            mood: "decepcionado",
            role: "Professor de Automação",
            text: "Emergência B0 atuada! O relé K_NR12 cortou I0.0 imediatamente. Destrave B0 e rearme no botão azul RST."
          });
        } else if (st.b0Ok) {
          ctx.publish({ topic: `${spec.topicPrefix}/nr12/b0`, tag: "B0_NF", value: 1, level: "INFO", message: "Cogumelo B0 destravado" });
        }
        renderDynamic();
        return;
      }
      if (partId === "field") {
        st.fieldOk = !st.fieldOk;
        if (!st.fieldOk && st.relayOk) {
          st.relayOk = false;
          ctx.setDialogue({
            speaker: "samuel",
            mood: "decepcionado",
            role: "Professor de Automação",
            text: spec.fieldDevice.dropSpeech
          });
        } else if (st.fieldOk) {
          ctx.publish({ topic: `${spec.topicPrefix}/nr12/field`, tag: spec.fieldDevice.shortTag, value: 1, level: "INFO", message: `${spec.fieldDevice.name} normalizado` });
        }
        renderDynamic();
        return;
      }
      if (partId === "q1") {
        if (!st.q1On) {
          if (!st.b0Ok || !st.fieldOk) {
            return denyAction("hw-q1", spec.q1BlockTitle, !st.fieldOk && st.b0Ok ? spec.q1BlockFieldDetail : spec.q1BlockB0Detail, "Q1_DENIED");
          }
          st.q1On = true;
          ctx.publish({ topic: `${spec.topicPrefix}/power/q1`, tag: "Q1_ON", value: 24, unit: "V", level: "OK", message: "Chave Q1 ligada — CLP energizado em 24Vcc" });
          ctx.setDialogue({
            speaker: "samuel",
            mood: "apresentando",
            role: "Professor de Automação",
            text: "Boa! O CLP ligou em 24Vcc e os canais CH1/CH2 ficaram verdes. Agora aperte o botão azul RST do relé K_NR12!"
          });
        } else {
          st.q1On = false;
          st.relayOk = false;
        }
        renderDynamic();
        return;
      }
      if (partId === "relay") {
        if (st.relayOk) return;
        if (!st.q1On) {
          return denyAction("hw-relay", "Relé K_NR12 Desenergizado (0V)", "A <strong>Chave Q1</strong> ainda está desligada (0). Energize Q1 antes de pressionar RST.", "RELAY_NO_24V");
        }
        if (!st.b0Ok || !st.fieldOk) {
          return denyAction(
            "hw-relay",
            "Canais de Segurança Abertos (CH1 / CH2)",
            `O relé recusou o Rearme porque ${!st.b0Ok ? "o cogumelo <strong>B0</strong> está travado" : `<strong>${spec.fieldDevice.name}</strong> não está seguro`}.`,
            "RELAY_CH_OPEN"
          );
        }
        st.relayOk = true;
        ctx.publish({ topic: `${spec.topicPrefix}/nr12/relay`, tag: "I0.0_SAFE", value: 1, level: "OK", message: "Relé K_NR12 armado — borne I0.0 = 1" });
        ctx.setDialogue({
          speaker: "samuel",
          mood: "vibrando",
          role: "Professor de Automação",
          text: "Excelente! Segurança NR-12 100% aprovada e I0.0 acesa no CLP! Clique no botão pulsante para ir programar no TIA Portal!"
        });
        renderDynamic();
      }
    }

    function renderDynamic() {
      const allReady = st.b0Ok && st.fieldOk && st.q1On && st.relayOk;
      const nextIdx = !st.b0Ok ? 1 : !st.fieldOk ? 2 : !st.q1On ? 3 : !st.relayOk ? 4 : 5;

      if (plant3d) plant3d.setState(st);

      document.getElementById("m1-step-hint-host").innerHTML = `
        <div class="cabinet-step-hint" style="margin-bottom:0">
          <span>🔧 ${nextStepHint()}</span>
          <span class="tag-code">${allReady ? "STATUS: SEGURO ✓" : "INTERTRAVADO"}</span>
        </div>
      `;

      document.getElementById("m1-cabinet-host").innerHTML = `
        <div class="cabinet-grid compact-2x2">
          <div id="hw-b0" class="hw-module ${st.b0Ok ? "energized" : ""} ${nextIdx === 1 ? "next-target btn-pulse-guide" : ""}" role="button" tabindex="0">
            <span class="hw-tag">1 • B0 EMERGÊNCIA</span>
            <div class="estop-plate"><div class="estop-head ${st.b0Ok ? "released" : "pressed"}">↻</div></div>
            <div class="hw-name">Cogumelo NR-12</div>
            <div class="hw-action-lbl">${st.b0Ok ? "✓ Destravado (NF)" : "Clique p/ Girar"}</div>
          </div>

          <div id="hw-field" class="hw-module ${st.fieldOk ? "energized" : ""} ${nextIdx === 2 ? "next-target btn-pulse-guide" : ""}" role="button" tabindex="0">
            <span class="hw-tag">2 • ${spec.fieldDevice.tag}</span>
            <div class="field-widget">${renderFieldDeviceSvg(spec.fieldDevice.type, st.fieldOk)}</div>
            <div class="hw-name">${spec.fieldDevice.name}</div>
            <div class="hw-action-lbl">${st.fieldOk ? `✓ ${spec.fieldDevice.okLabel}` : spec.fieldDevice.actionLabel}</div>
          </div>

          <div id="hw-q1" class="hw-module ${st.q1On ? "energized" : ""} ${nextIdx === 3 ? "next-target btn-pulse-guide" : ""}" role="button" tabindex="0">
            <span class="hw-tag">3 • Q1 CHAVE GERAL</span>
            <div class="rotary-base"><span class="rotary-mark-0">0</span><span class="rotary-mark-1">I</span><div class="rotary-knob ${st.q1On ? "on" : "off"}"></div></div>
            <div class="hw-name">${spec.q1Name || "Seccionadora + 24Vcc"}</div>
            <div class="hw-action-lbl">${st.q1On ? "✓ Posição I (24Vcc ON)" : "Girar 0 → I"}</div>
          </div>

          <div id="hw-relay" class="hw-module ${st.relayOk ? "energized" : ""} ${nextIdx === 4 ? "next-target btn-pulse-guide" : ""}" role="button" tabindex="0">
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
            <div class="hw-action-lbl">${st.relayOk ? "✓ Armado (OUT ON)" : "Pressionar Azul"}</div>
          </div>
        </div>

        <div class="plc-real-card ${allReady ? "online" : ""}">
          <div class="plc-real-head">
            <strong>SIMATIC S7-1200 • CPU 1215C</strong>
            <span class="plc-real-state ${allReady ? "run" : st.q1On ? "wait" : "off"}">
              ${!st.q1On ? "0V (OFF)" : !st.relayOk ? "24V (WAIT)" : "I0.0 = 1 ✓"}
            </span>
          </div>
          <div class="plc-real-body">
            <img src="assets/ui/clp-cpu-1215c.png" alt="CLP Siemens S7-1200 CPU 1215C" class="plc-real-photo" />
            <div class="plc-real-bornes">
              <div class="borne-light-row"><span>L+ / M (24Vcc)</span><span class="borne-dot ${st.q1On ? "live" : ""}"></span></div>
              <div class="borne-light-row"><span>CH1 • B0 (NF)</span><span class="borne-dot ${st.b0Ok ? "live" : ""}"></span></div>
              <div class="borne-light-row"><span>CH2 • ${spec.fieldDevice.shortTag}</span><span class="borne-dot ${st.fieldOk ? "live" : ""}"></span></div>
              <div class="borne-light-row strong"><span>CLP I0.0 (NR-12)</span><span class="borne-dot ${st.relayOk ? "live" : ""}"></span></div>
            </div>
          </div>
        </div>
      `;

      document.getElementById("m1-footer-host").innerHTML = `
        <span style="font-size:.88rem;color:var(--text-300)">
          ${allReady ? "🟢 Conexão física entre o modelo 3D, NR-12 e CLP pronta!" : "Clique diretamente no modelo 3D acima ou nos módulos do quadro."}
        </span>
        <button id="btn-finish-nr12" class="${allReady ? "btn-cta btn-pulse-guide" : "btn-secondary"}" style="padding:13px 28px">
          Abrir IDE do CLP (TIA Portal) →
        </button>
      `;

      document.getElementById("hw-b0").onclick = () => triggerPart("b0");
      document.getElementById("hw-field").onclick = () => triggerPart("field");
      document.getElementById("hw-q1").onclick = () => triggerPart("q1");
      document.getElementById("hw-relay").onclick = () => triggerPart("relay");
      document.getElementById("btn-finish-nr12").onclick = () => {
        if (!allReady) {
          return denyAction(
            nextIdx === 1 ? "hw-b0" : nextIdx === 2 ? "hw-field" : nextIdx === 3 ? "hw-q1" : "hw-relay",
            "CLP ainda sem permissão I0.0",
            "Complete a sequência NR-12 nos 4 módulos antes de abrir a programação do CLP.",
            "NR12_PENDING"
          );
        }
        ctx.complete(60, spec.completeModalHtml);
      };
    }

    if (Lab.Models3D && Lab.Models3D.mountPlant3D) {
      plant3d = Lab.Models3D.mountPlant3D(document.getElementById("m1-3d-host"), spec.modelType || "conveyor", {
        mode: "nr12",
        height: 460,
        onInteract: triggerPart
      });
      ctx.onCleanup(() => plant3d && plant3d.dispose && plant3d.dispose());
    }

    renderDynamic();

    if (ctx.registerTour) {
      ctx.registerTour(`m1_${spec.modelType || "plant"}`, [
        {
          target: "#m1-3d-host",
          speaker: "samuel",
          mood: "apresentando",
          title: "1. Modelo 3D da Planta",
          text: "Olá, {nome}! Aqui você gira o equipamento real em 360° e pode clicar direto no cogumelo vermelho, na proteção, na chave Q1 e no relé!"
        },
        {
          target: "#m1-cabinet-host",
          speaker: "samuel",
          mood: "apresentando",
          title: "2. Sequência Segura NR-12",
          text: "O quadro abaixo acompanha tudo em sincronia. Siga a ordem pulsante (1 → 2 → 3 → 4) para energizar a entrada segura I0.0 do CLP!"
        },
        {
          target: "#btn-finish-nr12",
          speaker: "samuel",
          mood: "vibrando",
          title: "3. Rumo à Programação",
          text: "Assim que o CLP indicar SAFE IN I0.0 = 1, clique aqui para abrir a IDE profissional de programação Ladder!"
        }
      ]);
    }
  }

  Lab.Engines = { mountInteractivePanelNR12 };
})(window);
