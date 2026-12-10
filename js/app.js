(function (global) {
  const Lab = global.LabIIoT;
  const $ = (id) => document.getElementById(id);
  const container = () => $("screen-container");

  /* ---------- Modal ---------- */
  function showModal({ tag = "ALERTA TÉCNICO", kind = "", html }) {
    const t = $("modal-tag");
    t.textContent = tag;
    t.className = "modal-tag " + kind;
    $("modal-body").innerHTML = html;
    $("modal-overlay").classList.remove("hidden");
  }
  function closeModal() {
    $("modal-overlay").classList.add("hidden");
  }

  /* ---------- Topbar ---------- */
  function updateTopbar() {
    const s = Lab.State.get();
    const fname = Lab.State.firstName();
    $("xp-display").textContent = (fname ? `${fname} • ` : "") + s.xp + " XP";
    const inGame = s.currentScreen !== "home";
    $("topbar").classList.toggle("hidden", !inGame);
    $("btn-chapters").classList.toggle("hidden", s.currentScreen !== "scenario");
    const sc = Lab.Scenarios.get(s.activeScenarioId);
    $("topbar-context").textContent =
      s.currentScreen === "chapters"
        ? "Escolha de Capítulo"
        : s.currentScreen === "scenario" && sc
        ? `Capítulo ${sc.chapter} • ${sc.title}`
        : "";
  }

  function setFullBleed(enabled) {
    container().classList.toggle("full-bleed", !!enabled);
  }

  function go(screen, extra) {
    const s = Lab.State.get();
    s.currentScreen = screen;
    if (extra) Object.assign(s, extra);
    Lab.State.save();
    render();
  }

  /* ---------- Ciclo de Vida ---------- */
  let inMission = false;
  let activeCleanups = [];

  function runCleanups() {
    if (Lab.Sprites && Lab.Sprites.clearCornerCoach) {
      Lab.Sprites.clearCornerCoach();
    }
    while (activeCleanups.length) {
      const fn = activeCleanups.pop();
      try {
        if (typeof fn === "function") fn();
      } catch {}
    }
  }

  const sceneBg = (src) => `<div class="stage-bg" style="background-image:url('${src}')"></div>`;

  /* ---------- 1. TELA INICIAL (HOME + NOME DO ALUNO + ANIMAÇÃO DE SAÍDA) ---------- */
  function renderHome() {
    setFullBleed(true);
    const s = Lab.State.get();
    const hasProgress = s.xp > 0 || s.completedChapters.length > 0;
    const hasSession = hasProgress || !!s.playerName;
    const savedName = s.playerName || "";

    container().innerHTML = `
      <section id="home-stage-el" class="stage home-stage has-scene-bg">
        ${sceneBg("assets/scenes/cap1-esteira.jpg")}
        <div class="stage-inner">
          <div class="home-copy">
            <div class="brand stagger-1">⚙ <div>SENAI &amp; Informática<small>Trilhas de Futuro • Laboratório Integrado</small></div></div>
            <h1 class="display-title stagger-2">Lab Virtual<em>IIoT / CLP</em></h1>
            <p class="lead stagger-3">Treine, pratique e evolua em um ambiente virtual gamificado de Automação Industrial.</p>

            <div class="player-name-box stagger-4">
              <label for="inp-player-name" class="player-name-label">Digite seu nome completo (sairá no seu certificado):</label>
              <div id="name-wrap" class="player-name-input-wrap">
                <input
                  id="inp-player-name"
                  class="player-name-input"
                  type="text"
                  maxlength="64"
                  placeholder="Ex.: Lucas Henrique Silva"
                  value="${savedName.replace(/"/g, "&quot;")}"
                  autocomplete="name"
                />
              </div>
              <div id="name-hint" class="name-hint-msg"></div>
            </div>

            <div class="home-actions stagger-5">
              <button id="btn-play" class="btn-cta">▶ ${hasProgress ? "Continuar Jornada" : "Começar Jornada"}</button>
              ${hasSession ? '<button id="btn-reset" class="btn-ghost">Novo aluno / Reiniciar</button>' : ""}
              <button type="button" class="btn-ghost btn-sm" data-open-hw title="Conectar ESP32 / Wokwi (opcional)">🔌 Hardware</button>
            </div>
          </div>
        </div>

        <div id="home-launch-bubble" class="speech-bubble launch-callout hidden"></div>

        <div class="duo actor-enter" aria-label="Professores do Laboratório">
          <div class="duo-member">
            <img src="assets/characters/samuel-apresentando.png" alt="Prof. Samuel" />
          </div>
          <div id="home-matheus-actor" class="duo-member spin-target">
            <img src="assets/characters/matheus-apresentando.png" alt="Prof. Matheus" />
          </div>
        </div>
        <div class="duo-names stagger-5">
          <span><strong>Prof. Samuel</strong> • <em>Professor de Automação</em></span>
          <span><strong>Prof. Matheus</strong> • <em>Professor de Informática</em></span>
        </div>
      </section>`;

    const inp = $("inp-player-name");
    const wrap = $("name-wrap");
    const hint = $("name-hint");
    let launching = false;

    function startJourney() {
      if (launching) return;
      const typed = (inp.value || "").trim().replace(/\s+/g, " ");
      const words = typed ? typed.split(" ") : [];
      if (!typed || words.length < 2 || typed.length < 5) {
        wrap.classList.remove("need-name");
        void wrap.offsetWidth;
        wrap.classList.add("need-name");
        if (hint) {
          hint.textContent = !typed
            ? "Informe seu nome completo para começar."
            : "Digite nome e sobrenome (ex.: Lucas Silva) para o certificado.";
        }
        inp.focus();
        return;
      }
      if (hint) hint.textContent = "";
      Lab.State.setName(typed);
      updateTopbar();
      launching = true;

      const first = Lab.State.firstName();
      const stageEl = $("home-stage-el");
      const bubble = $("home-launch-bubble");
      stageEl.classList.add("launching");

      if (bubble) {
        bubble.innerHTML = `
          <span class="speech-author">Prof. Matheus • Professor de Informática</span>
          Bora começar, <strong>${first}</strong>! Preparando os sistemas do laboratório...
        `;
        bubble.classList.remove("hidden");
      }

      const t = setTimeout(() => {
        go("chapters");
      }, 980);
      activeCleanups.push(() => clearTimeout(t));
    }

    $("btn-play").onclick = startJourney;
    inp.onkeydown = (e) => {
      if (e.key === "Enter") startJourney();
    };

    if ($("btn-reset")) {
      $("btn-reset").onclick = () => {
        if (confirm("Reiniciar todo o progresso e voltar ao Capítulo 1?")) {
          Lab.State.resetProgress();
          render();
        }
      };
    }
  }

  /* ---------- 2. MAPA DE CAPÍTULOS (APRESENTAÇÃO NARRADA PASSO A PASSO PELO PROF. MATHEUS) ---------- */
  function renderChapters() {
    setFullBleed(true);
    const s = Lab.State.get();
    const all = Lab.Scenarios.all();
    const fname = Lab.State.firstName() || "estudante";
    const playIntro = !s.introSeen;

    const cards = all
      .map((sc, idx) => {
        const done = s.completedChapters.includes(sc.chapter);
        const unlocked = Lab.State.isChapterUnlocked(sc.chapter);
        const cls = done ? "completed" : unlocked ? "unlocked" : "locked";
        const badge = done ? "✓ Concluído" : unlocked ? "● Disponível" : "🔒 Bloqueado";
        const prev = all.find((x) => x.chapter === sc.chapter - 1);
        const initAnim = playIntro ? "narrate-hidden" : `stagger-${Math.min(idx + 2, 5)}`;
        return `
        <article id="ch-card-${sc.chapter}" class="ch-card ${cls} ${initAnim}" style="background-image:url('${sc.scene}')">
          <span class="ch-badge">${badge}</span>
          <div class="ch-num">Capítulo ${sc.chapter}</div>
          <div class="ch-name">${sc.title}</div>
          <p class="ch-desc">${sc.summary}</p>
          ${
            unlocked
              ? `<button class="btn-cta" style="justify-content:center;padding:12px;margin-top:6px" data-open="${sc.id}">▶ ${done ? "Rejogar" : "Iniciar"}</button>`
              : `<div class="ch-lock">🔒 Complete o Capítulo ${prev ? prev.chapter : sc.chapter - 1} para desbloquear</div>`
          }
        </article>`;
      })
      .join("");

    const defaultSpeech =
      s.completedChapters.length >= all.length
        ? `Parabéns, <strong>${fname}</strong>! Você dominou os 3 sistemas industriais do nosso laboratório!`
        : s.unlockedChapter > 1
        ? `Muito bem, <strong>${fname}</strong>! O <strong>Capítulo ${s.unlockedChapter}</strong> já está desbloqueado para você avançar.`
        : `Escolha o <strong>Capítulo 1 (Esteira Transportadora)</strong> para começar sua prática, <strong>${fname}</strong>!`;

    container().innerHTML = `
      <section class="stage chapters-stage">
        <div class="stage-inner">
          <div class="chapters-layout">
            <div class="chapters-main">
              <div>
                <h2 id="ch-title-el" class="page-title ${playIntro ? "narrate-hidden" : "stagger-1"}">Escolha seu <span>capítulo</span></h2>
                <p id="ch-sub-el" class="lead ${playIntro ? "narrate-hidden" : "stagger-2"}" style="margin:8px 0 0;max-width:580px">
                  Siga a sequência de desafios práticos de automação, segurança NR-12 e controle CLP.
                </p>
              </div>
              ${
                s.completedChapters.length >= all.length
                  ? `<div class="mastery-banner stagger-2">
                       <span>🏆 <strong>Jornada Completa, ${fname}!</strong> Você concluiu os 3 capítulos industriais com <strong>${s.xp} XP</strong>.</span>
                       <button type="button" id="btn-emit-cert" class="btn-gold">🎓 Emitir Certificado</button>
                     </div>`
                  : ""
              }
              <div class="chapters-grid">${cards}</div>
              <div id="ch-footer-el" class="${playIntro ? "narrate-hidden" : "stagger-4"}" style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">
                <button id="btn-back-home" class="btn-ghost">← Voltar ao Início</button>
                ${!playIntro ? '<button id="btn-replay-intro" class="btn-ghost">▶ Rever apresentação</button>' : ""}
                ${Lab.State.isDemo() && s.completedChapters.length < all.length ? '<button type="button" id="btn-emit-cert" class="btn-gold btn-sm">🎓 Prévia Certificado</button>' : ""}
              </div>
            </div>

            <aside class="chapters-guide actor-enter" aria-label="Orientação do Prof. Matheus">
              <div id="matheus-ch-bubble" class="speech-bubble tail-bottom">
                <span class="speech-author">Prof. Matheus • Professor de Informática</span>
                <div id="matheus-ch-text">${playIntro ? "" : defaultSpeech}</div>
                <div id="matheus-ch-controls" class="narrate-controls ${playIntro ? "" : "hidden"}">
                  <button type="button" id="btn-narrate-skip" class="btn-narrate-skip">Pular intro »</button>
                  <button type="button" id="btn-narrate-next" class="btn-narrate-mini">Próximo ›</button>
                </div>
              </div>
              <img src="assets/characters/matheus-apresentando.png" alt="Prof. Matheus orientando os capítulos" />
            </aside>
          </div>
        </div>
      </section>`;

    $("btn-back-home").onclick = () => go("home");
    if ($("btn-emit-cert")) {
      $("btn-emit-cert").onclick = () => Lab.Certificate && Lab.Certificate.open();
    }
    if ($("btn-replay-intro")) {
      $("btn-replay-intro").onclick = () => {
        s.introSeen = false;
        Lab.State.save();
        renderChapters();
      };
    }

    container()
      .querySelectorAll("[data-open]")
      .forEach((b) => {
        b.onclick = () => {
          s.introSeen = true;
          Lab.State.save();
          inMission = false;
          go("scenario", { activeScenarioId: b.dataset.open, activeMission: 1 });
        };
      });

    // Roteiro animado passo a passo sincronizado com a fala do Prof. Matheus
    if (playIntro) {
      let stepIdx = 0;
      let stepTimer = null;

      const reveal = (id, spotlight = false) => {
        const el = $(id);
        if (!el) return;
        el.classList.remove("narrate-hidden");
        el.classList.add("narrate-reveal");
        document.querySelectorAll(".ch-card.narrate-spotlight").forEach((c) => c.classList.remove("narrate-spotlight"));
        if (spotlight) el.classList.add("narrate-spotlight");
      };

      const setSpeech = (html) => {
        const tEl = $("matheus-ch-text");
        if (!tEl) return;
        tEl.classList.remove("speech-text-swap");
        void tEl.offsetWidth;
        tEl.innerHTML = html;
        tEl.classList.add("speech-text-swap");
      };

      const steps = [
        () => {
          reveal("ch-title-el");
          setTimeout(() => reveal("ch-sub-el"), 280);
          setSpeech(`Fala, <strong>${fname}</strong>! Primeiro, escolha o seu capítulo. Nosso desafio é dividido em <strong>3 etapas industriais</strong>!`);
        },
        () => {
          reveal("ch-card-1", true);
          setSpeech(`O <strong>Capítulo 1</strong> é a <strong>Esteira Transportadora</strong>: sensores, inversor e seleção de peças. Ele já está liberado!`);
        },
        () => {
          reveal("ch-card-2", true);
          setSpeech(`O <strong>Capítulo 2</strong> é o <strong>Bombeamento e Nível de Tanque</strong>, que desbloqueia assim que você vencer a esteira.`);
        },
        () => {
          reveal("ch-card-3", true);
          reveal("ch-footer-el");
          setSpeech(`E o <strong>Capítulo 3</strong> fecha com <strong>Partida e Reversão de Motor Trifásico</strong>. Clique em <strong>Iniciar</strong> no Capítulo 1 quando estiver pronto!`);
        }
      ];

      function finishIntro() {
        if (stepTimer) clearTimeout(stepTimer);
        ["ch-title-el", "ch-sub-el", "ch-card-1", "ch-card-2", "ch-card-3", "ch-footer-el"].forEach((id) => reveal(id, false));
        document.querySelectorAll(".ch-card.narrate-spotlight").forEach((c) => c.classList.remove("narrate-spotlight"));
        const ctrl = $("matheus-ch-controls");
        if (ctrl) ctrl.classList.add("hidden");
        setSpeech(defaultSpeech);
        s.introSeen = true;
        Lab.State.save();
      }

      function runStep() {
        if (stepTimer) clearTimeout(stepTimer);
        if (stepIdx >= steps.length) {
          finishIntro();
          return;
        }
        steps[stepIdx]();
        const isLast = stepIdx === steps.length - 1;
        const btnNext = $("btn-narrate-next");
        if (btnNext) btnNext.textContent = isLast ? "Concluir ✓" : "Próximo ›";
        stepIdx++;
        stepTimer = setTimeout(() => {
          if (stepIdx <= steps.length) runStep();
        }, 3400);
      }

      $("btn-narrate-next").onclick = () => {
        if (stepIdx >= steps.length) finishIntro();
        else runStep();
      };
      $("btn-narrate-skip").onclick = finishIntro;

      activeCleanups.push(() => {
        if (stepTimer) clearTimeout(stepTimer);
      });

      runStep();
    }
  }

  function missionDots(sc, active) {
    return sc.missions
      .map((m, i) => `<i class="${i + 1 < active ? "done" : i + 1 === active ? "active" : ""}" title="Missão ${i + 1}: ${m.title}"></i>`)
      .join("");
  }

  function missionPills(sc, active) {
    return sc.missions
      .map((m, i) => {
        const n = i + 1;
        const cls = n < active ? "done" : n === active ? "active" : "";
        return `
          <div class="m-pill ${cls}">
            <span class="num">${n < active ? "✓" : n}</span>
            <span>Missão ${n}: ${m.title}</span>
          </div>`;
      })
      .join("");
  }

  /* ---------- 3. APRESENTAÇÃO DO CAPÍTULO & ÁREA DE MISSÃO COM PROFESSOR RECOLHÍVEL NO CANTO ---------- */
  function renderScenario() {
    const s = Lab.State.get();
    const sc = Lab.Scenarios.get(s.activeScenarioId);
    if (!sc) return go("chapters");
    const mission = sc.missions[s.activeMission - 1];
    const total = Lab.Scenarios.all().length;
    const fname = Lab.State.firstName();

    // 1) Capa animada do capítulo
    if (!inMission) {
      setFullBleed(true);
      const resume = s.activeMission > 1;
      const isMatheus = sc.briefing && sc.briefing.speaker === "matheus";
      const speakerName = isMatheus ? "Prof. Matheus" : "Prof. Samuel";
      const speakerRole = (sc.briefing && sc.briefing.role) || (isMatheus ? "Professor de Informática" : "Professor de Automação");
      const personalSpeech = fname ? `<strong>${fname}</strong>, ${sc.speech.charAt(0).toLowerCase() + sc.speech.slice(1)}` : sc.speech;

      container().innerHTML = `
        <section class="stage mission-stage has-scene-bg">
          ${sceneBg(sc.scene)}
          <div class="stage-inner">
            <div class="mission-intro">
              <span class="eyebrow stagger-1">Capítulo ${sc.chapter} de ${total}</span>
              <h2 class="display-title stagger-2">${sc.title}</h2>
              <p class="lead stagger-3">${sc.lead}</p>
              <button id="btn-start" class="btn-cta stagger-4">▶ ${resume ? "Continuar Missão " + s.activeMission : "Iniciar Missão"}</button>
              <div class="mission-steps stagger-5" aria-label="Progresso das missões">${missionDots(sc, s.activeMission)}</div>
            </div>
          </div>
          <div class="mission-actor actor-enter">
            <div class="speech-bubble tail-right bubble-pop">
              <span class="speech-author">${speakerName} • ${speakerRole}</span>
              ${personalSpeech}
            </div>
            <img src="${sc.character}" alt="${speakerName}" />
          </div>
        </section>`;
      $("btn-start").onclick = () => {
        inMission = true;
        render();
      };
      return;
    }

    // 2) Área prática da missão: fundo de fábrica + professor no canto que aparece falando e recolhe!
    setFullBleed(true);
    const body =
      typeof mission.mount === "function"
        ? '<div id="mission-slot" class="stagger-2"></div>'
        : `<div class="lab-board stagger-2">
             <div class="board-header">
               <div>
                 <div class="board-title">Missão ${s.activeMission} — ${mission.title}</div>
                 <div class="board-sub">${mission.subtitle}</div>
               </div>
             </div>
             <p style="color:var(--text-300);font-size:.92rem">Missão em construção.</p>
           </div>`;

    container().innerHTML = `
      <div class="mission-backdrop-shell">
        <div class="mission-backdrop-bg" style="background-image:url('${sc.scene}')"></div>
        <div class="mission-backdrop-veil"></div>
        <div class="mission-workspace">
          <div class="mission-top-nav stagger-1">
            <div class="mission-pills">${missionPills(sc, s.activeMission)}</div>
            <button id="btn-intro-view" class="btn-ghost btn-sm">← Ver Cenário</button>
          </div>
          ${body}
        </div>
        <div id="corner-coach-host"></div>
      </div>`;

    $("btn-intro-view").onclick = () => {
      inMission = false;
      render();
    };

    const setDialogue = ({ speaker, role, text, autoHideMs = 9000 }) => {
      const greetingPrefix =
        fname && text && !String(text).includes(fname) ? `<strong>${fname}</strong>, ${text.charAt(0).toLowerCase() + text.slice(1)}` : text;
      Lab.Sprites.mountCornerCoach($("corner-coach-host"), {
        speaker,
        roleLabel: role,
        text: greetingPrefix,
        autoHideMs
      });
    };

    if (typeof mission.mount === "function") {
      mission.mount($("mission-slot"), {
        complete: (xp, msg) => completeMission(sc, xp, msg),
        publish: Lab.IIoT.publish,
        subscribeIIoT: Lab.IIoT.subscribe,
        getLogs: Lab.IIoT.getLogs,
        clearLogs: Lab.IIoT.clear,
        onCleanup: (fn) => activeCleanups.push(fn),
        showModal,
        setDialogue
      });
    } else {
      setDialogue({
        speaker: sc.briefing.speaker,
        role: sc.briefing.role,
        text: sc.briefing.text
      });
    }
  }

  function completeMission(sc, xp, feedbackHtml) {
    const s = Lab.State.get();
    const fname = Lab.State.firstName();
    Lab.State.addXP(xp || 50);
    if (s.activeMission < sc.missions.length) {
      const finishedNum = s.activeMission;
      s.activeMission++;
      inMission = true;
      Lab.State.save();
      if (feedbackHtml) {
        showModal({
          tag: `MISSÃO ${finishedNum} CONCLUÍDA${fname ? " • " + fname.toUpperCase() : ""} • +${xp || 50} XP`,
          kind: "success",
          html: feedbackHtml
        });
      }
      render();
    } else {
      Lab.State.completeChapter(sc.chapter);
      inMission = false;
      const allDone = Lab.State.get().completedChapters.length >= Lab.Scenarios.all().length;
      const certBtnHtml = allDone
        ? `<div style="margin-top:16px"><button type="button" id="btn-modal-cert" class="btn-gold">🎓 Emitir Meu Certificado Agora</button></div>`
        : "";
      showModal({
        tag: `CAPÍTULO ${sc.chapter} CONCLUÍDO${fname ? " • PARABÉNS, " + fname.toUpperCase() : ""}`,
        kind: "success",
        html: (feedbackHtml || `<h3>Capítulo ${sc.chapter} concluído!</h3><p>Você desbloqueou o próximo desafio da fábrica.</p>`) + certBtnHtml
      });
      go("chapters");
      const btnModalCert = document.getElementById("btn-modal-cert");
      if (btnModalCert) {
        btnModalCert.onclick = () => {
          closeModal();
          if (Lab.Certificate) Lab.Certificate.open();
        };
      }
    }
  }

  function render() {
    runCleanups();
    const s = Lab.State.get();
    updateTopbar();
    if (s.currentScreen === "chapters") renderChapters();
    else if (s.currentScreen === "scenario") renderScenario();
    else renderHome();
    global.scrollTo(0, 0);
  }

  Lab.App = { updateTopbar, showModal, closeModal, go, render };

  document.addEventListener("DOMContentLoaded", () => {
    $("btn-home").onclick = () => {
      inMission = false;
      go("home");
    };
    $("btn-chapters").onclick = () => {
      inMission = false;
      go("chapters");
    };
    $("modal-close").onclick = closeModal;
    $("modal-ok").onclick = closeModal;
    render();
  });
})(window);
