(function (global) {
  const Lab = (global.LabIIoT = global.LabIIoT || {});

  const CHAR_IMAGES = {
    samuel: "assets/characters/samuel-apresentando.png",
    matheus: "assets/characters/matheus-apresentando.png"
  };

  function getCharacterImg(who, className = "") {
    const isSamuel = who === "samuel";
    const src = CHAR_IMAGES[isSamuel ? "samuel" : "matheus"];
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
   * Professor no canto da tela durante as missões (Corner Coach):
   * - Aparece falando no canto inferior direito com o personagem ilustrado e balão conectado.
   * - Some/recolhe automaticamente após leitura (ou ao clicar em "Ocultar") para não ocupar a tela!
   * - Fica apenas um botão flutuante discreto no canto caso o aluno queira reabrir a dica.
   */
  let coachTimer = null;

  function mountCornerCoach(hostEl, { speaker = "samuel", roleLabel, text, autoHideMs = 8500 }) {
    if (!hostEl) return;
    if (coachTimer) {
      clearTimeout(coachTimer);
      coachTimer = null;
    }

    const isSamuel = speaker === "samuel";
    const name = isSamuel ? "Prof. Samuel" : "Prof. Matheus";
    const role = roleLabel || defaultRole(speaker);
    const cleanText = personalizeText(text);

    hostEl.innerHTML = `
      <div id="corner-coach" class="corner-coach expanded ${isSamuel ? "samuel" : "matheus"}">
        <div class="coach-bubble-wrap">
          <img src="${CHAR_IMAGES[isSamuel ? "samuel" : "matheus"]}" alt="${name}" class="coach-char-img" />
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
          <span class="coach-mini-avatar">${getCharacterImg(speaker)}</span>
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
    getCharacterImg,
    getProfessorSprite: (who) => getCharacterImg(who, "dialogue-portrait-img"),
    mountCornerCoach,
    clearCornerCoach
  };
})(window);
