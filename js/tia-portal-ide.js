(function (global) {
  const Lab = (global.LabIIoT = global.LabIIoT || {});

  /**
   * MISSÃO 2 — CLP 3D EM TELA CHEIA + 3 HOTSPOTS NO PRÓPRIO CLP
   *  1) Configurar Tags (%I / %Q / %M + IP)
   *  2) Programar (Ladder OB1 enxuto, com botão 💡 Dica)
   *  3) Testar ao vivo (entradas, frequência e saídas)
   * O WebGL é montado UMA vez; cliques só atualizam os painéis HTML.
   */
  const PANEL_W = 600;

  function mount(slot, ctx, spec) {
    const INPUT_ADDRS = ["%I0.0", "%I0.1", "%I0.2", "%I0.3", "%I0.4", "%I0.5"];
    const OUTPUT_ADDRS = ["%Q0.0", "%Q0.1", "%Q0.2", "%Q0.3"];
    const MEM_ADDRS = ["%M0.0", "%M0.1", "%M0.2", "%M0.3"];

    const savedMap = Lab.State && Lab.State.getMappedTags ? Lab.State.getMappedTags(ctx.scenarioId) : null;
    const savedProg = Lab.State && Lab.State.getPlcProgram ? Lab.State.getPlcProgram(ctx.scenarioId) : null;

    const tags = spec.tags.map((t) => ({
      ...t,
      addr: (savedMap && savedMap[t.key]) || ""
    }));

    const ide = {
      panel: null, // null | 'tags' | 'prog' | 'test'
      activeNetIdx: 0,
      branchInsertMode: false,
      showHint: false,
      plcIp: (savedProg && savedProg.ip) || "192.168.0.1",
      plcSubnet: (savedProg && savedProg.subnet) || "255.255.255.0",
      compiledOk: false,
      downloadedOk: false,
      plcRunning: false,
      liveTestPassed: false,
      lastMsg: null, // { type, msg }
      downloadedSnapshot: savedProg
        ? JSON.stringify({ ip: savedProg.ip, tags: savedProg.tagMap || savedMap || {}, networks: savedProg.networks })
        : null,
      diagnostics: [],
      networks: spec.networks.map((n) => ({
        id: n.id,
        title: n.title,
        hint: n.hint,
        supportsBranch: !!n.supportsBranch,
        supportsCmp: !!n.supportsCmp,
        branch: [],
        series: [],
        coil: null
      })),
      simInputs: {},
      simOutputs: {},
      simFreq: 45
    };

    tags.forEach((t) => {
      if (t.defaultSimOn) ide.simInputs[t.key] = true;
    });

    ctx.setDialogue({
      speaker: "matheus",
      mood: "apresentando",
      role: "Professor de Informática",
      text: spec.introSpeech,
      autoHideMs: 9000
    });

    /* ---------- Estrutura persistente ---------- */
    slot.innerHTML = `
      <div id="tia-plc3d-host" class="m3d-host"></div>
      <div id="tia-status-pill" class="tia-status-pill"></div>
      <aside id="tia-panel" class="tia-panel hidden"></aside>
      <button type="button" id="tia-btn-finish" class="btn-cta tia-finish-btn hidden">🚀 Ir para a Fábrica 3D →</button>
    `;

    const panelEl = document.getElementById("tia-panel");
    const pillEl = document.getElementById("tia-status-pill");
    const finishBtn = document.getElementById("tia-btn-finish");

    let plc3d = null;
    if (Lab.Models3D && Lab.Models3D.mountPlc3D) {
      plc3d = Lab.Models3D.mountPlc3D(document.getElementById("tia-plc3d-host"), {
        fill: true,
        hotspots: [
          { id: "tags", label: "Configurar Tags", anchor: [-0.78, 0.18, 0.56] },
          { id: "prog", label: "Programar", anchor: [0.35, 0.84, 0.56] },
          { id: "test", label: "Testar", anchor: [0.62, -0.84, 0.56] }
        ],
        onHotspot: (id) => openPanel(id),
        onClickPlc: () => openPanel(currentStep())
      });
    }

    function tagByKey(k) {
      return tags.find((t) => t.key === k);
    }

    function mappedTags() {
      return tags.filter((t) => !!t.addr);
    }

    function allTagsMapped() {
      return mappedTags().length >= tags.length;
    }

    function duplicateAddrs() {
      const counts = new Map();
      tags.forEach((t) => {
        if (t.addr) counts.set(t.addr, (counts.get(t.addr) || 0) + 1);
      });
      const dups = new Set();
      counts.forEach((c, a) => {
        if (c > 1) dups.add(a);
      });
      return dups;
    }

    function allTagsValid() {
      return allTagsMapped() && duplicateAddrs().size === 0;
    }

    function currentStep() {
      if (!allTagsValid()) return "tags";
      if (!ide.downloadedOk) return "prog";
      return "test";
    }

    function isUnlocked(id) {
      if (id === "tags") return true;
      if (id === "prog") return allTagsValid();
      if (id === "test") return ide.downloadedOk;
      return false;
    }

    /* ---------- Tutor Ao Vivo (TODOS os 3 Capítulos): acompanha cada clique em tempo real ---------- */
    function getLiveCoach() {
      if (ide.panel === "tags") {
        const dups = duplicateAddrs();
        if (dups.size > 0) {
          return {
            mood: "decepcionado",
            text: `Opa! O endereço <strong>${Array.from(dups)[0]}</strong> está repetido. Cada botão, sensor ou saída precisa de um borne único!`
          };
        }
        if (!allTagsMapped()) {
          return {
            mood: "apresentando",
            text:
              ctx.scenarioId === "tank"
                ? `Vincule cada item a um borne único: Entradas (<strong>%I</strong>), Saídas (<strong>%Q</strong>) e a Memória de alarme (<strong>%M</strong>).`
                : `Escolha um endereço único para cada linha: Entradas usam <strong>%I</strong> e Saídas usam <strong>%Q</strong>.`
          };
        }
        return {
          mood: "vibrando",
          text: `Perfeito! Todas as tags estão sem repetição. Clique em <strong>✓ Concluir Tags</strong>!`,
          pulse: "#btn-apply-tags"
        };
      }

      if (ide.panel === "prog") {
        const allValid = spec.networks.every((rule, i) => rule.validate(ide.networks[i], tags).ok);
        if (allValid) {
          if (!ide.compiledOk) {
            return { mood: "vibrando", text: `Todas as Networks estão prontas! Clique em <strong>⚙ Compilar</strong> para validar.`, pulse: "#tia-btn-compile" };
          }
          if (!ide.downloadedOk) {
            return { mood: "vibrando", text: `Compilação limpa! Agora clique em <strong>⬇ Download</strong> para gravar no CLP 3D!`, pulse: "#tia-btn-download" };
          }
        }

        // Helper genérico para guiar ramo paralelo de Selo (2 contatos)
        const guideBranch = (net, label1, key1, op1, label2, key2, op2) => {
          const ok =
            net.branch.length === 2 &&
            net.branch.some((b) => b.op === op1 && b.tagKey === key1) &&
            net.branch.some((b) => b.op === op2 && b.tagKey === key2);
          if (net.branch.length === 0 && !ide.branchInsertMode) {
            return { mood: "apresentando", text: `1º passo desta Network: clique em <strong>┬ Paralelo</strong> para abrir o ramo de Selo.`, pulse: "[data-toggle-branch]" };
          }
          if (ide.branchInsertMode && net.branch.length < 2) {
            const needOp = net.branch.length === 0 ? op1 : op2;
            const btnSym = needOp === "NF" ? "─┤/├─ NF" : "─┤ ├─ NA";
            const btnSel = needOp === "NF" ? '[data-add="contact:NF"]' : '[data-add="contact:NA"]';
            return {
              mood: "apresentando",
              text:
                net.branch.length === 0
                  ? `Agora adicione <strong>${btnSym}</strong> (${label1}) e <strong>${op2 === "NF" ? "─┤/├─ NF" : "─┤ ├─ NA"}</strong> (${label2}) dentro do paralelo.`
                  : `Adicione o 2º contato <strong>${btnSym}</strong> (${label2}) dentro do ramo paralelo!`,
              pulse: btnSel
            };
          }
          if (!ok) {
            return {
              mood: "apresentando",
              text: `No ramo paralelo, selecione <strong>${label1} (${op1})</strong> em uma linha e <strong>${label2} (${op2})</strong> na outra!`
            };
          }
          if (ide.branchInsertMode) {
            return { mood: "vibrando", text: `Ramo paralelo pronto! Clique em <strong>✓ No paralelo</strong> para sair e continuar em série.`, pulse: "[data-toggle-branch]" };
          }
          return null;
        };

        const guideSeries = (net, key, op, label, why) => {
          if (net.series.some((s) => s.kind === "contact" && s.op === op && s.tagKey === key)) return null;
          const hasUnbound = net.series.some((s) => s.kind === "contact" && s.op === op && !s.tagKey);
          const sym = op === "NF" ? "─┤/├─ NF" : "─┤ ├─ NA";
          return {
            mood: "apresentando",
            text: hasUnbound
              ? `No contato <strong>${op}</strong> em série, selecione <strong>${label}</strong> (${why}).`
              : `Em série, clique em <strong>${sym}</strong> e escolha <strong>${label}</strong> (${why}).`,
            pulse: hasUnbound ? null : op === "NF" ? '[data-add="contact:NF"]' : '[data-add="contact:NA"]'
          };
        };

        const guideCoil = (net, key, label, netNum) => {
          if (net.coil && net.coil.tagKey === key) return null;
          return {
            mood: "apresentando",
            text: net.coil
              ? `Na <strong>Bobina</strong>, selecione <strong>${label}</strong> para fechar a Network ${netNum}!`
              : `Feche a Network ${netNum} clicando em <strong>─( )─ Bobina</strong> e escolhendo <strong>${label}</strong>!`,
            pulse: net.coil ? null : '[data-add="coil:0"]'
          };
        };

        // Encontra a 1ª Network ainda pendente
        const pendingIdx = spec.networks.findIndex((rule, i) => !rule.validate(ide.networks[i], tags).ok);
        if (pendingIdx >= 0 && ide.activeNetIdx !== pendingIdx) {
          return {
            mood: "vibrando",
            text: `Show! Network ${ide.activeNetIdx + 1} concluída! Clique na aba <strong>Network ${pendingIdx + 1}</strong> lá em cima para continuar.`,
            pulse: `[data-net-idx="${pendingIdx}"]`
          };
        }

        const net = ide.networks[ide.activeNetIdx];

        if (ctx.scenarioId === "conveyor") {
          if (ide.activeNetIdx === 0) {
            return (
              guideBranch(net, "Botao_Liga", "start", "NA", "Motor_Esteira", "motor", "NA") ||
              guideSeries(net, "nr12", "NA", "Relé_NR12_OK", "trava de segurança") ||
              guideSeries(net, "stop", "NF", "Botao_Desliga", "para desligar o selo") ||
              guideCoil(net, "motor", "Motor_Esteira", 1)
            );
          }
          return (
            guideSeries(net, "motor", "NA", "Motor_Esteira", "esteira ligada") ||
            guideSeries(net, "sensor", "NA", "Sensor_Metal_S1", "detectou peça metálica") ||
            guideCoil(net, "pusher", "Pistao_Desviador_Y1", 2)
          );
        }

        if (ctx.scenarioId === "motor") {
          if (ide.activeNetIdx === 0) {
            return (
              guideBranch(net, "Botao_Horario", "fwd", "NA", "Contator_K1_Hor", "k1", "NA") ||
              guideSeries(net, "k2", "NF", "Contator_K2_Rev", "intertravamento contra curto!") ||
              guideSeries(net, "nr12", "NA", "NR12_Termico_OK", "segurança térmica") ||
              guideSeries(net, "stop", "NF", "Botao_Parar", "parada geral") ||
              guideCoil(net, "k1", "Contator_K1_Hor", 1)
            );
          }
          return (
            guideBranch(net, "Botao_Reverso", "rev", "NA", "Contator_K2_Rev", "k2", "NA") ||
            guideSeries(net, "k1", "NF", "Contator_K1_Hor", "intertravamento contra curto!") ||
            guideSeries(net, "nr12", "NA", "NR12_Termico_OK", "segurança térmica") ||
            guideSeries(net, "stop", "NF", "Botao_Parar", "parada geral") ||
            guideCoil(net, "k2", "Contator_K2_Rev", 2)
          );
        }

        if (ctx.scenarioId === "tank") {
          if (ide.activeNetIdx === 0) {
            return (
              guideBranch(net, "Nivel_Baixo_LSL", "lsl", "NF", "Motobomba_P1", "pump", "NA") ||
              guideSeries(net, "nr12", "NA", "Seguranca_Succao_OK", "sucção segura") ||
              guideSeries(net, "lsh", "NF", "Nivel_Alto_LSH", "corta em 85% p/ não transbordar") ||
              guideCoil(net, "pump", "Motobomba_P1", 1)
            );
          }
          if (ide.activeNetIdx === 1) {
            return (
              guideSeries(net, "nr12", "NA", "Seguranca_Succao_OK", "sucção segura") ||
              guideSeries(net, "lsl", "NA", "Nivel_Baixo_LSL", "só abre se houver líquido") ||
              guideCoil(net, "valve", "Valvula_Descarga_XV1", 2)
            );
          }
          const hasCmp = net.series.find((s) => s.kind === "cmp");
          return (
            guideSeries(net, "pump", "NA", "Motobomba_P1", "bomba ligada") ||
            (!hasCmp
              ? { mood: "apresentando", text: `Agora clique em <strong>[CMP] Hz</strong> para vigiar a faixa segura de frequência!`, pulse: '[data-add="cmp:0"]' }
              : hasCmp.minHz !== "40" || hasCmp.op !== "OR" || hasCmp.maxHz !== "50"
              ? { mood: "apresentando", text: `Ajuste o bloco <strong>[CMP]</strong> para <strong>&lt; 40 Hz</strong>, operador <strong>OU</strong> e <strong>&gt; 50 Hz</strong>!` }
              : null) ||
            guideCoil(net, "alarm", "Alerta_Faixa_Hz", 3)
          );
        }
      }

      if (ide.panel === "test") {
        if (ctx.scenarioId === "conveyor") {
          return !ide.simOutputs.motor
            ? { mood: "apresentando", text: `o CLP está em RUN! Clique em <strong>Botao_Liga</strong> para testar o Selo e ver o LED do Motor acender no CLP 3D.` }
            : { mood: "vibrando", text: `Show! O Motor ligou e selou! Agora clique em <strong>🚀 Ir para a Fábrica 3D →</strong> no rodapé do painel!` };
        }
        if (ctx.scenarioId === "motor") {
          return !ide.simOutputs.k1 && !ide.simOutputs.k2
            ? { mood: "apresentando", text: `o CLP está em RUN! Clique em <strong>Botao_Horario</strong> para ver K1 ligar (e note que K2 fica bloqueado).` }
            : { mood: "vibrando", text: `Intertravamento validado no CLP 3D! Clique em <strong>🚀 Ir para a Fábrica 3D →</strong> no rodapé do painel!` };
        }
        return !ide.simOutputs.alarm
          ? { mood: "apresentando", text: `o CLP está em RUN! Arraste a frequência acima de <strong>50 Hz</strong> para ver o alarme <strong>Alerta_Faixa_Hz</strong> acender!` }
          : { mood: "vibrando", text: `Alarme de frequência validado! Agora clique em <strong>🚀 Ir para a Fábrica 3D →</strong> no rodapé do painel!` };
      }
      return null;
    }

    let lastLiveCoachKey = "";
    function syncLiveCoach() {
      const guide = getLiveCoach();
      if (!guide) return;
      if (guide.pulse) {
        const btn = panelEl.querySelector(guide.pulse);
        if (btn) btn.classList.add("btn-pulse-guide");
      }
      const key = `${ide.panel}:${guide.text}`;
      if (key === lastLiveCoachKey) return;
      lastLiveCoachKey = key;
      ctx.setDialogue({
        speaker: "samuel",
        mood: guide.mood || "apresentando",
        role: "Professor de Automação",
        text: guide.text,
        autoHideMs: 0
      });
    }

    function openPanel(id) {
      if (!isUnlocked(id)) {
        ctx.setDialogue({
          speaker: "matheus",
          mood: "decepcionado",
          role: "Professor de Informática",
          text: id === "prog" ? "Antes de programar, configure todas as tags sem repetir endereços no passo 1." : "Faça o Download do programa no passo 2 para liberar o teste.",
          autoHideMs: 5000
        });
        return;
      }
      ide.panel = id;
      lastLiveCoachKey = "";
      render();
    }

    function closePanel() {
      ide.panel = null;
      render();
    }

    function evalLiveScan() {
      if (Lab.PlcRuntime && Lab.PlcRuntime.scan) {
        Lab.PlcRuntime.scan(ide.networks, tags, ide.simInputs, ide.simOutputs, ide.simFreq);
      }
      if (ide.downloadedOk && !ide.liveTestPassed) {
        if (ctx.scenarioId === "conveyor" && ide.simOutputs.motor) ide.liveTestPassed = true;
        else if (ctx.scenarioId === "motor" && (ide.simOutputs.k1 || ide.simOutputs.k2)) ide.liveTestPassed = true;
        else if (ctx.scenarioId === "tank" && ide.simOutputs.alarm) ide.liveTestPassed = true;
      }
      updatePlc3DLeds();
    }

    function updatePlc3DLeds() {
      if (!plc3d) return;
      const inLeds = [0, 1, 2, 3, 4, 5].map((idx) => {
        const t = tags.find((x) => x.addr === `%I0.${idx}`);
        return t ? !!ide.simInputs[t.key] : false;
      });
      const outLeds = [0, 1, 2, 3].map((idx) => {
        const t = tags.find((x) => x.addr === `%Q0.${idx}`);
        return t ? !!ide.simOutputs[t.key] : false;
      });
      const hasErr = ide.diagnostics.some((d) => d.type === "err");
      plc3d.setLeds({
        run: ide.plcRunning,
        err: hasErr && !ide.compiledOk,
        inputs: inLeds,
        outputs: outLeds
      });
    }

    function compileProject() {
      const diags = [];
      let errors = 0;

      const usedAddrs = new Map();
      tags.forEach((t) => {
        if (!t.addr) {
          errors++;
          diags.push({ type: "err", msg: `"${t.name}" está sem endereço. Volte ao passo 1.` });
        } else if (usedAddrs.has(t.addr)) {
          errors++;
          diags.push({ type: "err", msg: `Endereço ${t.addr} repetido em "${usedAddrs.get(t.addr)}" e "${t.name}".` });
        } else {
          usedAddrs.set(t.addr, t.name);
        }
      });

      spec.networks.forEach((rule, i) => {
        const res = rule.validate(ide.networks[i], tags);
        if (!res.ok) {
          errors++;
          diags.push({ type: "err", msg: `Network ${i + 1}: ${res.msg}` });
        } else {
          diags.push({ type: "ok", msg: `Network ${i + 1}: ${res.msg}` });
        }
      });

      ide.diagnostics = diags;
      ide.compiledOk = errors === 0;

      if (ide.compiledOk) {
        ide.lastMsg = { type: "ok", msg: "Compilado: 0 erros. Agora faça o Download para o CLP." };
        ctx.publish({ topic: `${spec.topicPrefix}/plc/compile`, tag: "OB1_BUILD", value: "0_ERR", level: "OK", message: "Compilação aprovada" });
        ctx.setDialogue({
          speaker: "matheus",
          mood: "vibrando",
          role: "Professor de Informática",
          text: "Compilação limpa! Agora clique em Download para colocar o CLP em RUN.",
          autoHideMs: 6000
        });
      } else {
        ide.downloadedOk = false;
        ide.plcRunning = false;
        const firstErr = diags.find((d) => d.type === "err");
        ide.lastMsg = { type: "err", msg: `${errors} ajuste(s): ${firstErr.msg}` };
        ctx.publish({ topic: `${spec.topicPrefix}/plc/compile`, tag: "OB1_BUILD", value: `${errors}_ERR`, level: "WARN", message: firstErr.msg });
        ctx.setDialogue({
          speaker: "matheus",
          mood: "decepcionado",
          role: "Professor de Informática",
          text: `Quase! ${firstErr.msg}`,
          autoHideMs: 8000
        });
        // Leva o aluno direto para a network com problema
        const badIdx = spec.networks.findIndex((rule, i) => !rule.validate(ide.networks[i], tags).ok);
        if (badIdx >= 0) ide.activeNetIdx = badIdx;
      }
      render();
    }

    function downloadToPlc() {
      if (!ide.compiledOk) {
        compileProject();
        if (!ide.compiledOk) return;
      }
      const mapObj = {};
      tags.forEach((t) => {
        mapObj[t.key] = t.addr;
      });
      if (Lab.State && Lab.State.setMappedTags) Lab.State.setMappedTags(ctx.scenarioId, mapObj);
      const programSnapshot = {
        ip: ide.plcIp,
        subnet: ide.plcSubnet,
        tagMap: mapObj,
        tags: tags.map((t) => ({ key: t.key, kind: t.kind, name: t.name, addr: t.addr })),
        networks: JSON.parse(JSON.stringify(ide.networks))
      };
      if (Lab.State && Lab.State.setPlcProgram) Lab.State.setPlcProgram(ctx.scenarioId, programSnapshot);
      ide.downloadedSnapshot = JSON.stringify({ ip: ide.plcIp, tags: mapObj, networks: programSnapshot.networks });
      ide.downloadedOk = true;
      ide.plcRunning = true;
      ide.liveTestPassed = false;
      ide.lastMsg = { type: "ok", msg: `Download concluído → CPU ${ide.plcIp} em RUN.` };
      evalLiveScan();
      ctx.setDialogue({
        speaker: "matheus",
        mood: "vibrando",
        role: "Professor de Informática",
        text: "CLP em RUN! Abra o passo 3 para testar as entradas antes de ir para a fábrica.",
        autoHideMs: 7000
      });
      ide.panel = "test";
      lastLiveCoachKey = "";
      render();
    }

    function uploadFromPlc() {
      if (!ide.downloadedSnapshot) {
        ide.lastMsg = { type: "err", msg: "O CLP está vazio. Faça o Download primeiro." };
        render();
        return;
      }
      const snap = JSON.parse(ide.downloadedSnapshot);
      tags.forEach((t) => {
        t.addr = (snap.tags && snap.tags[t.key]) || "";
      });
      if (snap.ip) ide.plcIp = snap.ip;
      ide.networks = snap.networks;
      ide.lastMsg = { type: "info", msg: `Programa recuperado da CPU ${ide.plcIp}.` };
      render();
    }

    function addBlockToNet(kind, op) {
      const net = ide.networks[ide.activeNetIdx];
      const avail = mappedTags();
      const defaultKey = avail[0] ? avail[0].key : "";

      if (kind === "coil") {
        const outTag = avail.find((t) => t.kind === "Q" || t.kind === "M");
        net.coil = { tagKey: outTag ? outTag.key : defaultKey };
      } else if (kind === "cmp") {
        net.series.push({ kind: "cmp", minHz: "30", op: "AND", maxHz: "60" });
      } else if (ide.branchInsertMode && net.supportsBranch) {
        net.branch.push({ op: op || "NA", tagKey: defaultKey });
      } else {
        net.series.push({ kind: "contact", op: op || "NA", tagKey: defaultKey });
      }
      ide.compiledOk = false;
      render();
    }

    /* ---------- Painel 1: Tags (com validação de endereços duplicados) ---------- */
    function renderTagsPanel() {
      const dups = duplicateAddrs();
      const rows = tags
        .map((t) => {
          const pool = t.kind === "I" ? INPUT_ADDRS : t.kind === "Q" ? OUTPUT_ADDRS : MEM_ADDRS;
          const badgeCls = t.kind === "I" ? "bg-primary" : t.kind === "Q" ? "bg-success" : "bg-warning text-dark";
          const isDup = !!(t.addr && dups.has(t.addr));
          const selBorder = isDup ? "border-danger bg-danger bg-opacity-10 text-danger fw-bold" : t.addr ? "" : "border-warning";
          return `
            <tr>
              <td><span class="badge ${badgeCls}">${t.kind === "I" ? "Entrada" : t.kind === "Q" ? "Saída" : "Memória"}</span></td>
              <td>
                <div class="fw-bold text-dark">${t.name}</div>
                <div class="small text-secondary">${t.hardwareNote}</div>
              </td>
              <td style="width:130px">
                <select class="form-select form-select-sm tag-addr-sel ${selBorder}" data-tag-key="${t.key}">
                  <option value="">-- ${t.kind} --</option>
                  ${pool.map((a) => `<option value="${a}" ${t.addr === a ? "selected" : ""}>${a}</option>`).join("")}
                </select>
              </td>
            </tr>`;
        })
        .join("");

      const valid = allTagsValid();
      const dupList = Array.from(dups);
      const dupBanner =
        dupList.length > 0
          ? `<div class="tia-msg err">⚠ Endereço duplicado (${dupList.join(", ")}): cada dispositivo precisa de um borne diferente!</div>`
          : "";

      return `
        <div class="tia-panel-head">
          <div>
            <h3 class="tia-panel-title">Configurar Tags</h3>
          </div>
          <button type="button" class="tia-panel-close" data-close-panel title="Fechar">✕</button>
        </div>

        <div class="row g-2 mb-2">
          <div class="col-6">
            <label class="small fw-bold text-secondary">IP (PROFINET)</label>
            <input id="inp-plc-ip" class="form-control form-control-sm" value="${ide.plcIp}" />
          </div>
          <div class="col-6">
            <label class="small fw-bold text-secondary">Máscara</label>
            <input id="inp-plc-sub" class="form-control form-control-sm" value="${ide.plcSubnet}" />
          </div>
        </div>

        <div class="tia-panel-scroll">
          <table class="table table-sm align-middle mb-0">
            <tbody>${rows}</tbody>
          </table>
        </div>
        ${dupBanner}

        <div class="tia-panel-foot">
          <button type="button" id="btn-add-mem" class="btn btn-outline-secondary btn-sm">+ Memória %M</button>
          <button type="button" id="btn-apply-tags" class="btn btn-primary fw-bold ${valid ? "btn-pulse-guide" : ""}" ${valid ? "" : "disabled"}>
            ${valid ? "✓ Concluir Tags" : dupList.length > 0 ? "Corrija duplicados" : `Faltam ${tags.length - mappedTags().length}`}
          </button>
        </div>
      `;
    }

    /* ---------- Painel 2: Programação Ladder (enxuto) ---------- */
    function renderProgPanel() {
      const net = ide.networks[ide.activeNetIdx];
      const avail = mappedTags();
      const rule = spec.networks[ide.activeNetIdx];
      const isNetValid = rule.validate(net, tags).ok;

      const tabs = ide.networks
        .map((n, i) => {
          const ok = spec.networks[i].validate(n, tags).ok;
          return `<button type="button" class="tia-net-tab ${i === ide.activeNetIdx ? "active" : ""} ${ok ? "ok" : ""}" data-net-idx="${i}">
            Network ${i + 1}${ok ? " ✓" : ""}
          </button>`;
        })
        .join("");

      const makeTagSelect = (currentKey, attrs) => `
        <select class="tia-block-sel" ${attrs}>
          <option value="">-- Tag --</option>
          ${avail.map((t) => `<option value="${t.key}" ${t.key === currentKey ? "selected" : ""}>${t.name} (${t.addr})</option>`).join("")}
        </select>`;

      const branchHtml =
        net.branch.length > 0 || ide.branchInsertMode
          ? `<div class="tia-branch ${ide.branchInsertMode ? "inserting" : ""}">
               <span class="tia-branch-title">Paralelo (Selo)</span>
               ${
                 net.branch.length === 0
                   ? `<span class="small text-primary px-2">Adicione 2 contatos NA</span>`
                   : net.branch
                       .map(
                         (b, bi) => `
                     <div class="tia-branch-row">
                       <span class="tia-branch-wire"></span>
                       <div class="tia-block">
                         <button type="button" class="tia-block-del" data-del-branch="${bi}" title="Remover">×</button>
                         <span class="tia-block-sym">${b.op === "NF" ? "─┤/├─ NF" : "─┤ ├─ NA"}</span>
                         ${makeTagSelect(b.tagKey, `data-bind-branch="${bi}"`)}
                       </div>
                       <span class="tia-branch-wire"></span>
                     </div>`
                       )
                       .join("")
               }
             </div>
             <span class="tia-wire"></span>`
          : "";

      const seriesHtml = net.series
        .map((blk, si) => {
          if (blk.kind === "cmp") {
            return `
              <div class="tia-block">
                <button type="button" class="tia-block-del" data-del-series="${si}">×</button>
                <span class="tia-block-sym">[CMP] Faixa Hz</span>
                <div class="d-flex gap-1 align-items-center">
                  <select class="tia-block-sel" data-cmp-min="${si}">
                    ${["30", "40", "45"].map((v) => `<option value="${v}" ${blk.minHz === v ? "selected" : ""}>&lt; ${v} Hz</option>`).join("")}
                  </select>
                  <select class="tia-block-sel" data-cmp-op="${si}">
                    <option value="AND" ${blk.op === "AND" ? "selected" : ""}>E</option>
                    <option value="OR" ${blk.op === "OR" ? "selected" : ""}>OU</option>
                  </select>
                  <select class="tia-block-sel" data-cmp-max="${si}">
                    ${["45", "50", "60"].map((v) => `<option value="${v}" ${blk.maxHz === v ? "selected" : ""}>&gt; ${v} Hz</option>`).join("")}
                  </select>
                </div>
              </div>
              <span class="tia-wire"></span>`;
          }
          return `
            <div class="tia-block">
              <button type="button" class="tia-block-del" data-del-series="${si}">×</button>
              <span class="tia-block-sym">${blk.op === "NF" ? "─┤/├─ NF" : "─┤ ├─ NA"}</span>
              ${makeTagSelect(blk.tagKey, `data-bind-series="${si}"`)}
            </div>
            <span class="tia-wire"></span>`;
        })
        .join("");

      const coilHtml = net.coil
        ? `<div class="tia-block coil">
             <button type="button" class="tia-block-del" data-del-coil="1">×</button>
             <span class="tia-block-sym">──( )── Bobina</span>
             ${makeTagSelect(net.coil.tagKey, `data-bind-coil="1"`)}
           </div>`
        : "";

      const empty = net.branch.length === 0 && net.series.length === 0 && !net.coil;
      const msg = ide.lastMsg
        ? `<div class="tia-msg ${ide.lastMsg.type}">${ide.lastMsg.msg}</div>`
        : "";

      const shortPlc = String(spec.plcCode || "CLP").split("•")[0].trim();
      return `
        <div class="tia-panel-head compact">
          <div class="d-flex align-items-center gap-3 flex-wrap">
            <h3 class="tia-panel-title mb-0">${shortPlc}</h3>
            <div class="tia-net-tabs">${tabs}</div>
          </div>
          <button type="button" class="tia-panel-close" data-close-panel title="Fechar">✕</button>
        </div>

        <div class="tia-palette">
          <button type="button" class="tia-instr-btn" data-add="contact:NA">─┤ ├─ NA</button>
          <button type="button" class="tia-instr-btn" data-add="contact:NF">─┤/├─ NF</button>
          ${
            net.supportsBranch
              ? `<button type="button" class="tia-instr-btn ${ide.branchInsertMode ? "active-mode" : ""}" data-toggle-branch="1">
                   ${ide.branchInsertMode ? "✓ No paralelo" : "┬ Paralelo"}
                 </button>`
              : ""
          }
          ${net.supportsCmp ? `<button type="button" class="tia-instr-btn" data-add="cmp:0">[CMP] Hz</button>` : ""}
          <button type="button" class="tia-instr-btn" data-add="coil:0">─( )─ Bobina</button>
          <button type="button" id="btn-clear-net" class="tia-instr-btn danger" title="Limpar network">🗑</button>
        </div>

        <div class="tia-rung-canvas ${isNetValid ? "energized" : ""}">
          ${branchHtml}
          ${seriesHtml}
          ${empty ? `<span class="small text-secondary">Network em branco</span>` : ""}
          ${coilHtml}
        </div>

        ${ide.showHint ? `<div class="tia-hint-box">💡 ${net.hint}</div>` : ""}
        ${msg}

        <div class="tia-panel-foot">
          <div class="d-flex gap-2">
            <button type="button" id="tia-btn-hint" class="btn btn-outline-warning btn-sm text-dark">💡 Dica</button>
            <button type="button" id="tia-btn-upload" class="btn btn-outline-secondary btn-sm" title="Recuperar programa da CPU">⬆ Upload</button>
          </div>
          <div class="d-flex gap-2">
            <button type="button" id="tia-btn-compile" class="tia-btn compile">⚙ Compilar</button>
            <button type="button" id="tia-btn-download" class="tia-btn download ${ide.compiledOk ? "btn-pulse-guide" : ""}">⬇ Download</button>
          </div>
        </div>
      `;
    }

    /* ---------- Painel 3: Teste ao vivo ---------- */
    function renderTestPanel() {
      evalLiveScan();
      const hwOnline = Lab.Hardware && Lab.Hardware.status === "online";
      const safe = ide.simFreq >= 40 && ide.simFreq <= 50;

      const inputBtns = tags
        .filter((t) => t.kind === "I")
        .map((t) => {
          const on = !!ide.simInputs[t.key];
          return `
            <button type="button" class="tia-io-btn ${on ? "on" : ""} fio-toggle-in" data-in-key="${t.key}">
              <span class="tia-io-led"></span>${t.name}<small>${t.addr}</small>
            </button>`;
        })
        .join("");

      const outLeds = tags
        .filter((t) => t.kind === "Q" || t.kind === "M")
        .map((t) => {
          const on = !!ide.simOutputs[t.key];
          return `<div class="tia-io-out ${on ? "on" : ""}" data-out-key="${t.key}"><span class="tia-io-led"></span>${t.name}<small>${t.addr}</small></div>`;
        })
        .join("");

      return `
        <div class="tia-panel-head">
          <div>
            <div class="tia-panel-kicker">PASSO 3 DE 3 • CPU EM RUN</div>
            <h3 class="tia-panel-title">Testar ao vivo</h3>
          </div>
          <button type="button" class="tia-panel-close" data-close-panel title="Fechar">✕</button>
        </div>
        <p class="tia-panel-lead">Acione as entradas e observe os LEDs no CLP 3D.</p>

        <div class="tia-test-block">
          <div class="tia-test-label">Entradas (%I)</div>
          <div class="tia-io-grid">${inputBtns}</div>
        </div>

        <div class="tia-test-block">
          <div class="tia-test-label d-flex justify-content-between">
            <span>Frequência do inversor</span>
            <strong class="${safe ? "text-success" : "text-danger"}">${ide.simFreq} Hz</strong>
          </div>
          <input id="fio-freq" type="range" class="form-range" min="25" max="60" value="${ide.simFreq}" />
          <div class="small text-secondary">Faixa segura: 40 a 50 Hz</div>
        </div>

        <div class="tia-test-block">
          <div class="tia-test-label">Saídas e memórias (%Q / %M)</div>
          <div class="tia-io-grid">${outLeds}</div>
        </div>

        <div class="tia-panel-foot">
          <div class="d-flex gap-2 align-items-center">
            <button type="button" class="btn btn-sm ${hwOnline ? "btn-success" : "btn-outline-primary"}" data-open-hw>
              🔌 ${hwOnline ? "Wokwi online" : "Wokwi"}
            </button>
            <button type="button" class="btn btn-outline-secondary btn-sm" data-goto-panel="prog">← Programa</button>
          </div>
          <button type="button" id="tia-panel-finish" class="${ide.liveTestPassed ? "btn-cta btn-pulse-guide" : "btn btn-secondary"}" style="padding:10px 20px;font-size:0.88rem" ${
            ide.liveTestPassed ? "" : "disabled"
          }>
            ${ide.liveTestPassed ? "🚀 Ir para a Fábrica 3D →" : "🔒 Faça o teste acima primeiro"}
          </button>
        </div>
      `;
    }

    /* ---------- Render geral (sem tocar no WebGL) ---------- */
    function render() {
      const step = currentStep();
      if (plc3d) {
        const stateOf = (id) => {
          const done = id === "tags" ? allTagsValid() : id === "prog" ? ide.downloadedOk : false;
          if (ide.panel === id) return "active";
          if (!isUnlocked(id)) return "locked";
          if (id === step && !(id === "test" && ide.panel)) return "current";
          return done ? "done" : "open";
        };
        plc3d.setHotspots({ tags: stateOf("tags"), prog: stateOf("prog"), test: stateOf("test") });
        const panelW = ide.panel === "prog" ? Math.min(920, global.innerWidth - 260) : PANEL_W;
        plc3d.setInset(ide.panel ? panelW + 24 : 0);
      }

      pillEl.innerHTML = `
        <span class="tia-pill-dot ${ide.plcRunning ? "run" : "stop"}"></span>
        CPU 1215C • ${ide.plcIp} • <strong>${ide.plcRunning ? "RUN" : "STOP"}</strong>
      `;
      pillEl.classList.toggle("shifted", !!ide.panel);
      pillEl.classList.toggle("shifted-wide", ide.panel === "prog");

      // Só exibe botão flutuante se já concluiu o miniteste ao vivo e fechou o painel de Teste
      const showFloatingFinish = ide.downloadedOk && ide.liveTestPassed && ide.panel !== "test";
      finishBtn.classList.toggle("hidden", !showFloatingFinish);
      finishBtn.classList.toggle("btn-pulse-guide", showFloatingFinish);
      finishBtn.classList.toggle("shifted", !!ide.panel);
      finishBtn.classList.toggle("shifted-wide", ide.panel === "prog");

      if (ide.panel) {
        panelEl.classList.remove("hidden");
        panelEl.dataset.panel = ide.panel;
        panelEl.innerHTML =
          ide.panel === "tags" ? renderTagsPanel() : ide.panel === "prog" ? renderProgPanel() : renderTestPanel();
      } else {
        panelEl.classList.add("hidden");
        panelEl.innerHTML = "";
      }

      updatePlc3DLeds();
      bindEvents();
      syncLiveCoach();
    }

    function bindEvents() {
      panelEl.querySelectorAll("[data-close-panel]").forEach((b) => (b.onclick = closePanel));
      panelEl.querySelectorAll("[data-goto-panel]").forEach((b) => (b.onclick = () => openPanel(b.dataset.gotoPanel)));

      // Tags
      panelEl.querySelectorAll(".tag-addr-sel").forEach((sel) => {
        sel.onchange = (e) => {
          const t = tagByKey(e.target.dataset.tagKey);
          if (t) t.addr = e.target.value;
          ide.compiledOk = false;
          render();
        };
      });
      const applyTagsBtn = document.getElementById("btn-apply-tags");
      if (applyTagsBtn) {
        applyTagsBtn.onclick = () => {
          ide.panel = null;
          ctx.setDialogue({
            speaker: "matheus",
            mood: "vibrando",
            role: "Professor de Informática",
            text: "Tags prontas! Agora clique no ponto 2, no topo do CLP, para programar.",
            autoHideMs: 6000
          });
          render();
        };
      }
      const btnAddMem = document.getElementById("btn-add-mem");
      if (btnAddMem) {
        btnAddMem.onclick = () => {
          const memCount = tags.filter((t) => t.kind === "M").length + 1;
          tags.push({
            key: `mem_user_${memCount}`,
            kind: "M",
            name: `Aux_Memoria_${memCount}`,
            hardwareNote: "Memória interna criada por você",
            addr: ""
          });
          render();
        };
      }
      const ipEl = document.getElementById("inp-plc-ip");
      if (ipEl) ipEl.onchange = (e) => (ide.plcIp = e.target.value);
      const subEl = document.getElementById("inp-plc-sub");
      if (subEl) subEl.onchange = (e) => (ide.plcSubnet = e.target.value);

      // Programa
      const btnCompile = document.getElementById("tia-btn-compile");
      if (btnCompile) btnCompile.onclick = compileProject;
      const btnDownload = document.getElementById("tia-btn-download");
      if (btnDownload) btnDownload.onclick = downloadToPlc;
      const btnUpload = document.getElementById("tia-btn-upload");
      if (btnUpload) btnUpload.onclick = uploadFromPlc;
      const btnHint = document.getElementById("tia-btn-hint");
      if (btnHint) {
        btnHint.onclick = () => {
          ide.showHint = !ide.showHint;
          render();
        };
      }

      panelEl.querySelectorAll("[data-add]").forEach((b) => {
        b.onclick = () => {
          const [kind, op] = b.dataset.add.split(":");
          addBlockToNet(kind, op);
        };
      });
      panelEl.querySelectorAll("[data-toggle-branch]").forEach((b) => {
        b.onclick = () => {
          ide.branchInsertMode = !ide.branchInsertMode;
          render();
        };
      });
      panelEl.querySelectorAll("[data-net-idx]").forEach((b) => {
        b.onclick = () => {
          ide.activeNetIdx = Number(b.dataset.netIdx);
          ide.branchInsertMode = false;
          ide.showHint = false;
          render();
        };
      });
      const btnClearNet = document.getElementById("btn-clear-net");
      if (btnClearNet) {
        btnClearNet.onclick = () => {
          const net = ide.networks[ide.activeNetIdx];
          net.branch = [];
          net.series = [];
          net.coil = null;
          ide.branchInsertMode = false;
          ide.compiledOk = false;
          render();
        };
      }

      const net = ide.networks[ide.activeNetIdx];
      const dirty = () => {
        ide.compiledOk = false;
        render();
      };
      panelEl.querySelectorAll("[data-bind-branch]").forEach((sel) => {
        sel.onchange = (e) => {
          net.branch[Number(e.target.dataset.bindBranch)].tagKey = e.target.value;
          dirty();
        };
      });
      panelEl.querySelectorAll("[data-del-branch]").forEach((b) => {
        b.onclick = () => {
          net.branch.splice(Number(b.dataset.delBranch), 1);
          dirty();
        };
      });
      panelEl.querySelectorAll("[data-bind-series]").forEach((sel) => {
        sel.onchange = (e) => {
          net.series[Number(e.target.dataset.bindSeries)].tagKey = e.target.value;
          dirty();
        };
      });
      panelEl.querySelectorAll("[data-del-series]").forEach((b) => {
        b.onclick = () => {
          net.series.splice(Number(b.dataset.delSeries), 1);
          dirty();
        };
      });
      panelEl.querySelectorAll("[data-cmp-min]").forEach((s) => {
        s.onchange = (e) => {
          net.series[Number(e.target.dataset.cmpMin)].minHz = e.target.value;
          dirty();
        };
      });
      panelEl.querySelectorAll("[data-cmp-op]").forEach((s) => {
        s.onchange = (e) => {
          net.series[Number(e.target.dataset.cmpOp)].op = e.target.value;
          dirty();
        };
      });
      panelEl.querySelectorAll("[data-cmp-max]").forEach((s) => {
        s.onchange = (e) => {
          net.series[Number(e.target.dataset.cmpMax)].maxHz = e.target.value;
          dirty();
        };
      });
      panelEl.querySelectorAll("[data-bind-coil]").forEach((sel) => {
        sel.onchange = (e) => {
          net.coil.tagKey = e.target.value;
          dirty();
        };
      });
      panelEl.querySelectorAll("[data-del-coil]").forEach((b) => {
        b.onclick = () => {
          net.coil = null;
          dirty();
        };
      });

      // Teste ao vivo
      const panelFinishBtn = document.getElementById("tia-panel-finish");
      if (panelFinishBtn) {
        panelFinishBtn.onclick = () => {
          if (ide.downloadedOk && ide.liveTestPassed) ctx.complete(90, spec.completeModalHtml);
        };
      }
      panelEl.querySelectorAll(".fio-toggle-in").forEach((b) => {
        b.onclick = () => {
          const k = b.dataset.inKey;
          ide.simInputs[k] = !ide.simInputs[k];
          render();
        };
      });
      const fioFreq = document.getElementById("fio-freq");
      if (fioFreq) {
        fioFreq.oninput = (e) => {
          const prevPassed = ide.liveTestPassed;
          ide.simFreq = Number(e.target.value);
          evalLiveScan();
          if (!prevPassed && ide.liveTestPassed) {
            render();
            return;
          }
          const lbl = panelEl.querySelector(".tia-test-label strong");
          if (lbl) {
            const safe = ide.simFreq >= 40 && ide.simFreq <= 50;
            lbl.textContent = `${ide.simFreq} Hz`;
            lbl.className = safe ? "text-success" : "text-danger";
          }
          panelEl.querySelectorAll("[data-out-key]").forEach((el) => {
            el.classList.toggle("on", !!ide.simOutputs[el.dataset.outKey]);
          });
        };
        fioFreq.onchange = () => render();
      }
    }

    finishBtn.onclick = () => {
      if (ide.downloadedOk && ide.liveTestPassed) ctx.complete(90, spec.completeModalHtml);
    };

    const hwOffs = [];
    if (Lab.Hardware && Lab.Hardware.on) {
      hwOffs.push(
        Lab.Hardware.on("freq", (hz) => {
          ide.simFreq = hz;
          evalLiveScan();
          if (ide.panel === "test") render();
        }),
        Lab.Hardware.on("estop", (v) => {
          if (tagByKey("nr12")) ide.simInputs.nr12 = v === 0;
          evalLiveScan();
          if (ide.panel === "test") render();
        }),
        Lab.Hardware.on("status", () => {
          if (ide.panel === "test") render();
        })
      );
    }

    ctx.onCleanup(() => {
      hwOffs.forEach((off) => off());
      if (plc3d && plc3d.dispose) plc3d.dispose();
    });

    render();

    if (ctx.registerTour) {
      ctx.registerTour("m2_plc3d_v5", [
        {
          target: "#hs-tags",
          speaker: "matheus",
          mood: "apresentando",
          text: "{nome}, comece pelo ponto 1: ligue cada botão e sensor a um borne do CLP."
        },
        {
          target: "#hs-prog",
          speaker: "matheus",
          mood: "apresentando",
          text: "No ponto 2 você monta a lógica Ladder. Use o 💡 Dica se travar."
        },
        {
          target: "#hs-test",
          speaker: "matheus",
          mood: "vibrando",
          text: "Depois do Download, o ponto 3 libera o teste ao vivo com os LEDs do CLP."
        }
      ]);
    }
  }

  Lab.TiaIDE = { mount };
})(window);
