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
        ? "Visita Técnica Virtual"
        : s.currentScreen === "scenario" && sc
        ? `Empresa ${sc.chapter} • ${sc.company || sc.title}`
        : "";
    const btnLite = $("btn-lite");
    if (btnLite && Lab.Models3D && Lab.Models3D.isLiteMode) {
      const lite = Lab.Models3D.isLiteMode();
      btnLite.textContent = lite ? "⚡ Leve: ON" : "⚡ Modo Leve";
      btnLite.style.borderColor = lite ? "#10b981" : "";
      btnLite.style.color = lite ? "#6ee7b7" : "";
    }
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
    if (Lab.Tour && Lab.Tour.stop) {
      Lab.Tour.stop();
    }
    while (activeCleanups.length) {
      const fn = activeCleanups.pop();
      try {
        if (typeof fn === "function") fn();
      } catch {}
    }
  }

  const sceneBg = (src) => `<div class="stage-bg" style="background-image:url('${src}')"></div>`;

  /* ---------- 1. TELA INICIAL (VISITA TÉCNICA VIRTUAL + NOME COMPLETO) ---------- */
  function renderHome() {
    setFullBleed(true);
    const s = Lab.State.get();
    const hasProgress = s.xp > 0 || s.completedChapters.length > 0;
    const hasSession = hasProgress || !!s.playerName;
    const savedName = s.playerName || "";

    container().innerHTML = `
      <section id="home-stage-el" class="stage home-stage has-scene-bg">
        ${sceneBg("assets/scenes/cap1-esteira.webp")}
        <div class="stage-inner">
          <div class="home-copy">
            <div class="brand stagger-1">⚙ <div>SENAI &amp; Informática<small>Trilhas de Futuro • Jornada Técnica Virtual</small></div></div>
            <h1 class="display-title stagger-2">Jornada Virtual<em>IIoT SENAI</em></h1>
            <p class="lead stagger-3">
              Hoje faremos uma <strong>Jornada Técnica Virtual</strong> por 3 empresas reais de Automação Industrial — evoluindo da Lógica de Selo ao Processo Completo.
            </p>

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
              <button id="btn-play" class="btn-cta btn-pulse-guide">▶ ${hasProgress ? "Continuar Jornada" : "Iniciar Jornada"}</button>
              ${hasSession ? '<button id="btn-reset" class="btn-ghost">Novo aluno / Reiniciar</button>' : ""}
              <button type="button" class="btn-ghost btn-sm" data-open-hw title="Conectar ESP32 / Wokwi (opcional)">🔌 Hardware</button>
            </div>
          </div>
        </div>

        <div id="home-welcome-bubble" class="speech-bubble home-welcome-bubble">
          <span id="home-welcome-author" class="speech-author">Prof. Matheus</span>
          <div id="home-welcome-text"></div>
        </div>

        <div id="home-launch-bubble" class="speech-bubble launch-callout hidden"></div>

        <div id="home-duo" class="duo actor-enter" aria-label="Professores do Laboratório">
          <div id="home-matheus-actor" class="duo-member spin-target alive">
            <span id="home-matheus-flip" class="actor-flip">
              <img id="home-matheus-img" src="${Lab.Sprites.getImageSrc("matheus", "apresentando")}" alt="Prof. Matheus" />
            </span>
            <span class="duo-tag-single"><strong>Prof. Matheus</strong> • <em>Informática</em></span>
          </div>
          <div id="home-samuel-actor" class="duo-member alive-delay">
            <img id="home-samuel-img" src="${Lab.Sprites.getImageSrc("samuel", "apresentando")}" alt="Prof. Samuel" />
            <span class="duo-tag-single"><strong>Prof. Samuel</strong> • <em>Automação</em></span>
          </div>
        </div>
      </section>`;

    const inp = $("inp-player-name");
    const wrap = $("name-wrap");
    const hint = $("name-hint");
    const matImg = $("home-matheus-img");
    const samImg = $("home-samuel-img");
    const welAuthor = $("home-welcome-author");
    const welText = $("home-welcome-text");
    let launching = false;
    let homeTw = null;
    let homeIdleTimer = null;

    const matActor = $("home-matheus-actor");
    const samActor = $("home-samuel-actor");
    const matFlip = $("home-matheus-flip");

    const invites = [
      {
        speaker: "matheus",
        author: "Prof. Matheus",
        mood: "apresentando",
        text: "Venha conhecer a <strong>Jornada Virtual IIoT SENAI</strong>! Digite seu nome completo para iniciarmos!"
      },
      {
        speaker: "samuel",
        author: "Prof. Samuel",
        mood: "vibrando",
        text: "Vamos começar essa jornada por <strong>3 empresas reais</strong> em 3D, NR-12, CLP e Supervisório!"
      }
    ];
    let invIdx = 0;

    function playInvite() {
      if (launching || !welText) return;
      const item = invites[invIdx % invites.length];
      invIdx++;
      const welBubble = $("home-welcome-bubble");
      if (welBubble) {
        welBubble.classList.toggle("from-samuel", item.speaker === "samuel");
        welBubble.classList.toggle("from-matheus", item.speaker === "matheus");
      }
      if (welAuthor) welAuthor.textContent = item.author;
      if (matActor) matActor.classList.toggle("is-listening", item.speaker !== "matheus");
      if (samActor) samActor.classList.toggle("is-listening", item.speaker !== "samuel");
      if (matImg) {
        matImg.src = Lab.Sprites.getImageSrc("matheus", item.speaker === "matheus" ? item.mood : "apresentando");
        matImg.classList.toggle("is-speaking", item.speaker === "matheus");
      }
      if (samImg) {
        samImg.src = Lab.Sprites.getImageSrc("samuel", item.speaker === "samuel" ? item.mood : "apresentando");
        samImg.classList.toggle("is-speaking", item.speaker === "samuel");
      }
      if (homeTw) homeTw.cancel();
      homeTw = Lab.Sprites.typewrite(welText, item.text, {
        speedMs: 22,
        onDone: () => {
          if (matImg) matImg.classList.remove("is-speaking");
          if (samImg) samImg.classList.remove("is-speaking");
          if (!launching) homeIdleTimer = setTimeout(playInvite, 4800);
        }
      });
    }
    playInvite();

    activeCleanups.push(() => {
      if (homeTw) homeTw.cancel();
      if (homeIdleTimer) clearTimeout(homeIdleTimer);
    });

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
      if (homeTw) homeTw.cancel();
      if (homeIdleTimer) clearTimeout(homeIdleTimer);

      const first = Lab.State.firstName();
      const stageEl = $("home-stage-el");
      const bubble = $("home-launch-bubble");
      if (matActor) matActor.classList.remove("is-listening");
      if (samActor) samActor.classList.remove("is-listening");
      if (matFlip) matFlip.classList.add("no-flip");
      if (matImg) {
        matImg.src = Lab.Sprites.getImageSrc("matheus", "vibrando");
        matImg.classList.add("is-speaking");
      }
      if (samImg) {
        samImg.src = Lab.Sprites.getImageSrc("samuel", "vibrando");
      }
      stageEl.classList.add("launching");

      if (bubble) {
        bubble.innerHTML = `
          <div id="home-launch-text" style="min-height:54px;text-align:center;font-size:1.05rem;line-height:1.5"></div>
          <div class="launch-callout-actions" style="justify-content:center">
            <button type="button" id="btn-launch-continue" class="btn-cta btn-pulse-guide" style="padding:12px 28px;font-size:0.96rem">
              Continuar para o Roteiro →
            </button>
          </div>
        `;
        bubble.classList.remove("hidden");
        const lTextEl = $("home-launch-text");
        const launchMsg = `Tudo pronto, <strong>${first}</strong>! Embarcando agora na <strong>Jornada Virtual IIoT SENAI</strong> pelas 3 empresas parceiras!`;
        const launchTw = Lab.Sprites.typewrite(lTextEl, launchMsg, {
          speedMs: 20,
          onDone: () => {
            if (matImg) matImg.classList.remove("is-speaking");
          }
        });
        activeCleanups.push(() => launchTw.cancel());
        $("btn-launch-continue").onclick = () => go("chapters");
      } else {
        go("chapters");
      }
    }

    $("btn-play").onclick = startJourney;
    inp.onkeydown = (e) => {
      if (e.key === "Enter") startJourney();
    };

    if ($("btn-reset")) {
      $("btn-reset").onclick = () => {
        if (confirm("Reiniciar todo o progresso e voltar ao Capítulo 1?")) {
          Lab.State.resetProgress();
          if (Lab.Tour) Lab.Tour.resetAll();
          try {
            localStorage.removeItem("lab_story_seen_v1");
            localStorage.removeItem("lab_ceremony_seen_v1");
          } catch {}
          render();
        }
      };
    }
  }

  /* ---------- 2. MAPA DE EMPRESAS / CAPÍTULOS (NARRAÇÃO PASSO A PASSO) ---------- */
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
        const initAnim = playIntro ? "narrate-hidden" : `stagger-${Math.min(idx + 2, 5)}`;
        return `
        <article id="ch-card-${sc.chapter}" class="ch-card clean-card ${cls} ${initAnim}" style="background-image:url('${sc.scene}')">
          <span class="ch-badge">${badge}</span>
          <div class="ch-card-bottom">
            <div class="ch-num">Capítulo ${sc.chapter}</div>
            ${
              unlocked
                ? `<button class="btn-cta ${idx + 1 === s.unlockedChapter && !done ? "btn-pulse-guide" : ""}" style="width:100%;justify-content:center;padding:11px 18px" data-open="${sc.id}">▶ ${done ? "Rejogar" : "Iniciar"}</button>`
                : `<div class="ch-lock">🔒 Complete o Capítulo ${sc.chapter - 1}</div>`
            }
          </div>
        </article>`;
      })
      .join("");

    const defaultSpeech =
      s.completedChapters.length >= all.length
        ? `Parabéns, <strong>${fname}</strong>! Você concluiu os 3 capítulos com excelência!`
        : s.unlockedChapter > 1
        ? `Muito bem, <strong>${fname}</strong>! O <strong>Capítulo ${s.unlockedChapter}</strong> já está liberado ao lado.`
        : `Comece pelo <strong>Capítulo 1</strong> à esquerda, <strong>${fname}</strong>! Clique em <strong>Iniciar</strong>.`;

    container().innerHTML = `
      <section class="stage chapters-stage">
        <div class="stage-inner">
          <div style="margin-bottom:18px">
            <h2 id="ch-title-el" class="page-title ${playIntro ? "narrate-hidden" : "stagger-1"}">Escolha seu <span>Capítulo</span></h2>
          </div>
          ${
            s.completedChapters.length >= all.length
              ? `<div class="mastery-banner stagger-2" style="margin-bottom:18px">
                   <span>🏆 <strong>Jornada Concluída, ${fname}!</strong> Os 3 capítulos foram aprovados com <strong>${s.xp} XP</strong>.</span>
                   <button type="button" id="btn-emit-cert" class="btn-gold btn-pulse-guide">🎁 Abrir Premiação &amp; Certificado</button>
                 </div>`
              : ""
          }
          <div class="chapters-layout">
            <div class="chapters-main">
              <div id="chapters-grid-el" class="chapters-grid">${cards}</div>
              <div id="ch-footer-el" class="${playIntro ? "narrate-hidden" : "stagger-4"}" style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">
                <button id="btn-back-home" class="btn-ghost">← Voltar ao Início</button>
                ${!playIntro ? '<button id="btn-replay-intro" class="btn-ghost">▶ Rever apresentação</button>' : ""}
                ${Lab.State.isDemo() && s.completedChapters.length < all.length ? '<button type="button" id="btn-emit-cert" class="btn-gold btn-sm">🎁 Prévia Premiação</button>' : ""}
              </div>
            </div>

            <aside id="matheus-guide-aside" class="chapters-guide ${playIntro ? "" : "actor-enter"}" aria-label="Orientação do Prof. Matheus">
              <div id="matheus-ch-bubble" class="speech-bubble tail-bottom">
                <div id="matheus-ch-text">${playIntro ? "" : defaultSpeech}</div>
                <div id="matheus-ch-controls" class="narrate-controls ${playIntro ? "" : "hidden"}">
                  <button type="button" id="btn-narrate-skip" class="btn-narrate-skip">Pular intro »</button>
                  <button type="button" id="btn-narrate-next" class="btn-narrate-mini btn-pulse-guide">Próximo ›</button>
                </div>
              </div>
              <span id="matheus-ch-flip" class="actor-flip ${playIntro ? "no-flip" : ""}">
                <img id="matheus-ch-img" src="${Lab.Sprites.getImageSrc("matheus", s.completedChapters.length >= all.length ? "vibrando" : "apresentando")}" alt="Prof. Matheus orientando os capítulos" />
              </span>
            </aside>
          </div>
        </div>
      </section>`;

    $("btn-back-home").onclick = () => go("home");
    if ($("btn-emit-cert")) {
      $("btn-emit-cert").onclick = () => {
        if (Lab.Certificate && Lab.Certificate.openCeremony) Lab.Certificate.openCeremony();
        else if (Lab.Certificate) Lab.Certificate.open();
      };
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

    if (playIntro) {
      let stepIdx = 0;
      let narrateTw = null;

      const reveal = (id, spotlight = false) => {
        const el = $(id);
        if (!el) return;
        el.classList.remove("narrate-hidden");
        el.classList.add("narrate-reveal");
        document.querySelectorAll(".ch-card.narrate-spotlight").forEach((c) => c.classList.remove("narrate-spotlight"));
        if (spotlight) el.classList.add("narrate-spotlight");
      };

      const setSpeech = (html, mood = "apresentando") => {
        const tEl = $("matheus-ch-text");
        const imgEl = $("matheus-ch-img");
        if (imgEl) {
          imgEl.src = Lab.Sprites.getImageSrc("matheus", mood);
          imgEl.classList.add("is-speaking");
        }
        if (!tEl) return;
        if (narrateTw) narrateTw.cancel();
        narrateTw = Lab.Sprites.typewrite(tEl, html, {
          speedMs: 20,
          onDone: () => {
            if (imgEl) imgEl.classList.remove("is-speaking");
          }
        });
      };

      const moveGuideToSlot = (slotNum, faceLeft) => {
        const guide = $("matheus-guide-aside");
        const flipWrap = $("matheus-ch-flip");
        if (!guide) return;
        if (flipWrap) flipWrap.classList.toggle("no-flip", !faceLeft);
        if (slotNum >= 4) {
          guide.style.transform = "translateX(0px)";
          return;
        }
        const targetCard = $(`ch-card-${slotNum}`);
        if (!targetCard) return;
        const prevCard = slotNum > 1 ? $(`ch-card-${slotNum - 1}`) : null;
        const prevT = guide.style.transform;
        guide.style.transition = "none";
        guide.style.transform = "translateX(0px)";
        const gRect = guide.getBoundingClientRect();
        const cRect = targetCard.getBoundingClientRect();
        let desiredLeft = cRect.left + cRect.width / 2 - gRect.width / 2;
        if (prevCard) {
          const pRect = prevCard.getBoundingClientRect();
          desiredLeft = Math.max(desiredLeft, pRect.right + 18);
        }
        const dx = desiredLeft - gRect.left;
        guide.style.transform = prevT || `translateX(${dx}px)`;
        void guide.offsetWidth;
        guide.style.transition = "";
        guide.style.transform = `translateX(${dx}px)`;
      };

      const steps = [
        () => {
          reveal("ch-title-el");
          moveGuideToSlot(1, false);
          setSpeech(`Fala, <strong>${fname}</strong>! Nossa jornada tem <strong>3 capítulos</strong> práticos. Clique em <strong>Próximo</strong> para abrir cada etapa!`, "apresentando");
        },
        () => {
          reveal("ch-card-1", true);
          moveGuideToSlot(2, true);
          setSpeech(`<strong>Capítulo 1:</strong> começamos na esteira industrial treinando segurança e <strong>Lógica de Selo</strong>!`, "apresentando");
        },
        () => {
          reveal("ch-card-2", true);
          moveGuideToSlot(3, true);
          setSpeech(`<strong>Capítulo 2:</strong> avançamos para partida e reversão de motor trifásico com <strong>Intertravamento</strong>!`, "apresentando");
        },
        () => {
          reveal("ch-card-3", true);
          reveal("ch-footer-el");
          moveGuideToSlot(4, true);
          setSpeech(`<strong>Capítulo 3:</strong> fechamos com controle completo de tanque e bombeamento. Clique em <strong>Concluir ✓</strong> para jogar!`, "vibrando");
        }
      ];

      function finishIntro() {
        if (narrateTw) narrateTw.cancel();
        ["ch-title-el", "ch-card-1", "ch-card-2", "ch-card-3", "ch-footer-el"].forEach((id) => reveal(id, false));
        document.querySelectorAll(".ch-card.narrate-spotlight").forEach((c) => c.classList.remove("narrate-spotlight"));
        moveGuideToSlot(4, true);
        const ctrl = $("matheus-ch-controls");
        if (ctrl) ctrl.classList.add("hidden");
        setSpeech(defaultSpeech, "apresentando");
        s.introSeen = true;
        Lab.State.save();
      }

      function runStep() {
        if (stepIdx >= steps.length) {
          finishIntro();
          return;
        }
        steps[stepIdx]();
        const isLast = stepIdx === steps.length - 1;
        const btnNext = $("btn-narrate-next");
        if (btnNext) btnNext.textContent = isLast ? "Concluir Roteiro ✓" : "Próximo ›";
        stepIdx++;
      }

      $("btn-narrate-next").onclick = () => {
        if (narrateTw && !narrateTw.isDone()) {
          narrateTw.finishNow();
          return;
        }
        if (stepIdx >= steps.length) finishIntro();
        else runStep();
      };
      $("btn-narrate-skip").onclick = finishIntro;

      activeCleanups.push(() => {
        if (narrateTw) narrateTw.cancel();
      });

      runStep();
    }
  }

  function missionDots(sc, active) {
    return sc.missions
      .map((m, i) => `<i class="${i + 1 < active ? "done" : i + 1 === active ? "active" : ""}" title="Missão ${i + 1}: ${m.title}"></i>`)
      .join("");
  }

  function missionPills(sc, active, isDemo) {
    return sc.missions
      .map((m, i) => {
        const n = i + 1;
        const cls = n < active ? "done" : n === active ? "active" : "";
        const demoAttr = isDemo ? `data-jump-mission="${n}" style="cursor:pointer" title="Modo Demo: pular para Missão ${n}"` : "";
        return `
          <div class="m-pill ${cls}" ${demoAttr}>
            <span class="num">${n < active ? "✓" : n}</span>
            <span>Missão ${n}: ${m.title}</span>
          </div>`;
      })
      .join("");
  }

  /* ---------- 3. APRESENTAÇÃO DA EMPRESA & ÁREA PRÁTICA COM CORNER COACH + TOUR ---------- */
  function renderScenario() {
    const s = Lab.State.get();
    const sc = Lab.Scenarios.get(s.activeScenarioId);
    if (!sc) return go("chapters");
    const mission = sc.missions[s.activeMission - 1];
    const total = Lab.Scenarios.all().length;
    const fname = Lab.State.firstName();
    const isDemo = Lab.State.isDemo();

    // 1) Capa animada da Empresa Visitada
    if (!inMission) {
      setFullBleed(true);
      const resume = s.activeMission > 1;
      const isMatheus = sc.briefing && sc.briefing.speaker === "matheus";
      const speakerKey = isMatheus ? "matheus" : "samuel";
      const speakerName = isMatheus ? "Prof. Matheus" : "Prof. Samuel";
      const speakerRole = (sc.briefing && sc.briefing.role) || (isMatheus ? "Professor de Informática" : "Professor de Automação");
      const personalSpeech = fname ? `<strong>${fname}</strong>, ${sc.speech.charAt(0).toLowerCase() + sc.speech.slice(1)}` : sc.speech;

      container().innerHTML = `
        <section class="stage mission-stage has-scene-bg">
          ${sceneBg(sc.scene)}
          <div class="stage-inner">
            <div class="mission-intro">
              <span class="eyebrow stagger-1">Visita ${sc.chapter} de ${total} • ${sc.company || "Planta Industrial"}</span>
              <h2 class="display-title stagger-2">${sc.title}</h2>
              <p class="lead stagger-3">${sc.lead}</p>
              <button id="btn-start" class="btn-cta btn-pulse-guide stagger-4">▶ ${resume ? "Continuar Missão " + s.activeMission : "Entrar na Planta"}</button>
              <div class="mission-steps stagger-5" aria-label="Progresso das missões">${missionDots(sc, s.activeMission)}</div>
            </div>
          </div>
          <div id="mission-actor-box" class="mission-actor actor-enter">
            <div class="speech-bubble tail-right bubble-pop">
              <div id="mission-intro-speech"></div>
            </div>
            <img id="mission-intro-img" src="${Lab.Sprites.getImageSrc(speakerKey, "apresentando")}" alt="${speakerName}" class="is-speaking" />
          </div>
        </section>`;
      const introSpeechEl = $("mission-intro-speech");
      const introImgEl = $("mission-intro-img");
      const actorBox = $("mission-actor-box");
      let entering = false;
      let enterTw = null;
      let enterTimer = null;
      const introTw = Lab.Sprites.typewrite(introSpeechEl, personalSpeech, {
        speedMs: 20,
        onDone: () => {
          if (introImgEl && !entering) introImgEl.classList.remove("is-speaking");
        }
      });
      activeCleanups.push(() => {
        introTw.cancel();
        if (enterTw) enterTw.cancel();
        if (enterTimer) clearTimeout(enterTimer);
      });

      $("btn-start").onclick = () => {
        if (entering) {
          if (enterTw) enterTw.cancel();
          if (enterTimer) clearTimeout(enterTimer);
          inMission = true;
          render();
          return;
        }
        entering = true;
        introTw.cancel();
        if (introImgEl) {
          introImgEl.src = Lab.Sprites.getImageSrc(speakerKey, "vibrando");
          introImgEl.classList.add("is-speaking");
        }
        if (actorBox) actorBox.classList.add("celebrating");
        const enterBtn = $("btn-start");
        if (enterBtn) enterBtn.textContent = "⚡ Entrar agora →";
        if (introSpeechEl) {
          enterTw = Lab.Sprites.typewrite(
            introSpeechEl,
            `Bora para o chão de fábrica, <strong>${fname || "visitante"}</strong>! Atenção total à segurança e boa prática!`,
            {
              speedMs: 18,
              onDone: () => {
                if (introImgEl) introImgEl.classList.remove("is-speaking");
                enterTimer = setTimeout(() => {
                  inMission = true;
                  render();
                }, 3200);
              }
            }
          );
        } else {
          enterTimer = setTimeout(() => {
            inMission = true;
            render();
          }, 3200);
        }
      };
      return;
    }

    // 2) Área prática da missão
    setFullBleed(true);
    const body =
      typeof mission.mount === "function"
        ? '<div id="mission-slot" class="stagger-2"></div>'
        : `<div class="lab-board stagger-2">
             <div class="board-header"><div><div class="board-title">Missão ${s.activeMission} — ${mission.title}</div></div></div>
           </div>`;

    // Todas as missões = modelo 3D em tela cheia (limpo)
    const fullMode = true;
    const navHtml = isDemo
      ? `<div class="mission-top-nav stagger-1">
           <div class="mission-pills">
             ${missionPills(sc, s.activeMission, isDemo)}
             <span class="badge bg-info text-dark" style="font-size:.72rem">PROFESSOR: clique p/ pular missão</span>
           </div>
           <div style="display:flex;gap:8px;align-items:center">
             <button id="btn-replay-tour" class="btn-ghost btn-sm hidden">❓ Guia</button>
             <button id="btn-intro-view" class="btn-ghost btn-sm">← Empresa</button>
           </div>
         </div>`
      : `<div class="mission-top-nav mini stagger-1">
           <button id="btn-replay-tour" class="btn-ghost btn-sm hidden" title="Rever o guia desta tela">❓ Guia</button>
         </div>`;

    container().innerHTML = `
      <div class="mission-backdrop-shell ${fullMode ? "m3d-full" : ""}">
        <div class="mission-backdrop-bg" style="background-image:url('${sc.scene}')"></div>
        <div class="mission-backdrop-veil"></div>
        <div class="mission-workspace">
          ${navHtml}
          ${body}
        </div>
        <div id="corner-coach-host"></div>
      </div>`;

    const btnIntroView = $("btn-intro-view");
    if (btnIntroView) {
      btnIntroView.onclick = () => {
        inMission = false;
        render();
      };
    }

    if (isDemo) {
      container()
        .querySelectorAll("[data-jump-mission]")
        .forEach((pill) => {
          pill.onclick = () => {
            s.activeMission = Number(pill.dataset.jumpMission);
            Lab.State.save();
            render();
          };
        });
    }

    let canceled = false;
    let pendingDialogue = null;
    let modalWaitBound = false;
    let tourScheduled = false;
    let storyActive = false;
    let deferredTour = null;

    const STORY_KEY = "lab_story_seen_v1";
    const loadStoriesSeen = () => {
      try {
        return JSON.parse(localStorage.getItem(STORY_KEY) || "{}");
      } catch {
        return {};
      }
    };
    const markStorySeen = (id) => {
      try {
        const m = loadStoriesSeen();
        m[id] = true;
        localStorage.setItem(STORY_KEY, JSON.stringify(m));
      } catch {}
    };

    const isModalOpen = () => {
      const m = $("modal-overlay");
      return Boolean(m && !m.classList.contains("hidden"));
    };

    const flushDialogue = (payload) => {
      if (canceled || !payload) return;
      const { speaker, mood = "apresentando", role, text, autoHideMs = 9000 } = payload;
      const greetingPrefix =
        fname && text && !String(text).includes(fname) ? `<strong>${fname}</strong>, ${text.charAt(0).toLowerCase() + text.slice(1)}` : text;
      Lab.Sprites.mountCornerCoach($("corner-coach-host"), {
        speaker,
        mood,
        roleLabel: role,
        text: greetingPrefix,
        autoHideMs
      });
    };

    const onModalDismissed = (cb) => {
      let fired = false;
      const runOnce = () => {
        if (fired || canceled) return;
        fired = true;
        setTimeout(() => {
          if (!canceled) cb();
        }, 120);
      };
      const okB = $("modal-ok");
      const clB = $("modal-close");
      if (okB) okB.addEventListener("click", runOnce, { once: true });
      if (clB) clB.addEventListener("click", runOnce, { once: true });
    };

    let mounting = false;

    const setDialogue = (payload) => {
      if (canceled || !payload) return;
      if (mounting || storyActive) {
        pendingDialogue = payload;
        return;
      }
      if (isModalOpen()) {
        pendingDialogue = payload;
        if (!modalWaitBound) {
          modalWaitBound = true;
          onModalDismissed(() => {
            modalWaitBound = false;
            if (storyActive || tourScheduled || (Lab.Tour && Lab.Tour.isActive && Lab.Tour.isActive())) return;
            const d = pendingDialogue;
            pendingDialogue = null;
            flushDialogue(d);
          });
        }
        return;
      }
      if (Lab.Tour && Lab.Tour.isActive && Lab.Tour.isActive()) {
        pendingDialogue = payload;
        return;
      }
      flushDialogue(payload);
    };

    let currentTourSteps = null;
    let currentTourId = null;

    const launchTour = (tourId, steps, force) => {
      if (canceled || !Lab.Tour) return;
      const coachHost = $("corner-coach-host");
      const started = Lab.Tour.start(tourId, steps, {
        force: !!force,
        onEnd: () => {
          tourScheduled = false;
          if (!canceled && pendingDialogue) {
            const d = pendingDialogue;
            pendingDialogue = null;
            flushDialogue(d);
          }
        }
      });
      if (started) {
        if (coachHost) coachHost.innerHTML = "";
      } else {
        tourScheduled = false;
        if (!canceled && pendingDialogue) {
          const d = pendingDialogue;
          pendingDialogue = null;
          flushDialogue(d);
        }
      }
    };

    const registerTour = (tourId, steps) => {
      currentTourId = tourId;
      currentTourSteps = steps;
      const btnGuide = $("btn-replay-tour");
      if (btnGuide && steps && steps.length) {
        btnGuide.classList.remove("hidden");
        btnGuide.onclick = () => {
          launchTour(currentTourId, currentTourSteps, true);
        };
      }
      if (Lab.Tour && steps && steps.length) {
        tourScheduled = true;
        if (storyActive) {
          deferredTour = { tourId, steps };
          return;
        }
        const startIfModalClosed = () => {
          if (canceled || storyActive) return;
          if (isModalOpen()) {
            onModalDismissed(() => launchTour(tourId, steps, false));
          } else {
            launchTour(tourId, steps, false);
          }
        };
        const t = setTimeout(startIfModalClosed, 320);
        activeCleanups.push(() => {
          canceled = true;
          clearTimeout(t);
        });
      }
    };

    // Historinha obrigatória antes das Missões 1 e 2 para contextualizar o objetivo técnico
    const storySpec = mission.story || null;
    const storyId = storySpec ? `${sc.id}_${mission.id}` : null;
    const shouldShowStory = Boolean(storySpec && !loadStoriesSeen()[storyId]);
    if (shouldShowStory) {
      storyActive = true;
    }

    function openStoryOverlay() {
      if (canceled || !storySpec) return;
      const existing = document.getElementById("story-brief-overlay");
      if (existing) existing.remove();
      const pages = Array.isArray(storySpec.pages) && storySpec.pages.length
        ? storySpec.pages
        : [{ kicker: storySpec.kicker || sc.company, title: storySpec.title, text: storySpec.text, speaker: storySpec.speaker || "samuel" }];
      let pageIdx = 0;

      const wrap = document.createElement("div");
      wrap.id = "story-brief-overlay";
      wrap.className = "story-overlay";
      document.body.appendChild(wrap);
      activeCleanups.push(() => wrap.remove());

      function renderStoryPage() {
        const pg = pages[pageIdx];
        const isLast = pageIdx === pages.length - 1;
        const spk = pg.speaker || storySpec.speaker || "samuel";
        const imgSrc = Lab.Sprites && Lab.Sprites.getImageSrc ? Lab.Sprites.getImageSrc(spk, "apresentando") : "assets/characters/samuel-apresentando.webp";
        const stepBadge = pages.length > 1 ? ` • ${pageIdx + 1}/${pages.length}` : "";
        wrap.innerHTML = `
          <div class="story-card">
            <img src="${imgSrc}" alt="Professor" class="story-char" />
            <div class="story-body">
              <span class="story-kicker">${(pg.kicker || storySpec.kicker || sc.company) + stepBadge}</span>
              <h3 class="story-title">${pg.title}</h3>
              <p class="story-text">${pg.text}</p>
              <div class="story-actions">
                <button type="button" id="btn-story-go" class="btn-cta btn-pulse-guide" style="padding:12px 26px;font-size:0.94rem">
                  ${isLast ? "Entendi, vamos lá! ▶" : "Entendi, próximo ›"}
                </button>
              </div>
            </div>
          </div>
        `;
        document.getElementById("btn-story-go").onclick = () => {
          if (!isLast) {
            pageIdx++;
            renderStoryPage();
            return;
          }
          markStorySeen(storyId);
          wrap.remove();
          storyActive = false;
          if (deferredTour) {
            const dt = deferredTour;
            deferredTour = null;
            setTimeout(() => launchTour(dt.tourId, dt.steps, false), 140);
          } else if (pendingDialogue) {
            const d = pendingDialogue;
            pendingDialogue = null;
            flushDialogue(d);
          }
        };
      }

      renderStoryPage();
    }

    activeCleanups.push(() => {
      canceled = true;
      storyActive = false;
      pendingDialogue = null;
    });

    if (typeof mission.mount === "function") {
      mounting = true;
      mission.mount($("mission-slot"), {
        scenarioId: sc.id,
        complete: (xp, msg) => completeMission(sc, xp, msg),
        publish: Lab.IIoT.publish,
        subscribeIIoT: Lab.IIoT.subscribe,
        getLogs: Lab.IIoT.getLogs,
        clearLogs: Lab.IIoT.clear,
        onCleanup: (fn) => activeCleanups.push(fn),
        showModal,
        setDialogue,
        registerTour
      });
      mounting = false;
      if (shouldShowStory) {
        if (isModalOpen()) {
          onModalDismissed(() => openStoryOverlay());
        } else {
          const stTimer = setTimeout(() => openStoryOverlay(), 160);
          activeCleanups.push(() => clearTimeout(stTimer));
        }
      } else if (pendingDialogue && !tourScheduled) {
        const d = pendingDialogue;
        pendingDialogue = null;
        setDialogue(d);
      }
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
      if ((allDone || sc.chapter === 3) && Lab.Certificate && Lab.Certificate.openCeremony) {
        go("chapters");
        Lab.Certificate.openCeremony();
      } else {
        showModal({
          tag: `EMPRESA ${sc.chapter} CONCLUÍDA${fname ? " • PARABÉNS, " + fname.toUpperCase() : ""}`,
          kind: "success",
          html: feedbackHtml || `<h3>Capítulo ${sc.chapter} concluído!</h3><p>A próxima empresa já liberou sua visita técnica.</p>`
        });
        go("chapters");
      }
    }
  }

  function render() {
    runCleanups();
    const s = Lab.State.get();
    updateTopbar();
    if (s.currentScreen === "chapters") {
      if (Lab.Models3D && Lab.Models3D.preload) Lab.Models3D.preload();
      renderChapters();
    } else if (s.currentScreen === "scenario") {
      if (Lab.Models3D && Lab.Models3D.preload) Lab.Models3D.preload();
      renderScenario();
    } else {
      renderHome();
      const idleFn = global.requestIdleCallback || ((fn) => setTimeout(fn, 1400));
      idleFn(() => {
        if (Lab.Models3D && Lab.Models3D.preload) Lab.Models3D.preload();
      });
    }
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
    if ($("btn-lite")) {
      $("btn-lite").onclick = () => {
        if (Lab.Models3D && Lab.Models3D.toggleLiteMode) {
          Lab.Models3D.toggleLiteMode();
          render();
        }
      };
    }
    $("modal-close").onclick = closeModal;
    $("modal-ok").onclick = closeModal;
    render();
  });
})(window);
