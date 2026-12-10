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

  let coachTimer = null;

  function mountCornerCoach(hostEl, { speaker = "samuel", mood = "apresentando", roleLabel, text, autoHideMs = 8500 }) {
    if (!hostEl) return;
    if (coachTimer) {
      clearTimeout(coachTimer);
      coachTimer = null;
    }

    const isSamuel = speaker === "samuel";
    const name = isSamuel ? "Prof. Samuel" : "Prof. Matheus";
    const role = roleLabel || defaultRole(speaker);
    const cleanText = personalizeText(text);
    const imgSrc = getImageSrc(speaker, mood);

    hostEl.innerHTML = `
      <div id="corner-coach" class="corner-coach expanded ${isSamuel ? "samuel" : "matheus"} mood-${mood}">
        <div class="coach-bubble-wrap">
          <img src="${imgSrc}" alt="${name} (${mood})" class="coach-char-img pose-enter" />
          <div class="speech-bubble coach-bubble">
            <div class="coach-bubble-head">
              <span class="speech-author">${name} • ${role}</span>
              <button type="button" id="btn-coach-hide" class="coach-close-btn" title="Recolher fala">Ocultar ✕</button>
            </div>
            <div class="coach-bubble-text">${cleanText}</div>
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

    function collapse() {
      if (coachTimer) {
        clearTimeout(coachTimer);
        coachTimer = null;
      }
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

    if (autoHideMs > 0) {
      if (bar) {
        bar.style.animationDuration = `${autoHideMs}ms`;
      }
      coachTimer = setTimeout(collapse, autoHideMs);
    }
  }

  function clearCornerCoach() {
    if (coachTimer) {
      clearTimeout(coachTimer);
      coachTimer = null;
    }
  }

  Lab.Sprites = {
    getImageSrc,
    getCharacterImg,
    getProfessorSprite: (who, mood) => getCharacterImg(who, "dialogue-portrait-img", mood),
    mountCornerCoach,
    clearCornerCoach
  };
})(window);
