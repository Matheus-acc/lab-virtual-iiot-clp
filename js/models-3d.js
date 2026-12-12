(function (global) {
  const Lab = (global.LabIIoT = global.LabIIoT || {});

  const LITE_KEY = "lab_lite_3d";
  const THREE_CDN = "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js";
  let threePromise = null;

  function isLiteMode() {
    try {
      return localStorage.getItem(LITE_KEY) === "1";
    } catch {
      return false;
    }
  }

  function setLiteMode(enabled) {
    try {
      if (enabled) localStorage.setItem(LITE_KEY, "1");
      else localStorage.removeItem(LITE_KEY);
    } catch {}
    return isLiteMode();
  }

  function toggleLiteMode() {
    return setLiteMode(!isLiteMode());
  }

  function ensureThree() {
    if (typeof global.THREE !== "undefined") return Promise.resolve(global.THREE);
    if (threePromise) return threePromise;
    threePromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = THREE_CDN;
      s.async = true;
      s.onload = () => resolve(global.THREE);
      s.onerror = () => {
        threePromise = null;
        reject(new Error("THREE_LOAD_FAIL"));
      };
      document.head.appendChild(s);
    });
    return threePromise;
  }

  function makeMat(THREE, opts = {}) {
    if (isLiteMode() || !opts.metalness || opts.metalness < 0.55) {
      const lambertOpts = {};
      if (opts.color !== undefined) lambertOpts.color = opts.color;
      if (opts.emissive !== undefined) lambertOpts.emissive = opts.emissive;
      if (opts.emissiveIntensity !== undefined) lambertOpts.emissiveIntensity = opts.emissiveIntensity;
      if (opts.transparent !== undefined) lambertOpts.transparent = opts.transparent;
      if (opts.opacity !== undefined) lambertOpts.opacity = opts.opacity;
      if (opts.map !== undefined) lambertOpts.map = opts.map;
      return new THREE.MeshLambertMaterial(lambertOpts);
    }
    return new THREE.MeshStandardMaterial(opts);
  }

  function createRenderer(containerEl, heightPx, bgHex = 0xf4f7fb, enableShadow = true, maxDpr = 1.25) {
    if (typeof global.THREE === "undefined") return null;
    const THREE = global.THREE;
    const lite = isLiteMode();
    const useShadow = !lite && !!enableShadow;
    const capDpr = lite ? 0.85 : maxDpr;
    try {
      const w = Math.max(280, containerEl.clientWidth || 680);
      const h = heightPx || 440;
      const renderer = new THREE.WebGLRenderer({ antialias: !lite, alpha: false, powerPreference: "high-performance" });
      renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, capDpr));
      renderer.setSize(w, h);
      renderer.setClearColor(bgHex, 1);
      renderer.shadowMap.enabled = useShadow;
      if (useShadow) {
        renderer.shadowMap.type = THREE.PCFShadowMap;
      }
      return { renderer, w, h };
    } catch {
      return null;
    }
  }

  function disposeScene(scene) {
    scene.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          if (m.map) m.map.dispose();
          m.dispose();
        });
      }
    });
  }

  function tagInteractive(obj, partId, label) {
    obj.traverse((child) => {
      child.userData.partId = partId;
      child.userData.partLabel = label;
    });
    return obj;
  }

  function enableShadows(root) {
    if (isLiteMode()) return;
    root.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = !obj.material || !obj.material.transparent;
        obj.receiveShadow = true;
      }
    });
  }

  function makePlcFaceTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 384;
    const g = canvas.getContext("2d");

    // Fundo cinza industrial Siemens S7-1200
    g.fillStyle = "#e5e7eb";
    g.fillRect(0, 0, 512, 384);

    // Barra superior
    g.fillStyle = "#d1d5db";
    g.fillRect(0, 0, 512, 58);
    g.fillStyle = "#0f766e";
    g.fillRect(24, 16, 118, 28);
    g.fillStyle = "#ffffff";
    g.font = "bold 17px Segoe UI, sans-serif";
    g.fillText("SIEMENS", 36, 36);

    g.fillStyle = "#1e293b";
    g.font = "bold 21px Segoe UI, sans-serif";
    g.fillText("SIMATIC S7-1200", 306, 37);

    // Modelo
    g.fillStyle = "#0f172a";
    g.font = "bold 18px Segoe UI, sans-serif";
    g.fillText("CPU 1215C", 136, 90);
    g.font = "14px Consolas, monospace";
    g.fillStyle = "#475569";
    g.fillText("DC/DC/DC", 136, 110);

    // Labels LEDs CPU
    g.fillStyle = "#1e293b";
    g.font = "bold 13px Consolas, monospace";
    g.fillText("RUN/STOP", 46, 148);
    g.fillText("ERROR", 46, 178);
    g.fillText("MAINT", 46, 208);

    // Labels DI e DQ
    g.font = "bold 14px Consolas, monospace";
    g.fillText("DI a  .0  .1  .2  .3  .4  .5", 242, 82);
    g.fillText("DQ a  .0  .1  .2  .3", 242, 272);

    // Porta central
    g.fillStyle = "#cbd5e1";
    g.fillRect(136, 136, 344, 108);
    g.strokeStyle = "#94a3b8";
    g.lineWidth = 3;
    g.strokeRect(136, 136, 344, 108);

    // PROFINET label
    g.fillStyle = "#334155";
    g.font = "bold 13px Consolas, monospace";
    g.fillText("PROFINET (LAN)", 242, 346);

    const tex = new global.THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;
    return tex;
  }

  /* =========================================================================
     1. MODELO 3D INTERATIVO DA PLANTA EM ESTÚDIO CLARO (MISSÃO 1 e MISSÃO 3)
     ========================================================================= */
  function mountPlant3DInner(containerEl, type, opts = {}) {
    const fill = !!opts.fill;
    const insetRight = opts.insetRight || 0;
    let heightPx = fill ? Math.max(360, containerEl.clientHeight || global.innerHeight - 56) : opts.height || 460;
    const isFactory = opts.mode === "factory";

    containerEl.innerHTML = "";
    const wrap = document.createElement("div");
    wrap.className = "viewport-3d-wrap light-studio" + (fill ? " fill-3d" : "");
    wrap.innerHTML = `
      <div class="viewport-3d-hud">
        <div class="hud3d-left">
          <span class="badge bg-primary">${isFactory ? "FÁBRICA 3D AO VIVO" : "3D INTERATIVO"}</span>
          <span id="hud3d-hint" class="hud3d-hint">Arraste para girar 360° • Scroll Zoom${isFactory ? "" : " • Clique nas peças"}</span>
        </div>
        <button type="button" id="hud3d-reset" class="hud3d-reset-btn" title="Centralizar câmera 3D">↺ Resetar Câmera</button>
      </div>
      <div id="hud3d-hover" class="hud3d-hover hidden"></div>
    `;
    containerEl.appendChild(wrap);

    const setup = createRenderer(containerEl, heightPx, 0xf4f7fb, true, isFactory ? 1.0 : 1.2);
    if (!setup) {
      const fb = document.createElement("div");
      fb.className = "p-4 text-center text-secondary small";
      fb.textContent = "Visualização 3D indisponível neste navegador.";
      wrap.appendChild(fb);
      return { setState() {}, setFactoryState() {}, focus() {}, dispose() {} };
    }

    const THREE = global.THREE;
    const { renderer, w, h } = setup;
    wrap.insertBefore(renderer.domElement, wrap.firstChild);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = fill ? "100%" : `${heightPx}px`;
    renderer.domElement.style.display = "block";
    renderer.domElement.style.borderRadius = fill ? "0" : "14px";

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf4f7fb);

    let rafId = null;
    let lastNow = performance.now();
    let disposed = false;

    const camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 100);
    const defaultCam = { yaw: 0.48, pitch: 0.44, dist: isFactory ? 8.3 : 8.6, lx: 0.25, ly: 0.72, lz: 0.15 };
    let yaw = defaultCam.yaw;
    let pitch = defaultCam.pitch;
    let dist = defaultCam.dist;
    const look = { x: defaultCam.lx, y: defaultCam.ly, z: defaultCam.lz };
    let camGoal = null;

    function applyProjection(nw) {
      if (insetRight > 0) {
        camera.aspect = (nw + insetRight) / heightPx;
        camera.setViewOffset(nw + insetRight, heightPx, insetRight, 0, nw, heightPx);
      } else {
        camera.aspect = nw / heightPx;
        camera.updateProjectionMatrix();
      }
    }
    applyProjection(w);

    function updateCam() {
      camera.position.x = look.x + dist * Math.sin(yaw) * Math.cos(pitch);
      camera.position.y = look.y + dist * Math.sin(pitch) + 0.33;
      camera.position.z = look.z + dist * Math.cos(yaw) * Math.cos(pitch);
      camera.lookAt(look.x, look.y, look.z);
    }
    updateCam();

    // Presets de câmera por peça (zoom guiado da Missão 1)
    const fieldFocus =
      type === "conveyor"
        ? { lx: 2.15, ly: 1.55, lz: 0.35, yaw: 0.55, pitch: 0.28, dist: 4.6 }
        : type === "motor"
          ? { lx: 2.12, ly: 0.95, lz: -0.7, yaw: 0.2, pitch: 0.35, dist: 3.7 }
          : { lx: -0.2, ly: 0.8, lz: 0.95, yaw: 0.35, pitch: 0.3, dist: 3.5 };
    const focusPresets = {
      b0: { lx: -2.55, ly: 1.05, lz: 1.35, yaw: 0.35, pitch: 0.18, dist: 3.4 },
      field: fieldFocus,
      q1: { lx: -2.38, ly: 1.25, lz: -0.66, yaw: 0.05, pitch: 0.12, dist: 3.1 },
      relay: { lx: -1.75, ly: 1.25, lz: -0.66, yaw: 0.05, pitch: 0.12, dist: 3.1 },
      overview: defaultCam
    };
    function focus(partId) {
      const p = focusPresets[partId] || defaultCam;
      camGoal = { lx: p.lx, ly: p.ly, lz: p.lz, yaw: p.yaw, pitch: p.pitch, dist: p.dist };
      wake();
    }

    const resetBtn = wrap.querySelector("#hud3d-reset");
    if (resetBtn) {
      resetBtn.onclick = () => focus("overview");
    }

    // Iluminação de estúdio claro 3 pontos + sombras leves (512px)
    scene.add(new THREE.HemisphereLight(0xffffff, 0xcbd5e1, 1.05));
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.25);
    keyLight.position.set(6, 10, 7);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 512;
    keyLight.shadow.mapSize.height = 512;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 26;
    keyLight.shadow.camera.left = -6;
    keyLight.shadow.camera.right = 6;
    keyLight.shadow.camera.top = 6;
    keyLight.shadow.camera.bottom = -6;
    scene.add(keyLight);

    // Mapa de sombra estático (calculado 1x na montagem — corta 50% do custo GPU na Fábrica 3D!)
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;

    const fillLight = new THREE.DirectionalLight(0xe0f2fe, 0.5);
    fillLight.position.set(-5, 4, -4);
    scene.add(fillLight);

    // Chão claro compacto + grade enxuta ao redor da plataforma industrial
    const floorMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 16),
      makeMat(THREE, { color: 0xeaf0f7, roughness: 0.9, metalness: 0.05 })
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const grid = new THREE.GridHelper(14, 14, 0x94a3b8, 0xdbe3ee);
    grid.position.y = 0.004;
    scene.add(grid);

    const basePlate = new THREE.Mesh(
      new THREE.BoxGeometry(7.6, 0.14, 4.4),
      makeMat(THREE, { color: 0xcbd5e1, roughness: 0.65, metalness: 0.2 })
    );
    basePlate.position.set(0.25, 0.07, 0.15);
    basePlate.receiveShadow = true;
    scene.add(basePlate);

    const safetyTrim = new THREE.Mesh(
      new THREE.BoxGeometry(7.72, 0.04, 4.52),
      makeMat(THREE, { color: 0xfacc15, roughness: 0.45 })
    );
    safetyTrim.position.set(0.25, 0.02, 0.15);
    scene.add(safetyTrim);

    // --- 1) PEDESTAL COGUMELO B0 ---
    const b0Group = new THREE.Group();
    b0Group.position.set(-2.55, 0.14, 1.35);
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.15, 0.92, 16),
      makeMat(THREE, { color: 0x475569, metalness: 0.45, roughness: 0.4 })
    );
    ped.position.y = 0.46;
    b0Group.add(ped);
    const yellowBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.16, 0.42),
      makeMat(THREE, { color: 0xfacc15, roughness: 0.35 })
    );
    yellowBox.position.y = 0.96;
    b0Group.add(yellowBox);
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.04, 18),
      makeMat(THREE, { color: 0x0f172a })
    );
    collar.position.y = 1.05;
    b0Group.add(collar);
    const b0Head = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.12, 0.13, 20),
      makeMat(THREE, { color: 0xef4444, roughness: 0.3 })
    );
    b0Head.position.y = 1.1;
    b0Group.add(b0Head);
    tagInteractive(b0Group, "b0", "1. Cogumelo B0 (Emergência) — Clique para destravar");
    scene.add(b0Group);

    // --- 2) QUADRO ELÉTRICO INDUSTRIAL RAL 7035 + ANDON ---
    const cabGroup = new THREE.Group();
    cabGroup.position.set(-1.75, 0.14, -1.05);
    const cabBody = new THREE.Mesh(
      new THREE.BoxGeometry(2.15, 1.95, 0.68),
      makeMat(THREE, { color: 0xdbe2ea, metalness: 0.25, roughness: 0.45 })
    );
    cabBody.position.y = 0.98;
    cabGroup.add(cabBody);
    const cabDoor = new THREE.Mesh(
      new THREE.BoxGeometry(1.98, 1.76, 0.04),
      makeMat(THREE, { color: 0xe5e7eb, roughness: 0.4 })
    );
    cabDoor.position.set(0, 0.98, 0.35);
    cabGroup.add(cabDoor);
    const cabTopBand = new THREE.Mesh(
      new THREE.BoxGeometry(2.15, 0.14, 0.7),
      makeMat(THREE, { color: 0x1d4ed8, roughness: 0.35 })
    );
    cabTopBand.position.y = 1.9;
    cabGroup.add(cabTopBand);
    scene.add(cabGroup);

    // Torre Andon 3D sobre o quadro
    const andonPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.045, 0.45, 12),
      makeMat(THREE, { color: 0x94a3b8, metalness: 0.8 })
    );
    andonPole.position.set(-2.5, 2.3, -1.05);
    scene.add(andonPole);
    const makeAndonLens = (y, hex) => {
      const mat = new THREE.MeshStandardMaterial({ color: hex, emissive: 0x000000, roughness: 0.25 });
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.14, 18), mat);
      m.position.set(-2.5, y, -1.05);
      scene.add(m);
      return mat;
    };
    const andonGreenMat = makeAndonLens(2.58, 0x10b981);
    const andonYellowMat = makeAndonLens(2.73, 0xf59e0b);
    const andonRedMat = makeAndonLens(2.88, 0xef4444);

    // Chave Q1
    const q1Group = new THREE.Group();
    q1Group.position.set(-2.38, 1.25, -0.66);
    q1Group.add(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.06), new THREE.MeshStandardMaterial({ color: 0xfacc15 })));
    const q1Handle = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.09, 0.12), new THREE.MeshStandardMaterial({ color: 0xdc2626 }));
    q1Handle.position.z = 0.06;
    q1Group.add(q1Handle);
    tagInteractive(q1Group, "q1", "3. Chave Geral Q1 (0 → I) — Clique para energizar");
    scene.add(q1Group);

    // Relé K_NR12
    const relayGroup = new THREE.Group();
    relayGroup.position.set(-1.75, 1.25, -0.66);
    relayGroup.add(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.12), new THREE.MeshStandardMaterial({ color: 0xdc2626 })));
    const relayLedMat = new THREE.MeshStandardMaterial({ color: 0x64748b, emissive: 0x000000 });
    const relayLed = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 14), relayLedMat);
    relayLed.position.set(0, 0.16, 0.08);
    relayGroup.add(relayLed);
    const blueBtn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.08, 16),
      makeMat(THREE, { color: 0x2563eb, emissive: 0x1d4ed8 })
    );
    blueBtn.rotation.x = Math.PI / 2;
    blueBtn.position.set(0, -0.1, 0.08);
    relayGroup.add(blueBtn);
    tagInteractive(relayGroup, "relay", "4. Relé NR-12 (Botão Azul RST) — Clique para rearmar");
    scene.add(relayGroup);

    // Mini CLP no quadro
    const plcScreenMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, emissive: 0x000000 });
    const plcUnit = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.12), new THREE.MeshStandardMaterial({ color: 0x475569 }));
    plcUnit.position.set(-1.12, 1.25, -0.66);
    scene.add(plcUnit);
    const plcScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.22), plcScreenMat);
    plcScreen.position.set(-1.12, 1.32, -0.59);
    scene.add(plcScreen);

    // --- 3) MÁQUINA PRINCIPAL 3D CONFORME CAPÍTULO ---
    const fieldGroup = new THREE.Group();
    const motorShakeGroup = new THREE.Group();
    scene.add(motorShakeGroup);

    let animPart = null;
    let secondaryMat = null;

    // Referências para animação em Missão 3
    let conveyorCleats = [];
    let rollerL = null;
    let rollerR = null;
    let convFan = null;
    let s1LedMat = null;
    let pusherRodGroup = null;
    let partMeshes = [];

    let motorPulley = null;
    let k1CoilMat = null;
    let k2CoilMat = null;
    let k1Arm = null;
    let k2Arm = null;

    let waterCol = null;
    let waterCap = null;
    let lslLedMat = null;
    let lshLedMat = null;
    let pumpRotor = null;
    let dischargePipeMat = null;
    let outletPipeMat = null;
    let xv1RingMat = null;

    if (type === "conveyor") {
      // Estrutura alumínio extrudado da esteira
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(3.6, 0.24, 1.24),
        makeMat(THREE, { color: 0x94a3b8, metalness: 0.65, roughness: 0.35 })
      );
      frame.position.set(1.25, 0.88, 0.35);
      scene.add(frame);

      // Guias laterais amarelas/inox
      [-0.24, 0.94].forEach((gz) => {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(3.55, 0.12, 0.05),
          makeMat(THREE, { color: 0x475569, metalness: 0.5 })
        );
        rail.position.set(1.25, 1.07, gz);
        scene.add(rail);
      });

      // Pernas com sapatas amarelas
      [
        [-0.3, 0.45, -0.14],
        [-0.3, 0.45, 0.84],
        [2.8, 0.45, -0.14],
        [2.8, 0.45, 0.84]
      ].forEach(([lx, ly, lz]) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.74, 0.1), new THREE.MeshStandardMaterial({ color: 0x475569 }));
        leg.position.set(lx, ly, lz);
        scene.add(leg);
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.06, 12), new THREE.MeshStandardMaterial({ color: 0xfacc15 }));
        foot.position.set(lx, 0.17, lz);
        scene.add(foot);
      });

      // Tapete escuro da esteira
      const beltTop = new THREE.Mesh(
        new THREE.BoxGeometry(3.45, 0.08, 1.04),
        makeMat(THREE, { color: 0x1e293b, roughness: 0.85 })
      );
      beltTop.position.set(1.25, 1.03, 0.35);
      scene.add(beltTop);

      // Travessas 3D que percorrem a esteira
      const cleatMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.4 });
      for (let i = 0; i < 9; i++) {
        const cleat = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.025, 1.0), cleatMat);
        cleat.position.set(-0.3 + i * 0.4, 1.08, 0.35);
        cleat.userData.offset = i / 9;
        scene.add(cleat);
        conveyorCleats.push(cleat);
      }

      // Rolos cromados nas pontas
      const makeRoller = (rx) => {
        const g = new THREE.Group();
        g.position.set(rx, 0.96, 0.35);
        const drum = new THREE.Mesh(
          new THREE.CylinderGeometry(0.12, 0.12, 1.12, 18),
          makeMat(THREE, { color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 })
        );
        drum.rotation.x = Math.PI / 2;
        g.add(drum);
        const stripe = new THREE.Mesh(
          new THREE.BoxGeometry(0.26, 0.04, 1.16),
          makeMat(THREE, { color: 0x0284c7 })
        );
        g.add(stripe);
        scene.add(g);
        return g;
      };
      rollerL = makeRoller(-0.48);
      rollerR = makeRoller(2.98);

      // Motor WEG azul acoplado com aletas e ventoinha
      const convMotor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.24, 0.56, 20),
        makeMat(THREE, { color: 0x1d4ed8, metalness: 0.45, roughness: 0.35 })
      );
      convMotor.rotation.x = Math.PI / 2;
      convMotor.position.set(-0.48, 0.96, 1.24);
      motorShakeGroup.add(convMotor);

      for (let f = -2; f <= 2; f++) {
        const fin = new THREE.Mesh(
          new THREE.CylinderGeometry(0.27, 0.27, 0.03, 20),
          makeMat(THREE, { color: 0x2563eb, metalness: 0.5 })
        );
        fin.rotation.x = Math.PI / 2;
        fin.position.set(-0.48, 0.96, 1.24 + f * 0.085);
        motorShakeGroup.add(fin);
      }
      convFan = new THREE.Group();
      convFan.position.set(-0.48, 0.96, 1.54);
      convFan.add(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.03), new THREE.MeshStandardMaterial({ color: 0xfacc15 })));
      convFan.add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.32, 0.03), new THREE.MeshStandardMaterial({ color: 0xfacc15 })));
      motorShakeGroup.add(convFan);

      // Pórtico do Sensor S1 + Cilindro Pneumático Y1
      const gantryL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.08), new THREE.MeshStandardMaterial({ color: 0x475569 }));
      gantryL.position.set(0.85, 1.38, -0.2);
      scene.add(gantryL);
      const gantryTop = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.14), new THREE.MeshStandardMaterial({ color: 0x334155 }));
      gantryTop.position.set(1.22, 1.72, -0.02);
      scene.add(gantryTop);

      // Sensor indutivo dourado S1
      const s1Body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, 0.28, 16),
        makeMat(THREE, { color: 0xd97706, metalness: 0.75, roughness: 0.25 })
      );
      s1Body.position.set(0.95, 1.54, 0.35);
      scene.add(s1Body);
      s1LedMat = new THREE.MeshStandardMaterial({ color: 0x334155, emissive: 0x000000 });
      const s1Led = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 12), s1LedMat);
      s1Led.position.set(0.95, 1.7, 0.35);
      scene.add(s1Led);

      // Pistão desviador Y1
      const y1Barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 0.48, 16),
        makeMat(THREE, { color: 0x64748b, metalness: 0.7 })
      );
      y1Barrel.rotation.x = Math.PI / 2;
      y1Barrel.position.set(1.65, 1.24, -0.36);
      scene.add(y1Barrel);
      pusherRodGroup = new THREE.Group();
      pusherRodGroup.position.set(1.65, 1.22, -0.1);
      const rod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.032, 0.55, 12),
        makeMat(THREE, { color: 0xf8fafc, metalness: 0.9 })
      );
      rod.rotation.x = Math.PI / 2;
      rod.position.z = 0.22;
      pusherRodGroup.add(rod);
      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.18, 0.08),
        makeMat(THREE, { color: 0xf97316, roughness: 0.35 })
      );
      pad.position.z = 0.48;
      pusherRodGroup.add(pad);
      scene.add(pusherRodGroup);

      // Caixas coletoras (Aço à frente, Polímeros no fim)
      const metalBin = new THREE.Mesh(
        new THREE.BoxGeometry(1.05, 0.45, 0.85),
        makeMat(THREE, { color: 0x0284c7, roughness: 0.5 })
      );
      metalBin.position.set(1.65, 0.36, 1.55);
      scene.add(metalBin);

      const polyBin = new THREE.Mesh(
        new THREE.BoxGeometry(0.85, 0.55, 1.15),
        makeMat(THREE, { color: 0x059669, roughness: 0.5 })
      );
      polyBin.position.set(3.42, 0.41, 0.35);
      scene.add(polyBin);

      // Proteção Acrílica S_NR12 com moldura amarela, alça e LED de trava (clicável em Missão 1)
      const guardPanel = new THREE.Mesh(
        new THREE.BoxGeometry(1.42, 0.68, 1.18),
        makeMat(THREE, { color: 0x38bdf8, transparent: true, opacity: 0.36, roughness: 0.15 })
      );
      fieldGroup.add(guardPanel);
      const frameMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.38 });
      const guardTopFrame = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.08, 1.24), frameMat);
      guardTopFrame.position.y = 0.34;
      fieldGroup.add(guardTopFrame);
      const guardBotFrame = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.06, 1.24), frameMat);
      guardBotFrame.position.y = -0.34;
      fieldGroup.add(guardBotFrame);
      const guardHandle = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.06, 0.08),
        makeMat(THREE, { color: 0x1e293b, metalness: 0.7 })
      );
      guardHandle.position.set(0, 0.42, 0.56);
      fieldGroup.add(guardHandle);
      secondaryMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b });
      const guardLed = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 12), secondaryMat);
      guardLed.position.set(-0.62, 0.42, 0.56);
      fieldGroup.add(guardLed);
      fieldGroup.position.set(2.15, isFactory ? 1.26 : 1.88, 0.35);
      animPart = fieldGroup;
      tagInteractive(fieldGroup, "field", "2. Proteção Acrílica da Esteira (S_NR12) — Clique para fechar");
      scene.add(fieldGroup);

      if (isFactory) {
        // Pool de peças 3D vivas sincronizadas com sim.parts
        for (let i = 0; i < 6; i++) {
          const m = new THREE.Mesh(
            new THREE.BoxGeometry(0.32, 0.26, 0.32),
            makeMat(THREE, { color: 0x94a3b8, metalness: 0.7, roughness: 0.25 })
          );
          m.visible = false;
          m.castShadow = true;
          scene.add(m);
          partMeshes.push(m);
        }
      } else {
        // Peças de demonstração estáticas na Missão 1
        const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.36), new THREE.MeshStandardMaterial({ color: 0xd97706 }));
        b1.position.set(0.2, 1.22, 0.35);
        scene.add(b1);
        const b2 = new THREE.Mesh(
          new THREE.BoxGeometry(0.34, 0.28, 0.34),
          makeMat(THREE, { color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 })
        );
        b2.position.set(1.25, 1.22, 0.35);
        scene.add(b2);
      }
    } else if (type === "motor") {
      // Base de ferro + Motor Trifásico WEG detalhado + Polia + CCM Aberto (K1 / K2 / FT1)
      const motorSkid = new THREE.Mesh(
        new THREE.BoxGeometry(2.1, 0.18, 1.35),
        makeMat(THREE, { color: 0x475569, metalness: 0.45 })
      );
      motorSkid.position.set(1.45, 0.23, 0.55);
      scene.add(motorSkid);

      const stator = new THREE.Mesh(
        new THREE.CylinderGeometry(0.62, 0.62, 1.38, 28),
        makeMat(THREE, { color: 0x1d4ed8, metalness: 0.5, roughness: 0.3 })
      );
      stator.rotation.z = Math.PI / 2;
      stator.position.set(1.38, 0.96, 0.55);
      motorShakeGroup.add(stator);

      for (let i = -3; i <= 3; i++) {
        const fin = new THREE.Mesh(
          new THREE.CylinderGeometry(0.68, 0.68, 0.045, 28),
          makeMat(THREE, { color: 0x2563eb, metalness: 0.55 })
        );
        fin.rotation.z = Math.PI / 2;
        fin.position.set(1.38 + i * 0.18, 0.96, 0.55);
        motorShakeGroup.add(fin);
      }

      // Caixa de bornes no topo
      const termBox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.42), new THREE.MeshStandardMaterial({ color: 0x1e40af }));
      termBox.position.set(1.38, 1.66, 0.55);
      motorShakeGroup.add(termBox);

      // Eixo + Polia com faixa amarela de referência visual de giro
      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.12, 0.65, 18),
        makeMat(THREE, { color: 0xf1f5f9, metalness: 0.9, roughness: 0.18 })
      );
      shaft.rotation.z = Math.PI / 2;
      shaft.position.set(2.35, 0.96, 0.55);
      motorShakeGroup.add(shaft);

      motorPulley = new THREE.Group();
      motorPulley.position.set(2.62, 0.96, 0.55);
      const wheel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.36, 0.36, 0.18, 24),
        makeMat(THREE, { color: 0x334155, metalness: 0.75, roughness: 0.3 })
      );
      wheel.rotation.z = Math.PI / 2;
      motorPulley.add(wheel);
      const refBar = new THREE.Mesh(
        new THREE.BoxGeometry(0.21, 0.68, 0.08),
        makeMat(THREE, { color: 0xfacc15, roughness: 0.3 })
      );
      motorPulley.add(refBar);
      const refDot = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 12, 12),
        makeMat(THREE, { color: 0xef4444 })
      );
      refDot.position.set(0.1, 0.25, 0);
      motorPulley.add(refDot);
      motorShakeGroup.add(motorPulley);

      // Painel CCM 380V ao lado com Contatores K1, K2 e Relé FT1
      const ccmBack = new THREE.Mesh(
        new THREE.BoxGeometry(2.1, 1.45, 0.26),
        makeMat(THREE, { color: 0xe2e8f0, roughness: 0.45 })
      );
      ccmBack.position.set(1.38, 1.0, -1.05);
      scene.add(ccmBack);

      // 3 Barramentos trifásicos L1/L2/L3
      [
        [1.56, 0xef4444],
        [1.46, 0xfacc15],
        [1.36, 0x2563eb]
      ].forEach(([by, hex]) => {
        const bus = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.045, 0.06), new THREE.MeshStandardMaterial({ color: hex }));
        bus.position.set(1.38, by, -0.88);
        scene.add(bus);
      });

      // Contatores K1 e K2
      const buildContactor = (cx, accentHex) => {
        const g = new THREE.Group();
        g.position.set(cx, 0.92, -0.82);
        g.add(new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.56, 0.24), new THREE.MeshStandardMaterial({ color: 0x334155 })));
        const ledMat = new THREE.MeshStandardMaterial({ color: 0x64748b, emissive: 0x000000 });
        const led = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.06), ledMat);
        led.position.set(0, 0.14, 0.13);
        g.add(led);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.08), new THREE.MeshStandardMaterial({ color: accentHex }));
        arm.position.set(0, -0.06, 0.14);
        g.add(arm);
        scene.add(g);
        return { ledMat, arm };
      };
      const cK1 = buildContactor(0.85, 0x10b981);
      const cK2 = buildContactor(1.5, 0x38bdf8);
      k1CoilMat = cK1.ledMat;
      k2CoilMat = cK2.ledMat;
      k1Arm = cK1.arm;
      k2Arm = cK2.arm;

      // Relé Térmico FT1 (clicável na Missão 1)
      const ft1Box = new THREE.Mesh(
        new THREE.BoxGeometry(0.54, 0.62, 0.34),
        makeMat(THREE, { color: 0x1e293b, roughness: 0.4 })
      );
      ft1Box.position.set(2.12, 0.92, -0.78);
      fieldGroup.add(ft1Box);
      const ft1BtnMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x78350f });
      const ft1Pin = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.16, 16), ft1BtnMat);
      ft1Pin.rotation.x = Math.PI / 2;
      ft1Pin.position.set(2.12, 0.98, -0.57);
      fieldGroup.add(ft1Pin);
      animPart = ft1Pin;
      secondaryMat = ft1BtnMat;
      tagInteractive(fieldGroup, "field", "2. Relé Térmico FT1 — Clique para rearmar");
      scene.add(fieldGroup);
    } else {
      // type === "tank": Tanque TQ-02 Inox + Acrílico + LSL/LSH + Bomba P1 + V_SUC + XV1
      const tankBase = new THREE.Mesh(
        new THREE.CylinderGeometry(1.04, 1.08, 0.22, 28),
        makeMat(THREE, { color: 0x64748b, metalness: 0.6, roughness: 0.35 })
      );
      tankBase.position.set(1.75, 0.25, -0.15);
      scene.add(tankBase);

      const tankTopCap = new THREE.Mesh(
        new THREE.CylinderGeometry(1.02, 1.02, 0.12, 28),
        makeMat(THREE, { color: 0x94a3b8, metalness: 0.75, roughness: 0.25 })
      );
      tankTopCap.position.set(1.75, 2.38, -0.15);
      scene.add(tankTopCap);

      const tankShell = new THREE.Mesh(
        new THREE.CylinderGeometry(0.98, 0.98, 2.02, 28),
        makeMat(THREE, { color: 0xbae6fd, transparent: true, opacity: 0.24, roughness: 0.15 })
      );
      tankShell.position.set(1.75, 1.35, -0.15);
      scene.add(tankShell);

      // Líquido azul 3D escalável (height base = 1.9, ancorado em y = 0.38)
      const waterMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0284c7, emissiveIntensity: 0.25, transparent: true, opacity: 0.85 });
      waterCol = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.9, 26), waterMat);
      waterCol.position.set(1.75, 0.38 + (0.18 * 1.9) / 2, -0.15);
      waterCol.scale.y = 0.18;
      scene.add(waterCol);

      waterCap = new THREE.Mesh(new THREE.CircleGeometry(0.9, 26), new THREE.MeshStandardMaterial({ color: 0x7dd3fc }));
      waterCap.rotation.x = -Math.PI / 2;
      waterCap.position.set(1.75, 0.38 + 0.18 * 1.9 + 0.005, -0.15);
      scene.add(waterCap);

      // Sensores capacitivos LSL (25%) e LSH (85%)
      const makeLvlSensor = (y, hex) => {
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.12), new THREE.MeshStandardMaterial({ color: 0x334155 }));
        body.position.set(2.74, y, -0.15);
        scene.add(body);
        const ledMat = new THREE.MeshStandardMaterial({ color: hex, emissive: 0x000000 });
        const led = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 12), ledMat);
        led.position.set(2.9, y, -0.15);
        scene.add(led);
        return ledMat;
      };
      lslLedMat = makeLvlSensor(0.38 + 0.25 * 1.9, 0x38bdf8);
      lshLedMat = makeLvlSensor(0.38 + 0.85 * 1.9, 0xf59e0b);

      // Tubo de sucção (muda cor com V_SUC)
      secondaryMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.45 });
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.65, 16), secondaryMat);
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(0.35, 0.48, 0.95);
      scene.add(pipe);

      // Bomba P1 com rotor visível
      const pump = new THREE.Mesh(
        new THREE.CylinderGeometry(0.34, 0.34, 0.42, 22),
        makeMat(THREE, { color: 0x1d4ed8, metalness: 0.45 })
      );
      pump.rotation.x = Math.PI / 2;
      pump.position.set(1.25, 0.48, 0.95);
      motorShakeGroup.add(pump);

      pumpRotor = new THREE.Group();
      pumpRotor.position.set(1.25, 0.48, 1.18);
      pumpRotor.add(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.04), new THREE.MeshStandardMaterial({ color: 0x38bdf8 })));
      pumpRotor.add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.04), new THREE.MeshStandardMaterial({ color: 0x38bdf8 })));
      motorShakeGroup.add(pumpRotor);

      // Tubo de recalque subindo da bomba até o topo do tanque
      dischargePipeMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.4 });
      const riserV = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.02, 14), dischargePipeMat);
      riserV.position.set(1.25, 1.5, 0.95);
      scene.add(riserV);
      const riserH = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.18, 14), dischargePipeMat);
      riserH.rotation.x = Math.PI / 2;
      riserH.position.set(1.25, 2.5, 0.4);
      scene.add(riserH);

      // Tubo inferior de descarga + Válvula Solenoide XV1
      outletPipeMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.45 });
      const outPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.45, 14), outletPipeMat);
      outPipe.rotation.z = Math.PI / 2;
      outPipe.position.set(2.95, 0.44, 0.65);
      scene.add(outPipe);

      const xv1Act = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.24), new THREE.MeshStandardMaterial({ color: 0x1e40af }));
      xv1Act.position.set(3.05, 0.72, 0.65);
      scene.add(xv1Act);
      xv1RingMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x7f1d1d });
      const xv1Ring = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 16), xv1RingMat);
      xv1Ring.position.set(3.05, 0.52, 0.65);
      scene.add(xv1Ring);

      // Volante V_SUC clicável na Missão 1
      const wheelGroup = new THREE.Group();
      wheelGroup.position.set(-0.2, 0.78, 0.95);
      const wheelRing = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.05, 12, 24), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 }));
      wheelRing.rotation.x = Math.PI / 2;
      wheelGroup.add(wheelRing);
      wheelGroup.add(new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.05, 0.05), new THREE.MeshStandardMaterial({ color: 0xe2e8f0 })));
      fieldGroup.add(wheelGroup);
      animPart = wheelGroup;
      tagInteractive(fieldGroup, "field", "2. Válvula de Sucção V_SUC — Clique para abrir");
      scene.add(fieldGroup);
    }

    enableShadows(scene);

    // --- ESTADO NR-12 + ESTADO FÁBRICA ---
    const targetState = {
      b0Ok: isFactory,
      fieldOk: isFactory,
      q1On: isFactory,
      relayOk: isFactory
    };

    const factoryState = {
      running: false,
      dir: 1,
      freq: 45,
      estop: false,
      faultTrip: false,
      safe: true,
      sensorActive: false,
      pusherExt: 0,
      parts: [],
      k1: false,
      k2: false,
      reversingTo: null,
      actualRpm: 0,
      pumpRunning: false,
      valveOpen: false,
      level: 18
    };

    function updateAndon(red, yellow, green) {
      andonRedMat.emissive.setHex(red ? 0xef4444 : 0x000000);
      andonYellowMat.emissive.setHex(yellow ? 0xf59e0b : 0x000000);
      andonGreenMat.emissive.setHex(green ? 0x10b981 : 0x000000);
    }

    function setState(next) {
      Object.assign(targetState, next);
      relayLedMat.color.setHex(targetState.relayOk ? 0x10b981 : 0x64748b);
      relayLedMat.emissive.setHex(targetState.relayOk ? 0x10b981 : 0x000000);
      plcScreenMat.color.setHex(targetState.relayOk ? 0x10b981 : targetState.q1On ? 0x38bdf8 : 0x1e293b);
      plcScreenMat.emissive.setHex(targetState.relayOk ? 0x059669 : targetState.q1On ? 0x0284c7 : 0x000000);

      if (!isFactory) {
        updateAndon(!targetState.b0Ok, targetState.q1On && !targetState.relayOk, targetState.relayOk);
      }
      if (type === "conveyor" && secondaryMat) {
        secondaryMat.color.setHex(targetState.fieldOk ? 0x10b981 : 0xef4444);
        secondaryMat.emissive.setHex(targetState.fieldOk ? 0x059669 : 0x991b1b);
      }
      if (type === "motor" && secondaryMat) {
        secondaryMat.color.setHex(targetState.fieldOk ? 0x10b981 : 0xf59e0b);
        secondaryMat.emissive.setHex(targetState.fieldOk ? 0x059669 : 0x78350f);
      }
      if (type === "tank" && secondaryMat) {
        secondaryMat.color.setHex(targetState.fieldOk ? 0x0ea5e9 : 0x64748b);
      }
      if (!isFactory) renderer.shadowMap.needsUpdate = true;
      if (typeof wake === "function") wake();
    }

    function setFactoryState(next) {
      Object.assign(factoryState, next);
      targetState.b0Ok = !factoryState.estop;
      targetState.q1On = !factoryState.estop;
      targetState.relayOk = !factoryState.estop && !factoryState.faultTrip;
      targetState.fieldOk = !factoryState.faultTrip;
      setState({});

      const isActive = factoryState.running || factoryState.k1 || factoryState.k2 || factoryState.pumpRunning;
      const red = factoryState.estop || factoryState.faultTrip;
      const yellow = !red && (!isActive || !factoryState.safe || !!factoryState.reversingTo);
      const green = !red && isActive && factoryState.safe && !factoryState.reversingTo;
      updateAndon(red, yellow, green);

      if (type === "conveyor") {
        if (s1LedMat) {
          s1LedMat.color.setHex(factoryState.sensorActive ? 0x10b981 : 0x334155);
          s1LedMat.emissive.setHex(factoryState.sensorActive ? 0x10b981 : 0x000000);
        }
        if (pusherRodGroup) {
          pusherRodGroup.position.z = -0.1 + Math.min(1, (factoryState.pusherExt || 0) / 32) * 0.55;
        }
        // Sincroniza peças 3D
        const list = factoryState.parts || [];
        partMeshes.forEach((m, idx) => {
          const p = list[idx];
          if (!p) {
            m.visible = false;
            return;
          }
          m.visible = true;
          const xNorm = Math.max(0, Math.min(1, (p.x - 165) / 425));
          const x3 = -0.35 + xNorm * 3.25;
          const zNorm = Math.max(0, Math.min(1, (p.y - 124) / 86));
          const z3 = 0.35 + zNorm * 1.15;
          const isMetal = p.type === "METAL";
          m.material.color.setHex(isMetal ? 0xe2e8f0 : 0x0284c7);
          m.material.metalness = isMetal ? 0.85 : 0.15;
          m.material.roughness = isMetal ? 0.2 : 0.45;
          m.position.set(x3, 1.21 - zNorm * 0.45, z3);
        });
      }

      if (type === "motor") {
        if (k1CoilMat) {
          k1CoilMat.color.setHex(factoryState.k1 ? 0x10b981 : 0x64748b);
          k1CoilMat.emissive.setHex(factoryState.k1 ? 0x10b981 : 0x000000);
        }
        if (k2CoilMat) {
          k2CoilMat.color.setHex(factoryState.k2 ? 0x38bdf8 : 0x64748b);
          k2CoilMat.emissive.setHex(factoryState.k2 ? 0x0284c7 : 0x000000);
        }
        if (k1Arm) k1Arm.position.z = factoryState.k1 ? 0.08 : 0.14;
        if (k2Arm) k2Arm.position.z = factoryState.k2 ? 0.08 : 0.14;
      }

      if (type === "tank") {
        const pct = Math.max(0.02, Math.min(1, (factoryState.level || 0) / 100));
        if (waterCol && waterCap) {
          waterCol.scale.y = pct;
          waterCol.position.y = 0.38 + (pct * 1.9) / 2;
          waterCap.position.y = 0.38 + pct * 1.9 + 0.006;
        }
        if (lslLedMat) {
          const on = factoryState.level >= 25;
          lslLedMat.emissive.setHex(on ? 0x38bdf8 : 0x000000);
        }
        if (lshLedMat) {
          const on = factoryState.level >= 85;
          lshLedMat.emissive.setHex(on ? 0xf59e0b : 0x000000);
        }
        if (dischargePipeMat) {
          dischargePipeMat.color.setHex(factoryState.pumpRunning ? 0x0ea5e9 : 0x64748b);
        }
        if (outletPipeMat) {
          outletPipeMat.color.setHex(factoryState.valveOpen ? 0x0ea5e9 : 0x64748b);
        }
        if (xv1RingMat) {
          xv1RingMat.color.setHex(factoryState.valveOpen ? 0x10b981 : 0xef4444);
          xv1RingMat.emissive.setHex(factoryState.valveOpen ? 0x059669 : 0x7f1d1d);
        }
      }
      if (typeof wake === "function") wake();
    }

    setState({});

    // --- ORBIT + RAYCASTING CLIQUE / HOVER ---
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const hoverBox = wrap.querySelector("#hud3d-hover");
    let dragging = false;
    let moved = false;
    let lastX = 0;
    let lastY = 0;

    function updateRay(clientX, clientY) {
      const r = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - r.left) / r.width) * 2 - 1;
      pointer.y = -((clientY - r.top) / r.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(scene.children, true);
      return hits.find((hit) => hit.object && hit.object.userData && hit.object.userData.partId) || null;
    }

    let lastHoverTs = 0;

    const onDown = (e) => {
      camGoal = null;
      dragging = true;
      moved = false;
      lastX = e.clientX;
      lastY = e.clientY;
      wake();
    };

    const onMove = (e) => {
      if (dragging) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
        yaw -= dx * 0.008;
        pitch = Math.max(0.15, Math.min(1.15, pitch + dy * 0.007));
        lastX = e.clientX;
        lastY = e.clientY;
        updateCam();
        wake();
        return;
      }
      if (!isFactory && opts.onInteract) {
        const nowTs = performance.now();
        if (nowTs - lastHoverTs < 40) return;
        lastHoverTs = nowTs;
        const hit = updateRay(e.clientX, e.clientY);
        if (hit) {
          renderer.domElement.style.cursor = "pointer";
          hoverBox.textContent = hit.object.userData.partLabel;
          hoverBox.classList.remove("hidden");
          return;
        }
      }
      renderer.domElement.style.cursor = "grab";
      hoverBox.classList.add("hidden");
    };

    const onUp = (e) => {
      if (dragging && !moved && !isFactory && opts.onInteract) {
        const hit = updateRay(e.clientX, e.clientY);
        if (hit) opts.onInteract(hit.object.userData.partId);
      }
      dragging = false;
    };

    const onWheel = (e) => {
      e.preventDefault();
      camGoal = null;
      dist = Math.max(2.4, Math.min(13.0, dist + e.deltaY * 0.005));
      updateCam();
      wake();
    };

    const dom = renderer.domElement;
    dom.addEventListener("pointerdown", onDown);
    global.addEventListener("pointermove", onMove);
    global.addEventListener("pointerup", onUp);
    dom.addEventListener("wheel", onWheel, { passive: false });

    const resizeFn = () => {
      const nw = Math.max(280, containerEl.clientWidth || 680);
      if (fill) heightPx = Math.max(360, containerEl.clientHeight || heightPx);
      applyProjection(nw);
      renderer.setSize(nw, heightPx, !fill);
      wake();
    };
    global.addEventListener("resize", resizeFn);
    let ro = null;
    if (typeof global.ResizeObserver !== "undefined") {
      ro = new global.ResizeObserver(() => {
        requestAnimationFrame(resizeFn);
      });
      ro.observe(containerEl);
    }

    function wake() {
      if (disposed || rafId !== null) return;
      lastNow = performance.now();
      rafId = requestAnimationFrame(animate);
    }

    function animate(now) {
      rafId = null;
      if (disposed) return;
      // Limita Fábrica 3D a ~30 FPS estáveis quando rodando (corta uso de GPU/CPU pela metade; 60 FPS ao girar câmera!)
      const elapsedMs = now - lastNow;
      if (isFactory && !dragging && !camGoal && elapsedMs < 31) {
        rafId = requestAnimationFrame(animate);
        return;
      }
      const dt = Math.min(0.08, elapsedMs / 1000);
      lastNow = now;

      let stillMoving = dragging;

      // Câmera guiada (zoom suave até a peça)
      if (camGoal) {
        const k = 1 - Math.exp(-dt * 6.5);
        look.x += (camGoal.lx - look.x) * k;
        look.y += (camGoal.ly - look.y) * k;
        look.z += (camGoal.lz - look.z) * k;
        yaw += (camGoal.yaw - yaw) * k;
        pitch += (camGoal.pitch - pitch) * k;
        dist += (camGoal.dist - dist) * k;
        const err =
          Math.abs(camGoal.lx - look.x) + Math.abs(camGoal.ly - look.y) + Math.abs(camGoal.lz - look.z) +
          Math.abs(camGoal.yaw - yaw) + Math.abs(camGoal.pitch - pitch) + Math.abs(camGoal.dist - dist);
        if (err < 0.004) {
          look.x = camGoal.lx; look.y = camGoal.ly; look.z = camGoal.lz;
          yaw = camGoal.yaw; pitch = camGoal.pitch; dist = camGoal.dist;
          camGoal = null;
        } else {
          stillMoving = true;
        }
        updateCam();
      }

      // Posições NR-12
      const targetB0Y = targetState.b0Ok ? 1.14 : 1.04;
      const dB0 = targetB0Y - b0Head.position.y;
      if (Math.abs(dB0) > 0.0015) {
        b0Head.position.y += dB0 * 0.18;
        stillMoving = true;
      } else {
        b0Head.position.y = targetB0Y;
      }

      const targetQ1Rot = targetState.q1On ? Math.PI / 2 : 0;
      const dQ1 = targetQ1Rot - q1Handle.rotation.z;
      if (Math.abs(dQ1) > 0.002) {
        q1Handle.rotation.z += dQ1 * 0.18;
        stillMoving = true;
      } else {
        q1Handle.rotation.z = targetQ1Rot;
      }

      if (animPart) {
        if (type === "conveyor") {
          const ty = targetState.fieldOk || isFactory ? 1.26 : 1.88;
          const d = ty - animPart.position.y;
          if (Math.abs(d) > 0.002) {
            animPart.position.y += d * 0.14;
            stillMoving = true;
          } else {
            animPart.position.y = ty;
          }
        } else if (type === "motor") {
          const tz = targetState.fieldOk ? -0.6 : -0.53;
          const d = tz - animPart.position.z;
          if (Math.abs(d) > 0.0015) {
            animPart.position.z += d * 0.18;
            stillMoving = true;
          } else {
            animPart.position.z = tz;
          }
        } else if (type === "tank") {
          const ry = targetState.fieldOk ? Math.PI * 1.2 : 0;
          const d = ry - animPart.rotation.y;
          if (Math.abs(d) > 0.003) {
            animPart.rotation.y += d * 0.12;
            stillMoving = true;
          } else {
            animPart.rotation.y = ry;
          }
        }
      }

      if (!isFactory && stillMoving) {
        renderer.shadowMap.needsUpdate = true;
      }

      // Animação contínua em Fábrica 3D (Missão 3) — dorme automaticamente quando máquina parada
      if (isFactory) {
        const activeMachine =
          factoryState.running ||
          factoryState.k1 ||
          factoryState.k2 ||
          factoryState.pumpRunning ||
          Math.abs(factoryState.actualRpm || 0) > 1 ||
          !!factoryState.reversingTo ||
          (factoryState.parts && factoryState.parts.length > 0);
        if (activeMachine) stillMoving = true;

        if (type === "conveyor" && factoryState.running && !factoryState.estop && !factoryState.faultTrip) {
          const spd = (factoryState.freq / 45) * 0.55 * factoryState.dir;
          conveyorCleats.forEach((c) => {
            c.userData.offset = (c.userData.offset + dt * spd + 1) % 1;
            c.position.x = -0.35 + c.userData.offset * 3.2;
          });
          const rotDelta = dt * factoryState.freq * 0.16 * factoryState.dir;
          if (rollerL) rollerL.rotation.z -= rotDelta;
          if (rollerR) rollerR.rotation.z -= rotDelta;
          if (convFan) convFan.rotation.z += rotDelta * 2;
        }

        if (type === "motor" && motorPulley && Math.abs(factoryState.actualRpm || 0) > 0.5) {
          motorPulley.rotation.x += dt * ((factoryState.actualRpm || 0) / 60) * 0.7;
        }

        if (type === "tank" && pumpRotor && factoryState.pumpRunning && !factoryState.estop && !factoryState.faultTrip) {
          pumpRotor.rotation.z -= dt * (factoryState.freq * 0.25);
        }

        const overHz =
          (factoryState.running || factoryState.k1 || factoryState.k2 || factoryState.pumpRunning) &&
          factoryState.freq > 50 &&
          !factoryState.estop &&
          !factoryState.faultTrip;
        motorShakeGroup.position.x = overHz ? Math.sin(now * 0.08) * 0.018 : 0;
        motorShakeGroup.position.z = overHz ? Math.cos(now * 0.1) * 0.015 : 0;
      }

      renderer.render(scene, camera);
      if (stillMoving) {
        rafId = requestAnimationFrame(animate);
      }
    }
    wake();

    return {
      setState,
      setFactoryState,
      focus,
      dispose() {
        disposed = true;
        if (rafId) cancelAnimationFrame(rafId);
        if (ro) ro.disconnect();
        dom.removeEventListener("pointerdown", onDown);
        global.removeEventListener("pointermove", onMove);
        global.removeEventListener("pointerup", onUp);
        dom.removeEventListener("wheel", onWheel);
        global.removeEventListener("resize", resizeFn);
        disposeScene(scene);
        renderer.dispose();
      }
    };
  }

  /* =========================================================================
     2. MODELO 3D INTERATIVO DO CLP CPU 1215C EM FUNDO BRANCO (MISSÃO 2)
     ========================================================================= */
  function mountPlc3DInner(containerEl, opts = {}) {
    const isFill = !!opts.fill;
    let insetRight = opts.insetRight || 0;
    let heightPx = isFill ? Math.max(360, containerEl.clientHeight || global.innerHeight - 56) : opts.height || 390;
    const hotspotDefs = opts.hotspots || [];
    containerEl.innerHTML = "";

    const wrap = document.createElement("div");
    wrap.className = "viewport-3d-wrap plc3d-studio" + (isFill ? " fill-3d" : "");
    wrap.innerHTML = `
      <div class="viewport-3d-hud">
        <div class="hud3d-left">
          <span class="badge bg-primary">CLP 3D • CPU 1215C</span>
          <span class="hud3d-hint">Arraste para girar • Clique no CLP para configurar Tags</span>
        </div>
        <button type="button" id="plc3d-reset" class="hud3d-reset-btn" title="Centralizar CLP">↺ Centralizar</button>
      </div>
      <div id="plc3d-hover" class="hud3d-hover hidden">Clique no CLP para abrir o próximo passo</div>
      <div class="plc-hotspot-layer">
        ${hotspotDefs
          .map(
            (hs, i) => `<button type="button" id="hs-${hs.id}" class="plc-hotspot locked" data-hs="${hs.id}">
              <span class="hs-num">${i + 1}</span><span class="hs-label">${hs.label}</span>
            </button>`
          )
          .join("")}
      </div>
    `;
    containerEl.appendChild(wrap);

    const hsEls = hotspotDefs.map((hs) => wrap.querySelector(`#hs-${hs.id}`));
    hsEls.forEach((el) => {
      if (!el) return;
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        if (opts.onHotspot) opts.onHotspot(el.dataset.hs);
      });
    });

    const setup = createRenderer(containerEl, heightPx, isFill ? 0xeef2f7 : 0xffffff, false);
    if (!setup) {
      containerEl.innerHTML = `<div class="p-3 text-center text-secondary small">CLP 3D indisponível</div>`;
      return { setLeds() {}, setHotspots() {}, setInset() {}, dispose() {} };
    }

    const THREE = global.THREE;
    const { renderer, w, h } = setup;
    wrap.insertBefore(renderer.domElement, wrap.firstChild);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = isFill ? "100%" : `${heightPx}px`;
    renderer.domElement.style.display = "block";
    renderer.domElement.style.borderRadius = isFill ? "0" : "12px";
    renderer.domElement.style.cursor = "grab";

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(isFill ? 0xeef2f7 : 0xffffff);
    let rafId = null;
    let disposed = false;
    let curW = w;
    const camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 50);
    let yaw = 0.16;
    let pitch = 0.11;
    const camR = isFill ? 7.4 : 4.2;

    function applyProjection() {
      if (insetRight > 0) {
        camera.aspect = (curW + insetRight) / heightPx;
        camera.setViewOffset(curW + insetRight, heightPx, insetRight, 0, curW, heightPx);
      } else {
        camera.clearViewOffset();
        camera.aspect = curW / heightPx;
        camera.updateProjectionMatrix();
      }
    }
    applyProjection();

    function updateCam() {
      const r = camR;
      camera.position.set(r * Math.sin(yaw) * Math.cos(pitch), r * Math.sin(pitch) + 0.05, r * Math.cos(yaw) * Math.cos(pitch));
      camera.lookAt(0, 0, 0);
    }
    updateCam();

    const resetBtn = wrap.querySelector("#plc3d-reset");
    if (resetBtn) {
      resetBtn.onclick = () => {
        yaw = 0.16;
        pitch = 0.11;
        updateCam();
        if (typeof requestRender === "function") requestRender();
      };
    }

    scene.add(new THREE.HemisphereLight(0xffffff, 0xe2e8f0, 1.15));
    const dl = new THREE.DirectionalLight(0xffffff, 1.2);
    dl.position.set(3, 5, 6);
    scene.add(dl);
    const fill = new THREE.DirectionalLight(0xe0f2fe, 0.45);
    fill.position.set(-4, 2, 3);
    scene.add(fill);

    // Trilho DIN metálico atrás
    if (isFill) {
      // Contexto de painel elétrico: placa de montagem, canaletas, fonte 24V e disjuntores
      const plate = new THREE.Mesh(
        new THREE.BoxGeometry(8.4, 4.9, 0.06),
        makeMat(THREE, { color: 0xd8dee6, metalness: 0.55, roughness: 0.42 })
      );
      plate.position.z = -0.66;
      scene.add(plate);
      const ductMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.7 });
      [1.72, -1.72].forEach((y) => {
        const duct = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.42, 0.5), ductMat);
        duct.position.set(0, y, -0.38);
        scene.add(duct);
      });
      const psu = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 1.5, 0.8),
        makeMat(THREE, { color: 0x94a3b8, metalness: 0.5, roughness: 0.35 })
      );
      psu.position.set(-2.35, 0, -0.1);
      scene.add(psu);
      const psuLed = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.06, 0.04),
        makeMat(THREE, { color: 0x10b981, emissive: 0x10b981 })
      );
      psuLed.position.set(-2.35, 0.5, 0.32);
      scene.add(psuLed);
      const brkMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
      const brkHandleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b });
      for (let i = 0; i < 3; i++) {
        const brk = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.2, 0.72), brkMat);
        brk.position.set(1.95 + i * 0.38, 0, -0.14);
        scene.add(brk);
        const hd = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.12), brkHandleMat);
        hd.position.set(1.95 + i * 0.38, 0.08, 0.26);
        scene.add(hd);
      }
    }
    const dinRail = new THREE.Mesh(
      new THREE.BoxGeometry(isFill ? 6.2 : 3.6, 0.48, 0.1),
      makeMat(THREE, { color: 0xcbd5e1, metalness: 0.78, roughness: 0.28 })
    );
    dinRail.position.z = -0.54;
    scene.add(dinRail);

    // Grupo principal clicável do CLP
    const plcRoot = new THREE.Group();
    scene.add(plcRoot);

    // Corpo principal cinza claro Siemens
    const plcBody = new THREE.Mesh(
      new THREE.BoxGeometry(2.48, 1.96, 0.94),
      makeMat(THREE, { color: 0xd1d5db, roughness: 0.42, metalness: 0.15 })
    );
    plcRoot.add(plcBody);

    // Face frontal impressa com CanvasTexture nítida
    const faceMat = new THREE.MeshStandardMaterial({ map: makePlcFaceTexture(), roughness: 0.45 });
    const frontFace = new THREE.Mesh(new THREE.PlaneGeometry(2.44, 1.88), faceMat);
    frontFace.position.set(0, 0, 0.475);
    plcRoot.add(frontFace);

    // Tampas superior e inferior grafite-escuro + parafusos dos bornes
    const capMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.55 });
    const topCover = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.36, 0.14), capMat);
    topCover.position.set(0, 0.84, 0.45);
    plcRoot.add(topCover);

    const botCover = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.36, 0.14), capMat);
    botCover.position.set(0, -0.84, 0.45);
    plcRoot.add(botCover);

    // Fileira de parafusos prateados superiores/inferiores
    const screwMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.85, roughness: 0.25 });
    for (let s = 0; s < 10; s++) {
      const sx = -0.95 + s * 0.21;
      const sc1 = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.04, 10), screwMat);
      sc1.rotation.x = Math.PI / 2;
      sc1.position.set(sx, 0.78, 0.52);
      plcRoot.add(sc1);

      const sc2 = sc1.clone();
      sc2.position.set(sx, -0.78, 0.52);
      plcRoot.add(sc2);
    }

    // LEDs físicos 3D
    function makeLed(x, y, hex) {
      const mat = new THREE.MeshStandardMaterial({ color: hex, emissive: 0x000000 });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, 0.05), mat);
      mesh.position.set(x, y, 0.48);
      plcRoot.add(mesh);
      return mat;
    }

    const ledRun = makeLed(-1.06, 0.21, 0xf59e0b);
    const ledErr = makeLed(-1.06, 0.06, 0x64748b);
    const ledMaint = makeLed(-1.06, -0.09, 0xf59e0b);
    ledMaint.emissive.setHex(0xb45309);

    const inLeds = [0, 1, 2, 3, 4, 5].map((i) => makeLed(0.18 + i * 0.16, 0.45, 0x64748b));
    const outLeds = [0, 1, 2, 3].map((i) => makeLed(0.18 + i * 0.16, -0.46, 0x64748b));

    // Portas RJ45 PROFINET na base
    [-0.58, -0.22].forEach((px) => {
      const rj = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.16), new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8 }));
      rj.position.set(px, -0.94, 0.46);
      plcRoot.add(rj);
    });

    tagInteractive(plcRoot, "plc", "Clique no CLP para configurar Tags & IP");

    function setLeds({ run = false, err = false, inputs = [], outputs = [] }) {
      ledRun.color.setHex(run ? 0x10b981 : 0xf59e0b);
      ledRun.emissive.setHex(run ? 0x10b981 : 0x92400e);
      ledErr.color.setHex(err ? 0xef4444 : 0x64748b);
      ledErr.emissive.setHex(err ? 0xef4444 : 0x000000);
      inLeds.forEach((m, i) => {
        const on = !!inputs[i];
        m.color.setHex(on ? 0x10b981 : 0x64748b);
        m.emissive.setHex(on ? 0x10b981 : 0x000000);
      });
      outLeds.forEach((m, i) => {
        const on = !!outputs[i];
        m.color.setHex(on ? 0x0284c7 : 0x64748b);
        m.emissive.setHex(on ? 0x0ea5e9 : 0x000000);
      });
      if (typeof requestRender === "function") requestRender();
    }

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const hoverBox = wrap.querySelector("#plc3d-hover");
    let drag = false;
    let moved = false;
    let lx = 0;
    let ly = 0;
    const dom = renderer.domElement;

    function hitPlc(clientX, clientY) {
      const r = dom.getBoundingClientRect();
      pointer.x = ((clientX - r.left) / r.width) * 2 - 1;
      pointer.y = -((clientY - r.top) / r.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(plcRoot.children, true);
      return hits.length > 0;
    }

    let lastPlcHoverTs = 0;

    const down = (e) => {
      drag = true;
      moved = false;
      lx = e.clientX;
      ly = e.clientY;
    };
    const move = (e) => {
      if (drag) {
        const dx = e.clientX - lx;
        const dy = e.clientY - ly;
        if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
        yaw -= dx * 0.011;
        if (isFill) yaw = Math.max(-0.95, Math.min(0.95, yaw));
        pitch = Math.max(-0.45, Math.min(0.55, pitch + dy * 0.01));
        lx = e.clientX;
        ly = e.clientY;
        updateCam();
        requestRender();
        return;
      }
      const nowTs = performance.now();
      if (nowTs - lastPlcHoverTs < 45) return;
      lastPlcHoverTs = nowTs;
      if (opts.onClickPlc && hitPlc(e.clientX, e.clientY)) {
        dom.style.cursor = "pointer";
        if (hoverBox) hoverBox.classList.remove("hidden");
      } else {
        dom.style.cursor = "grab";
        if (hoverBox) hoverBox.classList.add("hidden");
      }
    };
    const up = (e) => {
      if (drag && !moved && opts.onClickPlc && hitPlc(e.clientX, e.clientY)) {
        opts.onClickPlc();
      }
      drag = false;
    };

    dom.addEventListener("pointerdown", down);
    global.addEventListener("pointermove", move);
    global.addEventListener("pointerup", up);

    const resizeFn = () => {
      curW = Math.max(240, containerEl.clientWidth || 380);
      if (isFill) heightPx = Math.max(360, containerEl.clientHeight || heightPx);
      applyProjection();
      renderer.setSize(curW, heightPx, !isFill);
      requestRender();
    };
    global.addEventListener("resize", resizeFn);
    let ro = null;
    if (typeof global.ResizeObserver !== "undefined") {
      ro = new global.ResizeObserver(() => {
        requestAnimationFrame(resizeFn);
      });
      ro.observe(containerEl);
    }

    // Renderização 100% sob demanda (0 FPS em repouso, 0% uso de GPU/CPU quando parado!)
    const projVec = new THREE.Vector3();
    function placeHotspots() {
      if (!hotspotDefs.length) return;
      plcRoot.updateMatrixWorld();
      hotspotDefs.forEach((hs, i) => {
        const el = hsEls[i];
        if (!el) return;
        projVec.set(hs.anchor[0], hs.anchor[1], hs.anchor[2]).applyMatrix4(plcRoot.matrixWorld).project(camera);
        const x = (projVec.x * 0.5 + 0.5) * curW;
        const y = (-projVec.y * 0.5 + 0.5) * heightPx;
        el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -50%)`;
      });
    }
    function requestRender() {
      if (disposed || rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        if (disposed) return;
        renderer.render(scene, camera);
        placeHotspots();
      });
    }
    requestRender();

    return {
      setLeds,
      setHotspots(states) {
        hsEls.forEach((el) => {
          if (!el) return;
          const st = states[el.dataset.hs] || "locked";
          el.className = `plc-hotspot ${st}`;
          el.disabled = st === "locked";
        });
      },
      setInset(px) {
        insetRight = px || 0;
        applyProjection();
        requestRender();
      },
      dispose() {
        disposed = true;
        if (rafId) cancelAnimationFrame(rafId);
        if (ro) ro.disconnect();
        dom.removeEventListener("pointerdown", down);
        global.removeEventListener("pointermove", move);
        global.removeEventListener("pointerup", up);
        global.removeEventListener("resize", resizeFn);
        disposeScene(scene);
        renderer.dispose();
      }
    };
  }

  function mountPlant3D(containerEl, type, opts = {}) {
    if (typeof global.THREE !== "undefined") {
      return mountPlant3DInner(containerEl, type, opts);
    }
    let real = null;
    let canceled = false;
    let pendingState = null;
    let pendingFactory = null;
    let pendingFocus = null;
    if (containerEl) {
      containerEl.innerHTML = `<div class="p-4 text-center text-secondary small">Carregando ambiente 3D...</div>`;
    }
    ensureThree()
      .then(() => {
        if (canceled || !containerEl) return;
        real = mountPlant3DInner(containerEl, type, opts);
        if (pendingState) real.setState(pendingState);
        if (pendingFactory) real.setFactoryState(pendingFactory);
        if (pendingFocus) real.focus(pendingFocus);
      })
      .catch(() => {
        if (!canceled && containerEl) {
          containerEl.innerHTML = `<div class="p-4 text-center text-secondary small">Falha ao carregar motor 3D (verifique a conexão).</div>`;
        }
      });
    return {
      setState(s) {
        if (real) real.setState(s);
        else pendingState = Object.assign(pendingState || {}, s);
      },
      setFactoryState(s) {
        if (real) real.setFactoryState(s);
        else pendingFactory = Object.assign(pendingFactory || {}, s);
      },
      focus(id) {
        if (real) real.focus(id);
        else pendingFocus = id;
      },
      dispose() {
        canceled = true;
        if (real) real.dispose();
      }
    };
  }

  function mountPlc3D(containerEl, opts = {}) {
    if (typeof global.THREE !== "undefined") {
      return mountPlc3DInner(containerEl, opts);
    }
    let real = null;
    let canceled = false;
    let pendingLeds = null;
    let pendingHotspots = null;
    let pendingInset = null;
    if (containerEl) {
      containerEl.innerHTML = `<div class="p-4 text-center text-secondary small">Carregando CLP 3D...</div>`;
    }
    ensureThree()
      .then(() => {
        if (canceled || !containerEl) return;
        real = mountPlc3DInner(containerEl, opts);
        if (pendingLeds) real.setLeds(pendingLeds);
        if (pendingHotspots) real.setHotspots(pendingHotspots);
        if (pendingInset !== null) real.setInset(pendingInset);
      })
      .catch(() => {
        if (!canceled && containerEl) {
          containerEl.innerHTML = `<div class="p-4 text-center text-secondary small">Falha ao carregar CLP 3D (verifique a conexão).</div>`;
        }
      });
    return {
      setLeds(l) {
        if (real) real.setLeds(l);
        else pendingLeds = l;
      },
      setHotspots(h) {
        if (real) real.setHotspots(h);
        else pendingHotspots = h;
      },
      setInset(px) {
        if (real) real.setInset(px);
        else pendingInset = px;
      },
      dispose() {
        canceled = true;
        if (real) real.dispose();
      }
    };
  }

  Lab.Models3D = {
    mountPlant3D,
    mountPlc3D,
    preload: () => {
      ensureThree().catch(() => {});
    },
    isLiteMode,
    setLiteMode,
    toggleLiteMode
  };
})(window);
