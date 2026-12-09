(function (global) {
  const Lab = (global.LabIIoT = global.LabIIoT || {});
  const scenarios = [];

  /**
   * Contrato de um cenário (para adicionar novos cenários facilmente):
   * {
   *   id, chapter (1..n), title, subtitle, summary, tags[],
   *   briefing: { speaker, role, text },
   *   missions: [
   *     { id, title, subtitle, mount(container, ctx) }   // mount é implementado nas próximas etapas
   *   ]
   * }
   * ctx = { complete(xp), fail(msg), publish(evt) }
   */
  Lab.Scenarios = {
    register(def) {
      scenarios.push(def);
      scenarios.sort((a, b) => a.chapter - b.chapter);
    },
    all() {
      return scenarios;
    },
    get(id) {
      return scenarios.find((s) => s.id === id);
    },
    byChapter(n) {
      return scenarios.find((s) => s.chapter === n);
    }
  };
})(window);
