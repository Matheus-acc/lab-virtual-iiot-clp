(function (global) {
  const Lab = (global.LabIIoT = global.LabIIoT || {});

  /**
   * IDE Profissional 3D-First em Estúdio Branco (Sem Project Tree):
   * - Esquerda: CLP 3D CPU 1215C grande em fundo branco (clicável para configurar Tags & IP)
   * - Direita: Editor Ladder OB1 intuitivo OU Bancada de Teste Ao Vivo (sem poluição)
   * - Modal: Configuração Manual de Tags (%I, %Q, %M) + IP PROFINET ao clicar no CLP
   */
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
      activeView: "ob1", // 'ob1' | 'live'
      tagsModalOpen: false,
      activeNetIdx: 0,
      branchInsertMode: false,
      plcIp: (savedProg && savedProg.ip) || "192.168.0.1",
      plcSubnet: (savedProg && savedProg.subnet) || "255.255.255.0",
      compiledOk: false,
      downloadedOk: false,
      plcRunning: false,
      downloadedSnapshot: savedProg
        ? JSON.stringify({ ip: savedProg.ip, tags: savedProg.tagMap || savedMap || {}, networks: savedProg.networks })
        : null,
      diagnostics: [
        { type: "info", msg: "Passo 1: Clique no CLP 3D à esquerda (ou em '1. Configurar Tags') para endereçar entradas e saídas (%I / %Q / %M)." }
      ],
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

    let plc3d = null;

    ctx.setDialogue({
      speaker: "matheus",
      mood: "apresentando",
      role: "Professor de Informática",
      text: spec.introSpeech,
      autoHideMs: 11500
    });

    function tagByKey(k) {
      return tags.find((t) => t.key === k);
    }

    function mappedTags() {
      return tags.filter((t) => !!t.addr);
    }

    function evalLiveScan() {
      if (Lab.PlcRuntime && Lab.PlcRuntime.scan) {
        Lab.PlcRuntime.scan(ide.networks, tags, ide.simInputs, ide.simOutputs, ide.simFreq);
      }
      updatePlc3DLeds();
    }

    function updatePlc3DLeds() {
      if (!plc3d) return;
      const inLeds = [0, 1, 2, 3, 4, 5].map((idx) => {
        const addr = `%I0.${idx}`;
        const t = tags.find((x) => x.addr === addr);
        return t ? !!ide.simInputs[t.key] : false;
      });
      const outLeds = [0, 1, 2, 3].map((idx) => {
        const addr = `%Q0.${idx}`;
        const t = tags.find((x) => x.addr === addr);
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
          diags.push({ type: "err", msg: `ERRO [Tags]: "${t.name}" ainda está sem endereço físico (${t.kind})! Clique no CLP 3D para definir.` });
        } else if (usedAddrs.has(t.addr)) {
          errors++;
          diags.push({ type: "err", msg: `ERRO [Tags]: Endereço ${t.addr} duplicado entre "${usedAddrs.get(t.addr)}" e "${t.name}".` });
        } else {
          usedAddrs.set(t.addr, t.name);
        }
      });

      spec.networks.forEach((rule, i) => {
        const net = ide.networks[i];
        const res = rule.validate(net, tags);
        if (!res.ok) {
          errors++;
          diags.push({ type: "err", msg: `ERRO [Network ${i + 1}]: ${res.msg}` });
        } else {
          diags.push({ type: "ok", msg: `OK [Network ${i + 1}]: ${res.msg}` });
        }
      });

      ide.diagnostics = diags;
      ide.compiledOk = errors === 0;

      if (ide.compiledOk) {
        diags.unshift({ type: "ok", msg: "Compilação concluída: 0 Erros, 0 Avisos. Clique em 'Download p/ CLP'!" });
        ctx.publish({ topic: `${spec.topicPrefix}/plc/compile`, tag: "OB1_BUILD", value: "0_ERR", level: "OK", message: "Compilação aprovada" });
        ctx.setDialogue({
          speaker: "matheus",
          mood: "vibrando",
          role: "Professor de Informática",
          text: "Compilação limpa — 0 Erros! Agora clique em 'Download p/ CLP' para acender o LED RUN verde e liberar os testes!"
        });
      } else {
        ide.downloadedOk = false;
        ide.plcRunning = false;
        const firstErr = diags.find((d) => d.type === "err");
        ctx.publish({ topic: `${spec.topicPrefix}/plc/compile`, tag: "OB1_BUILD", value: `${errors}_ERR`, level: "WARN", message: firstErr.msg });
        ctx.setDialogue({
          speaker: "matheus",
          mood: "decepcionado",
          role: "Professor de Informática",
          text: `O compilador encontrou ${errors} ajuste(s): ${firstErr.msg}`
        });
      }
      render();
    }

    function downloadToPlc() {
      if (!ide.compiledOk) {
        compileProject();
        if (!ide.compiledOk) return;
      }
      const mapObj = {};
      tags.forEach((t) => { mapObj[t.key] = t.addr; });
      if (Lab.State && Lab.State.setMappedTags) {
        Lab.State.setMappedTags(ctx.scenarioId, mapObj);
      }
      const programSnapshot = {
        ip: ide.plcIp,
        subnet: ide.plcSubnet,
        tagMap: mapObj,
        tags: tags.map((t) => ({ key: t.key, kind: t.kind, name: t.name, addr: t.addr })),
        networks: JSON.parse(JSON.stringify(ide.networks))
      };
      if (Lab.State && Lab.State.setPlcProgram) {
        Lab.State.setPlcProgram(ctx.scenarioId, programSnapshot);
      }
      ide.downloadedSnapshot = JSON.stringify({ ip: ide.plcIp, tags: mapObj, networks: programSnapshot.networks });
      ide.downloadedOk = true;
      ide.plcRunning = true;
      ide.activeView = "live";
      evalLiveScan();
      ide.diagnostics.unshift({
        type: "ok",
        msg: `DOWNLOAD CONCLUÍDO → CPU (${ide.plcIp}) em RUN! Teste suas entradas à direita ou avance para a Fábrica 3D!`
      });
      ctx.setDialogue({
        speaker: "matheus",
        mood: "vibrando",
        role: "Professor de Informática",
        text: "Programa gravado e CLP em RUN! Teste as botoeiras na bancada ao vivo ao lado ou clique em 'Ir p/ Fábrica 3D'!"
      });
      render();
    }

    function uploadFromPlc() {
      if (!ide.downloadedSnapshot) {
        ide.diagnostics.unshift({ type: "err", msg: "UPLOAD: O CLP está vazio — faça o Download primeiro!" });
        render();
        return;
      }
      const snap = JSON.parse(ide.downloadedSnapshot);
      tags.forEach((t) => { t.addr = (snap.tags && snap.tags[t.key]) || ""; });
      if (snap.ip) ide.plcIp = snap.ip;
      ide.networks = snap.networks;
      ide.diagnostics.unshift({ type: "info", msg: `UPLOAD CONCLUÍDO ← Programa recuperado da CPU (${ide.plcIp})!` });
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
      ide.activeView = "ob1";
      render();
    }

    function renderTagsModal() {
      if (!ide.tagsModalOpen) return "";
      const rows = tags
        .map((t) => {
          const pool = t.kind === "I" ? INPUT_ADDRS : t.kind === "Q" ? OUTPUT_ADDRS : MEM_ADDRS;
          const badgeCls = t.kind === "I" ? "bg-primary" : t.kind === "Q" ? "bg-success" : "bg-warning text-dark";
          return `
            <tr>
              <td><span class="badge ${badgeCls}">${t.kind === "I" ? "Entrada (DI)" : t.kind === "Q" ? "Saída (DO)" : "Memória (M)"}</span></td>
              <td class="fw-bold text-dark">${t.name}</td>
              <td class="small text-secondary">${t.hardwareNote}</td>
              <td style="width:168px">
                <select class="form-select form-select-sm bg-white text-dark border-secondary tag-addr-sel" data-tag-key="${t.key}">
                  <option value="">-- Definir ${t.kind} --</option>
                  ${pool.map((a) => `<option value="${a}" ${t.addr === a ? "selected" : ""}>${a}</option>`).join("")}
                </select>
              </td>
            </tr>`;
        })
        .join("");

      return `
        <div id="tia-tags-backdrop" class="tia-tags-backdrop">
          <div class="tia-tags-modal" role="dialog" aria-modal="true">
            <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 pb-2 mb-3 border-bottom">
              <div>
                <h5 class="mb-0 text-primary fw-bold">⚙ Configuração do CLP — Tags (%I / %Q / %M) &amp; IP</h5>
                <small class="text-secondary">Vincule cada botoeira, sensor e atuador ao borne desejado do S7-1200 CPU 1215C.</small>
              </div>
              <button type="button" id="btn-close-tags" class="btn btn-outline-secondary btn-sm">✕ Fechar</button>
            </div>

            <div class="row g-2 mb-3">
              <div class="col-sm-6">
                <label class="small fw-bold text-secondary">Endereço IP (PROFINET)</label>
                <input id="inp-plc-ip" class="form-control form-control-sm bg-white text-dark" value="${ide.plcIp}" />
              </div>
              <div class="col-sm-6">
                <label class="small fw-bold text-secondary">Máscara de Sub-rede</label>
                <input id="inp-plc-sub" class="form-control form-control-sm bg-white text-dark" value="${ide.plcSubnet}" />
              </div>
            </div>

            <div class="table-responsive mb-3">
              <table class="table table-light table-hover table-sm align-middle mb-0">
                <thead>
                  <tr class="small text-primary">
                    <th>Tipo</th>
                    <th>Nome da Tag</th>
                    <th>Dispositivo Físico na Planta</th>
                    <th>Endereço CLP</th>
                  </tr>
                </thead>
                <tbody>${rows}</tbody>
              </table>
            </div>

            <div class="d-flex justify-content-between align-items-center flex-wrap gap-2">
              <button type="button" id="btn-add-mem" class="btn btn-outline-warning btn-sm text-dark fw-bold">+ Nova Memória %M</button>
              <button type="button" id="btn-apply-tags" class="btn btn-primary btn-sm fw-bold">✓ Aplicar e Ir p/ Ladder OB1 →</button>
            </div>
          </div>
        </div>
      `;
    }

    function renderOb1View() {
      const net = ide.networks[ide.activeNetIdx];
      const avail = mappedTags();

      const tabs = ide.networks
        .map((n, i) => {
          const rule = spec.networks[i];
          const ok = avail.length >= tags.length && rule.validate(n, tags).ok;
          return `<button type="button" class="tia-net-tab ${i === ide.activeNetIdx ? "active" : ""} ${ok ? "ok" : ""}" data-net-idx="${i}">
            Network ${i + 1}${ok ? " ✓" : ""}
          </button>`;
        })
        .join("");

      const makeTagSelect = (currentKey, attrs) => `
        <select class="tia-block-sel" ${attrs}>
          <option value="">-- Tag --</option>
          ${avail.map((t) => `<option value="${t.key}" ${t.key === currentKey ? "selected" : ""}>${t.addr} (${t.name})</option>`).join("")}
        </select>`;

      const branchHtml =
        net.branch.length > 0 || ide.branchInsertMode
          ? `<div class="tia-branch">
               <span class="tia-branch-title">Ramo Paralelo (Selo / OR)</span>
               ${
                 net.branch.length === 0
                   ? `<span class="small text-primary">Clique em "+ Contato NA" para inserir no ramo paralelo</span>`
                   : net.branch
                       .map(
                         (b, bi) => `
                     <div class="tia-block">
                       <button type="button" class="tia-block-del" data-del-branch="${bi}" title="Remover">×</button>
                       <span class="tia-block-sym">${b.op === "NF" ? "─┤/├─ NF" : "─┤ ├─ NA"}</span>
                       ${makeTagSelect(b.tagKey, `data-bind-branch="${bi}"`)}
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
                  <span class="small fw-bold">&lt;</span>
                  <select class="tia-block-sel" data-cmp-min="${si}">
                    <option value="30" ${blk.minHz === "30" ? "selected" : ""}>30 Hz</option>
                    <option value="40" ${blk.minHz === "40" ? "selected" : ""}>40 Hz</option>
                    <option value="45" ${blk.minHz === "45" ? "selected" : ""}>45 Hz</option>
                  </select>
                  <select class="tia-block-sel" data-cmp-op="${si}">
                    <option value="AND" ${blk.op === "AND" ? "selected" : ""}>E</option>
                    <option value="OR" ${blk.op === "OR" ? "selected" : ""}>OU</option>
                  </select>
                  <span class="small fw-bold">&gt;</span>
                  <select class="tia-block-sel" data-cmp-max="${si}">
                    <option value="45" ${blk.maxHz === "45" ? "selected" : ""}>45 Hz</option>
                    <option value="50" ${blk.maxHz === "50" ? "selected" : ""}>50 Hz</option>
                    <option value="60" ${blk.maxHz === "60" ? "selected" : ""}>60 Hz</option>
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
             <span class="tia-block-sym">──( )── BOBINA</span>
             ${makeTagSelect(net.coil.tagKey, `data-bind-coil="1"`)}
           </div>`
        : `<span class="small text-secondary ms-auto">Finalize adicionando <strong>+ Bobina ─( )─</strong></span>`;

      const isNetValid = avail.length >= tags.length && spec.networks[ide.activeNetIdx].validate(net, tags).ok;

      return `
        <div class="tia-ladder-sheet">
          <div class="tia-net-header">
            <strong>Network ${ide.activeNetIdx + 1}: ${net.title}</strong>
            <div class="tia-net-tabs">${tabs}</div>
          </div>

          <div class="tia-hint-box">💡 <strong>Guia da Network:</strong> ${net.hint}</div>

          ${
            avail.length < tags.length
              ? `<div class="alert alert-warning py-2 small mb-2 d-flex justify-content-between align-items-center flex-wrap gap-2">
                   <span>⚠ Defina primeiro os endereços das tags no CLP (${avail.length}/${tags.length} configuradas).</span>
                   <button type="button" id="btn-inline-open-tags" class="btn btn-warning btn-sm fw-bold">⚙ Abrir Tags do CLP</button>
                 </div>`
              : ""
          }

          <div class="tia-palette">
            <button type="button" class="tia-instr-btn" data-add="contact:NA">+ ─| |─ Contato NA</button>
            <button type="button" class="tia-instr-btn" data-add="contact:NF">+ ─|/|─ Contato NF</button>
            ${
              net.supportsBranch
                ? `<button type="button" class="tia-instr-btn ${ide.branchInsertMode ? "active-mode" : ""}" data-toggle-branch="1">
                     ${ide.branchInsertMode ? "✓ Inserindo no Selo (clique p/ sair)" : "┬ Ramo Paralelo (Selo)"}
                   </button>`
                : ""
            }
            ${net.supportsCmp ? `<button type="button" class="tia-instr-btn" data-add="cmp:0">+ [CMP] Faixa Hz</button>` : ""}
            <button type="button" class="tia-instr-btn" data-add="coil:0">+ ─( )─ Bobina</button>
            <button type="button" id="btn-clear-net" class="btn btn-outline-danger btn-sm ms-auto">🗑 Limpar Network</button>
          </div>

          <div class="tia-rung-canvas ${isNetValid ? "energized" : ""}">
            ${branchHtml}
            ${seriesHtml}
            ${
              net.branch.length === 0 && net.series.length === 0 && !net.coil
                ? `<span class="small text-secondary">Network em branco — clique nos botões acima para montar sua lógica passo a passo.</span>`
                : ""
            }
            ${coilHtml}
          </div>
        </div>
      `;
    }

    function renderLiveView() {
      evalLiveScan();
      const hwOnline = Lab.Hardware && Lab.Hardware.status === "online";

      const inputBtns = tags
        .filter((t) => t.kind === "I")
        .map((t) => {
          const on = !!ide.simInputs[t.key];
          return `
            <button type="button" class="btn btn-sm ${on ? "btn-success" : "btn-outline-secondary"} fio-toggle-in" data-in-key="${t.key}">
              ${t.addr || "??"} • ${t.name}: <strong>${on ? "1" : "0"}</strong>
            </button>`;
        })
        .join("");

      const outLeds = tags
        .filter((t) => t.kind === "Q" || t.kind === "M")
        .map((t) => {
          const on = !!ide.simOutputs[t.key];
          return `
            <div class="px-3 py-2 rounded border ${on ? "border-success bg-success bg-opacity-10 text-success" : "border-secondary bg-white text-secondary"} small fw-bold">
              ${t.addr || "??"} • ${t.name}: ${on ? "ON (1)" : "OFF (0)"}
            </div>`;
        })
        .join("");

      return `
        <div class="fio-bench-light">
          <div class="d-flex justify-content-between align-items-center flex-wrap gap-2">
            <div>
              <h5 class="mb-0 text-primary fw-bold">⚡ Teste Ao Vivo do CLP (Observe os LEDs no CLP 3D!)</h5>
              <small class="text-secondary">Acione suas entradas mapeadas e valide o Ladder antes de ligar a máquina 3D.</small>
            </div>
            <div class="d-flex align-items-center gap-2 flex-wrap">
              <button type="button" class="btn btn-sm ${hwOnline ? "btn-success" : "btn-outline-primary"}" data-open-hw>
                🔌 ${hwOnline ? "Wokwi Online" : "Conectar Wokwi"}
              </button>
              <span class="badge ${ide.downloadedOk ? "bg-success" : "bg-warning text-dark"}">
                ${ide.downloadedOk ? "CPU EM RUN ✓" : "SIMULAÇÃO OFFLINE"}
              </span>
            </div>
          </div>

          <div class="fio-card-box">
            <div class="small fw-bold text-primary mb-2">1. Acionar Entradas (%I) &amp; Frequência (Hz):</div>
            <div class="d-flex flex-wrap gap-2 mb-3">${inputBtns}</div>
            <label class="small fw-bold text-dark">Frequência Simulada: ${ide.simFreq} Hz (Zona segura: 40–50 Hz)</label>
            <input id="fio-freq" type="range" class="form-range" min="25" max="60" value="${ide.simFreq}" />
          </div>

          <div class="fio-card-box">
            <div class="small fw-bold text-success mb-2">2. Saídas / Memórias Resultantes (%Q / %M):</div>
            <div class="d-flex flex-wrap gap-2">${outLeds}</div>
          </div>
        </div>
      `;
    }

    // Estrutura persistente montada UMA ÚNICA VEZ (evita destruir/recriar WebGL a cada clique)
    slot.innerHTML = `
      <div class="tia-shell">
        <div id="tia-topbar-host"></div>
        <div class="tia-two-col">
          <aside class="tia-plc-hero" id="tia-plc-hero">
            <div id="tia-plc3d-host"></div>
            <div id="tia-plc-meta-host"></div>
          </aside>
          <section class="tia-work-area" id="tia-work-area"></section>
        </div>
      </div>
      <div id="tia-modal-host"></div>
    `;

    const topbarHost = document.getElementById("tia-topbar-host");
    const plcMetaHost = document.getElementById("tia-plc-meta-host");
    const workAreaHost = document.getElementById("tia-work-area");
    const modalHost = document.getElementById("tia-modal-host");

    if (Lab.Models3D && Lab.Models3D.mountPlc3D) {
      const host3d = document.getElementById("tia-plc3d-host");
      if (host3d) {
        plc3d = Lab.Models3D.mountPlc3D(host3d, {
          height: 360,
          onClickPlc: () => {
            ide.tagsModalOpen = true;
            render();
          }
        });
      }
    }

    function render() {
      const mappedCnt = mappedTags().length;
      const diagsHtml = ide.diagnostics
        .slice(0, 5)
        .map((d) => `<div class="tia-diag-item ${d.type}">• ${d.msg}</div>`)
        .join("");

      const miniTags = tags
        .map((t) => `<span class="tia-tag-mini ${t.addr ? "mapped" : ""}">${t.addr || "??"} ${t.name}</span>`)
        .join("");

      topbarHost.innerHTML = `
        <div class="tia-topbar">
          <div class="tia-step-nav">
            <strong class="me-2 text-dark">${spec.plcCode}</strong>
            <button type="button" id="tia-btn-open-tags" class="tia-step-pill ${mappedCnt < tags.length ? "btn-pulse-guide" : ""}">
              1. Tags (%I/%Q) <span class="badge ${mappedCnt === tags.length ? "bg-success" : "bg-warning text-dark"}">${mappedCnt}/${tags.length}</span>
            </button>
            <button type="button" class="tia-step-pill ${ide.activeView === "ob1" ? "active" : ""}" data-view="ob1">2. Programar OB1</button>
            <button type="button" class="tia-step-pill ${ide.activeView === "live" ? "active" : ""}" data-view="live">3. Testar CLP Ao Vivo</button>
          </div>

          <div class="tia-actions">
            <button type="button" id="tia-btn-compile" class="tia-btn compile">⚙ Compilar</button>
            <button type="button" id="tia-btn-download" class="tia-btn download ${ide.compiledOk && !ide.downloadedOk ? "btn-pulse-guide" : ""}">⬇ Download p/ CLP</button>
            <button type="button" id="tia-btn-upload" class="tia-btn upload">⬆ Upload</button>
            <button type="button" id="tia-btn-finish" class="btn btn-success btn-sm fw-bold ${ide.downloadedOk ? "btn-pulse-guide" : ""}" ${
              ide.downloadedOk ? "" : "disabled"
            }>🚀 Ir p/ Fábrica 3D →</button>
          </div>
        </div>
      `;

      plcMetaHost.innerHTML = `
        <div class="tia-plc-meta-card">
          <div class="tia-plc-status-row">
            <span><strong>CPU 1215C</strong> • IP <code>${ide.plcIp}</code></span>
            <span class="badge ${ide.plcRunning ? "bg-success" : "bg-warning text-dark"}">${ide.plcRunning ? "RUN ✓" : "STOP"}</span>
          </div>
          <button type="button" id="tia-plc-cfg-btn" class="btn btn-outline-primary btn-sm fw-bold w-100">
            ⚙ Configurar Tags (%I/%Q/%M) &amp; IP no CLP
          </button>
          <div class="tia-tag-preview">${miniTags}</div>
        </div>
      `;

      workAreaHost.innerHTML = `
        ${ide.activeView === "live" ? renderLiveView() : renderOb1View()}
        <div class="tia-diagnostics">
          <strong class="text-primary">Diagnóstico do Compilador</strong>
          <div class="tia-diag-list">${diagsHtml}</div>
        </div>
      `;

      modalHost.innerHTML = renderTagsModal();

      updatePlc3DLeds();
      bindEvents();
    }

    function bindEvents() {
      slot.querySelectorAll("[data-view]").forEach((b) => {
        b.onclick = () => {
          ide.activeView = b.dataset.view;
          render();
        };
      });

      const openTagsFn = () => {
        ide.tagsModalOpen = true;
        render();
      };
      const btnOpenTop = document.getElementById("tia-btn-open-tags");
      const btnOpenPlc = document.getElementById("tia-plc-cfg-btn");
      const btnOpenInline = document.getElementById("btn-inline-open-tags");
      if (btnOpenTop) btnOpenTop.onclick = openTagsFn;
      if (btnOpenPlc) btnOpenPlc.onclick = openTagsFn;
      if (btnOpenInline) btnOpenInline.onclick = openTagsFn;

      document.getElementById("tia-btn-compile").onclick = compileProject;
      document.getElementById("tia-btn-download").onclick = downloadToPlc;
      document.getElementById("tia-btn-upload").onclick = uploadFromPlc;
      document.getElementById("tia-btn-finish").onclick = () => {
        if (ide.downloadedOk) ctx.complete(90, spec.completeModalHtml);
      };

      // Modal Tags events
      const closeModalBtn = document.getElementById("btn-close-tags");
      const applyTagsBtn = document.getElementById("btn-apply-tags");
      const backdrop = document.getElementById("tia-tags-backdrop");
      if (closeModalBtn) closeModalBtn.onclick = () => { ide.tagsModalOpen = false; render(); };
      if (applyTagsBtn) applyTagsBtn.onclick = () => { ide.tagsModalOpen = false; ide.activeView = "ob1"; render(); };
      if (backdrop) {
        backdrop.onclick = (e) => {
          if (e.target === backdrop) { ide.tagsModalOpen = false; render(); }
        };
      }

      slot.querySelectorAll(".tag-addr-sel").forEach((sel) => {
        sel.onchange = (e) => {
          const t = tagByKey(e.target.dataset.tagKey);
          if (t) t.addr = e.target.value;
          ide.compiledOk = false;
          render();
        };
      });

      const btnAddMem = document.getElementById("btn-add-mem");
      if (btnAddMem) {
        btnAddMem.onclick = () => {
          const memCount = tags.filter((t) => t.kind === "M").length + 1;
          tags.push({
            key: `mem_user_${memCount}`,
            kind: "M",
            name: `Aux_Memoria_${memCount}`,
            hardwareNote: "Memória interna auxiliar criada pelo aluno",
            addr: ""
          });
          render();
        };
      }

      const ipEl = document.getElementById("inp-plc-ip");
      if (ipEl) ipEl.onchange = (e) => { ide.plcIp = e.target.value; };
      const subEl = document.getElementById("inp-plc-sub");
      if (subEl) subEl.onchange = (e) => { ide.plcSubnet = e.target.value; };

      // OB1 Ladder events
      slot.querySelectorAll("[data-add]").forEach((b) => {
        b.onclick = () => {
          const [kind, op] = b.dataset.add.split(":");
          addBlockToNet(kind, op);
        };
      });
      slot.querySelectorAll("[data-toggle-branch]").forEach((b) => {
        b.onclick = () => {
          ide.branchInsertMode = !ide.branchInsertMode;
          ide.activeView = "ob1";
          render();
        };
      });
      slot.querySelectorAll("[data-net-idx]").forEach((b) => {
        b.onclick = () => {
          ide.activeNetIdx = Number(b.dataset.netIdx);
          ide.branchInsertMode = false;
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
      slot.querySelectorAll("[data-bind-branch]").forEach((sel) => {
        sel.onchange = (e) => { net.branch[Number(e.target.dataset.bindBranch)].tagKey = e.target.value; ide.compiledOk = false; render(); };
      });
      slot.querySelectorAll("[data-del-branch]").forEach((b) => {
        b.onclick = () => { net.branch.splice(Number(b.dataset.delBranch), 1); ide.compiledOk = false; render(); };
      });
      slot.querySelectorAll("[data-bind-series]").forEach((sel) => {
        sel.onchange = (e) => { net.series[Number(e.target.dataset.bindSeries)].tagKey = e.target.value; ide.compiledOk = false; render(); };
      });
      slot.querySelectorAll("[data-del-series]").forEach((b) => {
        b.onclick = () => { net.series.splice(Number(b.dataset.delSeries), 1); ide.compiledOk = false; render(); };
      });
      slot.querySelectorAll("[data-cmp-min]").forEach((s) => {
        s.onchange = (e) => { net.series[Number(e.target.dataset.cmpMin)].minHz = e.target.value; ide.compiledOk = false; render(); };
      });
      slot.querySelectorAll("[data-cmp-op]").forEach((s) => {
        s.onchange = (e) => { net.series[Number(e.target.dataset.cmpOp)].op = e.target.value; ide.compiledOk = false; render(); };
      });
      slot.querySelectorAll("[data-cmp-max]").forEach((s) => {
        s.onchange = (e) => { net.series[Number(e.target.dataset.cmpMax)].maxHz = e.target.value; ide.compiledOk = false; render(); };
      });
      slot.querySelectorAll("[data-bind-coil]").forEach((sel) => {
        sel.onchange = (e) => { net.coil.tagKey = e.target.value; ide.compiledOk = false; render(); };
      });
      slot.querySelectorAll("[data-del-coil]").forEach((b) => {
        b.onclick = () => { net.coil = null; ide.compiledOk = false; render(); };
      });

      // Live Bench events
      slot.querySelectorAll(".fio-toggle-in").forEach((b) => {
        b.onclick = () => {
          const k = b.dataset.inKey;
          ide.simInputs[k] = !ide.simInputs[k];
          evalLiveScan();
          render();
        };
      });
      const fioFreq = document.getElementById("fio-freq");
      if (fioFreq) {
        fioFreq.oninput = (e) => {
          ide.simFreq = Number(e.target.value);
          evalLiveScan();
          render();
        };
      }
    }

    const hwOffs = [];
    if (Lab.Hardware && Lab.Hardware.on) {
      hwOffs.push(
        Lab.Hardware.on("freq", (hz) => {
          ide.simFreq = hz;
          evalLiveScan();
          if (ide.activeView === "live") render();
        }),
        Lab.Hardware.on("estop", (v) => {
          if (tagByKey("nr12")) ide.simInputs.nr12 = v === 0;
          evalLiveScan();
          if (ide.activeView === "live") render();
        }),
        Lab.Hardware.on("status", () => {
          if (ide.activeView === "live") render();
        })
      );
    }

    ctx.onCleanup(() => {
      hwOffs.forEach((off) => off());
      if (plc3d && plc3d.dispose) plc3d.dispose();
    });

    render();

    if (ctx.registerTour) {
      ctx.registerTour("m2_tia_ide_v4", [
        {
          target: "#tia-plc-hero",
          speaker: "matheus",
          mood: "apresentando",
          text: "{nome}, clique no CLP 3D para definir os endereços das entradas (%I) e saídas (%Q)."
        },
        {
          target: "#tia-work-area",
          speaker: "matheus",
          mood: "apresentando",
          text: "Depois, monte a lógica clicando nos contatos NA, NF, Selo e Bobina aqui."
        },
        {
          target: "#tia-btn-download",
          speaker: "matheus",
          mood: "vibrando",
          text: "Compile e clique em Download para colocar o CLP em RUN e liberar a Fábrica 3D!"
        }
      ]);
    }
  }

  Lab.TiaIDE = { mount };
})(window);
