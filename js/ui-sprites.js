(function (global) {
  const Lab = (global.LabIIoT = global.LabIIoT || {});

  const CHAR_IMAGES = {
    samuel: {
      apresentando: "assets/characters/samuel-apresentando.png",
      decepcionado: "assets/characters/samuel-decepcionado.png",
      vibrando: "assets/characters/samuel-vibrando.png"
    },
    matheus: {
      apresentando: "assets/characters/matheus-apresentando.png",
      decepcionado: "assets/characters/matheus-decepcionado.png",
      vibrando: "assets/characters/matheus-vibrando.png"
    }
  };

  function getImageSrc(who, mood = "apresentando") {
    const bank = CHAR_IMAGES[who === "samuel" ? "samuel" : "matheus"];
    return bank[mood] || bank.apresentando;
  }

  function getCharacterImg(who, className = "", mood = "apresentando") {
    const isSamuel = who === "samuel";
    const src = getImageSrc(who, mood);
    const alt = isSamuel ? "Prof. Samuel" : "Prof. Matheus";
    return `<img src="${src}" alt="${alt}" class="${className}" />`;
  }

  function defaultRole(who) {
    return who === "samuel" ? "Professor de Automação" : "Professor de Informática";
  }

  function personalizeText(text) {
    const first = Lab.State && Lab.State.firstName ? Lab.State.firstName() : "";
    if (!first) return text;
    return String(text).replace(/\{nome\}/gi, first);
  }

  /**
   * Motor de digitação (efeito máquina de escrever) preservando tags HTML intactas.
   * Clicar no elemento acelera e conclui o texto na hora.
   */
  function typewrite(el, htmlString, opts = {}) {
    if (!el) return { cancel() {}, finishNow() {}, isDone: () => true };
    const speedMs = typeof opts.speedMs === "number" ? opts.speedMs : 22;
    const raw = String(htmlString || "");
    const tokens = raw.match(/(<[^>]+>|&[a-zA-Z0-9#]+;|[\s\S])/g) || [];
    let pos = 0;
    let built = "";
    let timer = null;
    let done = false;

    const finalize = () => {
      if (done) return;
      done = true;
      if (timer) clearTimeout(timer);
      el.innerHTML = raw;
      if (typeof opts.onDone === "function") opts.onDone();
    };

    const step = () => {
      if (done) return;
      while (pos < tokens.length && tokens[pos].startsWith("<")) {
        built += tokens[pos++];
      }
      if (pos < tokens.length) {
        built += tokens[pos++];
        el.innerHTML = built + '<span class="tw-cursor" aria-hidden="true">|</span>';
        const lastCh = built.slice(-1);
        const delay = lastCh === "." || lastCh === "!" || lastCh === "?" ? speedMs * 4.2 : speedMs;
        timer = setTimeout(step, delay);
      } else {
        finalize();
      }
    };

    el.onclick = () => {
      if (!done) finalize();
    };

    el.innerHTML = '<span class="tw-cursor" aria-hidden="true">|</span>';
    timer = setTimeout(step, 40);

    return {
      cancel() {
        done = true;
        if (timer) clearTimeout(timer);
      },
      finishNow: finalize,
      isDone: () => done
    };
  }

  let coachTimer = null;
  let activeTw = null;

  function mountCornerCoach(hostEl, { speaker = "samuel", mood = "apresentando", roleLabel, text, autoHideMs = 11500 }) {
    if (!hostEl) return;
    clearCornerCoach();

    const isSamuel = speaker === "samuel";
    const name = isSamuel ? "Prof. Samuel" : "Prof. Matheus";
    const role = roleLabel || defaultRole(speaker);
    const cleanText = personalizeText(text);
    const imgSrc = getImageSrc(speaker, mood);

    hostEl.innerHTML = `
      <div id="corner-coach" class="corner-coach expanded ${isSamuel ? "samuel" : "matheus"} mood-${mood}">
        <div class="coach-bubble-wrap">
          <img id="coach-actor-img" src="${imgSrc}" alt="${name} (${mood})" class="coach-char-img pose-enter is-speaking" />
          <div class="speech-bubble coach-bubble">
            <div class="coach-bubble-head">
              <span class="speech-author">${name} • ${role}</span>
              <button type="button" id="btn-coach-hide" class="coach-close-btn" title="Recolher fala">Entendi ✓</button>
            </div>
            <div id="coach-bubble-text" class="coach-bubble-text"></div>
            <div class="coach-progress"><span id="coach-progress-bar"></span></div>
          </div>
        </div>

        <button type="button" id="btn-coach-reopen" class="coach-minimized-pill" title="Ouvir orientação de ${name}">
          <span class="coach-mini-avatar">${getCharacterImg(speaker, "", mood)}</span>
          <span>💬 Dica • ${name}</span>
        </button>
      </div>
    `;

    const root = document.getElementById("corner-coach");
    const btnHide = document.getElementById("btn-coach-hide");
    const btnReopen = document.getElementById("btn-coach-reopen");
    const bar = document.getElementById("coach-progress-bar");
    const txtEl = document.getElementById("coach-bubble-text");
    const actorImg = document.getElementById("coach-actor-img");

    if (bar) {
      bar.style.animation = "none";
      bar.style.transform = "scaleX(1)";
    }

    function collapse() {
      clearCornerCoach();
      if (root) {
        root.classList.remove("expanded");
        root.classList.add("collapsed");
      }
    }

    function expand() {
      if (coachTimer) {
        clearTimeout(coachTimer);
        coachTimer = null;
      }
      if (root) {
        root.classList.remove("collapsed");
        root.classList.add("expanded");
        if (bar) bar.style.animation = "none";
      }
    }

    if (btnHide) btnHide.onclick = collapse;
    if (btnReopen) btnReopen.onclick = expand;

    activeTw = typewrite(txtEl, cleanText, {
      speedMs: 20,
      onDone: () => {
        if (actorImg) actorImg.classList.remove("is-speaking");
        const holdMs = Math.max(0, Number(autoHideMs) || 0);
        if (holdMs > 0) {
          if (bar) {
            bar.style.animation = "";
            bar.style.animationDuration = `${holdMs}ms`;
          }
          coachTimer = setTimeout(collapse, holdMs);
        }
      }
    });
  }

  function clearCornerCoach() {
    if (coachTimer) {
      clearTimeout(coachTimer);
      coachTimer = null;
    }
    if (activeTw) {
      activeTw.cancel();
      activeTw = null;
    }
  }

  Lab.Sprites = {
    getImageSrc,
    getCharacterImg,
    getProfessorSprite: (who, mood) => getCharacterImg(who, "dialogue-portrait-img", mood),
    typewrite,
    mountCornerCoach,
    clearCornerCoach
  };
})(window);
