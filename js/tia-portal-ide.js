(function (global) {
  const Lab = (global.LabIIoT = global.LabIIoT || {});

  /**
   * IDE Profissional de CLP estilo TIA Portal (com Bootstrap 5 + CLP 3D + Factory I/O):
   * - Esquerda: Project Tree (Devices & networks com IP, PLC tags manuais, Main [OB1], Factory I/O Live)
   * - Topo: Barra de instruções favoritas fixadas + Compilar + Download + Upload
   * - Centro: Canvas em branco para construir as Networks com sugestões + Mapeamento manual de I/Q/M
   * - Direita: Drawer com CLP 3D ao vivo, Catálogo de Instruções e Watch Table
   * - Rodapé: Info / Diagnostics
   */
  function mount(slot, ctx, spec) {
    // Endereços disponíveis para o aluno vincular manualmente
    const INPUT_ADDRS = ["%I0.0", "%I0.1", "%I0.2", "%I0.3", "%I0.4", "%I0.5"];
    const OUTPUT_ADDRS = ["%Q0.0", "%Q0.1", "%Q0.2", "%Q0.3"];
    const MEM_ADDRS = ["%M0.0", "%M0.1", "%M0.2", "%M0.3"];

    const savedMap = Lab.State && Lab.State.getMappedTags ? Lab.State.getMappedTags(ctx.scenarioId) : null;
    const savedProg = Lab.State && Lab.State.getPlcProgram ? Lab.State.getPlcProgram(ctx.scenarioId) : null;

    // Tabela de Tags do aluno (começa SEM endereço definido para forçar o mapeamento manual!)
    const tags = spec.tags.map((t) => ({
      ...t,
      addr: (savedMap && savedMap[t.key]) || "" // "" = Não mapeado
    }));

    // Estado da IDE
    const ide = {
      activeView: "tags", // 'tags' | 'ob1' | 'devices' | 'factoryio'
      rightTab: "plc3d",  // 'plc3d' | 'instr' | 'watch'
      activeNetIdx: 0,
      branchInsertMode: false,
      plcIp: (savedProg && savedProg.ip) || "192.168.0.1",
      plcSubnet: (savedProg && savedProg.subnet) || "255.255.255.0",
      compiledOk: false,
      downloadedOk: false,
      plcRunning: false,
      downloadedSnapshot: savedProg
        ? JSON.stringify({ ip: savedProg.ip, tags: savedProg.tagMap || savedMap || {}, networks: savedProg.networks })
        : null, // usado pelo Upload
      diagnostics: [
        { type: "info", msg: "Projeto aberto. Passo 1: Vincule os endereços (%I, %Q, %M) em 'PLC tags' antes de programar o Main [OB1]." }
      ],
      // Redes em branco para construção do aluno
      networks: spec.networks.map((n) => ({
        id: n.id,
        title: n.title,
        hint: n.hint,
        supportsBranch: !!n.supportsBranch,
        supportsCmp: !!n.supportsCmp,
        branch: [], // [{ op: 'NA'|'NF', tagKey }]
        series: [], // [{ kind:'contact', op:'NA'|'NF', tagKey } | { kind:'cmp', minHz:'30', op:'AND', maxHz:'60' }]
        coil: null  // { tagKey }
      })),
      // Estados simulados ao vivo para Watch Table & Factory I/O
      simInputs: {}, // tagKey -> boolean
      simOutputs: {},
      simFreq: 45
    };

    // Inicializa I0.0 (Segurança NR-12 vinda da Missão 1) como 1 na simulação Factory I/O
    tags.forEach((t) => {
      if (t.defaultSimOn) ide.simInputs[t.key] = true;
    });

    let plc3d = null;

    ctx.setDialogue({
      speaker: "matheus",
      mood: "apresentando",
      role: "Professor de Informática",
      text: spec.introSpeech,
      autoHideMs: 9500
    });

    function tagByKey(k) {
      return tags.find((t) => t.key === k);
    }

    function mappedTags() {
      return tags.filter((t) => !!t.addr);
    }

    function tagLabel(k) {
      const t = tagByKey(k);
      if (!t) return "-- Selecione --";
      return `${t.addr || "??"} "${t.name}"`;
    }

    /* ---------------- Avaliador / Scanner Ladder Ao Vivo (Factory I/O) ---------------- */
    function evalLiveScan() {
      if (Lab.PlcRuntime && Lab.PlcRuntime.scan) {
        Lab.PlcRuntime.scan(ide.networks, tags, ide.simInputs, ide.simOutputs, ide.simFreq);
      } else {
        const valOf = (k) => {
          const t = tagByKey(k);
          if (!t) return false;
          if (t.kind === "Q" || t.kind === "M") return !!ide.simOutputs[k];
          return !!ide.simInputs[k];
        };
        ide.networks.forEach((net) => {
          let power = true;
          if (net.branch.length > 0) {
            power = net.branch.some((b) => {
              const v = valOf(b.tagKey);
              return b.op === "NF" ? !v : v;
            });
          } else if (net.series.length === 0) {
            power = false;
          }
          net.series.forEach((blk) => {
            if (blk.kind === "cmp") {
              const c1 = ide.simFreq < Number(blk.minHz);
              const c2 = ide.simFreq > Number(blk.maxHz);
              const ok = blk.op === "OR" ? c1 || c2 : c1 && c2;
              power = power && ok;
            } else {
              const v = valOf(blk.tagKey);
              power = power && (blk.op === "NF" ? !v : v);
            }
          });
          if (net.coil && net.coil.tagKey) ide.simOutputs[net.coil.tagKey] = power;
        });
      }

      updatePlc3DLeds();
    }

    function updatePlc3DLeds() {
      if (!plc3d) return;
      const inLeds = [0, 1, 2, 3, 4].map((idx) => {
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

    /* ---------------- Compilador Profissional (Tags + Networks) ---------------- */
    function compileProject() {
      const diags = [];
      let errors = 0;

      // 1. Validar mapeamento manual de endereços e duplicatas
      const usedAddrs = new Map();
      tags.forEach((t) => {
        if (!t.addr) {
          errors++;
          diags.push({ type: "err", msg: `ERRO [PLC Tags]: Dispositivo "${t.name}" está sem endereço físico (${t.kind}) atribuído!` });
        } else if (usedAddrs.has(t.addr)) {
          errors++;
          diags.push({ type: "err", msg: `ERRO [PLC Tags]: Conflito de endereço ${t.addr} duplicado entre "${usedAddrs.get(t.addr)}" e "${t.name}"!` });
        } else {
          usedAddrs.set(t.addr, t.name);
        }
      });

      // 2. Validar cada Network usando a regra pedagógica do cenário (Selo, Intertravamento, etc.)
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
        diags.unshift({ type: "ok", msg: "Compilação concluída: 0 Erros, 0 Avisos. Pronto para Download no CLP!" });
        ctx.publish({ topic: `${spec.topicPrefix}/plc/compile`, tag: "OB1_BUILD", value: "0_ERR", level: "OK", message: "Compilação TIA Portal aprovada" });
        ctx.setDialogue({
          speaker: "matheus",
          mood: "vibrando",
          role: "Professor de Informática",
          text: "Compilação limpa — 0 Erros! Agora clique em 'Download p/ CLP' na barra superior para carregar o programa na CPU e liberar a fábrica!",
          autoHideMs: 8500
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
          text: `Ops, o compilador acusou ${errors} erro(s)! ${firstErr.msg}`,
          autoHideMs: 11000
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
      evalLiveScan();
      ide.diagnostics.unshift({
        type: "ok",
        msg: `DOWNLOAD CONCLUÍDO → CPU (${ide.plcIp}) entrou em modo RUN! Teste no 'Factory I/O Live' ou avance para a fábrica.`
      });
      ctx.setDialogue({
        speaker: "matheus",
        mood: "vibrando",
        role: "Professor de Informática",
        text: "Download concluído e LED RUN aceso no CLP 3D! Teste suas botoeiras na aba 'Factory I/O Live' ou clique em 'Ir p/ Fábrica'!",
        autoHideMs: 9000
      });
      render();
    }

    function uploadFromPlc() {
      if (!ide.downloadedSnapshot) {
        ide.diagnostics.unshift({ type: "err", msg: "UPLOAD: O CLP ainda está vazio. Faça um Download primeiro!" });
        render();
        return;
      }
      const snap = JSON.parse(ide.downloadedSnapshot);
      tags.forEach((t) => { t.addr = (snap.tags && snap.tags[t.key]) || ""; });
      if (snap.ip) ide.plcIp = snap.ip;
      ide.networks = snap.networks;
      ide.diagnostics.unshift({ type: "info", msg: `UPLOAD CONCLUÍDO ← Programa recuperado da memória da CPU (${ide.plcIp})!` });
      render();
    }

    /* ---------------- Edição de Blocos na Network ---------------- */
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

    /* ---------------- Renderizadores das Abas Centrais ---------------- */
    function renderTagsView() {
      const rows = tags
        .map((t) => {
          const pool = t.kind === "I" ? INPUT_ADDRS : t.kind === "Q" ? OUTPUT_ADDRS : MEM_ADDRS;
          const badgeCls = t.kind === "I" ? "bg-primary" : t.kind === "Q" ? "bg-success" : "bg-warning text-dark";
          return `
            <tr>
              <td><span class="badge ${badgeCls}">${t.kind === "I" ? "Entrada (DI)" : t.kind === "Q" ? "Saída (DO)" : "Memória (M)"}</span></td>
              <td class="fw-bold text-light">${t.name}</td>
              <td class="small text-secondary">${t.hardwareNote}</td>
              <td style="width:170px">
                <select class="form-select form-select-sm bg-dark text-light border-secondary tag-addr-sel" data-tag-key="${t.key}">
                  <option value="">-- Definir ${t.kind} --</option>
                  ${pool.map((a) => `<option value="${a}" ${t.addr === a ? "selected" : ""}>${a}</option>`).join("")}
                </select>
              </td>
            </tr>`;
        })
        .join("");

      return `
        <div class="p-3 rounded-3 border border-secondary bg-dark bg-opacity-50">
          <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
            <div>
              <h5 class="mb-1 text-info">📋 PLC Tags — Vinculação Manual de Botoeiras, Sensores e Saídas</h5>
              <p class="small text-secondary mb-0">
                Defina manualmente o endereço físico (<code>%I</code>, <code>%Q</code>, <code>%M</code>) de cada dispositivo antes de programar o <strong>Main [OB1]</strong>.
              </p>
            </div>
            <div class="d-flex gap-2">
              <button type="button" id="btn-add-mem" class="btn btn-outline-warning btn-sm">+ Nova Memória %M</button>
              <button type="button" id="btn-go-ob1" class="btn btn-primary btn-sm btn-pulse-guide">Ir p/ Main [OB1] ›</button>
            </div>
          </div>
          <div class="table-responsive">
            <table class="table table-dark table-hover table-sm align-middle mb-0">
              <thead>
                <tr class="text-info small">
                  <th>Tipo</th>
                  <th>Nome da Tag</th>
                  <th>Dispositivo Físico na Planta</th>
                  <th>Endereço CLP</th>
                </tr>
              </thead>
              <tbody>${rows}</tbody>
            </table>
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
               <span class="tia-branch-title">Ramo Paralelo (OR / Selo)</span>
               ${
                 net.branch.length === 0
                   ? `<span class="small text-primary">Clique em ─| |─ ou ─|/|─ acima para inserir aqui</span>`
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
        : `<span class="small text-secondary ms-auto">Adicione uma Bobina ─( )─ ao final</span>`;

      const isNetValid = avail.length >= tags.length && spec.networks[ide.activeNetIdx].validate(net, tags).ok;

      return `
        <div class="tia-ladder-sheet">
          <div class="tia-net-header">
            <div>
              <strong>Network ${ide.activeNetIdx + 1}: ${net.title}</strong>
              <div class="small text-secondary">${net.hint}</div>
            </div>
            <div class="tia-net-tabs">${tabs}</div>
          </div>

          ${
            avail.length < tags.length
              ? `<div class="alert alert-warning py-2 small mb-3">
                   ⚠ Ainda faltam tags sem endereço! Volte em <strong>📋 PLC tags</strong> na árvore à esquerda para definir todos os endereços <code>%I</code> e <code>%Q</code>.
                 </div>`
              : ""
          }

          <div class="tia-rung-canvas ${isNetValid ? "energized" : ""}">
            ${branchHtml}
            ${seriesHtml}
            ${
              net.branch.length === 0 && net.series.length === 0 && !net.coil
                ? `<span class="small text-secondary">Área em branco — clique nas instruções da barra superior (<code>─| |─</code>, <code>┬ Selo</code>, <code>─( )─</code>) para montar esta Network.</span>`
                : ""
            }
            ${coilHtml}
          </div>

          <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mt-3">
            <span class="small text-secondary">
              Modo de inserção: <strong>${ide.branchInsertMode ? "Dentro do Ramo Paralelo (Selo)" : "Série Principal"}</strong>
            </span>
            <button type="button" id="btn-ob1-compile" class="btn btn-primary btn-sm">⚙ Compilar Agora</button>
          </div>
        </div>
      `;
    }

    function renderDevicesView() {
      return `
        <div class="p-3 rounded-3 border border-secondary bg-dark bg-opacity-50">
          <h5 class="text-info mb-2">🖥 Devices &amp; Networks — Configuração PROFINET / IP</h5>
          <p class="small text-secondary mb-3">Configure o endereço IP do CLP na rede industrial da planta antes de fazer o Download.</p>
          <div class="row g-3 align-items-center">
            <div class="col-md-6">
              <div class="p-3 rounded border border-info bg-black bg-opacity-50">
                <div class="fw-bold text-light mb-2">⚙ PLC_1 [CPU 1215C DC/DC/DC]</div>
                <label class="small text-secondary">Endereço IP (PROFINET)</label>
                <input id="inp-plc-ip" class="form-control form-control-sm bg-dark text-light border-secondary mb-2" value="${ide.plcIp}" />
                <label class="small text-secondary">Máscara de Sub-rede</label>
                <input id="inp-plc-sub" class="form-control form-control-sm bg-dark text-light border-secondary" value="${ide.plcSubnet}" />
              </div>
            </div>
            <div class="col-md-6">
              <div class="p-3 rounded border border-secondary bg-black bg-opacity-50 small">
                <div class="fw-bold text-info mb-2">Dispositivos Conectados na Rede</div>
                <div>🟢 <strong>PLC_1</strong> (${ide.plcIp}) — Master</div>
                <div class="mt-1">🟢 <strong>Remote_IO_Rack</strong> (192.168.0.10) — Botoeiras &amp; Sensores</div>
                <div class="mt-1">🟢 <strong>IHM_Web_KTP700</strong> (192.168.0.20) — Supervisório</div>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    function renderFactoryIoView() {
      evalLiveScan();
      const inputBtns = tags
        .filter((t) => t.kind === "I")
        .map((t) => {
          const on = !!ide.simInputs[t.key];
          return `
            <button type="button" class="btn btn-sm ${on ? "btn-success" : "btn-outline-secondary"} fio-toggle-in" data-in-key="${t.key}">
              ${t.addr || "??"} • ${t.name}: <strong>${on ? "1 (ON)" : "0 (OFF)"}</strong>
            </button>`;
        })
        .join("");

      const outLeds = tags
        .filter((t) => t.kind === "Q" || t.kind === "M")
        .map((t) => {
          const on = !!ide.simOutputs[t.key];
          return `
            <div class="p-2 rounded border ${on ? "border-success bg-success bg-opacity-25" : "border-secondary bg-dark"} small">
              <div class="fw-bold">${t.addr || "??"} • ${t.name}</div>
              <div>Estado: <strong>${on ? "ENERGIZADA (1)" : "DESLIGADA (0)"}</strong></div>
            </div>`;
        })
        .join("");

      const hwOnline = Lab.Hardware && Lab.Hardware.status === "online";

      return `
        <div class="fio-bench">
          <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
            <div>
              <h5 class="text-info mb-1">🏭 Factory I/O Live — Teste com suas Tags Mapeadas</h5>
              <p class="small text-secondary mb-0">Acione as entradas físicas <code>%I</code> que você vinculou e veja o seu Ladder e o CLP 3D responderem ao vivo!</p>
            </div>
            <div class="d-flex align-items-center gap-2 flex-wrap">
              <button type="button" class="btn btn-sm ${hwOnline ? "btn-outline-success" : "btn-outline-info"}" data-open-hw>
                🔌 ${hwOnline ? "Wokwi Online" : "Conectar Wokwi"}
              </button>
              <span class="badge ${ide.downloadedOk ? "bg-success" : "bg-warning text-dark"}">
                ${ide.downloadedOk ? "CLP EM RUN ✓" : "SIMULAÇÃO OFFLINE"}
              </span>
            </div>
          </div>
          <div class="mb-3">
            <div class="small text-info fw-bold mb-2">Entradas da Bancada (Clique para alternar 0 / 1):</div>
            <div class="d-flex flex-wrap gap-2">${inputBtns}</div>
          </div>
          <div class="mb-3">
            <label class="small text-info fw-bold">Frequência Simulada: ${ide.simFreq} Hz</label>
            <input id="fio-freq" type="range" class="form-range" min="25" max="60" value="${ide.simFreq}" />
          </div>
          <div>
            <div class="small text-info fw-bold mb-2">Saídas / Memórias Resultantes do Seu Ladder:</div>
            <div class="d-flex flex-wrap gap-2">${outLeds}</div>
          </div>
        </div>
      `;
    }

    function renderRightDrawer() {
      if (ide.rightTab === "instr") {
        return `
          <div class="small text-info fw-bold">Catálogo de Instruções</div>
          <div class="d-grid gap-2">
            <button type="button" class="tia-instr-btn text-start" data-add="contact:NA">─┤ ├─ Contato NA (Normalmente Aberto)</button>
            <button type="button" class="tia-instr-btn text-start" data-add="contact:NF">─┤/├─ Contato NF (Normalmente Fechado)</button>
            <button type="button" class="tia-instr-btn text-start" data-toggle-branch="1">┬ Ramo Paralelo (Lógica de Selo / OR)</button>
            <button type="button" class="tia-instr-btn text-start" data-add="cmp:0">[CMP] Comparador Faixa 40–50 Hz</button>
            <button type="button" class="tia-instr-btn text-start" data-add="coil:0">─( )─ Bobina de Saída / Memória</button>
          </div>`;
      }
      if (ide.rightTab === "watch") {
        evalLiveScan();
        return `
          <div class="small text-info fw-bold">Watch Table (Tempo Real)</div>
          <div class="d-flex flex-column gap-1 small font-monospace">
            ${tags
              .map((t) => {
                const v = t.kind === "I" ? !!ide.simInputs[t.key] : !!ide.simOutputs[t.key];
                return `<div class="d-flex justify-content-between px-2 py-1 rounded bg-black bg-opacity-50">
                  <span>${t.addr || "--"} ${t.name}</span>
                  <strong class="${v ? "text-success" : "text-secondary"}">${v ? "TRUE" : "FALSE"}</strong>
                </div>`;
              })
              .join("")}
          </div>`;
      }
      return `
        <div class="small text-info fw-bold">CLP 3D ao Vivo (CPU 1215C)</div>
        <div id="tia-plc3d-host"></div>
        <div class="small text-secondary text-center">Arraste para girar • LEDs reagem ao Download e ao Factory I/O</div>`;
    }

    function render() {
      const centerHtml =
        ide.activeView === "tags"
          ? renderTagsView()
          : ide.activeView === "devices"
          ? renderDevicesView()
          : ide.activeView === "factoryio"
          ? renderFactoryIoView()
          : renderOb1View();

      const diagsHtml = ide.diagnostics
        .slice(0, 6)
        .map((d) => `<div class="tia-diag-item ${d.type}">• ${d.msg}</div>`)
        .join("");

      slot.innerHTML = `
        <div class="tia-shell">
          <!-- TOPO TIA PORTAL -->
          <div class="tia-topbar">
            <div class="tia-breadcrumb">Lab_SENAI ► PLC_1 [CPU 1215C] ► ${
              ide.activeView === "tags"
                ? "PLC tags"
                : ide.activeView === "devices"
                ? "Devices & networks"
                : ide.activeView === "factoryio"
                ? "Factory I/O Live"
                : `Main [OB1] • Network ${ide.activeNetIdx + 1}`
            }</div>
            <div class="tia-actions">
              <button type="button" id="tia-btn-compile" class="tia-btn compile">⚙ Compilar</button>
              <button type="button" id="tia-btn-download" class="tia-btn download ${ide.compiledOk && !ide.downloadedOk ? "btn-pulse-guide" : ""}">⬇ Download p/ CLP</button>
              <button type="button" id="tia-btn-upload" class="tia-btn upload">⬆ Upload</button>
              <button type="button" id="tia-btn-finish" class="btn btn-success btn-sm fw-bold ${ide.downloadedOk ? "btn-pulse-guide" : ""}" ${
                ide.downloadedOk ? "" : "disabled"
              }>🚀 Ir p/ Fábrica (Missão 3) →</button>
            </div>
          </div>

          <!-- BARRA DE INSTRUÇÕES FAVORITAS -->
          <div class="tia-favbar" id="tia-favbar">
            <span class="tia-fav-label">Favoritos:</span>
            <button type="button" class="tia-instr-btn" data-add="contact:NA">─| |─ NA</button>
            <button type="button" class="tia-instr-btn" data-add="contact:NF">─|/|─ NF</button>
            <button type="button" class="tia-instr-btn ${ide.branchInsertMode ? "active-mode" : ""}" data-toggle-branch="1">┬ Selo / Paralelo</button>
            <button type="button" class="tia-instr-btn" data-add="cmp:0">[CMP] Faixa Hz</button>
            <button type="button" class="tia-instr-btn" data-add="coil:0">─( )─ Bobina</button>
          </div>

          <!-- 3 COLUNAS -->
          <div class="tia-main-grid">
            <!-- ESQUERDA: PROJECT TREE -->
            <aside class="tia-tree" id="tia-tree">
              <div class="tia-tree-title">Project Tree</div>
              <button type="button" class="tia-tree-item ${ide.activeView === "devices" ? "active" : ""}" data-view="devices">
                <span>🖥 Devices &amp; networks</span><small class="text-info">${ide.plcIp}</small>
              </button>
              <div class="tia-tree-group">▾ PLC_1 [CPU 1215C]</div>
              <button type="button" class="tia-tree-item ${ide.activeView === "tags" ? "active" : ""}" data-view="tags">
                <span>📋 PLC tags (Mapear I/O)</span>
                <span class="badge ${mappedTags().length === tags.length ? "bg-success" : "bg-warning text-dark"}">${mappedTags().length}/${tags.length}</span>
              </button>
              <button type="button" class="tia-tree-item ${ide.activeView === "ob1" ? "active" : ""}" data-view="ob1">
                <span>📐 Main [OB1] (Ladder)</span>
              </button>
              <button type="button" class="tia-tree-item ${ide.activeView === "factoryio" ? "active" : ""}" data-view="factoryio">
                <span>🏭 Factory I/O Live</span>
              </button>
            </aside>

            <!-- CENTRO -->
            <section class="tia-center" id="tia-center">${centerHtml}</section>

            <!-- DIREITA: DRAWER -->
            <aside class="tia-right">
              <div class="tia-drawer-tabs">
                <button type="button" class="tia-drawer-tab ${ide.rightTab === "plc3d" ? "active" : ""}" data-rtab="plc3d">CLP 3D</button>
                <button type="button" class="tia-drawer-tab ${ide.rightTab === "instr" ? "active" : ""}" data-rtab="instr">Instruções</button>
                <button type="button" class="tia-drawer-tab ${ide.rightTab === "watch" ? "active" : ""}" data-rtab="watch">Watch</button>
              </div>
              ${renderRightDrawer()}
            </aside>
          </div>

          <!-- RODAPÉ: DIAGNOSTICS -->
          <div class="tia-diagnostics">
            <strong class="text-info">Info / Diagnostics</strong>
            <div class="tia-diag-list">${diagsHtml}</div>
          </div>
        </div>
      `;

      // Monta / remonta CLP 3D se a aba direita estiver em CLP 3D
      if (plc3d && plc3d.dispose) {
        plc3d.dispose();
        plc3d = null;
      }
      if (ide.rightTab === "plc3d" && Lab.Models3D && Lab.Models3D.mountPlc3D) {
        const host3d = document.getElementById("tia-plc3d-host");
        if (host3d) {
          plc3d = Lab.Models3D.mountPlc3D(host3d);
          updatePlc3DLeds();
        }
      }

      bindEvents();
    }

    function bindEvents() {
      // Navegação Project Tree
      slot.querySelectorAll("[data-view]").forEach((b) => {
        b.onclick = () => {
          ide.activeView = b.dataset.view;
          render();
        };
      });

      // Abas do drawer direito
      slot.querySelectorAll("[data-rtab]").forEach((b) => {
        b.onclick = () => {
          ide.rightTab = b.dataset.rtab;
          render();
        };
      });

      // Ações topo
      document.getElementById("tia-btn-compile").onclick = compileProject;
      document.getElementById("tia-btn-download").onclick = downloadToPlc;
      document.getElementById("tia-btn-upload").onclick = uploadFromPlc;
      document.getElementById("tia-btn-finish").onclick = () => {
        if (ide.downloadedOk) ctx.complete(90, spec.completeModalHtml);
      };

      // Instruções barra superior e catálogo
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

      // Eventos da View Tags
      slot.querySelectorAll(".tag-addr-sel").forEach((sel) => {
        sel.onchange = (e) => {
          const t = tagByKey(e.target.dataset.tagKey);
          if (t) t.addr = e.target.value;
          ide.compiledOk = false;
          render();
        };
      });
      const btnGoOb1 = document.getElementById("btn-go-ob1");
      if (btnGoOb1) btnGoOb1.onclick = () => { ide.activeView = "ob1"; render(); };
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

      // Eventos da View OB1
      slot.querySelectorAll("[data-net-idx]").forEach((b) => {
        b.onclick = () => {
          ide.activeNetIdx = Number(b.dataset.netIdx);
          ide.branchInsertMode = false;
          render();
        };
      });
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
      const btnOb1Compile = document.getElementById("btn-ob1-compile");
      if (btnOb1Compile) btnOb1Compile.onclick = compileProject;

      // Eventos Devices & Networks
      const ipEl = document.getElementById("inp-plc-ip");
      if (ipEl) ipEl.onchange = (e) => { ide.plcIp = e.target.value; render(); };
      const subEl = document.getElementById("inp-plc-sub");
      if (subEl) subEl.onchange = (e) => { ide.plcSubnet = e.target.value; render(); };

      // Eventos Factory I/O Live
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
          if (ide.activeView === "factoryio" || ide.rightTab === "watch") render();
        }),
        Lab.Hardware.on("estop", (v) => {
          if (tagByKey("nr12")) ide.simInputs.nr12 = v === 0;
          evalLiveScan();
          if (ide.activeView === "factoryio" || ide.rightTab === "watch") render();
        }),
        Lab.Hardware.on("status", () => {
          if (ide.activeView === "factoryio") render();
        })
      );
    }

    ctx.onCleanup(() => {
      hwOffs.forEach((off) => off());
      if (plc3d && plc3d.dispose) plc3d.dispose();
    });

    render();

    if (ctx.registerTour) {
      ctx.registerTour("m2_tia_ide", [
        {
          target: "#tia-tree",
          speaker: "matheus",
          mood: "apresentando",
          title: "1. Árvore do Projeto (TIA Portal)",
          text: "Bem-vindo à IDE do CLP, {nome}! Aqui na esquerda você configura a rede/IP, define manualmente os endereços em PLC tags e programa o Main [OB1]."
        },
        {
          target: "#tia-center",
          speaker: "matheus",
          mood: "apresentando",
          title: "2. Enderece Antes de Programar!",
          text: "Comece vinculando cada botoeira, sensor e saída aos endereços %I, %Q ou %M. Só depois vá ao Main [OB1] montar seu Ladder!"
        },
        {
          target: "#tia-favbar",
          speaker: "matheus",
          mood: "apresentando",
          title: "3. Instruções Fixas + CLP 3D",
          text: "No Main [OB1], clique aqui em cima para inserir contatos NA, NF, Ramo Paralelo (Selo) e Bobina, acompanhando os LEDs no CLP 3D à direita!"
        },
        {
          target: "#tia-btn-download",
          speaker: "matheus",
          mood: "vibrando",
          title: "4. Compilar, Download & Factory I/O",
          text: "Compile (0 erros), faça o Download para o CLP e teste suas tags no 'Factory I/O Live' antes de operar a fábrica na Missão 3!"
        }
      ]);
    }
  }

  Lab.TiaIDE = { mount };
})(window);
