(function (global) {
  const Lab = (global.LabIIoT = global.LabIIoT || {});
  const SEEN_KEY = "lab_tour_seen_v3";

  let activeNodes = [];
  let resizeHandler = null;
  let activeTourTw = null;
  let activeOnEnd = null;
  let running = false;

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

  function isActive() {
    return running;
  }

  function stop(silent) {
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
    const cb = activeOnEnd;
    activeOnEnd = null;
    const wasRunning = running;
    running = false;
    if (wasRunning && !silent && typeof cb === "function") {
      try {
        cb();
      } catch {}
    }
  }

  function rectOverlapArea(a, b) {
    const xOverlap = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
    const yOverlap = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
    return xOverlap * yOverlap;
  }

  function start(tourId, steps, opts = {}) {
    if (!steps || !steps.length) return false;
    const seen = loadSeen();
    if (!opts.force && seen[tourId]) return false;

    stop(true);
    running = true;
    activeOnEnd = typeof opts.onEnd === "function" ? opts.onEnd : null;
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

    const shield = document.createElement("div");
    shield.className = "tour-click-shield";
    const blockEvt = (e) => {
      e.stopPropagation();
      e.preventDefault();
    };
    ["click", "mousedown", "mouseup", "pointerdown", "pointerup", "wheel"].forEach((ev) => {
      shield.addEventListener(ev, blockEvt, { passive: false });
    });
    document.body.appendChild(shield);

    const card = document.createElement("div");
    card.className = "tour-card";
    document.body.appendChild(card);

    activeNodes = [topP, botP, leftP, rightP, ring, shield, card];

    function positionFor(step, doScroll) {
      const target = step.target ? document.querySelector(step.target) : null;
      const vw = global.innerWidth;
      const vh = global.innerHeight;
      let rect = { left: vw / 2 - 140, top: vh / 2 - 70, width: 280, height: 140, right: vw / 2 + 140, bottom: vh / 2 + 70 };

      if (target) {
        if (doScroll) {
          const r0 = target.getBoundingClientRect();
          if (r0.top < 0 || r0.bottom > vh) {
            target.scrollIntoView({ behavior: "auto", block: "center" });
          }
        }
        const r = target.getBoundingClientRect();
        const pad = 8;
        rect = {
          left: Math.max(4, Math.round(r.left - pad)),
          top: Math.max(4, Math.round(r.top - pad)),
          right: Math.min(vw - 4, Math.round(r.right + pad)),
          bottom: Math.min(vh - 4, Math.round(r.bottom + pad))
        };
        rect.width = Math.max(24, rect.right - rect.left);
        rect.height = Math.max(24, rect.bottom - rect.top);
      }

      topP.style.cssText = `top:0;left:0;width:100vw;height:${rect.top}px;`;
      botP.style.cssText = `top:${rect.bottom}px;left:0;width:100vw;height:${Math.max(0, vh - rect.bottom)}px;`;
      leftP.style.cssText = `top:${rect.top}px;left:0;width:${rect.left}px;height:${rect.height}px;`;
      rightP.style.cssText = `top:${rect.top}px;left:${rect.right}px;width:${Math.max(0, vw - rect.right)}px;height:${rect.height}px;`;

      ring.style.cssText = `top:${rect.top}px;left:${rect.left}px;width:${rect.width}px;height:${rect.height}px;`;

      const cardW = card.offsetWidth || 430;
      const cardH = card.offsetHeight || 168;
      const gap = 18;
      const margin = 16;

      const clampX = (x) => Math.max(margin, Math.min(vw - cardW - margin, Math.round(x)));
      const clampY = (y) => Math.max(margin, Math.min(vh - cardH - margin, Math.round(y)));

      const centerX = rect.left + rect.width / 2 - cardW / 2;
      const centerY = rect.top + rect.height / 2 - cardH / 2;

      const candidates = [
        { side: "right", fits: rect.right + gap + cardW <= vw - margin, left: rect.right + gap, top: clampY(centerY) },
        { side: "left", fits: rect.left - gap - cardW >= margin, left: rect.left - gap - cardW, top: clampY(centerY) },
        { side: "bottom", fits: rect.bottom + gap + cardH <= vh - margin, left: clampX(centerX), top: rect.bottom + gap },
        { side: "top", fits: rect.top - gap - cardH >= margin, left: clampX(centerX), top: rect.top - gap - cardH }
      ];

      // Prioriza laterais para alvos altos (ex: 3D ou coluna), e baixo/cima para alvos largos
      const tallTarget = rect.height > vh * 0.42;
      const order = tallTarget ? ["right", "left", "bottom", "top"] : ["bottom", "top", "right", "left"];

      let chosen = null;
      for (const side of order) {
        const c = candidates.find((x) => x.side === side);
        if (c && c.fits) {
          chosen = c;
          break;
        }
      }

      if (!chosen) {
        // Fallback: escolhe o canto da tela com menor área de sobreposição sobre o alvo
        const corners = [
          { left: vw - cardW - margin, top: vh - cardH - margin },
          { left: margin, top: vh - cardH - margin },
          { left: vw - cardW - margin, top: margin + 52 },
          { left: margin, top: margin + 52 }
        ];
        let best = corners[0];
        let bestOverlap = Infinity;
        for (const c of corners) {
          const box = { left: c.left, top: c.top, right: c.left + cardW, bottom: c.top + cardH };
          const area = rectOverlapArea(box, rect);
          if (area < bestOverlap) {
            bestOverlap = area;
            best = c;
          }
        }
        chosen = best;
      }

      card.style.left = `${chosen.left}px`;
      card.style.top = `${chosen.top}px`;
    }

    function renderStep() {
      const step = steps[idx];
      const fname = Lab.State && Lab.State.firstName ? Lab.State.firstName() : "";
      const txt = String(step.text || "").replace(/\{nome\}/gi, fname || "visitante");
      const speaker = step.speaker || "samuel";
      const imgSrc =
        Lab.Sprites && Lab.Sprites.getImageSrc
          ? Lab.Sprites.getImageSrc(speaker, step.mood || "apresentando")
          : "assets/characters/samuel-apresentando.webp";
      const isLast = idx === steps.length - 1;

      card.innerHTML = `
        <img id="tour-char-img" src="${imgSrc}" alt="Professor" class="tour-card-char is-speaking" />
        <div class="tour-card-body">
          <div id="tour-card-text" class="tour-card-text"></div>
          <div class="tour-card-actions">
            <button type="button" id="tour-skip" class="tour-skip-btn">Pular</button>
            <button type="button" id="tour-next" class="tour-next-btn">${isLast ? "Entendi ▶" : "Próximo ›"}</button>
          </div>
        </div>
      `;

      if (activeTourTw) activeTourTw.cancel();
      const textEl = document.getElementById("tour-card-text");
      const charEl = document.getElementById("tour-char-img");
      if (Lab.Sprites && Lab.Sprites.typewrite) {
        activeTourTw = Lab.Sprites.typewrite(textEl, txt, {
          speedMs: 16,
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

      positionFor(step, true);
      requestAnimationFrame(() => positionFor(step, false));
    }

    resizeHandler = () => {
      if (steps[idx]) positionFor(steps[idx], false);
    };
    global.addEventListener("resize", resizeHandler);
    global.addEventListener("scroll", resizeHandler, true);

    renderStep();
    return true;
  }

  function resetAll() {
    try {
      localStorage.removeItem(SEEN_KEY);
    } catch {}
  }

  Lab.Tour = { start, stop, isActive, resetAll };
})(window);
