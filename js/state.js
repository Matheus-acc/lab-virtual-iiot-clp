(function (global) {
  const Lab = (global.LabIIoT = global.LabIIoT || {});
  // v3: ordem didática atualizada (1. Selo -> 2. Intertravamento -> 3. Processo Completo) + mapeamento manual de tags
  const STORAGE_KEY = "lab_virtual_iiot_clp_v3";

  const defaultState = {
    playerName: "",
    xp: 0,
    unlockedChapter: 1,
    completedChapters: [],
    introSeen: false,
    currentScreen: "home", // 'home' | 'chapters' | 'scenario'
    activeScenarioId: null,
    activeMission: 1,
    mappedTagsByScenario: {},
    plcProgramsByScenario: {}
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...defaultState };
      return { ...defaultState, ...JSON.parse(raw) };
    } catch {
      return { ...defaultState };
    }
  }

  const state = loadState();

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // storage bloqueado: segue sem persistir
    }
  }

  // Atalho de apresentação para professores (?demo=1): libera todos os capítulos e permite pular para qualquer missão
  const demoUnlock = /[?&]demo=1\b/.test(global.location.search);

  Lab.State = {
    get() {
      return state;
    },
    setName(name) {
      state.playerName = String(name || "").trim().slice(0, 64);
      saveState();
    },
    firstName() {
      return state.playerName.split(/\s+/)[0] || "";
    },
    addXP(amount) {
      state.xp += amount;
      saveState();
      if (Lab.App && Lab.App.updateTopbar) Lab.App.updateTopbar();
    },
    completeChapter(chapterId) {
      if (!state.completedChapters.includes(chapterId)) {
        state.completedChapters.push(chapterId);
        state.xp += 150;
      }
      if (chapterId >= state.unlockedChapter && chapterId < 3) {
        state.unlockedChapter = chapterId + 1;
      }
      saveState();
    },
    setMappedTags(scenarioId, tagsMap) {
      state.mappedTagsByScenario = state.mappedTagsByScenario || {};
      state.mappedTagsByScenario[scenarioId] = tagsMap;
      saveState();
    },
    getMappedTags(scenarioId) {
      return (state.mappedTagsByScenario && state.mappedTagsByScenario[scenarioId]) || null;
    },
    setPlcProgram(scenarioId, programObj) {
      state.plcProgramsByScenario = state.plcProgramsByScenario || {};
      state.plcProgramsByScenario[scenarioId] = programObj;
      saveState();
    },
    getPlcProgram(scenarioId) {
      return (state.plcProgramsByScenario && state.plcProgramsByScenario[scenarioId]) || null;
    },
    isChapterUnlocked(chapterId) {
      return demoUnlock || chapterId <= state.unlockedChapter;
    },
    isDemo() {
      return demoUnlock;
    },
    resetProgress() {
      Object.assign(state, { ...defaultState, completedChapters: [], mappedTagsByScenario: {}, plcProgramsByScenario: {} });
      saveState();
    },
    save: saveState
  };
})(window);
