(function (global) {
  const Lab = (global.LabIIoT = global.LabIIoT || {});
  const SEEN_KEY = "lab_tour_seen_v3";

  let activeNodes = [];
  let resizeHandler = null;
  let activeTourTw = null;

  function loadSeen() {
    try {
      return JSON.parse(localStorage.getItem(SEEN_KEY) || "{}");
    } catch {
      return {};
    }
  }

  function markSeen(id) {
    try {
      const m = loadSeen();
      m[id] = true;
      localStorage.setItem(SEEN_KEY, JSON.stringify(m));
    } catch {}
  }

  function stop() {
    if (activeTourTw) {
      activeTourTw.cancel();
      activeTourTw = null;
    }
    activeNodes.forEach((n) => n.remove());
    activeNodes = [];
    if (resizeHandler) {
      global.removeEventListener("resize", resizeHandler);
      global.removeEventListener("scroll", resizeHandler, true);
      resizeHandler = null;
    }
  }

  function start(tourId, steps, opts = {}) {
    if (!steps || !steps.length) return;
    const seen = loadSeen();
    if (!opts.force && seen[tourId]) return;

    stop();
    let idx = 0;

    const topP = document.createElement("div");
    const botP = document.createElement("div");
    const leftP = document.createElement("div");
    const rightP = document.createElement("div");
    [topP, botP, leftP, rightP].forEach((p) => {
      p.className = "tour-mask-panel";
      document.body.appendChild(p);
    });

    const ring = document.createElement("div");
    ring.className = "tour-spotlight-ring";
    document.body.appendChild(ring);

    const card = document.createElement("div");
    card.className = "tour-card";
    document.body.appendChild(card);

    activeNodes = [topP, botP, leftP, rightP, ring, card];

    function positionFor(step) {
      const target = step.target ? document.querySelector(step.target) : null;
      const vw = global.innerWidth;
      const vh = global.innerHeight;
      let rect = { left: vw / 2 - 140, top: vh / 2 - 70, width: 280, height: 140, right: vw / 2 + 140, bottom: vh / 2 + 70 };

      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "center" });
        const r = target.getBoundingClientRect();
        const pad = 8;
        rect = {
          left: Math.max(4, r.left - pad),
          top: Math.max(4, r.top - pad),
          right: Math.min(vw - 4, r.right + pad),
          bottom: Math.min(vh - 4, r.bottom + pad)
        };
        rect.width = Math.max(24, rect.right - rect.left);
        rect.height = Math.max(24, rect.bottom - rect.top);
      }

      topP.style.cssText = `top:0;left:0;width:100vw;height:${rect.top}px;`;
      botP.style.cssText = `top:${rect.bottom}px;left:0;width:100vw;height:${Math.max(0, vh - rect.bottom)}px;`;
      leftP.style.cssText = `top:${rect.top}px;left:0;width:${rect.left}px;height:${rect.height}px;`;
      rightP.style.cssText = `top:${rect.top}px;left:${rect.right}px;width:${Math.max(0, vw - rect.right)}px;height:${rect.height}px;`;

      ring.style.cssText = `top:${rect.top}px;left:${rect.left}px;width:${rect.width}px;height:${rect.height}px;`;

      const cardH = card.offsetHeight || 180;
      const cardW = card.offsetWidth || 420;
      let cardTop = rect.bottom + 14;
      if (cardTop + cardH > vh - 14) {
        cardTop = Math.max(14, rect.top - cardH - 14);
      }
      if (cardTop + cardH > vh - 14) {
        cardTop = Math.max(14, vh - cardH - 16);
      }
      const cardLeft = Math.max(12, Math.min(vw - cardW - 12, rect.left + rect.width / 2 - cardW / 2));
      card.style.top = `${cardTop}px`;
      card.style.left = `${cardLeft}px`;
    }

    function renderStep() {
      const step = steps[idx];
      const fname = Lab.State && Lab.State.firstName ? Lab.State.firstName() : "";
      const txt = String(step.text || "").replace(/\{nome\}/gi, fname || "visitante");
      const imgSrc =
        Lab.Sprites && Lab.Sprites.getImageSrc
          ? Lab.Sprites.getImageSrc(step.speaker || "samuel", step.mood || "apresentando")
          : "assets/characters/samuel-apresentando.png";
      const isLast = idx === steps.length - 1;

      card.innerHTML = `
        <img id="tour-char-img" src="${imgSrc}" alt="Professor" class="tour-card-char is-speaking" />
        <div class="tour-card-body">
          <span class="tour-step-badge">GUIA INTERATIVO • ${idx + 1} / ${steps.length}</span>
          <div class="tour-card-title">${step.title}</div>
          <div id="tour-card-text" class="tour-card-text"></div>
          <div class="tour-card-actions">
            <button type="button" id="tour-skip" class="tour-skip-btn">Pular guia</button>
            <button type="button" id="tour-next" class="tour-next-btn">${isLast ? "Entendi, começar! ▶" : "Próximo ›"}</button>
          </div>
        </div>
      `;

      if (activeTourTw) activeTourTw.cancel();
      const textEl = document.getElementById("tour-card-text");
      const charEl = document.getElementById("tour-char-img");
      if (Lab.Sprites && Lab.Sprites.typewrite) {
        activeTourTw = Lab.Sprites.typewrite(textEl, txt, {
          speedMs: 18,
          onDone: () => {
            if (charEl) charEl.classList.remove("is-speaking");
          }
        });
      } else {
        textEl.innerHTML = txt;
      }

      document.getElementById("tour-skip").onclick = () => {
        markSeen(tourId);
        stop();
      };
      document.getElementById("tour-next").onclick = () => {
        if (isLast) {
          markSeen(tourId);
          stop();
        } else {
          idx++;
          renderStep();
        }
      };

      positionFor(step);
      setTimeout(() => positionFor(step), 180);
    }

    resizeHandler = () => {
      if (steps[idx]) positionFor(steps[idx]);
    };
    global.addEventListener("resize", resizeHandler);
    global.addEventListener("scroll", resizeHandler, true);

    renderStep();
  }

  function resetAll() {
    try {
      localStorage.removeItem(SEEN_KEY);
    } catch {}
  }

  Lab.Tour = { start, stop, resetAll };
})(window);
