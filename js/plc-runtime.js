(function (global) {
  const Lab = (global.LabIIoT = global.LabIIoT || {});

  function escHtml(val) {
    return String(val == null ? "" : val)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /**
   * Executa um ciclo de varredura (Scan OB1) com a mesma semântica do TIA Portal:
   * - Ramo paralelo (`branch`): OR entre contatos
   * - Ramo em série (`series`): AND entre contatos NA/NF e comparadores `[CMP]`
   * - Bobina final (`coil`): grava TRUE/FALSE em `outputs[coil.tagKey]`
   */
  function scan(networks, tags, inputs, outputs, freqHz) {
    const tagByKey = new Map();
    (tags || []).forEach((t) => tagByKey.set(t.key, t));

    const valOf = (key) => {
      const t = tagByKey.get(key);
      if (!t) return false;
      if (t.kind === "Q" || t.kind === "M") return !!outputs[key];
      return !!inputs[key];
    };

    const hz = Number(freqHz) || 0;

    (networks || []).forEach((net) => {
      const branch = net.branch || [];
      const series = net.series || [];
      let power = true;

      if (branch.length > 0) {
        power = branch.some((b) => {
          const v = valOf(b.tagKey);
          return b.op === "NF" ? !v : v;
        });
      } else if (series.length === 0) {
        power = false;
      }

      for (let i = 0; i < series.length; i++) {
        const blk = series[i];
        if (blk.kind === "cmp") {
          const c1 = hz < Number(blk.minHz);
          const c2 = hz > Number(blk.maxHz);
          const ok = blk.op === "OR" ? c1 || c2 : c1 && c2;
          power = power && ok;
        } else {
          const v = valOf(blk.tagKey);
          power = power && (blk.op === "NF" ? !v : v);
        }
      }

      if (net.coil && net.coil.tagKey) {
        outputs[net.coil.tagKey] = power;
      }
    });

    return outputs;
  }

  /**
   * Vincula o programa Ladder baixado pelo aluno na Missão 2 (ou o fallback
   * didático quando acessado diretamente via ?demo=1) à planta da Missão 3.
   */
  function createPlantLink(scenarioId, defaultProgram) {
    const saved = Lab.State && Lab.State.getPlcProgram ? Lab.State.getPlcProgram(scenarioId) : null;
    const isStudentProgram = !!(
      saved &&
      Array.isArray(saved.tags) &&
      saved.tags.length > 0 &&
      Array.isArray(saved.networks) &&
      saved.networks.length > 0
    );

    const prog = JSON.parse(JSON.stringify(isStudentProgram ? saved : defaultProgram));
    const tagMap = Object.assign({}, prog.tagMap || {});
    prog.tags.forEach((t) => {
      if (!tagMap[t.key] && t.addr) tagMap[t.key] = t.addr;
      if (!t.addr && tagMap[t.key]) t.addr = tagMap[t.key];
    });

    const inputs = {};
    const outputs = {};
    const ip = prog.ip || "192.168.0.1";

    function addrOf(key, fallback) {
      return tagMap[key] || fallback || "??";
    }

    function runScan(nextInputs, freqHz) {
      if (nextInputs && typeof nextInputs === "object") {
        Object.keys(nextInputs).forEach((k) => {
          inputs[k] = !!nextInputs[k];
        });
      }
      return scan(prog.networks, prog.tags, inputs, outputs, freqHz);
    }

    function forceOutput(key, val) {
      outputs[key] = !!val;
    }

    function mountTagStrip(containerEl) {
      if (!containerEl) return { update() {} };

      const chipsHtml = prog.tags
        .map(
          (t) => `
          <span class="plc-io-chip kind-${escHtml(t.kind)}" data-tag-key="${escHtml(t.key)}" title="${escHtml(t.name)}">
            <span class="plc-io-dot"></span>
            <code>${escHtml(t.addr || "??")}</code>
            <span>${escHtml(t.name)}</span>
          </span>`
        )
        .join("");

      containerEl.innerHTML = `
        <div class="plc-io-meta">
          <div class="plc-io-meta-left">
            <span class="plc-io-cpu">CPU ${escHtml(ip)}</span>
            <span class="plc-io-source ${isStudentProgram ? "student" : "demo"}">
              ${isStudentProgram ? "🟢 OB1 DO ALUNO" : "🔵 OB1 PADRÃO (DEMO)"}
            </span>
          </div>
          <button type="button" class="plc-io-hw off" data-open-hw title="Configurar ESP32 / Wokwi via MQTT">
            🔌 WOKWI: OFF
          </button>
        </div>
        <div class="plc-io-chips">${chipsHtml}</div>
      `;

      const chipEls = new Map();
      containerEl.querySelectorAll("[data-tag-key]").forEach((el) => {
        chipEls.set(el.dataset.tagKey, el);
      });
      const hwBtn = containerEl.querySelector(".plc-io-hw");

      function update(inState, outState) {
        const ins = inState || inputs;
        const outs = outState || outputs;
        prog.tags.forEach((t) => {
          const chip = chipEls.get(t.key);
          if (!chip) return;
          const active = t.kind === "Q" || t.kind === "M" ? !!outs[t.key] : !!ins[t.key];
          chip.classList.toggle("on", active);
        });

        if (hwBtn && Lab.Hardware) {
          const stHw = Lab.Hardware.status;
          const isOnline = stHw === "online";
          hwBtn.classList.toggle("online", isOnline);
          hwBtn.classList.toggle("off", !isOnline);
          hwBtn.textContent = isOnline
            ? "🔌 WOKWI ONLINE"
            : stHw === "connecting"
            ? "🔌 MQTT CONECTANDO..."
            : "🔌 WOKWI: OFF";
        }
      }

      update(inputs, outputs);
      return { update };
    }

    return {
      isStudentProgram,
      ip,
      tags: prog.tags,
      tagMap,
      inputs,
      outputs,
      addrOf,
      scan: runScan,
      forceOutput,
      mountTagStrip
    };
  }

  Lab.PlcRuntime = { scan, createPlantLink };
})(window);
