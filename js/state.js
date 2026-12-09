(function (global) {
  const Lab = (global.LabIIoT = global.LabIIoT || {});
  // v2: chave nova => todo aluno começa do zero (ignora progresso/teste antigo)
  const STORAGE_KEY = "lab_virtual_iiot_clp_v2";

  const defaultState = {
    playerName: "",
    xp: 0,
    unlockedChapter: 1,
    completedChapters: [],
    introSeen: false, // narração animada dos capítulos já foi vista
    currentScreen: "home", // 'home' | 'chapters' | 'scenario'
    activeScenarioId: null,
    activeMission: 1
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

  // Atalho de apresentação (não aparece na interface): abrir com ?demo=1 libera todos os capítulos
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
    isChapterUnlocked(chapterId) {
      return demoUnlock || chapterId <= state.unlockedChapter;
    },
    isDemo() {
      return demoUnlock;
    },
    resetProgress() {
      Object.assign(state, { ...defaultState, completedChapters: [] });
      saveState();
    },
    save: saveState
  };
})(window);
