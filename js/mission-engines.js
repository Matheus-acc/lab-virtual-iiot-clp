(function (global) {
  const Lab = (global.LabIIoT = global.LabIIoT || {});

  /* =========================================================================
     MISSÃO 1 — AMBIENTAÇÃO 3D EM TELA CHEIA + CARD GUIADO NR-12
     - O modelo 3D é o fundo (tela inteira)
     - Um único card flutuante conduz o aluno passo a passo
     - A câmera dá zoom suave na peça do passo atual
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
      text: spec.introSpeech,
      autoHideMs: 8000
    });

    slot.innerHTML = `
      <div id="m1-3d-host" class="m3d-host"></div>
      <aside id="m1-hud-card" class="hud-card hud-card-right"></aside>
    `;

    let plant3d = null;
    let lastFocus = null;
    let animatingStepId = null;
    let stepDelayTimer = null;

    ctx.onCleanup(() => {
      if (stepDelayTimer) clearTimeout(stepDelayTimer);
    });

    function denyAction(title, detail, tag) {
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

    function stepList() {
      return [
        {
          id: "b0",
          done: st.b0Ok,
          title: "Destravar o Cogumelo B0",
          text: "Gire o botão vermelho de emergência para liberar o circuito de segurança.",
          btn: "↻ Destravar B0"
        },
        {
          id: "field",
          done: st.fieldOk,
          title: spec.fieldDevice.name,
          text: `Normalize ${spec.fieldDevice.tag} para fechar o segundo canal de segurança.`,
          btn: spec.fieldDevice.actionLabel
        },
        {
          id: "q1",
          done: st.q1On,
          title: "Ligar a Chave Q1",
          text: "Gire de 0 para I e energize o CLP em 24 Vcc.",
          btn: "⏻ Girar Q1 → I"
        },
        {
          id: "relay",
          done: st.relayOk,
          title: "Rearmar o Relé K_NR12",
          text: "Pressione o botão azul RST para liberar o sinal seguro I0.0.",
          btn: "🔵 Pressionar RST"
        }
      ];
    }

    function advanceAfterAnim(partId) {
      if (stepDelayTimer) clearTimeout(stepDelayTimer);
      animatingStepId = partId;
      renderDynamic();
      stepDelayTimer = setTimeout(() => {
        animatingStepId = null;
        stepDelayTimer = null;
        renderDynamic();
      }, 1500);
    }

    function triggerPart(partId) {
      if (animatingStepId) return;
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
          renderDynamic();
        } else if (st.b0Ok) {
          ctx.publish({ topic: `${spec.topicPrefix}/nr12/b0`, tag: "B0_NF", value: 1, level: "INFO", message: "Cogumelo B0 destravado" });
          advanceAfterAnim("b0");
        } else {
          renderDynamic();
        }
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
          renderDynamic();
        } else if (st.fieldOk) {
          ctx.publish({ topic: `${spec.topicPrefix}/nr12/field`, tag: spec.fieldDevice.shortTag, value: 1, level: "INFO", message: `${spec.fieldDevice.name} normalizado` });
          advanceAfterAnim("field");
        } else {
          renderDynamic();
        }
        return;
      }
      if (partId === "q1") {
        if (!st.q1On) {
          if (!st.b0Ok || !st.fieldOk) {
            return denyAction(spec.q1BlockTitle, !st.fieldOk && st.b0Ok ? spec.q1BlockFieldDetail : spec.q1BlockB0Detail, "Q1_DENIED");
          }
          st.q1On = true;
          ctx.publish({ topic: `${spec.topicPrefix}/power/q1`, tag: "Q1_ON", value: 24, unit: "V", level: "OK", message: "Chave Q1 ligada — CLP energizado em 24Vcc" });
          ctx.setDialogue({
            speaker: "samuel",
            mood: "apresentando",
            role: "Professor de Automação",
            text: "Boa! O CLP ligou em 24Vcc. Agora aperte o botão azul RST do relé K_NR12!",
            autoHideMs: 6000
          });
          advanceAfterAnim("q1");
        } else {
          st.q1On = false;
          st.relayOk = false;
          renderDynamic();
        }
        return;
      }
      if (partId === "relay") {
        if (st.relayOk) return;
        if (!st.q1On) {
          return denyAction("Relé K_NR12 Desenergizado (0V)", "A <strong>Chave Q1</strong> ainda está desligada (0). Energize Q1 antes de pressionar RST.", "RELAY_NO_24V");
        }
        if (!st.b0Ok || !st.fieldOk) {
          return denyAction(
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
          text: "Excelente! Segurança NR-12 aprovada e I0.0 = 1 no CLP! Agora vamos programar.",
          autoHideMs: 6000
        });
        advanceAfterAnim("relay");
      }
    }

    function renderDynamic() {
      const steps = stepList();
      const idx = steps.findIndex((x) => !x.done);
      const allReady = idx === -1;
      const cur = allReady ? null : steps[idx];

      if (plant3d) {
        plant3d.setState(st);
        const focusId = animatingStepId ? animatingStepId : allReady ? "overview" : cur.id;
        if (focusId !== lastFocus) {
          lastFocus = focusId;
          plant3d.focus(focusId);
        }
      }

      const dots = steps.map((x, i) => `<span class="hud-dot ${x.done ? "done" : i === idx ? "current" : ""}"></span>`).join("");

      if (animatingStepId) {
        const doneStep = steps.find((x) => x.id === animatingStepId) || steps[0];
        document.getElementById("m1-hud-card").innerHTML = `
          <div class="hud-dots">${dots}</div>
          <div class="hud-kicker ok">✓ ACIONADO NO 3D</div>
          <h3 class="hud-title">${doneStep.title}</h3>
          <p class="hud-text">Observe a animação da peça no modelo 3D antes de avançarmos...</p>
          <button type="button" class="btn-secondary hud-action" disabled>✓ Concluído!</button>
        `;
        return;
      }

      document.getElementById("m1-hud-card").innerHTML = allReady
        ? `
          <div class="hud-dots">${dots}</div>
          <div class="hud-kicker ok">NR-12 • SEGURO ✓</div>
          <h3 class="hud-title">Planta segura</h3>
          <p class="hud-text">Sinal <code>I0.0 = 1</code> entregue ao CLP. Hora de programar!</p>
          <button id="btn-finish-nr12" class="btn-cta btn-pulse-guide hud-action">Abrir IDE do CLP →</button>
        `
        : `
          <div class="hud-dots">${dots}</div>
          <div class="hud-kicker">PASSO ${idx + 1} DE 4</div>
          <h3 class="hud-title">${cur.title}</h3>
          <p class="hud-text">${cur.text}</p>
          <button id="m1-action-btn" class="btn-cta btn-pulse-guide hud-action">${cur.btn}</button>
        `;

      const actionBtn = document.getElementById("m1-action-btn");
      if (actionBtn) actionBtn.onclick = () => triggerPart(cur.id);
      const finishBtn = document.getElementById("btn-finish-nr12");
      if (finishBtn) finishBtn.onclick = () => ctx.complete(60, spec.completeModalHtml);
    }

    if (Lab.Models3D && Lab.Models3D.mountPlant3D) {
      plant3d = Lab.Models3D.mountPlant3D(document.getElementById("m1-3d-host"), spec.modelType || "conveyor", {
        mode: "nr12",
        fill: true,
        insetRight: 400,
        onInteract: triggerPart
      });
      ctx.onCleanup(() => plant3d && plant3d.dispose && plant3d.dispose());
    }

    renderDynamic();

    if (ctx.registerTour) {
      ctx.registerTour(`m1_${spec.modelType || "plant"}_v5`, [
        {
          target: "#m1-hud-card",
          speaker: "samuel",
          mood: "apresentando",
          text: "{nome}, siga os 4 passos deste card. A câmera dá zoom na peça de cada etapa."
        },
        {
          target: "#hud3d-reset",
          speaker: "samuel",
          mood: "apresentando",
          text: "Arraste para girar o 3D, use o scroll para aproximar. Este botão volta à visão geral."
        }
      ]);
    }
  }

  Lab.Engines = { mountInteractivePanelNR12 };
})(window);
