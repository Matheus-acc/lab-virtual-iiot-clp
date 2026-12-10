(function (global) {
  const Lab = (global.LabIIoT = global.LabIIoT || {});

  function escapeXml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function makeVerifyCode(name, xp) {
    let hash = 5381;
    const seed = `${name}|${xp}|SENAI-IIOT`;
    for (let i = 0; i < seed.length; i++) {
      hash = (hash * 33) ^ seed.charCodeAt(i);
    }
    return `SENAI-IIOT-${Math.abs(hash).toString(16).toUpperCase().slice(0, 8)}`;
  }

  function buildCertificateSvg({ playerName, xp, dateStr }) {
    const safeName = escapeXml(playerName || "Estudante Participante");
    const nameSize = safeName.length > 34 ? 42 : safeName.length > 24 ? 50 : 58;
    const code = makeVerifyCode(playerName, xp);

    return `
      <svg id="lab-cert-svg" viewBox="0 0 1600 1130" width="1600" height="1130" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="certBg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#050b16"/>
            <stop offset="50%" stop-color="#0a162d"/>
            <stop offset="100%" stop-color="#050b16"/>
          </linearGradient>
          <radialGradient id="certGlow" cx="50%" cy="42%" r="55%">
            <stop offset="0%" stop-color="#1d4ed8" stop-opacity="0.22"/>
            <stop offset="65%" stop-color="#0ea5e9" stop-opacity="0.06"/>
            <stop offset="100%" stop-color="#050b16" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="goldGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#fef3c7"/>
            <stop offset="35%" stop-color="#fbbf24"/>
            <stop offset="70%" stop-color="#d97706"/>
            <stop offset="100%" stop-color="#fde68a"/>
          </linearGradient>
          <linearGradient id="cyanGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#38bdf8"/>
            <stop offset="50%" stop-color="#818cf8"/>
            <stop offset="100%" stop-color="#38bdf8"/>
          </linearGradient>
          <pattern id="circuitGrid" width="80" height="80" patternUnits="userSpaceOnUse">
            <path d="M 80 0 L 0 0 0 80" fill="none" stroke="#1e3a5f" stroke-width="0.8" opacity="0.25"/>
            <circle cx="0" cy="0" r="2" fill="#38bdf8" opacity="0.25"/>
          </pattern>
        </defs>

        <!-- Fundo artístico -->
        <rect width="1600" height="1130" fill="url(#certBg)"/>
        <rect width="1600" height="1130" fill="url(#circuitGrid)"/>
        <rect width="1600" height="1130" fill="url(#certGlow)"/>

        <!-- Trilhas de circuito decorativas nos cantos -->
        <g stroke="#38bdf8" stroke-width="1.6" fill="none" opacity="0.22">
          <path d="M 60 210 L 140 210 L 175 175 L 290 175"/>
          <circle cx="290" cy="175" r="4" fill="#38bdf8"/>
          <path d="M 1540 210 L 1460 210 L 1425 175 L 1310 175"/>
          <circle cx="1310" cy="175" r="4" fill="#38bdf8"/>
          <path d="M 60 920 L 150 920 L 185 955 L 310 955"/>
          <circle cx="310" cy="955" r="4" fill="#38bdf8"/>
          <path d="M 1540 920 L 1450 920 L 1415 955 L 1290 955"/>
          <circle cx="1290" cy="955" r="4" fill="#38bdf8"/>
        </g>

        <!-- Marca d'água de engrenagem industrial central -->
        <g transform="translate(800, 560)" opacity="0.045" fill="none" stroke="#fbbf24" stroke-width="16">
          <circle r="240"/>
          <circle r="175" stroke-dasharray="36 24" stroke-width="26"/>
          <circle r="110"/>
        </g>

        <!-- Moldura dupla dourada + ciano -->
        <rect x="36" y="36" width="1528" height="1058" rx="22" fill="none" stroke="url(#goldGrad)" stroke-width="3.5"/>
        <rect x="52" y="52" width="1496" height="1026" rx="16" fill="none" stroke="url(#cyanGrad)" stroke-width="1.5" opacity="0.65"/>

        <!-- Ornamentos dos 4 cantos -->
        <g fill="none" stroke="url(#goldGrad)" stroke-width="4">
          <path d="M 68 122 L 68 68 L 122 68"/>
          <path d="M 1478 68 L 1532 68 L 1532 122"/>
          <path d="M 68 1008 L 68 1062 L 122 1062"/>
          <path d="M 1478 1062 L 1532 1062 L 1532 1008"/>
        </g>

        <!-- Cabeçalho Institucional -->
        <g transform="translate(800, 130)">
          <rect x="-270" y="-26" width="540" height="44" rx="22" fill="rgba(56,189,248,0.12)" stroke="#38bdf8" stroke-width="1.4"/>
          <text x="0" y="3" fill="#bae6fd" font-family="Segoe UI, Inter, sans-serif" font-size="18" font-weight="700" letter-spacing="3" text-anchor="middle">
            SENAI • TRILHAS DE FUTURO • IIoT / CLP
          </text>
        </g>

        <!-- Título Artístico -->
        <text x="800" y="246" fill="url(#goldGrad)" font-family="Georgia, Times New Roman, serif" font-size="66" font-weight="bold" letter-spacing="5" text-anchor="middle">
          CERTIFICADO
        </text>
        <text x="800" y="292" fill="#93c5fd" font-family="Segoe UI, Inter, sans-serif" font-size="22" font-weight="600" letter-spacing="7" text-anchor="middle">
          DE CONCLUSÃO E MÉRITO TÉCNICO
        </text>
        <line x1="560" y1="316" x2="1040" y2="316" stroke="url(#goldGrad)" stroke-width="2" opacity="0.8"/>

        <!-- Texto de apresentação -->
        <text x="800" y="382" fill="#cbd5e1" font-family="Segoe UI, Inter, sans-serif" font-size="24" text-anchor="middle">
          Conferimos o presente certificado a
        </text>

        <!-- Nome Completo do Aluno -->
        <text x="800" y="468" fill="#ffffff" font-family="Georgia, Times New Roman, serif" font-size="${nameSize}" font-weight="bold" text-anchor="middle">
          ${safeName}
        </text>
        <line x1="320" y1="494" x2="1280" y2="494" stroke="url(#goldGrad)" stroke-width="2.5"/>

        <!-- Descrição das competências conquistadas -->
        <text x="800" y="556" fill="#e2e8f0" font-family="Segoe UI, Inter, sans-serif" font-size="23" text-anchor="middle">
          pela conclusão integral dos desafios práticos da <tspan fill="#38bdf8" font-weight="700">Jornada Virtual IIoT SENAI</tspan>,
        </text>
        <text x="800" y="592" fill="#e2e8f0" font-family="Segoe UI, Inter, sans-serif" font-size="23" text-anchor="middle">
          demonstrando domínio em Segurança Industrial (NR-12), Programação Ladder e Operação Supervisória.
        </text>

        <!-- 3 Medalhas dos Capítulos Concluídos -->
        <g transform="translate(800, 690)">
          <rect x="-540" y="-42" width="335" height="84" rx="14" fill="rgba(15,28,54,0.9)" stroke="#38bdf8" stroke-width="1.5"/>
          <text x="-372" y="-8" fill="#7dd3fc" font-family="Segoe UI, sans-serif" font-size="16" font-weight="800" text-anchor="middle">1 • LOGITECH MINAS ✓</text>
          <text x="-372" y="20" fill="#f8fafc" font-family="Segoe UI, sans-serif" font-size="15.5" text-anchor="middle">Lógica de Selo • Esteira</text>

          <rect x="-168" y="-42" width="335" height="84" rx="14" fill="rgba(15,28,54,0.9)" stroke="#38bdf8" stroke-width="1.5"/>
          <text x="0" y="-8" fill="#7dd3fc" font-family="Segoe UI, sans-serif" font-size="16" font-weight="800" text-anchor="middle">2 • METALFORÇA ✓</text>
          <text x="0" y="20" fill="#f8fafc" font-family="Segoe UI, sans-serif" font-size="15.5" text-anchor="middle">Intertravamento • Motor 380V</text>

          <rect x="205" y="-42" width="335" height="84" rx="14" fill="rgba(15,28,54,0.9)" stroke="#38bdf8" stroke-width="1.5"/>
          <text x="372" y="-8" fill="#7dd3fc" font-family="Segoe UI, sans-serif" font-size="16" font-weight="800" text-anchor="middle">3 • HIDRAQUÍMICA ✓</text>
          <text x="372" y="20" fill="#f8fafc" font-family="Segoe UI, sans-serif" font-size="15.5" text-anchor="middle">Processo Completo • Tanque TQ-02</text>
        </g>

        <!-- Data e Pontuação -->
        <text x="800" y="794" fill="#fcd34d" font-family="Consolas, monospace" font-size="19" font-weight="700" text-anchor="middle">
          DESEMPENHO: ${xp} XP (100% CONCLUÍDO) • EMITIDO EM ${escapeXml(dateStr)}
        </text>

        <!-- Bloco de Assinaturas e Selo Dourado Central -->
        <g transform="translate(0, 930)">
          <!-- Assinatura Prof. Samuel -->
          <line x1="170" y1="0" x2="530" y2="0" stroke="#94a3b8" stroke-width="1.8"/>
          <text x="350" y="-16" fill="#fde68a" font-family="Georgia, serif" font-style="italic" font-size="28" text-anchor="middle">Prof. Samuel</text>
          <text x="350" y="28" fill="#f8fafc" font-family="Segoe UI, sans-serif" font-size="18" font-weight="700" text-anchor="middle">Prof. Samuel</text>
          <text x="350" y="52" fill="#94a3b8" font-family="Segoe UI, sans-serif" font-size="15" text-anchor="middle">Professor de Automação Industrial</text>

          <!-- Selo Dourado Central -->
          <g transform="translate(800, -10)">
            <circle r="66" fill="#0b1528" stroke="url(#goldGrad)" stroke-width="4"/>
            <circle r="54" fill="none" stroke="url(#goldGrad)" stroke-width="1.5" stroke-dasharray="6 4"/>
            <text x="0" y="-12" fill="url(#goldGrad)" font-family="Segoe UI, sans-serif" font-size="15" font-weight="800" text-anchor="middle">LAB VIRTUAL</text>
            <text x="0" y="10" fill="#ffffff" font-family="Segoe UI, sans-serif" font-size="20" font-weight="900" text-anchor="middle">100%</text>
            <text x="0" y="30" fill="#38bdf8" font-family="Segoe UI, sans-serif" font-size="13" font-weight="700" text-anchor="middle">APROVADO</text>
          </g>

          <!-- Assinatura Prof. Matheus -->
          <line x1="1070" y1="0" x2="1430" y2="0" stroke="#94a3b8" stroke-width="1.8"/>
          <text x="1250" y="-16" fill="#fde68a" font-family="Georgia, serif" font-style="italic" font-size="28" text-anchor="middle">Prof. Matheus</text>
          <text x="1250" y="28" fill="#f8fafc" font-family="Segoe UI, sans-serif" font-size="18" font-weight="700" text-anchor="middle">Prof. Matheus</text>
          <text x="1250" y="52" fill="#94a3b8" font-family="Segoe UI, sans-serif" font-size="15" text-anchor="middle">Professor de Informática • IIoT</text>
        </g>

        <!-- Código de registro -->
        <text x="800" y="1055" fill="#64748b" font-family="Consolas, monospace" font-size="14" text-anchor="middle">
          REGISTRO DE ATIVIDADE: ${code} • INTEGRAÇÃO INFORMÁTICA &amp; AUTOMAÇÃO INDUSTRIAL
        </text>
      </svg>
    `;
  }

  function downloadSvgAsPng(svgEl, fileName) {
    const serializer = new XMLSerializer();
    const svgStr = serializer.serializeToString(svgEl);
    const blob = new Blob([svgStr], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 2400;
      canvas.height = 1695;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      const pngUrl = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = pngUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
    };
    img.src = url;
  }

  function openCertificateModal(spinReveal = false) {
    const s = Lab.State.get();
    const playerName = s.playerName || "Estudante SENAI";
    const dateStr = new Date().toLocaleDateString("pt-BR");
    const svgMarkup = buildCertificateSvg({ playerName, xp: s.xp, dateStr });

    const existing = document.getElementById("cert-overlay");
    if (existing) existing.remove();

    const wrap = document.createElement("div");
    wrap.id = "cert-overlay";
    wrap.className = "cert-overlay";
    wrap.innerHTML = `
      <div class="cert-modal">
        <div class="cert-modal-top">
          <h3>🎓 Certificado Oficial — Jornada Virtual IIoT SENAI</h3>
          <button type="button" id="btn-cert-close" class="btn-icon" aria-label="Fechar">✕</button>
        </div>
        <div id="cert-print-area" class="cert-stage ${spinReveal ? "spin-reveal" : ""}">
          ${svgMarkup}
        </div>
        <div class="cert-actions">
          <button type="button" id="btn-cert-print" class="btn-secondary">🖨 Imprimir / Salvar PDF</button>
          <button type="button" id="btn-cert-png" class="btn-gold">⬇ Baixar Certificado (PNG)</button>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);

    const close = () => wrap.remove();
    document.getElementById("btn-cert-close").onclick = close;
    wrap.onclick = (e) => {
      if (e.target === wrap) close();
    };
    document.getElementById("btn-cert-print").onclick = () => global.print();
    document.getElementById("btn-cert-png").onclick = () => {
      const svgEl = document.getElementById("lab-cert-svg");
      const slug = playerName
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z0-9]+/g, "_")
        .replace(/^_|_$/g, "");
      downloadSvgAsPng(svgEl, `Certificado_Lab_IIoT_CLP_${slug || "Aluno"}.png`);
    };
  }

  /**
   * Cerimônia Cinematográfica Full-Screen:
   * - Fundo da indústria limpo + Prof. Samuel à esquerda (sem espelhar camisa SENAI)
   *   e Prof. Matheus à direita voltados um para o outro como num filme.
   * - Diálogo digitado com avanço manual até revelar o pop-up central do Presente.
   * - Clique no presente abre o certificado subindo e girando!
   */
  function openCeremony() {
    const s = Lab.State.get();
    const fname = Lab.State.firstName() || "visitante";
    const fullName = s.playerName || "Estudante SENAI";

    const existing = document.getElementById("cert-overlay");
    if (existing) existing.remove();

    const wrap = document.createElement("div");
    wrap.id = "cert-overlay";
    wrap.className = "cine-overlay";
    document.body.appendChild(wrap);

    const lines = [
      {
        speaker: "samuel",
        author: "Prof. Samuel • Automação Industrial",
        moodSam: "vibrando",
        moodMat: "apresentando",
        text: `Matheus, olha o nível técnico que <strong>${fname}</strong> atingiu hoje! Passou pelas 3 empresas, destravou cada painel NR-12 em 3D e botou as plantas para rodar!`
      },
      {
        speaker: "matheus",
        author: "Prof. Matheus • Informática & IIoT",
        moodSam: "apresentando",
        moodMat: "vibrando",
        text: `Verdade, Samuel! E ainda endereçou as tags no CLP 3D, programou Lógica de Selo, Intertravamento e Comparador e validou tudo na prática!`
      },
      {
        speaker: "samuel",
        author: "Prof. Samuel • Automação Industrial",
        moodSam: "vibrando",
        moodMat: "vibrando",
        text: `Parabéns, <strong>${escapeXml(fullName)}</strong>! Você concluiu a <strong>Jornada Virtual IIoT SENAI</strong> com <strong>${s.xp} XP</strong>!`
      },
      {
        speaker: "matheus",
        author: "Prof. Matheus • Informática & IIoT",
        moodSam: "vibrando",
        moodMat: "vibrando",
        text: `E como reconhecimento dessa conquista, nós dois preparamos um presente especial bem aqui na sua frente...`
      }
    ];

    let step = 0; // 0..3 diálogo | 4 pop-up do presente
    let activeTw = null;

    function destroy() {
      if (activeTw) activeTw.cancel();
      wrap.remove();
    }

    function render() {
      if (activeTw) activeTw.cancel();
      const isGift = step >= lines.length;
      const cur = isGift ? null : lines[step];

      const samMood = isGift ? "vibrando" : cur.moodSam;
      const matMood = isGift ? "vibrando" : cur.moodMat;
      const samSrc = Lab.Sprites ? Lab.Sprites.getImageSrc("samuel", samMood) : "assets/characters/samuel-vibrando.png";
      const matSrc = Lab.Sprites ? Lab.Sprites.getImageSrc("matheus", matMood) : "assets/characters/matheus-vibrando.png";

      const samCls = isGift ? "celebrating" : cur.speaker === "samuel" ? "speaking" : "listening";
      const matCls = isGift ? "celebrating" : cur.speaker === "matheus" ? "speaking" : "listening";

      wrap.innerHTML = `
        <div class="cine-bg"></div>
        <div class="cine-vignette"></div>

        <div class="cine-topbar">
          <span class="cine-badge">🏆 JORNADA VIRTUAL IIoT SENAI — FORMATURA</span>
          <button type="button" id="cer-close" class="btn-icon" aria-label="Fechar">✕</button>
        </div>

        <div class="cine-actors-row" aria-label="Prof. Samuel e Prof. Matheus comemorando">
          <div class="cine-actor left ${samCls}">
            <img src="${samSrc}" alt="Prof. Samuel" />
          </div>
          <div class="cine-actor right ${matCls}">
            <img src="${matSrc}" alt="Prof. Matheus" />
          </div>
        </div>

        ${
          isGift
            ? `<div class="cine-gift-stage">
                 <div class="cine-gift-popup">
                   <button type="button" id="cer-open-gift" class="cine-gift-btn">
                     <img src="assets/ui/gift-box.png" alt="Caixa de Presente" class="cine-gift-img" />
                     <span style="font-size:1.15rem;font-weight:900;color:#fde68a">🎁 SEU CERTIFICADO CHEGOU!</span>
                     <span class="btn-gold btn-pulse-guide">Clique no presente para abrir!</span>
                   </button>
                 </div>
               </div>`
            : `<div class="cine-dialogue-wrap">
                 <div class="cine-dialogue-box">
                   <div class="cine-dialogue-head">
                     <span class="cine-speaker-pill ${cur.speaker}">${cur.author}</span>
                     <span class="cine-step-dots">Cena ${step + 1} / ${lines.length}</span>
                   </div>
                   <div id="cine-dialogue-text" class="cine-dialogue-text"></div>
                   <div class="cine-dialogue-actions">
                     <button type="button" id="cer-skip" class="btn-ghost btn-sm">Pular p/ Presente »</button>
                     <button type="button" id="cer-next" class="btn-cta btn-pulse-guide" style="padding:10px 22px;font-size:0.9rem">
                       ${step === lines.length - 1 ? "Revelar Presente 🎁" : "Continuar ›"}
                     </button>
                   </div>
                 </div>
               </div>`
        }
      `;

      document.getElementById("cer-close").onclick = destroy;

      if (isGift) {
        document.getElementById("cer-open-gift").onclick = () => {
          destroy();
          openCertificateModal(true);
        };
      } else {
        const txtEl = document.getElementById("cine-dialogue-text");
        if (Lab.Sprites && Lab.Sprites.typewrite) {
          activeTw = Lab.Sprites.typewrite(txtEl, cur.text, { speedMs: 19 });
        } else {
          txtEl.innerHTML = cur.text;
        }
        document.getElementById("cer-skip").onclick = () => {
          step = lines.length;
          render();
        };
        document.getElementById("cer-next").onclick = () => {
          if (activeTw && !activeTw.isDone()) {
            activeTw.finishNow();
            return;
          }
          step++;
          render();
        };
      }
    }

    render();
  }

  Lab.Certificate = {
    open: () => openCertificateModal(false),
    openCeremony
  };
})(window);
