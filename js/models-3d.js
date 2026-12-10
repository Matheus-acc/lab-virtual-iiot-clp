(function (global) {
  const Lab = (global.LabIIoT = global.LabIIoT || {});

  function createRenderer(containerEl, heightPx) {
    if (typeof global.THREE === "undefined") return null;
    const THREE = global.THREE;
    try {
      const w = Math.max(280, containerEl.clientWidth || 640);
      const h = heightPx || 340;
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 2));
      renderer.setSize(w, h);
      renderer.setClearColor(0x050b16, 1);
      return { renderer, w, h };
    } catch {
      return null;
    }
  }

  function tagInteractive(obj, partId, label) {
    obj.traverse((child) => {
      child.userData.partId = partId;
      child.userData.partLabel = label;
    });
    return obj;
  }

  /* =========================================================================
     1. MODELO 3D INTERATIVO DA PLANTA + PAINEL NR-12 (MISSÃO 1)
     ========================================================================= */
  function mountPlant3D(containerEl, type, opts = {}) {
    containerEl.innerHTML = "";
    const wrap = document.createElement("div");
    wrap.className = "viewport-3d-wrap";
    wrap.innerHTML = `
      <div class="viewport-3d-hud">
        <span class="badge bg-info text-dark">3D INTERATIVO</span>
        <span id="hud3d-hint" class="hud3d-hint">Arraste para girar 360° • Clique nas peças para operar</span>
      </div>
      <div id="hud3d-hover" class="hud3d-hover hidden"></div>
    `;
    containerEl.appendChild(wrap);

    const setup = createRenderer(containerEl, 330);
    if (!setup) {
      const fb = document.createElement("div");
      fb.className = "p-4 text-center text-secondary small";
      fb.textContent = "Visualização 3D indisponível neste navegador — use os controles do quadro abaixo.";
      wrap.appendChild(fb);
      return { setState() {}, dispose() {} };
    }

    const THREE = global.THREE;
    const { renderer, w, h } = setup;
    wrap.insertBefore(renderer.domElement, wrap.firstChild);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "330px";
    renderer.domElement.style.display = "block";
    renderer.domElement.style.borderRadius = "12px";

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x050b16, 0.045);

    const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 100);
    let yaw = 0.55;
    let pitch = 0.48;
    let dist = 8.4;

    function updateCam() {
      camera.position.x = dist * Math.sin(yaw) * Math.cos(pitch);
      camera.position.y = dist * Math.sin(pitch) + 1.0;
      camera.position.z = dist * Math.cos(yaw) * Math.cos(pitch);
      camera.lookAt(0, 0.65, 0);
    }
    updateCam();

    // Iluminação industrial azul + branca
    scene.add(new THREE.HemisphereLight(0x7dd3fc, 0x0b1220, 0.9));
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.35);
    keyLight.position.set(5, 8, 6);
    scene.add(keyLight);
    const rimLight = new THREE.PointLight(0x38bdf8, 1.8, 18);
    rimLight.position.set(-4, 4, -3);
    scene.add(rimLight);

    // Chão quadriculado de fábrica
    const grid = new THREE.GridHelper(16, 20, 0x1d4ed8, 0x13223d);
    scene.add(grid);
    const basePlate = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 0.14, 4.2),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7, metalness: 0.4 })
    );
    basePlate.position.y = 0.07;
    scene.add(basePlate);

    // --- 1) PEDESTAL COGUMELO B0 ---
    const b0Group = new THREE.Group();
    b0Group.position.set(-2.6, 0.14, 1.15);
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.18, 0.9, 16),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5 })
    );
    ped.position.y = 0.45;
    b0Group.add(ped);
    const yellowBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.16, 0.45),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 })
    );
    yellowBox.position.y = 0.95;
    b0Group.add(yellowBox);
    const b0Head = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.14, 0.14, 20),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x450a0a, roughness: 0.35 })
    );
    b0Head.position.y = 1.04;
    b0Group.add(b0Head);
    tagInteractive(b0Group, "b0", "1. Cogumelo B0 (Emergência) — Clique para destravar");
    scene.add(b0Group);

    // --- 2) QUADRO ELÉTRICO + SECCIONADORA Q1 + RELÉ K_NR12 + MINI CLP ---
    const cabGroup = new THREE.Group();
    cabGroup.position.set(-1.3, 0.14, -0.95);
    const cabBody = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 1.9, 0.7),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.45 })
    );
    cabBody.position.y = 0.95;
    cabGroup.add(cabBody);
    scene.add(cabGroup);

    // Chave Q1 na esquerda do quadro
    const q1Group = new THREE.Group();
    q1Group.position.set(-1.95, 1.25, -0.58);
    const q1Base = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.42, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xfacc15 })
    );
    q1Group.add(q1Base);
    const q1Handle = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.09, 0.12),
      new THREE.MeshStandardMaterial({ color: 0xdc2626 })
    );
    q1Handle.position.z = 0.07;
    q1Group.add(q1Handle);
    tagInteractive(q1Group, "q1", "3. Chave Geral Q1 (0 → I) — Clique para energizar");
    scene.add(q1Group);

    // Relé K_NR12 no centro do quadro
    const relayGroup = new THREE.Group();
    relayGroup.position.set(-1.3, 1.25, -0.58);
    const relayBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.56, 0.12),
      new THREE.MeshStandardMaterial({ color: 0xb91c1c })
    );
    relayGroup.add(relayBox);
    const relayLedMat = new THREE.MeshStandardMaterial({ color: 0x334155, emissive: 0x000000 });
    const relayLed = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 12), relayLedMat);
    relayLed.position.set(0, 0.16, 0.08);
    relayGroup.add(relayLed);
    const blueBtn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.08, 16),
      new THREE.MeshStandardMaterial({ color: 0x2563eb, emissive: 0x1d4ed8 })
    );
    blueBtn.rotation.x = Math.PI / 2;
    blueBtn.position.set(0, -0.1, 0.08);
    relayGroup.add(blueBtn);
    tagInteractive(relayGroup, "relay", "4. Relé NR-12 (Botão Azul RST) — Clique para rearmar");
    scene.add(relayGroup);

    // Mini CLP no quadro com tela que acende
    const plcScreenMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x000000 });
    const plcUnit = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.56, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x334155 })
    );
    plcUnit.position.set(-0.68, 1.25, -0.58);
    scene.add(plcUnit);
    const plcScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.22), plcScreenMat);
    plcScreen.position.set(-0.68, 1.32, -0.51);
    scene.add(plcScreen);

    // --- 3) EQUIPAMENTO PRINCIPAL 3D (CONFORME O CAPÍTULO) ---
    const fieldGroup = new THREE.Group();
    let animPart = null; // peça que se move quando fieldOk muda
    let secondaryMat = null;

    if (type === "conveyor") {
      // Esteira 3D com motor, caixas e grade acrílica deslizante
      const beltFrame = new THREE.Mesh(
        new THREE.BoxGeometry(3.4, 0.28, 1.15),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.4 })
      );
      beltFrame.position.set(1.25, 0.9, 0.35);
      scene.add(beltFrame);

      const beltTop = new THREE.Mesh(
        new THREE.BoxGeometry(3.3, 0.06, 0.98),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 })
      );
      beltTop.position.set(1.25, 1.07, 0.35);
      scene.add(beltTop);

      // Pés da esteira
      [
        [-0.25, 0.45, -0.12],
        [-0.25, 0.45, 0.82],
        [2.75, 0.45, -0.12],
        [2.75, 0.45, 0.82]
      ].forEach(([lx, ly, lz]) => {
        const leg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.06, 0.78, 10),
          new THREE.MeshStandardMaterial({ color: 0x475569 })
        );
        leg.position.set(lx, ly, lz);
        scene.add(leg);
      });

      // Caixas na esteira
      const box1 = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.34, 0.42),
        new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.7 })
      );
      box1.position.set(0.35, 1.27, 0.35);
      scene.add(box1);
      const box2 = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.3, 0.38),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.3 })
      );
      box2.position.set(1.45, 1.25, 0.35);
      scene.add(box2);

      // Motor acoplado
      const convMotor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.24, 0.56, 16),
        new THREE.MeshStandardMaterial({ color: 0x1d4ed8, metalness: 0.5 })
      );
      convMotor.rotation.x = Math.PI / 2;
      convMotor.position.set(-0.2, 0.9, 1.15);
      scene.add(convMotor);

      // Grade acrílica móvel S_NR12 (clicável!)
      const guardMesh = new THREE.Mesh(
        new THREE.BoxGeometry(1.4, 0.75, 1.24),
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.38,
          roughness: 0.2
        })
      );
      guardMesh.position.set(2.15, 1.48, 0.35); // começa aberta/levantada
      fieldGroup.add(guardMesh);
      animPart = guardMesh;
      tagInteractive(fieldGroup, "field", "2. Grade Acrílica S_NR12 — Clique para fechar");
      scene.add(fieldGroup);
    } else if (type === "motor") {
      // Motor Trifásico 380V detalhado + Relé Térmico FT1
      const motorBase = new THREE.Mesh(
        new THREE.BoxGeometry(1.7, 0.2, 1.3),
        new THREE.MeshStandardMaterial({ color: 0x334155 })
      );
      motorBase.position.set(1.4, 0.24, 0.35);
      scene.add(motorBase);

      const stator = new THREE.Mesh(
        new THREE.CylinderGeometry(0.62, 0.62, 1.35, 24),
        new THREE.MeshStandardMaterial({ color: 0x1e40af, metalness: 0.6, roughness: 0.35 })
      );
      stator.rotation.z = Math.PI / 2;
      stator.position.set(1.35, 0.98, 0.35);
      scene.add(stator);

      // Aletas de refrigeração
      for (let i = -2; i <= 2; i++) {
        const fin = new THREE.Mesh(
          new THREE.CylinderGeometry(0.68, 0.68, 0.05, 24),
          new THREE.MeshStandardMaterial({ color: 0x2563eb, metalness: 0.6 })
        );
        fin.rotation.z = Math.PI / 2;
        fin.position.set(1.35 + i * 0.22, 0.98, 0.35);
        scene.add(fin);
      }
      // Eixo
      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 0.6, 16),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.2 })
      );
      shaft.rotation.z = Math.PI / 2;
      shaft.position.set(2.25, 0.98, 0.35);
      scene.add(shaft);

      // Relé Térmico FT1 clicável
      const ft1Box = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 0.72, 0.45),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 })
      );
      ft1Box.position.set(0.35, 0.78, 1.25);
      fieldGroup.add(ft1Box);
      const ft1BtnMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x451a03 });
      const ft1Pin = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.18, 16), ft1BtnMat);
      ft1Pin.rotation.x = Math.PI / 2;
      ft1Pin.position.set(0.35, 0.85, 1.5);
      fieldGroup.add(ft1Pin);
      animPart = ft1Pin;
      secondaryMat = ft1BtnMat;
      tagInteractive(fieldGroup, "field", "2. Relé Térmico FT1 — Clique para rearmar");
      scene.add(fieldGroup);
    } else {
      // type === "tank": Tanque TQ-02 + Bomba + Válvula de Sucção V_SUC
      const tankShell = new THREE.Mesh(
        new THREE.CylinderGeometry(0.95, 0.95, 2.1, 24),
        new THREE.MeshStandardMaterial({ color: 0x64748b, transparent: true, opacity: 0.42, metalness: 0.7, roughness: 0.2 })
      );
      tankShell.position.set(1.75, 1.25, 0.1);
      scene.add(tankShell);

      const waterCol = new THREE.Mesh(
        new THREE.CylinderGeometry(0.86, 0.86, 0.5, 24),
        new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0369a1, transparent: true, opacity: 0.85 })
      );
      waterCol.position.set(1.75, 0.48, 0.1);
      scene.add(waterCol);

      // Tubo de sucção (muda de cor ao abrir válvula)
      secondaryMat = new THREE.MeshStandardMaterial({ color: 0x334155 });
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.9, 14), secondaryMat);
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(0.6, 0.45, 0.95);
      scene.add(pipe);

      // Bomba
      const pump = new THREE.Mesh(
        new THREE.CylinderGeometry(0.34, 0.34, 0.45, 18),
        new THREE.MeshStandardMaterial({ color: 0x1d4ed8, metalness: 0.5 })
      );
      pump.rotation.x = Math.PI / 2;
      pump.position.set(1.45, 0.45, 0.95);
      scene.add(pump);

      // Volante da Válvula de Sucção V_SUC (clicável!)
      const wheelGroup = new THREE.Group();
      wheelGroup.position.set(0.15, 0.82, 0.95);
      const wheelRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.28, 0.055, 12, 24),
        new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 })
      );
      wheelRing.rotation.x = Math.PI / 2;
      wheelGroup.add(wheelRing);
      const spoke = new THREE.Mesh(
        new THREE.BoxGeometry(0.52, 0.05, 0.05),
        new THREE.MeshStandardMaterial({ color: 0xcbd5e1 })
      );
      wheelGroup.add(spoke);
      fieldGroup.add(wheelGroup);
      animPart = wheelGroup;
      tagInteractive(fieldGroup, "field", "2. Válvula de Sucção V_SUC — Clique para abrir");
      scene.add(fieldGroup);
    }

    // --- CONTROLE DE ESTADO 3D ---
    const targetState = { b0Ok: false, fieldOk: false, q1On: false, relayOk: false };

    function setState(next) {
      Object.assign(targetState, next);
      relayLedMat.color.setHex(targetState.relayOk ? 0x10b981 : 0x334155);
      relayLedMat.emissive.setHex(targetState.relayOk ? 0x10b981 : 0x000000);
      plcScreenMat.color.setHex(targetState.relayOk ? 0x10b981 : targetState.q1On ? 0x38bdf8 : 0x0f172a);
      plcScreenMat.emissive.setHex(targetState.relayOk ? 0x059669 : targetState.q1On ? 0x0284c7 : 0x000000);
      if (type === "motor" && secondaryMat) {
        secondaryMat.color.setHex(targetState.fieldOk ? 0x10b981 : 0xf59e0b);
        secondaryMat.emissive.setHex(targetState.fieldOk ? 0x059669 : 0x451a03);
      }
      if (type === "tank" && secondaryMat) {
        secondaryMat.color.setHex(targetState.fieldOk ? 0x38bdf8 : 0x334155);
      }
    }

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
      return hits.find((h) => h.object && h.object.userData && h.object.userData.partId) || null;
    }

    const onDown = (e) => {
      dragging = true;
      moved = false;
      lastX = e.clientX;
      lastY = e.clientY;
    };

    const onMove = (e) => {
      if (dragging) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
        yaw -= dx * 0.008;
        pitch = Math.max(0.18, Math.min(1.15, pitch + dy * 0.007));
        lastX = e.clientX;
        lastY = e.clientY;
        updateCam();
        return;
      }
      const hit = updateRay(e.clientX, e.clientY);
      if (hit) {
        renderer.domElement.style.cursor = "pointer";
        hoverBox.textContent = hit.object.userData.partLabel;
        hoverBox.classList.remove("hidden");
      } else {
        renderer.domElement.style.cursor = "grab";
        hoverBox.classList.add("hidden");
      }
    };

    const onUp = (e) => {
      if (dragging && !moved) {
        const hit = updateRay(e.clientX, e.clientY);
        if (hit && opts.onInteract) {
          opts.onInteract(hit.object.userData.partId);
        }
      }
      dragging = false;
    };

    const onWheel = (e) => {
      e.preventDefault();
      dist = Math.max(5.2, Math.min(12.5, dist + e.deltaY * 0.005));
      updateCam();
    };

    const dom = renderer.domElement;
    dom.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    dom.addEventListener("wheel", onWheel, { passive: false });

    const onResize = () => {
      const nw = Math.max(280, containerEl.clientWidth || 640);
      camera.aspect = nw / 330;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, 330);
    };
    window.addEventListener("resize", onResize);

    // Loop de interpolação suave das peças 3D
    let rafId = null;
    function animate() {
      // B0 sobe quando destravado
      const targetB0Y = targetState.b0Ok ? 1.12 : 1.01;
      b0Head.position.y += (targetB0Y - b0Head.position.y) * 0.18;

      // Q1 gira 90 graus
      const targetQ1Rot = targetState.q1On ? Math.PI / 2 : 0;
      q1Handle.rotation.z += (targetQ1Rot - q1Handle.rotation.z) * 0.18;

      // Peça específica do campo
      if (animPart) {
        if (type === "conveyor") {
          const ty = targetState.fieldOk ? 1.25 : 1.72;
          animPart.position.y += (ty - animPart.position.y) * 0.14;
        } else if (type === "motor") {
          const tz = targetState.fieldOk ? 1.48 : 1.56;
          animPart.position.z += (tz - animPart.position.z) * 0.18;
        } else if (type === "tank") {
          const ry = targetState.fieldOk ? Math.PI * 1.2 : 0;
          animPart.rotation.y += (ry - animPart.rotation.y) * 0.12;
        }
      }

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    }
    rafId = requestAnimationFrame(animate);

    return {
      setState,
      dispose() {
        if (rafId) cancelAnimationFrame(rafId);
        dom.removeEventListener("pointerdown", onDown);
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        dom.removeEventListener("wheel", onWheel);
        window.removeEventListener("resize", onResize);
        renderer.dispose();
      }
    };
  }

  /* =========================================================================
     2. MODELO 3D INTERATIVO DO CLP CPU 1215C (COMPANION DA IDE TIA PORTAL)
     ========================================================================= */
  function mountPlc3D(containerEl) {
    containerEl.innerHTML = "";
    const setup = createRenderer(containerEl, 220);
    if (!setup) {
      containerEl.innerHTML = `<div class="p-3 text-center text-secondary small">CLP 3D indisponível</div>`;
      return { setLeds() {}, dispose() {} };
    }

    const THREE = global.THREE;
    const { renderer, w, h } = setup;
    containerEl.appendChild(renderer.domElement);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "220px";
    renderer.domElement.style.display = "block";
    renderer.domElement.style.borderRadius = "10px";
    renderer.domElement.style.cursor = "grab";

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, w / h, 0.1, 50);
    let yaw = 0.35;
    let pitch = 0.2;

    function updateCam() {
      const r = 4.6;
      camera.position.set(r * Math.sin(yaw) * Math.cos(pitch), r * Math.sin(pitch) + 0.15, r * Math.cos(yaw) * Math.cos(pitch));
      camera.lookAt(0, 0, 0);
    }
    updateCam();

    scene.add(new THREE.HemisphereLight(0xbae6fd, 0x0f172a, 1.1));
    const dl = new THREE.DirectionalLight(0xffffff, 1.3);
    dl.position.set(3, 5, 5);
    scene.add(dl);

    // Trilho DIN atrás do CLP
    const dinRail = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.45, 0.1),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.3 })
    );
    dinRail.position.z = -0.52;
    scene.add(dinRail);

    // Corpo do CLP estilo S7-1200 CPU 1215C
    const plcBody = new THREE.Mesh(
      new THREE.BoxGeometry(2.15, 1.75, 0.92),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.3 })
    );
    scene.add(plcBody);

    // Tampas frontais claras
    const topCover = new THREE.Mesh(
      new THREE.BoxGeometry(2.05, 0.36, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x334155 })
    );
    topCover.position.set(0, 0.66, 0.47);
    scene.add(topCover);

    const botCover = new THREE.Mesh(
      new THREE.BoxGeometry(2.05, 0.36, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x334155 })
    );
    botCover.position.set(0, -0.66, 0.47);
    scene.add(botCover);

    // Faixa central de LEDs
    function makeLed(x, y, hex) {
      const mat = new THREE.MeshStandardMaterial({ color: hex, emissive: 0x000000 });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.05), mat);
      mesh.position.set(x, y, 0.47);
      scene.add(mesh);
      return mat;
    }

    const ledRun = makeLed(-0.82, 0.25, 0x334155);
    const ledErr = makeLed(-0.62, 0.25, 0x334155);
    const ledMaint = makeLed(-0.42, 0.25, 0xf59e0b);
    ledMaint.emissive.setHex(0x92400e); // PWR aceso

    const inLeds = [0, 1, 2, 3, 4].map((i) => makeLed(-0.8 + i * 0.22, -0.05, 0x334155));
    const outLeds = [0, 1, 2, 3].map((i) => makeLed(-0.8 + i * 0.22, -0.3, 0x334155));

    // Porta Ethernet RJ45 na base
    const rj45 = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.2, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.8 })
    );
    rj45.position.set(0.65, -0.32, 0.47);
    scene.add(rj45);

    function setLeds({ run = false, err = false, inputs = [], outputs = [] }) {
      ledRun.color.setHex(run ? 0x10b981 : 0xf59e0b);
      ledRun.emissive.setHex(run ? 0x10b981 : 0x78350f);
      ledErr.color.setHex(err ? 0xef4444 : 0x334155);
      ledErr.emissive.setHex(err ? 0xef4444 : 0x000000);
      inLeds.forEach((m, i) => {
        const on = !!inputs[i];
        m.color.setHex(on ? 0x10b981 : 0x334155);
        m.emissive.setHex(on ? 0x10b981 : 0x000000);
      });
      outLeds.forEach((m, i) => {
        const on = !!outputs[i];
        m.color.setHex(on ? 0x38bdf8 : 0x334155);
        m.emissive.setHex(on ? 0x38bdf8 : 0x000000);
      });
    }

    // Drag 360°
    let drag = false;
    let lx = 0;
    let ly = 0;
    const dom = renderer.domElement;
    const down = (e) => { drag = true; lx = e.clientX; ly = e.clientY; };
    const move = (e) => {
      if (!drag) return;
      yaw -= (e.clientX - lx) * 0.012;
      pitch = Math.max(-0.5, Math.min(0.65, pitch + (e.clientY - ly) * 0.01));
      lx = e.clientX;
      ly = e.clientY;
      updateCam();
    };
    const up = () => { drag = false; };
    dom.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);

    let rafId = null;
    function animate() {
      if (!drag) {
        yaw += 0.003;
        updateCam();
      }
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    }
    rafId = requestAnimationFrame(animate);

    return {
      setLeds,
      dispose() {
        if (rafId) cancelAnimationFrame(rafId);
        dom.removeEventListener("pointerdown", down);
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        renderer.dispose();
      }
    };
  }

  Lab.Models3D = { mountPlant3D, mountPlc3D };
})(window);
