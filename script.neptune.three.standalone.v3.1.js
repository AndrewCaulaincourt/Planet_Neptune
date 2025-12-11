// script.neptune.three.standalone.v3.1.js
(function () {
  // -------------------------------------------------
  // 1. Подготовка
  // -------------------------------------------------
  const mount = document.getElementById("nep3d");
  if (!mount) {
    console.warn("[nep3d] <div id='nep3d'> не найден.");
    return;
  }
  if (!window.THREE) {
    console.error("[nep3d] THREE не найден. Подключи three.min.js раньше.");
    return;
  }
  const THREE = window.THREE;

  // ─── константы, которые нужны ВЕЗДЕ ─────────────────
  const NEPTUNE_TILT_RAD = THREE.MathUtils.degToRad(28.32); // наклон оси Нептуна

  // -------------------------------------------------
  // 2. GLTF loader (опционально)
  // -------------------------------------------------
  let gltfLoader = null;
  if (THREE.GLTFLoader) {
    gltfLoader = new THREE.GLTFLoader();
  } else {
    const s = document.createElement("script");
    s.src = "https://unpkg.com/three@0.128.0/examples/js/loaders/GLTFLoader.js";
    s.onload = () => {
      gltfLoader = new THREE.GLTFLoader();
      console.log("[nep3d] GLTFLoader подключен с CDN.");
    };
    document.head.appendChild(s);
  }

  // -------------------------------------------------
  // 3. Сцена, камера, рендерер
  // -------------------------------------------------
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b1126);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(mount.clientWidth, mount.clientHeight);
  mount.appendChild(renderer.domElement);

  if ("outputColorSpace" in renderer && THREE.SRGBColorSpace) {
    renderer.outputColorSpace = THREE.SRGBColorSpace;
  } else if ("outputEncoding" in renderer && THREE.sRGBEncoding) {
    renderer.outputEncoding = THREE.sRGBEncoding;
  }

  // камера будет крутиться вокруг пивота
  const camPivot = new THREE.Group();
  scene.add(camPivot);

  const camera = new THREE.PerspectiveCamera(
    55,
    mount.clientWidth / mount.clientHeight,
    0.1,
    1e9
  );
  camPivot.add(camera);

  // старт: подальше, чтобы видеть дальние орбиты
  let radius = 5000;
  let radiusT = 5000;
  const DIST_MIN = 1;
  const DIST_MAX = 100000;

  const pivotPosT = new THREE.Vector3(0, 0, 0);

  const camQuat = new THREE.Quaternion();
  const camQuatT = new THREE.Quaternion();
  const CAM_LERP = 0.15;

  // небольшой наклон
  const startTiltX = THREE.MathUtils.degToRad(65);
  const startTiltY = THREE.MathUtils.degToRad(5);
  const qx = new THREE.Quaternion().setFromAxisAngle(
    new THREE.Vector3(1, 0, 0),
    startTiltX
  );
  const qy = new THREE.Quaternion().setFromAxisAngle(
    new THREE.Vector3(0, 1, 0),
    startTiltY
  );
  const startQuat = new THREE.Quaternion().multiplyQuaternions(qy, qx);
  camQuat.copy(startQuat);
  camQuatT.copy(startQuat);

  function updateCamera() {
    radius += (radiusT - radius) * 0.08;
    camPivot.position.lerp(pivotPosT, 0.15);
    camQuat.slerp(camQuatT, CAM_LERP);

    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(camQuat);
    const camPos = camPivot.position
      .clone()
      .add(forward.clone().multiplyScalar(-radius));
    camera.position.copy(camPos);
    camera.quaternion.copy(camQuat);
  }

  // управление мышью
  const ROT_SPEED = 0.008;
  const vUp = new THREE.Vector3(0, 1, 0);
  const vRight = new THREE.Vector3(1, 0, 0);
  let dragging = false;
  let mode = "orbit";
  let last = { x: 0, y: 0 };

  renderer.domElement.addEventListener("mousedown", (e) => {
    dragging = true;
    last = { x: e.clientX, y: e.clientY };
    mode = e.shiftKey ? "pan" : "orbit";
  });
  window.addEventListener("mouseup", () => (dragging = false));
  window.addEventListener("mousemove", (e) => {
    if (!dragging) return;
    const dx = e.clientX - last.x;
    const dy = e.clientY - last.y;
    last = { x: e.clientX, y: e.clientY };

    if (mode === "orbit") {
      const qYaw = new THREE.Quaternion().setFromAxisAngle(vUp, dx * ROT_SPEED);
      const right = vRight.clone().applyQuaternion(camQuatT);
      const qPitch = new THREE.Quaternion().setFromAxisAngle(
        right,
        dy * ROT_SPEED
      );
      camQuatT.multiply(qYaw).multiply(qPitch);
    } else {
      const rect = renderer.domElement.getBoundingClientRect();
      const f = Math.tan((camera.fov * Math.PI) / 180 / 2);
      const scale = 2 * radiusT * f;
      const pan = new THREE.Vector3(
        (-dx / rect.width) * scale,
        (dy / rect.height) * scale,
        0
      );
      pan.applyQuaternion(camQuatT);
      pivotPosT.add(pan);
    }
  });

  renderer.domElement.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      const k = Math.exp(-0.0016 * e.deltaY);
      radiusT = Math.max(DIST_MIN, Math.min(DIST_MAX, radiusT * k));
    },
    { passive: false }
  );

  renderer.domElement.addEventListener("dblclick", () => {
    radiusT = 5000;
    pivotPosT.set(0, 0, 0);
    camQuatT.copy(startQuat);
  });

  // -------------------------------------------------
  // 4. Свет
  // -------------------------------------------------
  scene.add(new THREE.HemisphereLight(0xbcc7ff, 0x0b1126, 0.6));
  const dir = new THREE.DirectionalLight(0xffffff, 0.9);
  dir.position.set(1, 0.2, 0.6).normalize();
  scene.add(dir);

  // -------------------------------------------------
  // 5. Звёзды
  // -------------------------------------------------
  (function addStars() {
    const starGeo = new THREE.BufferGeometry();
    const starCount = 4000;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 50000 * (0.75 + Math.random() * 0.25);
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      starPos[i * 3 + 0] = r * Math.sin(ph) * Math.cos(th);
      starPos[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th);
      starPos[i * 3 + 2] = r * Math.cos(ph);
    }
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    scene.add(
      new THREE.Points(
        starGeo,
        new THREE.PointsMaterial({
          size: 8,
          sizeAttenuation: true,
          color: 0x9fb3ff,
        })
      )
    );
  })();

  // -------------------------------------------------
  // 6. Корень системы и Нептун
  // -------------------------------------------------
  const system = new THREE.Group();
  scene.add(system);
  let tiltGroup = null;

  let neptune = new THREE.Group();
  neptune.name = "Neptune";
  system.add(neptune);

  // внутренняя группа, которую будем крутить
  const neptuneSpinGroup = new THREE.Group();
  neptuneSpinGroup.name = "NeptuneSpinGroup";
  neptune.add(neptuneSpinGroup);

  // модель сохраним сюда
  let neptuneModel = null;

  // fallback-сфера
  (function addFallbackSphere() {
    const color = new THREE.Color(0x7aa0ff);
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(1, 64, 64),
      new THREE.MeshStandardMaterial({
        color,
        roughness: 0.6,
        metalness: 0.0,
        emissive: color.clone().multiplyScalar(0.04),
      })
    );
    mesh.name = "Neptune_Fallback";
    neptune.add(mesh);

    // ось
    // ось с пометками полюсов
    const half = 1.2;

    // сама ось (белая линия)
    const g = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, -half, 0),
      new THREE.Vector3(0, half, 0),
    ]);
    const m = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.5,
    });
    const line = new THREE.Line(g, m);
    line.renderOrder = 10;
    neptune.add(line);

    // северный полюс — синий шарик
    const northPole = new THREE.Mesh(
      new THREE.SphereGeometry(0.02, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0x0099ff, emissive: 0x0055ff })
    );
    northPole.position.set(0, half, 0);
    neptune.add(northPole);

    // южный полюс — красный шарик
    const southPole = new THREE.Mesh(
      new THREE.SphereGeometry(0.02, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xff3333, emissive: 0xaa0000 })
    );
    southPole.position.set(0, -half, 0);
    neptune.add(southPole);
  })();

  // Реальный Нептун из GLB
  (function loadNeptuneGLB() {
    const url = new URL("./3d/neptune.glb", location.href).href;

    function realLoad() {
      const loader = new THREE.GLTFLoader();
      loader.load(
        url,
        (gltf) => {
          const model = gltf.scene || (gltf.scenes && gltf.scenes[0]);
          if (!model) return;

          const box = new THREE.Box3().setFromObject(model);
          const center = box.getCenter(new THREE.Vector3());
          model.position.sub(center);
          const size = box.getSize(new THREE.Vector3());
          const maxDim = Math.max(size.x, size.y, size.z) || 1;
          model.scale.setScalar(2 / maxDim);

          // обнуляем и ставим твой поворот
          model.rotation.set(0, 0, 0);
          //model.rotation.x = -Math.PI / 2;

          // убираем fallback
          const fb = neptune.getObjectByName("Neptune_Fallback");
          if (fb) {
            neptune.remove(fb);
            fb.geometry.dispose();
            fb.material.dispose();
          }

          // кладём модель в spin-группу
          neptuneSpinGroup.add(model);
          neptuneModel = model;

          // наклон оси Нептуна
          neptune.rotation.z = NEPTUNE_TILT_RAD;
        },
        undefined,
        (err) => console.error("[nep3d] Ошибка загрузки Нептуна:", err)
      );
    }

    if (gltfLoader) realLoad();
    else {
      const id = setInterval(() => {
        if (gltfLoader) {
          clearInterval(id);
          realLoad();
        }
      }, 80);
      setTimeout(() => clearInterval(id), 5000);
    }
  })();

  // -------------------------------------------------
  // 8. Кольца (теперь дочерние Нептуна → в экваторе)
  // -------------------------------------------------
  function addRing(inner, outer, color, opacity) {
    const g = new THREE.RingGeometry(inner, outer, 128);
    const m = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(g, m);
    mesh.rotation.x = Math.PI / 2;
    mesh.renderOrder = 1;
    neptune.add(mesh); // ← важно: не system, а neptune
  }
  addRing(1.72, 1.77, 0x8091ff, 0.12);
  addRing(1.83, 1.86, 0xa1b0ff, 0.1);
  addRing(1.94, 1.99, 0x9ab2ff, 0.14);
  addRing(2.1, 2.12, 0xc9d1ff, 0.08);

  // -------------------------------------------------
  // 9. Данные по лунам
  // -------------------------------------------------
  const RN = 24622; // км
  const moonNodes = [];
  const moonModels = {};

  function buildMoonsSource() {
    if (Array.isArray(window.MOONS) && window.MOONS.length) {
      const byKey = (window.MOON_BY_KEY && window.MOON_BY_KEY) || {};
      return window.MOONS.map((m) => {
        const extra = byKey[m.key] || {};
        return {
          ...m,
          a: m.a || (m.a_km ? m.a_km / RN : 0),
          e: m.e ?? extra.e ?? 0,
          P: m.P ?? extra.P ?? 1,
          i_deg: extra.i_deg ?? m.i_deg ?? 0,
          Omega_deg: extra.Omega_deg ?? m.Omega_deg ?? 0,
          omega_deg: extra.omega_deg ?? m.omega_deg ?? 0,
          M0: extra.M0 ?? m.M0 ?? 0,
          name: m.name || extra.name || m.key,
        };
      });
    }

    console.warn("[nep3d] window.MOONS не найден — использую fallback.");
    return [
      { key: "Na", name: "Наяда", a_km: 48227, P: 0.294, e: 0.004 },
      { key: "Th", name: "Таласса", a_km: 50074, P: 0.311, e: 0.0002 },
      { key: "De", name: "Деспина", a_km: 52526, P: 0.335, e: 0.0002 },
      { key: "Ga", name: "Галатея", a_km: 61953, P: 0.43, e: 0.0002 },
      { key: "La", name: "Ларисса", a_km: 73548, P: 0.555, e: 0.001 },
      { key: "Pr", name: "Протей", a_km: 117647, P: 1.1223, e: 0.0005 },
      { key: "Tr", name: "Тритон", a_km: 354759, P: -5.8769, e: 0.00002 },
    ].map((m) => ({
      ...m,
      a: m.a_km / RN,
      i_deg: 0,
      Omega_deg: 0,
      omega_deg: 0,
      M0: 0,
    }));
  }

  const MOONS = buildMoonsSource();

  // -------------------------------------------------
  // 10. Кеплер
  // -------------------------------------------------
  const TAU = Math.PI * 2;

  function keplerPos3D(a, e, P, t, M0, i_deg, Omega_deg, omega_deg) {
    if (!P) P = 1;
    const n = TAU / Math.abs(P);
    const M = n * t + (M0 || 0);
    const E = solveKepler(M, e || 0);

    const x_orb = a * (Math.cos(E) - (e || 0));
    const y_orb = a * Math.sqrt(1 - (e || 0) * (e || 0)) * Math.sin(E);

    const i = THREE.MathUtils.degToRad(i_deg || 0);
    const Omega = THREE.MathUtils.degToRad(Omega_deg || 0);
    const omega = THREE.MathUtils.degToRad(omega_deg || 0);

    const cosO = Math.cos(Omega),
      sinO = Math.sin(Omega);
    const cosi = Math.cos(i),
      sini = Math.sin(i);
    const cosw = Math.cos(omega),
      sinw = Math.sin(omega);

    // поворот на ω
    let x1 = x_orb * cosw - y_orb * sinw;
    let y1 = x_orb * sinw + y_orb * cosw;
    let z1 = 0;

    // наклон i
    let x2 = x1;
    let y2 = y1 * cosi - z1 * sini;
    let z2 = y1 * sini + z1 * cosi;

    // поворот на Ω
    let x3 = x2 * cosO - y2 * sinO;
    let y3 = x2 * sinO + y2 * cosO;
    let z3 = z2;

    // ретроградные — разворачиваем
    if (P < 0) {
      x3 = -x3;
      y3 = -y3;
      // z3 оставляем
    }

    // кладём в XZ-плоскость, НО Z инвертируем, чтобы проградные крутились ПРОТИВ
    return new THREE.Vector3(x3, z3, -y3);
  }

  // -------------------------------------------------
  // 11. Линия орбиты
  // -------------------------------------------------
  function makeOrbit(m, segs = 256) {
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const f = i / segs;
      const p = keplerPos3D(
        m.a,
        m.e || 0,
        m.P,
        f * (m.P || 1),
        m.M0 || 0,
        m.i_deg || 0,
        m.Omega_deg || 0,
        m.omega_deg || 0
      );
      // поворачиваем орбиту в плоскость экватора Нептуна
      p.applyAxisAngle(new THREE.Vector3(0, 0, 1), NEPTUNE_TILT_RAD);
      pts.push(p);
    }
    const g = new THREE.BufferGeometry().setFromPoints(pts);
    const line = new THREE.Line(
      g,
      new THREE.LineBasicMaterial({
        color: 0x2a3e7f,
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
      })
    );
    line.renderOrder = 2;
    system.add(line);
    return line;
  }

  // -------------------------------------------------
  // 12. Спрайт подписи
  // -------------------------------------------------
  function makeLabel(text) {
    const cnv = document.createElement("canvas");
    const ctx = cnv.getContext("2d");
    const font = "14px system-ui, -apple-system, Segoe UI, Roboto, Arial";
    ctx.font = font;
    const w = Math.ceil(ctx.measureText(text).width) + 10;
    const h = 20;
    cnv.width = w;
    cnv.height = h;
    ctx.font = font;
    ctx.fillStyle = "#0b1020";
    ctx.globalAlpha = 0.6;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#e9eefc";
    ctx.fillText(text, 5, 14);

    const tex = new THREE.CanvasTexture(cnv);
    tex.needsUpdate = true;
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mat);
    const s = 0.25;
    sp.scale.set((w / h) * s, s, 1);
    sp.renderOrder = 6;
    sp.visible = false;
    return sp;
  }

  // -------------------------------------------------
  // 13. Модели лун
  // -------------------------------------------------
  function makeFallbackMoon(m) {
    const r = (m.r || 2) * 0.02;
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(r, 24, 24),
      new THREE.MeshStandardMaterial({
        color: 0xdde6ff,
        emissive: 0x101a38,
        roughness: 0.3,
      })
    );
    mesh.name = "Moon_" + m.key;
    mesh.renderOrder = 3;
    return mesh;
  }

  function loadMoonGLB(m) {
    const url = new URL(`./3d/moons/${m.key}.glb`, location.href).href;

    function setModel(model) {
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z) || 1;
      const target = (m.r || 2) * 0.02;
      model.scale.setScalar((2 * target) / maxDim);
      model.name = "Moon_" + m.key;
      system.add(model);
      moonModels[m.key] = model;

      const node = moonNodes.find((n) => n.key === m.key);
      if (node) node.moon = model;
    }

    if (!gltfLoader) {
      const fb = makeFallbackMoon(m);
      system.add(fb);
      moonModels[m.key] = fb;
      const node = moonNodes.find((n) => n.key === m.key);
      if (node) node.moon = fb;
      return;
    }

    gltfLoader.load(
      url,
      (gltf) => {
        const model = gltf.scene || (gltf.scenes && gltf.scenes[0]);
        if (model) setModel(model);
        else {
          const fb = makeFallbackMoon(m);
          system.add(fb);
          moonModels[m.key] = fb;
          const node = moonNodes.find((n) => n.key === m.key);
          if (node) node.moon = fb;
        }
      },
      undefined,
      () => {
        const fb = makeFallbackMoon(m);
        system.add(fb);
        moonModels[m.key] = fb;
        const node = moonNodes.find((n) => n.key === m.key);
        if (node) node.moon = fb;
      }
    );
  }

  // -------------------------------------------------
  // 14. Создаём все луны
  // -------------------------------------------------
  for (const m of MOONS) {
    const orbit = makeOrbit(m);
    const label = makeLabel(m.name || m.key);
    system.add(label);

    const node = {
      key: m.key,
      data: m,
      orbit,
      moon: null,
      label,
      pos: new THREE.Vector3(),
      hover: 0,
      hoverTarget: 0,
    };
    moonNodes.push(node);

    loadMoonGLB(m);
  }

  // -------------------------------------------------
  // 15. Апдейт
  // -------------------------------------------------
  let simT = 0;
  const TIME_SPEED_BASE = 1.0; // ← ЭТОГО У ТЕБЯ НЕ ХВАТАЛО
  let timeSpeedMul = 1.0;

  // реальный период вращения Нептуна
  const NEPTUNE_ROT_PERIOD_HOURS = 16.11;
  const NEPTUNE_ROT_PERIOD_DAYS = NEPTUNE_ROT_PERIOD_HOURS / 24;
  const NEPTUNE_SPIN_PER_DAY = (2 * Math.PI) / NEPTUNE_ROT_PERIOD_DAYS;

  // подключаемся к слайдеру из HTML, если он есть
  const spinSlider = document.getElementById("spinSpeed");
  const spinValue = document.getElementById("spinValue");

  if (spinSlider) {
    const saved = localStorage.getItem("nepTimeSpeed");
    if (saved) {
      timeSpeedMul = parseFloat(saved) || 1.0;
      spinSlider.value = timeSpeedMul;
      if (spinValue) spinValue.textContent = timeSpeedMul.toFixed(3);
    }

    spinSlider.addEventListener("input", (e) => {
      timeSpeedMul = parseFloat(e.target.value);
      if (spinValue) spinValue.textContent = timeSpeedMul.toFixed(3);
      localStorage.setItem("nepTimeSpeed", timeSpeedMul);
    });
  }

  function updateMoons(dt) {
    simT += dt * TIME_SPEED_BASE * timeSpeedMul;
    for (const n of moonNodes) {
      const m = n.data;
      const p = keplerPos3D(
        m.a,
        m.e || 0,
        m.P,
        simT,
        m.M0 || 0,
        m.i_deg || 0,
        m.Omega_deg || 0,
        m.omega_deg || 0
      );

      // поворачиваем спутник в плоскость Нептуна
      p.applyAxisAngle(new THREE.Vector3(0, 0, 1), NEPTUNE_TILT_RAD);

      n.pos.copy(p);
      if (n.moon) n.moon.position.copy(p);

      if (n.label) {
        const lp = p.clone();
        lp.y += 0.15;
        n.label.position.copy(lp);
      }
    }
  }

  // -------------------------------------------------
  // 16. Resize
  // -------------------------------------------------
  window.addEventListener("resize", () => {
    const w = mount.clientWidth;
    const h = mount.clientHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  });

  // -------------------------------------------------
  // 17. Цикл анимации
  // -------------------------------------------------
  let lastT = performance.now();
  function animate() {
    requestAnimationFrame(animate);
    const now = performance.now();
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;

    updateMoons(dt);
    updateCamera();

    // вращение Нептуна вокруг своей оси
    neptuneSpinGroup.rotation.y +=
      NEPTUNE_SPIN_PER_DAY * dt * TIME_SPEED_BASE * timeSpeedMul;

    renderer.render(scene, camera);
  }
  animate();

  console.log("[nep3d] 3D-сцена с Нептуном и лунам запущена.");
})();
