// script.neptune.three.standalone.v3.1.js
// 3D WebGL визуализация системы Нептуна (точные кеплеровы орбиты, оптимизированные GLB-модели,
// сферическая камера с пресетами и фокусом на объектах).
(function () {
  // -------------------------------------------------
  // 1. Подготовка и проверка зависимостей
  // -------------------------------------------------
  const mount = document.getElementById("nep3d");
  if (!mount) {
    console.warn("[nep3d] <div id='nep3d'> не найден.");
    return;
  }
  if (!window.THREE) {
    console.error("[nep3d] THREE не найден. Подключите three.min.js раньше.");
    return;
  }
  const THREE = window.THREE;

  const TAU = Math.PI * 2;
  const RN = 24622; // радиус Нептуна, км
  const NEPTUNE_TILT_RAD = THREE.MathUtils.degToRad(28.32);

  // Локальный решатель уравнения Кеплера (не зависит от глобальных функций)
  function solveKeplerLocal(M, e) {
    M = ((((M + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
    let E = e < 0.8 ? M : Math.PI;
    for (let i = 0; i < 14; i++) {
      const f = E - e * Math.sin(E) - M;
      const fp = 1 - e * Math.cos(E);
      const dE = -f / fp;
      E += dE;
      if (Math.abs(dE) < 1e-10) break;
    }
    return E;
  }

  // -------------------------------------------------
  // 2. GLTFLoader (с ожиданием, если грузится асинхронно)
  // -------------------------------------------------
  let gltfLoaderPromise = null;
  function getGLTFLoader() {
    if (gltfLoaderPromise) return gltfLoaderPromise;
    gltfLoaderPromise = new Promise((resolve, reject) => {
      if (THREE.GLTFLoader) {
        resolve(new THREE.GLTFLoader());
        return;
      }
      const s = document.createElement("script");
      s.src =
        "https://unpkg.com/three@0.147.0/examples/js/loaders/GLTFLoader.js";
      s.onload = () => {
        if (THREE.GLTFLoader) resolve(new THREE.GLTFLoader());
        else reject(new Error("GLTFLoader недоступен после загрузки скрипта."));
      };
      s.onerror = (e) => reject(e);
      document.head.appendChild(s);
    });
    return gltfLoaderPromise;
  }

  // Кеш загруженных GLB-шаблонов (каждый файл скачивается 1 раз)
  const glbCache = new Map();
  function loadGLBTemplate(relPath) {
    if (glbCache.has(relPath)) return glbCache.get(relPath);
    let url = relPath;
    try {
      url = new URL(relPath, location.href).href;
    } catch (_) {
      url = relPath;
    }
    const promise = getGLTFLoader().then(
      (loader) =>
        new Promise((resolve, reject) => {
          loader.load(
            url,
            (gltf) => {
              const root = gltf.scene || (gltf.scenes && gltf.scenes[0]);
              if (!root) reject(new Error("Пустая GLB-сцена: " + relPath));
              else resolve(root);
            },
            undefined,
            (err) => reject(err)
          );
        })
    );
    glbCache.set(relPath, promise);
    return promise;
  }

  // Точное центрирование и нормализация любой 3D-модели внутри pivot-группы
  function createCenteredModel(template, targetRadius, opts = {}) {
    const pivot = new THREE.Group();
    const clone = template.clone(true);

    clone.traverse((child) => {
      if (!child.isMesh || !child.material) return;
      const mats = Array.isArray(child.material)
        ? child.material
        : [child.material];
      const nextMats = mats.map((m) => {
        const cloned = m.clone();
        if (opts.tint && cloned.color) {
          cloned.color.multiply(new THREE.Color(opts.tint));
        }
        if (typeof opts.roughness === "number" && "roughness" in cloned) {
          cloned.roughness = opts.roughness;
        }
        if (typeof opts.metalness === "number" && "metalness" in cloned) {
          cloned.metalness = opts.metalness;
        }
        if (opts.emissive && "emissive" in cloned) {
          cloned.emissive = new THREE.Color(opts.emissive);
          cloned.emissiveIntensity = opts.emissiveIntensity ?? 0.12;
        }
        return cloned;
      });
      child.material = Array.isArray(child.material) ? nextMats : nextMats[0];
    });

    clone.updateMatrixWorld(true);
    const rawBox = new THREE.Box3().setFromObject(clone);
    const rawSize = rawBox.getSize(new THREE.Vector3());
    const maxDim = Math.max(rawSize.x, rawSize.y, rawSize.z) || 1;
    const baseScale = (2 * targetRadius) / maxDim;

    const aspect = opts.aspect || [1, 1, 1];
    clone.scale.set(
      baseScale * aspect[0],
      baseScale * aspect[1],
      baseScale * aspect[2]
    );
    clone.updateMatrixWorld(true);

    const scaledBox = new THREE.Box3().setFromObject(clone);
    const scaledCenter = scaledBox.getCenter(new THREE.Vector3());
    clone.position.sub(scaledCenter);

    if (opts.initialRot) {
      pivot.rotation.set(
        opts.initialRot[0],
        opts.initialRot[1],
        opts.initialRot[2]
      );
    }

    pivot.add(clone);
    return pivot;
  }

  // -------------------------------------------------
  // 3. Сцена, камера, рендерер
  // -------------------------------------------------
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x08090c);

  let renderer = null;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      logarithmicDepthBuffer: true,
      powerPreference: "high-performance",
    });
  } catch (errPrimary) {
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: false,
        alpha: false,
        logarithmicDepthBuffer: true,
        powerPreference: "default",
      });
    } catch (errFallback) {
      console.error("[nep3d] Не удалось инициализировать WebGL:", errFallback || errPrimary);
      mount.innerHTML =
        '<div style="display:grid;place-items:center;height:100%;padding:24px;text-align:center;color:#9aa2b5;font:13px/1.5 var(--font-sans);">WebGL-контекст недоступен в текущей вкладке. Закройте лишние 3D-вкладки или обновите страницу.</div>';
      return;
    }
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(
    Math.max(1, mount.clientWidth),
    Math.max(1, mount.clientHeight)
  );
  if ("outputColorSpace" in renderer && THREE.SRGBColorSpace) {
    renderer.outputColorSpace = THREE.SRGBColorSpace;
  } else if ("outputEncoding" in renderer && THREE.sRGBEncoding) {
    renderer.outputEncoding = THREE.sRGBEncoding;
  }
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.96;

  mount.innerHTML = "";
  mount.appendChild(renderer.domElement);

  const camera = new THREE.PerspectiveCamera(
    48,
    Math.max(1, mount.clientWidth) / Math.max(1, mount.clientHeight),
    0.02,
    1e6
  );

  // -------------------------------------------------
  // 4. Свет (солнечный + мягкий заполняющий + контурный)
  // -------------------------------------------------
  scene.add(new THREE.HemisphereLight(0xbcd2ff, 0x101a38, 0.52));

  const sunLight = new THREE.DirectionalLight(0xfff5e8, 1.28);
  sunLight.position.set(12, 5.5, -10.5);
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight(0x5288ff, 0.44);
  rimLight.position.set(-10, -3, 8.5);
  scene.add(rimLight);

  // -------------------------------------------------
  // 5. Реальная астрономическая небесная сфера (ICRS J2000 → Эклиптика J2000)
  //    19 054 звезды Hipparcos/Tycho-2 (m <= 7.2) + панорама Млечного Пути NASA Tycho-2 + 88 созвездий IAU
  // -------------------------------------------------
  const starsGroup = new THREE.Group();
  scene.add(starsGroup);

  // Бесконечная небесная сфера (всегда следует за камерой — звёзды на бесконечности)
  const skyDomeGroup = new THREE.Group();
  starsGroup.add(skyDomeGroup);

  // Экваториальная группа J2000, повёрнутая на наклон эклиптики ε = 23.439291°
  // so Summer Solstice (RA=90°, Dec=+23.44°) лежит точно в плоскости эклиптики (y=0, z=-1)
  const ECLIPTIC_OBLIQUITY_RAD = THREE.MathUtils.degToRad(23.4392911);
  const equatorialSkyGroup = new THREE.Group();
  equatorialSkyGroup.rotation.x = -ECLIPTIC_OBLIQUITY_RAD;
  skyDomeGroup.add(equatorialSkyGroup);

  let constellationLines = null;

  const starShaderUniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: renderer.getPixelRatio() },
  };

  // Точное преобразование (RA°, Dec°) ICRS J2000 -> правая декартова система (вид изнутри сферы без зеркалирования)
  function raDecToVec3(raDeg, decDeg, radius, out) {
    const ra = THREE.MathUtils.degToRad(raDeg);
    const dec = THREE.MathUtils.degToRad(decDeg);
    const cosD = Math.cos(dec);
    return out.set(
      cosD * Math.cos(ra) * radius,
      Math.sin(dec) * radius,
      -cosD * Math.sin(ra) * radius
    );
  }

  // Физический цвет звезды из индекса B−V по формуле Баллестероса (2012) -> Kelvin -> sRGB
  function bvToRGB(bv, outColor) {
    const c = Math.max(-0.4, Math.min(2.0, bv));
    const T = 4600 * (1 / (0.92 * c + 1.7) + 1 / (0.92 * c + 0.62));
    const t = T / 100;
    let r, g, b;
    if (t <= 66) {
      r = 255;
      g = 99.4708025861 * Math.log(Math.max(1, t)) - 161.1195681661;
      b =
        t <= 19
          ? 0
          : 138.5177312231 * Math.log(Math.max(1, t - 10)) - 305.0447927307;
    } else {
      r = 329.698727446 * Math.pow(t - 60, -0.1332047592);
      g = 288.1221695283 * Math.pow(t - 60, -0.0755148492);
      b = 255;
    }
    // Мягко сглаживаем насыщенность для естественного визуального восприятия глаза
    const rn = THREE.MathUtils.clamp(r / 255, 0, 1);
    const gn = THREE.MathUtils.clamp(g / 255, 0, 1);
    const bn = THREE.MathUtils.clamp(b / 255, 0, 1);
    return outColor.setRGB(
      0.35 + 0.65 * rn,
      0.35 + 0.65 * gn,
      0.35 + 0.65 * bn
    );
  }

  (function buildRealAstronomicalSky() {
    // 5.1. Реальная панорама Млечного Пути NASA Goddard Tycho-2 (J2000 ICRS)
    //      Аналитический расчёт UV из направления d в шейдере гарантирует 0-пиксельное совпадение
    //      со звёздами Hipparcos и созвездиями IAU без искажений на полюсах!
    const mwUniforms = {
      uMap: { value: null },
      uHasMap: { value: 0.0 },
    };

    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: true,
      uniforms: mwUniforms,
      vertexShader: `
        varying vec3 vLocalDir;
        void main() {
          vLocalDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        uniform float uHasMap;
        varying vec3 vLocalDir;
        const float PI = 3.14159265359;
        const float TWO_PI = 6.28318530718;
        void main() {
          vec3 d = normalize(vLocalDir);
          vec3 spaceBg = vec3(0.008, 0.010, 0.016);
          vec3 col = spaceBg;
          if (uHasMap > 0.5) {
            float dec = asin(clamp(d.y, -1.0, 1.0));
            float ra = atan(-d.z, d.x);
            float u = fract(0.5 - ra / TWO_PI);
            float v = clamp(0.5 + dec / PI, 0.002, 0.998);
            vec3 texCol = texture2D(uMap, vec2(u, v)).rgb;
            float poleFade = 1.0 - smoothstep(0.985, 0.998, abs(d.y));
            // Чистая 4K HDR-карта Млечного Пути NASA Gaia DR2 (1.7 млрд звёзд) поверх глубокого чёрного космоса
            col = spaceBg + pow(texCol, vec3(1.12)) * (0.78 * poleFade);
          }
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(240000, 64, 40),
      skyMat
    );
    skyDome.renderOrder = -20;
    skyDome.frustumCulled = false;
    equatorialSkyGroup.add(skyDome);

    // Загрузка 4K-карты Млечного Пути NASA Gaia DR2 (WebP без JPEG-артефактов)
    const texSrc =
      (window.__INLINE_IMAGES__ &&
        (window.__INLINE_IMAGES__["3d/milkyway_j2000.webp"] ||
          window.__INLINE_IMAGES__["3d/milkyway_j2000.jpg"])) ||
      "./3d/milkyway_j2000.webp";

    const img = new Image();
    if (!texSrc.startsWith("data:")) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => {
      const tex = new THREE.Texture(img);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 4);
      tex.generateMipmaps = true;
      // Без sRGBEncoding в кастомном ShaderMaterial (иначе двойная гамма сжимает Млечный Путь в чёрный)
      if ("encoding" in tex && THREE.LinearEncoding !== undefined) {
        tex.encoding = THREE.LinearEncoding;
      }
      tex.needsUpdate = true;
      mwUniforms.uMap.value = tex;
      mwUniforms.uHasMap.value = 1.0;
    };
    img.src = texSrc;

    // 5.2. Реальные 41 411 звёзд каталога Hipparcos / Tycho-2 J2000 (m <= 8.0)
    const i16Catalog =
      window.J2000_STARS_I16 && window.J2000_STARS_I16.length >= 4
        ? window.J2000_STARS_I16
        : null;
    const legacyCatalog =
      !i16Catalog && Array.isArray(window.J2000_STARS) ? window.J2000_STARS : null;
    const count = i16Catalog
      ? Math.floor(i16Catalog.length / 4)
      : legacyCatalog
      ? Math.floor(legacyCatalog.length / 4)
      : 0;

    if (count > 0) {
      const pos = new Float32Array(count * 3);
      const col = new Float32Array(count * 3);
      const size = new Float32Array(count);
      const bright = new Float32Array(count);
      const spike = new Float32Array(count);

      const tmpV = new THREE.Vector3();
      const tmpC = new THREE.Color();

      for (let i = 0; i < count; i++) {
        let raDeg, decDeg, mag, bv;
        if (i16Catalog) {
          raDeg = (i16Catalog[i * 4 + 0] + 18000) / 100;
          decDeg = i16Catalog[i * 4 + 1] / 100;
          mag = i16Catalog[i * 4 + 2] / 100;
          bv = i16Catalog[i * 4 + 3] / 100;
        } else {
          raDeg = legacyCatalog[i * 4 + 0] / 100;
          decDeg = legacyCatalog[i * 4 + 1] / 100;
          mag = legacyCatalog[i * 4 + 2] / 100;
          bv = legacyCatalog[i * 4 + 3] / 100;
        }

        raDecToVec3(raDeg, decDeg, 210000, tmpV);
        pos[i * 3 + 0] = tmpV.x;
        pos[i * 3 + 1] = tmpV.y;
        pos[i * 3 + 2] = tmpV.z;

        bvToRGB(bv, tmpC);
        col[i * 3 + 0] = tmpC.r;
        col[i * 3 + 1] = tmpC.g;
        col[i * 3 + 2] = tmpC.b;

        // Реальная шкала блеска Погсона: от Сириуса (-1.44) до глубокого тёмного неба (+8.0)
        // Компактные бритвенно-чёткие точки (без размытых «ватных» шаров на Retina 2x)
        const normMag = THREE.MathUtils.clamp((8.15 - mag) / 9.65, 0, 1);
        const flux = Math.pow(normMag, 2.45);

        size[i] = 1.25 + flux * 5.6;
        bright[i] = 0.28 + Math.pow(normMag, 1.18) * 0.72;
        // Тонкие телескопические лучи только на ярчайших звёздах неба (m < 1.2)
        spike[i] = mag < 1.2 ? THREE.MathUtils.clamp((1.3 - mag) / 2.4, 0, 1) : 0.0;
      }

      const starGeo = new THREE.BufferGeometry();
      starGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      starGeo.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
      starGeo.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
      starGeo.setAttribute("aBright", new THREE.BufferAttribute(bright, 1));
      starGeo.setAttribute("aSpike", new THREE.BufferAttribute(spike, 1));

      const starMat = new THREE.ShaderMaterial({
        uniforms: {
          uPixelRatio: starShaderUniforms.uPixelRatio,
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: `
          attribute float aSize;
          attribute vec3 aColor;
          attribute float aBright;
          attribute float aSpike;
          uniform float uPixelRatio;
          varying vec3 vColor;
          varying float vAlpha;
          varying float vSpike;
          varying float vSize;
          void main() {
            vColor = aColor;
            vAlpha = aBright;
            vSpike = aSpike;
            vSize = aSize;
            gl_PointSize = aSize * uPixelRatio;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          varying vec3 vColor;
          varying float vAlpha;
          varying float vSpike;
          varying float vSize;
          void main() {
            vec2 uv = gl_PointCoord - 0.5;
            float d = length(uv);
            if (d > 0.5) discard;
            // Чёткая точечная звезда на Retina: плотное ядро без мыльного тумана
            float isBig = smoothstep(2.4, 4.8, vSize);
            float sharpDot = smoothstep(0.47, 0.14, d);
            float brightCore = smoothstep(0.30, 0.06, d);
            float tightAura = exp(-d * d * 26.0) * 0.36;
            float intensity = mix(sharpDot, brightCore + tightAura, isBig);
            if (vSpike > 0.01) {
              float sx = exp(-abs(uv.y) * 62.0) * exp(-abs(uv.x) * 8.0);
              float sy = exp(-abs(uv.x) * 62.0) * exp(-abs(uv.y) * 8.0);
              intensity += (sx + sy) * 0.45 * vSpike;
            }
            float hot = mix(sharpDot * 0.45, brightCore * 0.78, isBig);
            vec3 finalCol = mix(vColor, vec3(1.0), hot);
            gl_FragColor = vec4(finalCol, clamp(intensity * vAlpha, 0.0, 1.0));
          }
        `,
      });

      const starPts = new THREE.Points(starGeo, starMat);
      starPts.renderOrder = -15;
      starPts.frustumCulled = false;
      equatorialSkyGroup.add(starPts);
    }

    // 5.3. Все 88 реальных созвездий IAU (переключаются в слоях)
    const segs = Array.isArray(window.J2000_CONSTELLATIONS)
      ? window.J2000_CONSTELLATIONS
      : [];
    const segCount = Math.floor(segs.length / 4);
    if (segCount > 0) {
      const cPos = new Float32Array(segCount * 6);
      const v1 = new THREE.Vector3();
      const v2 = new THREE.Vector3();
      for (let i = 0; i < segCount; i++) {
        raDecToVec3(segs[i * 4 + 0] / 10, segs[i * 4 + 1] / 10, 206000, v1);
        raDecToVec3(segs[i * 4 + 2] / 10, segs[i * 4 + 3] / 10, 206000, v2);
        cPos[i * 6 + 0] = v1.x;
        cPos[i * 6 + 1] = v1.y;
        cPos[i * 6 + 2] = v1.z;
        cPos[i * 6 + 3] = v2.x;
        cPos[i * 6 + 4] = v2.y;
        cPos[i * 6 + 5] = v2.z;
      }
      const cGeo = new THREE.BufferGeometry();
      cGeo.setAttribute("position", new THREE.BufferAttribute(cPos, 3));
      const cMat = new THREE.LineBasicMaterial({
        color: 0x7fa8e8,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      });
      constellationLines = new THREE.LineSegments(cGeo, cMat);
      constellationLines.visible = false;
      constellationLines.renderOrder = -14;
      constellationLines.frustumCulled = false;
      equatorialSkyGroup.add(constellationLines);
    }

    // 5.4. Далёкое Солнце (~30 а.е.) в точном направлении солнечного света
    (function buildDistantSun() {
      const s = 128;
      const cnv = document.createElement("canvas");
      cnv.width = s;
      cnv.height = s;
      const ctx = cnv.getContext("2d");
      const g = ctx.createRadialGradient(s / 2, s / 2, 1, s / 2, s / 2, s / 2);
      g.addColorStop(0.0, "rgba(255,255,255,1)");
      g.addColorStop(0.08, "rgba(255,248,232,0.95)");
      g.addColorStop(0.24, "rgba(255,226,184,0.28)");
      g.addColorStop(0.58, "rgba(215,192,158,0.04)");
      g.addColorStop(1.0, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);

      const tex = new THREE.CanvasTexture(cnv);
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: tex,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          sizeAttenuation: false,
        })
      );
      sp.position.copy(sunLight.position).normalize().multiplyScalar(195000);
      sp.scale.set(0.068, 0.068, 1);
      sp.renderOrder = -13;
      skyDomeGroup.add(sp);
    })();
  })();

  // -------------------------------------------------
  // 6. Корень системы, экваториальная плоскость и Нептун
  // -------------------------------------------------
  const system = new THREE.Group();
  scene.add(system);

  // Все экваториальные элементы (планета, ось, кольца и орбиты) наклонены на 28.32° сразу
  const equatorialGroup = new THREE.Group();
  equatorialGroup.rotation.z = NEPTUNE_TILT_RAD;
  system.add(equatorialGroup);

  const neptune = new THREE.Group();
  neptune.name = "Neptune";
  equatorialGroup.add(neptune);

  const neptuneSpinGroup = new THREE.Group();
  neptuneSpinGroup.name = "NeptuneSpinGroup";
  neptune.add(neptuneSpinGroup);

  // Мягкое атмосферное гало Нептуна (Fresnel rim)
  (function addNeptuneAtmosphere() {
    const haloMat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(0x5594ff) },
      },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float fresnel = pow(1.0 - max(0.0, dot(vNormal, vViewDir)), 3.2);
          gl_FragColor = vec4(uColor, fresnel * 0.55);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.FrontSide,
    });
    const halo = new THREE.Mesh(new THREE.SphereGeometry(1.045, 48, 48), haloMat);
    halo.name = "NeptuneAtmosphere";
    neptune.add(halo);
  })();

  // Ось вращения и полюса (валидный MeshBasicMaterial без emissive)
  (function addNeptuneAxis() {
    const half = 1.32;
    const axisGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, -half, 0),
      new THREE.Vector3(0, half, 0),
    ]);
    const axisLine = new THREE.Line(
      axisGeo,
      new THREE.LineBasicMaterial({
        color: 0xdbe7ff,
        transparent: true,
        opacity: 0.42,
      })
    );
    axisLine.renderOrder = 4;
    neptune.add(axisLine);

    const northPole = new THREE.Mesh(
      new THREE.SphereGeometry(0.028, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0x38b6ff })
    );
    northPole.position.set(0, half, 0);
    neptune.add(northPole);

    const southPole = new THREE.Mesh(
      new THREE.SphereGeometry(0.028, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xff5a6a })
    );
    southPole.position.set(0, -half, 0);
    neptune.add(southPole);
  })();

  // Временная сфера Нептуна на время загрузки GLB
  const neptuneFallback = new THREE.Mesh(
    new THREE.SphereGeometry(1, 64, 64),
    new THREE.MeshStandardMaterial({
      color: 0x4b7cff,
      roughness: 0.72,
      metalness: 0.0,
      emissive: new THREE.Color(0x0c1b44),
    })
  );
  neptuneFallback.name = "Neptune_Fallback";
  neptuneSpinGroup.add(neptuneFallback);

  // Загрузка оптимизированного neptune.glb
  loadGLBTemplate("./3d/neptune.glb")
    .then((tpl) => {
      const model = createCenteredModel(tpl, 1.0, {
        tint: 0x99bfff,
        roughness: 0.86,
        metalness: 0.0,
      });
      model.name = "Neptune_GLB";
      neptuneSpinGroup.remove(neptuneFallback);
      neptuneFallback.geometry.dispose();
      neptuneFallback.material.dispose();
      neptuneSpinGroup.add(model);
    })
    .catch((err) => {
      console.warn("[nep3d] Не удалось загрузить neptune.glb, оставляю сферу:", err);
    });

  // Невидимая hit-сфера для клика по Нептуну
  const neptuneHitMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.06, 20, 20),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  neptuneHitMesh.userData.bodyKey = "Neptune";
  neptune.add(neptuneHitMesh);

  // -------------------------------------------------
  // 7. Программное разнесение тесных внутренних орбит (1.9..5.5 Rᴺ)
  //    и кольца Нептуна (Galle..Adams)
  // -------------------------------------------------
  // В реальности орбиты Наяды (1.96 Rᴺ), Талассы (2.03 Rᴺ) и Деспины (2.13 Rᴺ)
  // разнесены всего на 0.075–0.10 Rᴺ, поэтому при увеличенных 3D-моделях лун они
  // сталкивались бы. Монотонная функция мягко раздвигает внутреннюю зону 3D-сцены,
  // сохраняя точный порядок всех 5 колец и 7 лун-пастухов (телеметрия показывает
  // истинные астрономические расстояния a_km / Rᴺ).
  const INNER_RADIUS_KNOTS = [
    [1.0, 1.0],
    [1.65, 1.65],
    [1.75, 1.75],
    [1.9587, 2.02], // Наяда
    [2.0337, 2.38], // Таласса (+0.36 Rᴺ от Наяды)
    [2.1333, 2.74], // Деспина (+0.36 Rᴺ от Талассы)
    [2.21, 2.95],   // Внешний край кольца Леверье
    [2.5162, 3.44], // Галатея (+0.70 Rᴺ от Деспины, у кольца Адамса)
    [2.60, 3.58],   // Внешний край кольца Адамса
    [2.9871, 4.08], // Ларисса (+0.64 Rᴺ от Галатеи)
    [4.276, 4.92],  // Гиппокамп (+0.84 Rᴺ от Лариссы)
    [4.7781, 5.52], // Протей (+0.60 Rᴺ от Гиппокампа)
    [10.0, 10.0],   // Плавный выход на масштаб 1:1 задолго до Тритона (14.41 Rᴺ)
  ];

  function mapInnerVisualRadius(rRN) {
    if (!Number.isFinite(rRN) || rRN <= 1.0) return rRN;
    const last = INNER_RADIUS_KNOTS[INNER_RADIUS_KNOTS.length - 1];
    if (rRN >= last[0]) return rRN;
    for (let i = 0; i < INNER_RADIUS_KNOTS.length - 1; i++) {
      const [x0, y0] = INNER_RADIUS_KNOTS[i];
      const [x1, y1] = INNER_RADIUS_KNOTS[i + 1];
      if (rRN >= x0 && rRN <= x1) {
        const t = (rRN - x0) / Math.max(1e-6, x1 - x0);
        return y0 + (y1 - y0) * t;
      }
    }
    return rRN;
  }

  const realScaleChk = document.getElementById("realScale");
  let useRealScale = !realScaleChk || realScaleChk.checked;

  function getActiveMoonRadius(vis) {
    if (!vis) return 0.002;
    return useRealScale && vis.realRadiusKm ? vis.realRadiusKm / RN : vis.radius;
  }

  function getActiveOrbitA(m) {
    return useRealScale ? m.a : m.aVis || m.a;
  }

  const ringsGroup = new THREE.Group();
  ringsGroup.name = "NeptuneRings";
  neptune.add(ringsGroup);

  const RINGS_SPEC = [
    { name: "Galle", inner: 1.66, outer: 1.74, color: 0x7e96ff, opacity: 0.18 },
    { name: "Le Verrier", inner: 2.14, outer: 2.18, color: 0x9cb2ff, opacity: 0.26 },
    { name: "Lassell", inner: 2.18, outer: 2.33, color: 0x738ce8, opacity: 0.1 },
    { name: "Arago", inner: 2.31, outer: 2.35, color: 0x8ea8ff, opacity: 0.18 },
    { name: "Adams", inner: 2.54, outer: 2.58, color: 0xc2d2ff, opacity: 0.3 },
  ];

  const ringMeshes = [];
  function rebuildRings() {
    while (ringMeshes.length) {
      const m = ringMeshes.pop();
      ringsGroup.remove(m);
      m.geometry.dispose();
      m.material.dispose();
    }
    for (const r of RINGS_SPEC) {
      const vInner = useRealScale ? r.inner : mapInnerVisualRadius(r.inner);
      const vOuter = useRealScale ? r.outer : mapInnerVisualRadius(r.outer);
      const mesh = new THREE.Mesh(
        new THREE.RingGeometry(vInner, vOuter, 180),
        new THREE.MeshBasicMaterial({
          color: r.color,
          transparent: true,
          opacity: r.opacity,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      mesh.rotation.x = Math.PI / 2;
      mesh.renderOrder = 1;
      ringsGroup.add(mesh);
      ringMeshes.push(mesh);
    }
  }
  rebuildRings();

  // -------------------------------------------------
  // 8. Данные спутников, 3D-скульптор малых лун и конфигурация моделей
  // -------------------------------------------------
  // Тритон (Tr) — классический сферический спутник планетного типа (глобальная карта Voyager 2:
  // альбедо + tangent-space normal map рельефа + разрежённая азотно-метановая атмосфера),
  // синхронно вращающийся вокруг собственной полярной оси.
  // Остальные 15 спутников — уникальные геодезические 3D-модели с реальной
  // геометрией кратеров, фасетками, приливным захватом / собственным вращением и 3D-реголитом.
  // realRadiusKm — официальные средние физические радиусы NASA JPL (для режима 1:1).
  const MOON_VISUALS = {
    Na: {
      realRadiusKm: 30.2,
      radius: 0.038,
      aspect: [1.34, 0.86, 0.76],
      seed: 11,
      detail: 4,
      ridgeAmp: 0.14,
      facetAmp: 0.1,
      lobeAmp: 0.12,
      craterCount: 18,
      baseColor: 0x7c8494,
      craterColor: 0x4b515e,
      rimColor: 0xb6c2d6,
      rotMode: "tidal",
    },
    Th: {
      // Таласса — необычно уплощённый дискообразный внутренний спутник (108×100×52 км)
      realRadiusKm: 40.7,
      radius: 0.04,
      aspect: [1.22, 0.64, 1.1],
      seed: 23,
      detail: 4,
      ridgeAmp: 0.11,
      facetAmp: 0.08,
      lobeAmp: 0.05,
      craterCount: 20,
      baseColor: 0x7a8393,
      craterColor: 0x4c5362,
      rimColor: 0xb4c2d8,
      rotMode: "tidal",
    },
    De: {
      realRadiusKm: 78.0,
      radius: 0.046,
      aspect: [1.18, 0.92, 0.84],
      seed: 37,
      detail: 4,
      ridgeAmp: 0.13,
      facetAmp: 0.11,
      lobeAmp: 0.08,
      craterCount: 22,
      heroCraters: [{ dir: [0.55, 0.45, 0.7], r: 0.46, depth: 0.14 }],
      baseColor: 0x737b8b,
      craterColor: 0x474e5c,
      rimColor: 0xaab7cd,
      rotMode: "tidal",
    },
    Ga: {
      realRadiusKm: 87.4,
      radius: 0.05,
      aspect: [1.22, 0.94, 0.84],
      seed: 53,
      detail: 4,
      ridgeAmp: 0.12,
      facetAmp: 0.1,
      lobeAmp: 0.07,
      craterCount: 24,
      heroCraters: [{ dir: [-0.4, 0.3, 0.86], r: 0.48, depth: 0.14 }],
      baseColor: 0x788294,
      craterColor: 0x4b5363,
      rimColor: 0xb6c4db,
      rotMode: "tidal",
    },
    La: {
      // Ларисса — сильно кратерированный тёмный эллипсоид (Вояджер-2, 216×204×168 км)
      realRadiusKm: 97.0,
      radius: 0.058,
      aspect: [1.13, 0.86, 1.03],
      seed: 71,
      detail: 5,
      ridgeAmp: 0.1,
      facetAmp: 0.09,
      lobeAmp: 0.04,
      craterCount: 34,
      heroCraters: [
        { dir: [0.6, 0.25, 0.76], r: 0.44, depth: 0.14 },
        { dir: [-0.55, -0.3, 0.78], r: 0.36, depth: 0.11 },
      ],
      baseColor: 0x767e8c,
      craterColor: 0x494f5c,
      rimColor: 0xb6c0d2,
      rotMode: "tidal",
    },
    Hi: {
      // Гиппокамп — угловатый ледяно-каменный осколок (вероятно выбит из кратера Фарос на Протее)
      realRadiusKm: 17.4,
      radius: 0.044,
      aspect: [1.16, 0.9, 0.86],
      seed: 89,
      detail: 4,
      ridgeAmp: 0.15,
      facetAmp: 0.14,
      lobeAmp: 0.09,
      craterCount: 16,
      baseColor: 0x707988,
      craterColor: 0x444a56,
      rimColor: 0xadb9ce,
      rotMode: "tidal",
    },
    Pr: {
      // Протей — крупнейший несферический многогранный спутник в Солнечной системе
      // с гигантским кратером Фарос (диаметр 255 км при размере тела ~420 км)
      realRadiusKm: 210.0,
      radius: 0.094,
      aspect: [1.07, 0.95, 0.96],
      seed: 107,
      detail: 5,
      ridgeAmp: 0.09,
      facetAmp: 0.15,
      lobeAmp: 0.03,
      craterCount: 38,
      heroCraters: [
        { dir: [0.42, 0.18, 0.89], r: 0.62, depth: 0.17, peak: 0.032 },
        { dir: [-0.72, 0.45, -0.52], r: 0.38, depth: 0.11 },
        { dir: [0.15, -0.82, -0.55], r: 0.34, depth: 0.1 },
      ],
      baseColor: 0x727986,
      craterColor: 0x454a56,
      rimColor: 0xb4bfd4,
      rotMode: "tidal",
    },
    Tr: {
      // Тритон — сферический ледяной спутник планетного типа (глобальная карта Voyager 2: альбедо + normal map + атмосфера, R = 1 353.4 км)
      albedoMap: "./3d/moons/triton_albedo.webp",
      normalMap: "./3d/moons/triton_normal.webp",
      realRadiusKm: 1353.4,
      radius: 0.22,
      tint: 0xffffff,
      aspect: [1, 1, 1],
      rotMode: "planetary",
      tiltDeg: 23.0,
    },
    Nei: {
      // Нереида — светлый водно-ледяной спутник с собственным периодом вращения 11.594 ч
      realRadiusKm: 178.5,
      radius: 0.145,
      aspect: [1.08, 0.94, 0.96],
      seed: 131,
      detail: 5,
      ridgeAmp: 0.09,
      facetAmp: 0.07,
      lobeAmp: 0.04,
      craterCount: 32,
      heroCraters: [
        { dir: [0.5, 0.4, 0.77], r: 0.42, depth: 0.12 },
        { dir: [-0.65, -0.25, -0.72], r: 0.38, depth: 0.11 },
      ],
      baseColor: 0xaab8ce,
      craterColor: 0x6c788e,
      rimColor: 0xe2ecfa,
      rotMode: "tumbling",
      rotPeriodDays: 0.483,
      tiltDeg: 28,
    },
    Ha: {
      // Халимеда — нейтрально-серый осколок (вероятно родственный Нереиде)
      realRadiusKm: 31.0,
      radius: 0.13,
      aspect: [1.18, 0.88, 0.9],
      seed: 157,
      detail: 4,
      ridgeAmp: 0.14,
      facetAmp: 0.12,
      lobeAmp: 0.1,
      craterCount: 24,
      baseColor: 0x8a92a0,
      craterColor: 0x565d6a,
      rimColor: 0xc5cedd,
      rotMode: "tumbling",
      rotPeriodDays: -1.85,
      tiltDeg: 42,
    },
    Sao: {
      // Внешние захваченные объекты пояса Койпера (характерный пыльно-охристый/графитовый реголит)
      realRadiusKm: 22.0,
      radius: 0.13,
      aspect: [1.16, 0.92, 0.88],
      seed: 179,
      detail: 4,
      ridgeAmp: 0.13,
      facetAmp: 0.11,
      lobeAmp: 0.12,
      craterCount: 22,
      baseColor: 0x8e827a,
      craterColor: 0x574e48,
      rimColor: 0xc7bab0,
      rotMode: "tumbling",
      rotPeriodDays: 2.4,
      tiltDeg: 35,
    },
    N5: {
      realRadiusKm: 11.5,
      radius: 0.125,
      aspect: [1.34, 0.84, 0.78],
      seed: 277,
      detail: 4,
      ridgeAmp: 0.16,
      facetAmp: 0.13,
      lobeAmp: 0.17,
      craterCount: 18,
      baseColor: 0x8e837a,
      craterColor: 0x574e47,
      rimColor: 0xc8bcb2,
      rotMode: "tumbling",
      rotPeriodDays: 2.6,
      tiltDeg: 44,
    },
    Lao: {
      realRadiusKm: 21.0,
      radius: 0.13,
      aspect: [1.22, 0.88, 0.86],
      seed: 199,
      detail: 4,
      ridgeAmp: 0.14,
      facetAmp: 0.1,
      lobeAmp: 0.14,
      craterCount: 22,
      baseColor: 0x867e78,
      craterColor: 0x524c48,
      rimColor: 0xbeb5ae,
      rotMode: "tumbling",
      rotPeriodDays: 2.9,
      tiltDeg: 52,
    },
    Psa: {
      realRadiusKm: 19.0,
      radius: 0.13,
      aspect: [1.26, 0.86, 0.82],
      seed: 223,
      detail: 4,
      ridgeAmp: 0.15,
      facetAmp: 0.11,
      lobeAmp: 0.16,
      craterCount: 20,
      baseColor: 0x918379,
      craterColor: 0x594f49,
      rimColor: 0xcabcb2,
      rotMode: "tumbling",
      rotPeriodDays: -3.2,
      tiltDeg: 61,
    },
    Nes: {
      realRadiusKm: 30.0,
      radius: 0.13,
      aspect: [1.24, 0.84, 0.86],
      seed: 251,
      detail: 4,
      ridgeAmp: 0.14,
      facetAmp: 0.12,
      lobeAmp: 0.15,
      craterCount: 22,
      baseColor: 0x847d78,
      craterColor: 0x504b47,
      rimColor: 0xbcb4ae,
      rotMode: "tumbling",
      rotPeriodDays: -3.6,
      tiltDeg: 47,
    },
    N1: {
      realRadiusKm: 7.0,
      radius: 0.12,
      aspect: [1.38, 0.8, 0.74],
      seed: 311,
      detail: 4,
      ridgeAmp: 0.17,
      facetAmp: 0.14,
      lobeAmp: 0.18,
      craterCount: 16,
      baseColor: 0x807975,
      craterColor: 0x4b4643,
      rimColor: 0xb8b0aa,
      rotMode: "tumbling",
      rotPeriodDays: -4.1,
      tiltDeg: 58,
    },
  };

  // --- Индексированная геодезическая икосфера (без UV-швов и сжатия на полюсах) ---
  const geodesicBaseCache = new Map();
  function getGeodesicBase(detail) {
    if (geodesicBaseCache.has(detail)) return geodesicBaseCache.get(detail);
    const t = (1 + Math.sqrt(5)) / 2;
    const verts = [
      [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
      [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
      [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
    ].map((v) => {
      const len = Math.hypot(v[0], v[1], v[2]);
      return [v[0] / len, v[1] / len, v[2] / len];
    });
    let faces = [
      [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
      [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
      [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
      [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
    ];
    for (let d = 0; d < detail; d++) {
      const midCache = new Map();
      const getMid = (i1, i2) => {
        const a = Math.min(i1, i2);
        const b = Math.max(i1, i2);
        const key = a * 65536 + b;
        if (midCache.has(key)) return midCache.get(key);
        const v1 = verts[a];
        const v2 = verts[b];
        const mx = (v1[0] + v2[0]) * 0.5;
        const my = (v1[1] + v2[1]) * 0.5;
        const mz = (v1[2] + v2[2]) * 0.5;
        const len = Math.hypot(mx, my, mz) || 1;
        const idx = verts.length;
        verts.push([mx / len, my / len, mz / len]);
        midCache.set(key, idx);
        return idx;
      };
      const nextFaces = [];
      for (let i = 0; i < faces.length; i++) {
        const [a, b, c] = faces[i];
        const ab = getMid(a, b);
        const bc = getMid(b, c);
        const ca = getMid(c, a);
        nextFaces.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]);
      }
      faces = nextFaces;
    }
    const basePos = new Float32Array(verts.length * 3);
    for (let i = 0; i < verts.length; i++) {
      basePos[i * 3] = verts[i][0];
      basePos[i * 3 + 1] = verts[i][1];
      basePos[i * 3 + 2] = verts[i][2];
    }
    const indices = new Uint32Array(faces.length * 3);
    for (let i = 0; i < faces.length; i++) {
      indices[i * 3] = faces[i][0];
      indices[i * 3 + 1] = faces[i][1];
      indices[i * 3 + 2] = faces[i][2];
    }
    const res = { basePos, indices, vertCount: verts.length };
    geodesicBaseCache.set(detail, res);
    return res;
  }

  // --- Детерминированный 3D-шум и рельеф для процедурного скульптинга ---
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hash3(ix, iy, iz, seed) {
    let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(iz, 2147483647) + Math.imul(seed, 1274126177);
    h = (h ^ (h >>> 13)) >>> 0;
    h = Math.imul(h, 1274126177) >>> 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  function valueNoise3(x, y, z, seed) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    const fx = x - ix;
    const fy = y - iy;
    const fz = z - iz;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const uz = fz * fz * (3 - 2 * fz);
    const c000 = hash3(ix, iy, iz, seed);
    const c100 = hash3(ix + 1, iy, iz, seed);
    const c010 = hash3(ix, iy + 1, iz, seed);
    const c110 = hash3(ix + 1, iy + 1, iz, seed);
    const c001 = hash3(ix, iy, iz + 1, seed);
    const c101 = hash3(ix + 1, iy, iz + 1, seed);
    const c011 = hash3(ix, iy + 1, iz + 1, seed);
    const c111 = hash3(ix + 1, iy + 1, iz + 1, seed);
    const x00 = c000 + (c100 - c000) * ux;
    const x10 = c010 + (c110 - c010) * ux;
    const x01 = c001 + (c101 - c001) * ux;
    const x11 = c011 + (c111 - c011) * ux;
    const y0 = x00 + (x10 - x00) * uy;
    const y1 = x01 + (x11 - x01) * uy;
    return y0 + (y1 - y0) * uz;
  }

  function fbm3(x, y, z, seed, octaves = 4) {
    let sum = 0;
    let amp = 0.5;
    let freq = 1;
    let norm = 0;
    for (let o = 0; o < octaves; o++) {
      sum += (valueNoise3(x * freq, y * freq, z * freq, seed + o * 31) * 2 - 1) * amp;
      norm += amp;
      amp *= 0.5;
      freq *= 2.04;
    }
    return sum / norm;
  }

  function ridged3(x, y, z, seed, octaves = 4) {
    let sum = 0;
    let amp = 0.5;
    let freq = 1;
    let norm = 0;
    for (let o = 0; o < octaves; o++) {
      const n = valueNoise3(x * freq, y * freq, z * freq, seed + o * 53) * 2 - 1;
      const r = 1 - Math.abs(n);
      sum += r * r * amp;
      norm += amp;
      amp *= 0.5;
      freq *= 2.08;
    }
    return sum / norm;
  }

  // Материал с аналитическим 3D-микрореголитом в объектном пространстве (0 UV-швов,
  // реалистичная пылевая фактура камня/льда и глубокие космические тени)
  function createRegolithMaterial(seed) {
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.02,
      emissive: new THREE.Color(0x090e1c),
      emissiveIntensity: 0.035,
    });
    mat.customProgramCacheKey = () => "neptune_regolith_v2";
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uSeed = { value: seed * 0.37 };
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          `#include <common>
          varying vec3 vRegPos;
          varying vec3 vRegAxisX;
          varying vec3 vRegAxisY;
          varying vec3 vRegAxisZ;`
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          vRegPos = position;
          vRegAxisX = normalize((modelViewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
          vRegAxisY = normalize((modelViewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
          vRegAxisZ = normalize((modelViewMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz);`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
          uniform float uSeed;
          varying vec3 vRegPos;
          varying vec3 vRegAxisX;
          varying vec3 vRegAxisY;
          varying vec3 vRegAxisZ;

          float regHash(vec3 p) {
            p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.23));
            p *= 17.0;
            return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
          }
          float regNoise(vec3 p) {
            vec3 i = floor(p);
            vec3 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(
              mix(mix(regHash(i + vec3(0,0,0)), regHash(i + vec3(1,0,0)), f.x),
                  mix(regHash(i + vec3(0,1,0)), regHash(i + vec3(1,1,0)), f.x), f.y),
              mix(mix(regHash(i + vec3(0,0,1)), regHash(i + vec3(1,0,1)), f.x),
                  mix(regHash(i + vec3(0,1,1)), regHash(i + vec3(1,1,1)), f.x), f.y),
              f.z
            );
          }
          float regDetail(vec3 p) {
            float n = regNoise(p * 6.5) * 0.56
                    + regNoise(p * 15.0 + 7.3) * 0.29
                    + regNoise(p * 34.0 + 19.1) * 0.15;
            float pits = smoothstep(0.70, 0.88, regNoise(p * 13.0 + 3.7));
            return n - pits * 0.20;
          }`
        )
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
          vec3 rp = normalize(vRegPos) * 1.35 + vec3(uSeed, uSeed * 0.61, -uSeed * 0.43);
          float rMicro = regDetail(rp);
          diffuseColor.rgb *= (0.82 + rMicro * 0.34);`
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `#include <roughnessmap_fragment>
          roughnessFactor = clamp(roughnessFactor + (0.5 - rMicro) * 0.10, 0.80, 0.98);`
        )
        .replace(
          "#include <normal_fragment_maps>",
          `#include <normal_fragment_maps>
          float epsR = 0.016;
          float h0 = rMicro;
          vec3 gObj = vec3(
            regDetail(rp + vec3(epsR, 0.0, 0.0)) - h0,
            regDetail(rp + vec3(0.0, epsR, 0.0)) - h0,
            regDetail(rp + vec3(0.0, 0.0, epsR)) - h0
          ) / epsR;
          vec3 gView = vRegAxisX * gObj.x + vRegAxisY * gObj.y + vRegAxisZ * gObj.z;
          vec3 tGrad = gView - normal * dot(gView, normal);
          normal = normalize(normal - tGrad * 0.036);`
        );
    };
    return mat;
  }

  function createSculptedMoonModel(m, vis) {
    const base = getGeodesicBase(vis.detail || 4);
    const nVerts = base.vertCount;
    const pos = new Float32Array(nVerts * 3);
    const col = new Float32Array(nVerts * 3);

    const seed = vis.seed || 42;
    const rng = mulberry32(seed * 9973 + 17);

    // Генерируем набор случайных плоскостей-фасеток (характерно для Протея и малых обломков)
    const facets = [];
    const facetCount = 7;
    for (let f = 0; f < facetCount; f++) {
      const z = rng() * 2 - 1;
      const a = rng() * TAU;
      const rxy = Math.sqrt(Math.max(0, 1 - z * z));
      facets.push({
        x: rxy * Math.cos(a),
        y: z,
        z: rxy * Math.sin(a),
        cut: 0.72 + rng() * 0.16,
      });
    }

    // Генерируем реальные ударные кратеры (сначала ключевые, затем распределённые по сфере)
    const craters = [];
    if (Array.isArray(vis.heroCraters)) {
      for (const hc of vis.heroCraters) {
        const len = Math.hypot(hc.dir[0], hc.dir[1], hc.dir[2]) || 1;
        craters.push({
          x: hc.dir[0] / len,
          y: hc.dir[1] / len,
          z: hc.dir[2] / len,
          r: hc.r,
          depth: hc.depth * 1.25,
          peak: hc.peak || 0,
        });
      }
    }
    const cCount = vis.craterCount || 22;
    for (let c = 0; c < cCount; c++) {
      const z = rng() * 2 - 1;
      const a = rng() * TAU;
      const rxy = Math.sqrt(Math.max(0, 1 - z * z));
      // Степенное распределение размеров кратеров (как в реальной планетологии)
      const u = rng();
      const rad = 0.095 + Math.pow(u, 2.15) * 0.30;
      const depth = rad * (0.30 + rng() * 0.14);
      craters.push({
        x: rxy * Math.cos(a),
        y: z,
        z: rxy * Math.sin(a),
        r: rad,
        depth,
        peak: rad > 0.27 ? depth * 0.16 : 0,
      });
    }

    const [ax, ay, az] = vis.aspect || [1, 1, 1];
    const ridgeAmp = (vis.ridgeAmp ?? 0.12) * 0.75;
    const facetAmp = vis.facetAmp ?? 0.1;
    const lobeAmp = vis.lobeAmp ?? 0.06;

    // Конвертируем sRGB → Linear для корректной физической светотени в MeshStandardMaterial!
    const cBase = new THREE.Color(vis.baseColor || 0x7a8292).convertSRGBToLinear();
    const cCrater = new THREE.Color(vis.craterColor || 0x4b515e).convertSRGBToLinear();
    const cRim = new THREE.Color(vis.rimColor || 0xb8c4d8).convertSRGBToLinear();
    const tmpCol = new THREE.Color();

    let maxR = 0.001;
    for (let i = 0; i < nVerts; i++) {
      const ux = base.basePos[i * 3];
      const uy = base.basePos[i * 3 + 1];
      const uz = base.basePos[i * 3 + 2];

      // 1. Крупная асимметрия и двудольность (как у астероидов и KBO)
      let disp = 1.0;
      disp += fbm3(ux * 1.45, uy * 1.45, uz * 1.45, seed, 3) * (0.11 + lobeAmp * 0.45);
      // Лёгкая «перетяжка» по центру X для вытянутых/двудольных малых лун
      disp -= lobeAmp * 0.48 * Math.exp(-ux * ux * 6.5);

      // 2. Многогранные фасетки (плоские сколы — визитная карточка Протея)
      if (facetAmp > 0) {
        for (let f = 0; f < facets.length; f++) {
          const fc = facets[f];
          const dot = ux * fc.x + uy * fc.y + uz * fc.z;
          if (dot > fc.cut) {
            const over = (dot - fc.cut) / (1 - fc.cut);
            disp -= over * over * facetAmp * 0.58;
          }
        }
      }

      // 3. Хребты, борозды и каменный рельеф
      const rdg = ridged3(ux * 2.5, uy * 2.5, uz * 2.5, seed + 101, 4);
      disp += (rdg - 0.48) * ridgeAmp;

      // 4. Реальные ударные кратеры (глубокая чаша + выраженный вал + центральная горка)
      let ao = 1.0;
      let rimGlow = 0.0;
      for (let c = 0; c < craters.length; c++) {
        const cr = craters[c];
        const dot = Math.max(-1, Math.min(1, ux * cr.x + uy * cr.y + uz * cr.z));
        const ang = Math.acos(dot);
        const q = ang / cr.r;
        if (q < 1.42) {
          if (q < 1.0) {
            // Чаша кратера с чётким ободом
            const bowl = 1 - q * q;
            disp -= cr.depth * Math.pow(bowl, 1.05);
            ao *= 1 - 0.46 * bowl;
            if (cr.peak > 0 && q < 0.34) {
              const pk = 1 - q / 0.34;
              disp += cr.peak * pk * pk;
            }
          }
          // Приподнятый вал выбросов по краю кратера
          const rim = Math.exp(-Math.pow((q - 1.01) / 0.16, 2));
          disp += cr.depth * 0.38 * rim;
          rimGlow = Math.max(rimGlow, rim * Math.min(1, cr.r * 2.8));
        }
      }

      disp = Math.max(0.52, disp);
      const px = ux * ax * disp;
      const py = uy * ay * disp;
      const pz = uz * az * disp;
      pos[i * 3] = px;
      pos[i * 3 + 1] = py;
      pos[i * 3 + 2] = pz;

      const rLen = Math.hypot(px, py, pz);
      if (rLen > maxR) maxR = rLen;

      // Естественная вариация альбедо в линейном пространстве: тёмное дно кратеров, светлый лёд на валах
      const patch = fbm3(ux * 3.1, uy * 3.1, uz * 3.1, seed + 307, 3) * 0.18;
      tmpCol.copy(cBase);
      if (ao < 0.98) {
        tmpCol.lerp(cCrater, Math.min(1, (1 - ao) * 1.9));
      }
      const iceHighlight = Math.min(1, rimGlow * 0.72 + Math.max(0, rdg - 0.68) * 0.5);
      if (iceHighlight > 0.01) {
        tmpCol.lerp(cRim, iceHighlight * 0.58);
      }
      const shade = Math.max(0.45, Math.min(1.25, 0.90 + patch + (rdg - 0.5) * 0.18));
      col[i * 3] = Math.min(1, tmpCol.r * shade);
      col[i * 3 + 1] = Math.min(1, tmpCol.g * shade);
      col[i * 3 + 2] = Math.min(1, tmpCol.b * shade);
    }

    // Нормализуем к единичному радиусу 1.0 (максимальная точность float32 и мгновенное
    // переключение между реальным масштабом 1:1 и обзорным через spinGroup.scale)
    const scale = 1.0 / maxR;
    for (let i = 0; i < pos.length; i++) {
      pos[i] *= scale;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    geo.setIndex(new THREE.BufferAttribute(base.indices, 1));
    geo.computeVertexNormals();

    const mesh = new THREE.Mesh(geo, createRegolithMaterial(seed));
    mesh.name = "MoonMesh_" + m.key;

    const wrapper = new THREE.Group();
    wrapper.name = "Moon_" + m.key;
    wrapper.add(mesh);
    return wrapper;
  }

  function buildMoonsSource() {
    let list;
    if (Array.isArray(window.MOONS) && window.MOONS.length) {
      const byKey = window.MOON_BY_KEY || {};
      list = window.MOONS.map((m) => {
        const extra = byKey[m.key] || {};
        const a = m.a || (m.a_km ? m.a_km / RN : 0);
        return {
          ...m,
          a,
          aVis: mapInnerVisualRadius(a),
          e: m.e ?? extra.e ?? 0,
          P: m.P ?? extra.P ?? 1,
          i_deg: extra.i_deg ?? m.i_deg ?? 0,
          Omega_deg: extra.Omega_deg ?? m.Omega_deg ?? 0,
          omega_deg: extra.omega_deg ?? m.omega_deg ?? 0,
          M0: extra.M0 ?? m.M0 ?? 0,
          name: m.name || extra.name || m.key,
          short: m.short || m.name || m.key,
          class:
            m.class ||
            (m.key === "Tr"
              ? "triton"
              : ["Na", "Th", "De", "Ga", "La", "Hi", "Pr"].includes(m.key)
              ? "regular"
              : "irregular"),
        };
      });
    } else {
      list = [
        { key: "Na", name: "Наяда", short: "Най", a_km: 48227, P: 0.294, e: 0.004, i_deg: 4.69, Omega_deg: 120, omega_deg: 10, M0: 0.25, class: "regular" },
        { key: "Th", name: "Таласса", short: "Тал", a_km: 50074, P: 0.311, e: 0.0002, i_deg: 0.21, Omega_deg: 210, omega_deg: 40, M0: 2.35, class: "regular" },
        { key: "De", name: "Деспина", short: "Дес", a_km: 52526, P: 0.335, e: 0.0002, i_deg: 0.06, Omega_deg: 15, omega_deg: 85, M0: 4.4, class: "regular" },
        { key: "Ga", name: "Галатея", short: "Гал", a_km: 61953, P: 0.43, e: 0.0002, i_deg: 0.05, Omega_deg: 280, omega_deg: 120, M0: 1.25, class: "regular" },
        { key: "La", name: "Ларисса", short: "Лар", a_km: 73548, P: 0.555, e: 0.001, i_deg: 0.2, Omega_deg: 330, omega_deg: 160, M0: 3.45, class: "regular" },
        { key: "Pr", name: "Протей", short: "Про", a_km: 117647, P: 1.1223, e: 0.0005, i_deg: 0.08, Omega_deg: 140, omega_deg: 300, M0: 0.75, class: "regular" },
        { key: "Tr", name: "Тритон", short: "Три", a_km: 354759, P: -5.8769, e: 0.00002, i_deg: 156.8, Omega_deg: 80, omega_deg: 20, M0: 0, class: "triton" },
      ].map((m) => {
        const a = m.a_km / RN;
        return { ...m, a, aVis: mapInnerVisualRadius(a) };
      });
    }

    // Программная гарантия безопасного зазора между всеми внутренними регулярными лунами:
    // ни при каких сближениях их 3D-модели не смогут соприкоснуться или налезть друг на друга
    const innerRegular = list
      .filter((m) => m.class === "regular")
      .sort((u, v) => u.aVis - v.aVis);
    for (let i = 1; i < innerRegular.length; i++) {
      const prev = innerRegular[i - 1];
      const cur = innerRegular[i];
      const rPrev = (MOON_VISUALS[prev.key] && MOON_VISUALS[prev.key].radius) || 0.05;
      const rCur = (MOON_VISUALS[cur.key] && MOON_VISUALS[cur.key].radius) || 0.05;
      const minSafeGap = Math.max(0.32, (rPrev + rCur) * 4.2);
      if (cur.aVis - prev.aVis < minSafeGap) {
        cur.aVis = prev.aVis + minSafeGap;
      }
    }
    return list;
  }

  const MOONS = buildMoonsSource();

  // -------------------------------------------------
  // 9. Кеплерова 3D-позиция (в системе экватора Нептуна)
  // -------------------------------------------------
  function keplerPos3D(a, e, P, t, M0, i_deg, Omega_deg, omega_deg) {
    if (!P) P = 1;
    // Если i_deg > 90°, наклон сам задаёт ретроградное движение.
    // Если i_deg <= 90°, но P < 0 (например fallback без наклона), инвертируем M.
    const retroByPeriodOnly = P < 0 && (i_deg || 0) <= 90;
    const n = TAU / Math.abs(P);
    const M = (retroByPeriodOnly ? -1 : 1) * n * t + (M0 || 0);
    const E = solveKeplerLocal(M, e || 0);

    const ecc = e || 0;
    const x_orb = a * (Math.cos(E) - ecc);
    const y_orb = a * Math.sqrt(Math.max(0, 1 - ecc * ecc)) * Math.sin(E);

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
    const x1 = x_orb * cosw - y_orb * sinw;
    const y1 = x_orb * sinw + y_orb * cosw;

    // наклон i
    const x2 = x1;
    const y2 = y1 * cosi;
    const z2 = y1 * sini;

    // поворот на Ω
    const x3 = x2 * cosO - y2 * sinO;
    const y3 = x2 * sinO + y2 * cosO;
    const z3 = z2;

    // XZ — экваториальная плоскость, Y — ось северного полюса
    return new THREE.Vector3(x3, z3, -y3);
  }

  // -------------------------------------------------
  // 10. Текстуры для маркеров и подписей
  // -------------------------------------------------
  function createGlowTexture(hexColor) {
    const size = 128;
    const cnv = document.createElement("canvas");
    cnv.width = size;
    cnv.height = size;
    const ctx = cnv.getContext("2d");
    const c = new THREE.Color(hexColor);
    const r = Math.round(c.r * 255);
    const g = Math.round(c.g * 255);
    const b = Math.round(c.b * 255);
    const half = size / 2;

    // Мягкое центральное свечение
    const grad = ctx.createRadialGradient(half, half, 1, half, half, half * 0.55);
    grad.addColorStop(0.0, "rgba(255,255,255,0.95)");
    grad.addColorStop(0.22, `rgba(${r},${g},${b},0.65)`);
    grad.addColorStop(0.55, `rgba(${r},${g},${b},0.14)`);
    grad.addColorStop(1.0, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Чёткое тонкое кольцо-прицел в стиле NASA Eyes для безошибочного чтения лун в масштабе 1:1
    ctx.beginPath();
    ctx.arc(half, half, half * 0.62, 0, Math.PI * 2);
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = `rgba(${Math.min(255, r + 40)},${Math.min(255, g + 40)},${Math.min(255, b + 40)},0.82)`;
    ctx.stroke();

    const tex = new THREE.CanvasTexture(cnv);
    tex.minFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  }

  const MARKER_TEXTURES = {
    regular: createGlowTexture(0x7fa8e8),
    triton: createGlowTexture(0xe46e5b),
    irregular: createGlowTexture(0xa8b0c4),
  };

  function makeLabelTexture(text, highlighted = false) {
    const scale = 2;
    const font = `${highlighted ? "600 " : "500 "}${11.5 * scale}px Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif`;
    const cnv = document.createElement("canvas");
    const ctx = cnv.getContext("2d");
    ctx.font = font;
    const padX = 8 * scale;
    const w = Math.ceil(ctx.measureText(text).width) + padX * 2;
    const h = 21 * scale;
    cnv.width = w;
    cnv.height = h;

    ctx.font = font;
    ctx.textBaseline = "middle";
    const r = 6 * scale;
    ctx.beginPath();
    ctx.moveTo(r, 1);
    ctx.arcTo(w - 1, 1, w - 1, h - 1, r);
    ctx.arcTo(w - 1, h - 1, 1, h - 1, r);
    ctx.arcTo(1, h - 1, 1, 1, r);
    ctx.arcTo(1, 1, w - 1, 1, r);
    ctx.closePath();

    ctx.fillStyle = highlighted
      ? "#f5f7fb"
      : "rgba(13, 15, 20, 0.92)";
    ctx.fill();
    ctx.lineWidth = scale;
    ctx.strokeStyle = highlighted
      ? "rgba(255, 255, 255, 0.95)"
      : "rgba(255, 255, 255, 0.20)";
    ctx.stroke();

    ctx.fillStyle = highlighted ? "#0b0c0f" : "#f3f5fa";
    ctx.fillText(text, padX, h / 2 + scale * 0.4);

    const tex = new THREE.CanvasTexture(cnv);
    tex.minFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return { tex, aspect: w / h };
  }

  function makeLabelSprite(text) {
    const { tex, aspect } = makeLabelTexture(text, false);
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      sizeAttenuation: false,
    });
    const sp = new THREE.Sprite(mat);
    sp.renderOrder = 20;
    sp.userData.aspect = aspect;
    sp.userData.text = text;
    sp.userData.highlighted = false;
    return sp;
  }

  function refreshLabelSprite(sp, text, highlighted) {
    if (sp.userData.text === text && sp.userData.highlighted === highlighted) {
      return;
    }
    const oldMap = sp.material.map;
    const { tex, aspect } = makeLabelTexture(text, highlighted);
    sp.material.map = tex;
    sp.material.needsUpdate = true;
    sp.userData.aspect = aspect;
    sp.userData.text = text;
    sp.userData.highlighted = highlighted;
    if (oldMap) oldMap.dispose();
  }

  // -------------------------------------------------
  // 11. Цвета орбит и создание лун
  // -------------------------------------------------
  const ORBIT_COLORS_3D = {
    regular: 0x689eff,
    triton: 0xe87461,
    irregular: 0x909db8,
    neutral: 0x5e687c,
  };

  const starsChk = document.getElementById("stars");
  const ringsChk = document.getElementById("rings");
  const labelsChk = document.getElementById("labels");
  const labelModeChk = document.getElementById("labelMode");
  const orbitColorsChk = document.getElementById("orbitColors");

  function getOrbitColorHex(m) {
    if (orbitColorsChk && !orbitColorsChk.checked) {
      return ORBIT_COLORS_3D.neutral;
    }
    return ORBIT_COLORS_3D[m.class] || ORBIT_COLORS_3D.neutral;
  }

  // Единый uniform разрешения в CSS-пикселях для антиалиасинговых кометных лент орбит
  const orbitResolutionUniform = {
    value: new THREE.Vector2(
      Math.max(1, mount.clientWidth),
      Math.max(1, mount.clientHeight)
    ),
  };

  const ORBIT_RIBBON_VERT = `
    #include <common>
    #include <logdepthbuf_pars_vertex>
    attribute vec3 aPrev;
    attribute vec3 aNext;
    attribute float aSide;
    attribute float aPhase;

    uniform vec2 uResolution;
    uniform float uHeadPhase;
    uniform float uWidthPx;

    varying float vSide;
    varying float vPhase;

    void main() {
      vSide = aSide;
      vPhase = aPhase;

      vec4 mvCur = modelViewMatrix * vec4(position, 1.0);
      vec4 mvPrev = modelViewMatrix * vec4(aPrev, 1.0);
      vec4 mvNext = modelViewMatrix * vec4(aNext, 1.0);

      vec3 tan3 = mvNext.xyz - mvPrev.xyz;
      float tanLen = length(tan3);
      vec3 viewTan = tanLen > 1e-7 ? (tan3 / tanLen) : vec3(1.0, 0.0, 0.0);

      // Малый шаг вдоль касательной в view-space гарантирует корректную проекцию без артефактов у near-плоскости
      float eps = max(abs(mvCur.z) * 0.004, 1e-5);
      vec4 clipCur = projectionMatrix * mvCur;
      vec4 clipAhead = projectionMatrix * vec4(mvCur.xyz + viewTan * eps, 1.0);

      float wCur = clipCur.w >= 0.0 ? max(clipCur.w, 1e-5) : min(clipCur.w, -1e-5);
      float wAhead = clipAhead.w >= 0.0 ? max(clipAhead.w, 1e-5) : min(clipAhead.w, -1e-5);
      vec2 ndcCur = clipCur.xy / wCur;
      vec2 ndcAhead = clipAhead.xy / wAhead;

      vec2 pxDir = (ndcAhead - ndcCur) * uResolution;
      float pxLen = length(pxDir);
      pxDir = pxLen > 1e-5 ? (pxDir / pxLen) : vec2(1.0, 0.0);
      vec2 pxNormal = vec2(-pxDir.y, pxDir.x);

      // Плавное сужение хвоста кометы от яркой «головы» у спутника к дальнему концу шлейфа
      float behind = fract(uHeadPhase - aPhase);
      float widthTaper = mix(1.12, 0.62, smoothstep(0.02, 0.86, behind));
      float halfWidthPx = uWidthPx * widthTaper;

      vec2 offsetPx = pxNormal * (halfWidthPx * aSide);
      clipCur.xy += (offsetPx / max(uResolution, vec2(1.0))) * 2.0 * clipCur.w;

      gl_Position = clipCur;
      #include <logdepthbuf_vertex>
    }
  `;

  const ORBIT_RIBBON_FRAG = `
    #include <common>
    #include <logdepthbuf_pars_fragment>
    uniform vec3 uColor;
    uniform float uHeadPhase;
    uniform float uOpacity;
    uniform float uHighlight;

    varying float vSide;
    varying float vPhase;

    void main() {
      // Расстояние по орбите ПОЗАДИ спутника: 0.0 = прямо у спутника, 1.0 = полный оборот назад (чуть впереди)
      float behind = fract(uHeadPhase - vPhase);

      // Мягкий выход из центра/кольца прицела без торчащего «усика» впереди спутника
      float headMask = smoothstep(0.0, 0.0055, behind);

      // Длинный грациозный кометный хвост в стиле NASA Eyes (~88% орбиты)
      float tailCurve = pow(1.0 - smoothstep(0.004, 0.90, behind), 1.9);
      float baseFloor = mix(0.028, 0.22, uHighlight);
      float longitudinal = headMask * max(tailCurve, baseFloor * smoothstep(1.0, 0.96, behind));

      // Субпиксельное сглаживание поперечного профиля — нулевая пикселизация на любых экранах
      float dist = abs(vSide);
      float core = 1.0 - smoothstep(0.16, 0.82, dist);
      float softGlow = (1.0 - smoothstep(0.0, 1.0, dist)) * 0.26;
      float crossAlpha = clamp(core + softGlow, 0.0, 1.0);

      // Лёгкое «кометное» свечение непосредственно за спутником
      float headBoost = exp(-behind * 14.0) * headMask;
      vec3 col = mix(uColor, vec3(0.86, 0.94, 1.0), headBoost * 0.42 + uHighlight * 0.16);

      float alpha = longitudinal * crossAlpha * uOpacity;
      if (alpha < 0.003) discard;

      gl_FragColor = vec4(col, alpha);
      #include <logdepthbuf_fragment>
    }
  `;

  function buildOrbitRibbonGeometry(m, segs = 320) {
    const aUse = getActiveOrbitA(m);
    const ecc = m.e || 0;
    const period = Math.abs(m.P || 1);
    const M0 = m.M0 || 0;
    const retroByPeriodOnly = (m.P || 1) < 0 && (m.i_deg || 0) <= 90;
    const dir = retroByPeriodOnly ? -1 : 1;
    const E0 = solveKeplerLocal(M0, ecc);
    const M0Wrapped = E0 - ecc * Math.sin(E0);

    // Сэмплируем равномерно по эксцентрической аномалии E (гладкие дуги даже в перицентре Нереиды e=0.75)
    // и вычисляем строго монотонную временную фазу phase ∈ [0..1] для точного совпадения с simT / |P|
    const pts = new Array(segs + 1);
    const phases = new Float32Array(segs + 1);
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const E = E0 + dir * u * TAU;
      const M = E - ecc * Math.sin(E);
      const phase =
        i === segs ? 1.0 : Math.max(0, Math.min(1, ((M - M0Wrapped) * dir) / TAU));
      phases[i] = phase;
      pts[i] = keplerPos3D(
        aUse,
        ecc,
        m.P,
        phase * period,
        M0,
        m.i_deg || 0,
        m.Omega_deg || 0,
        m.omega_deg || 0
      );
    }

    const vertCount = (segs + 1) * 2;
    const positions = new Float32Array(vertCount * 3);
    const prevs = new Float32Array(vertCount * 3);
    const nexts = new Float32Array(vertCount * 3);
    const sides = new Float32Array(vertCount);
    const phaseAttr = new Float32Array(vertCount);
    const indices = new Uint32Array(segs * 6);

    for (let i = 0; i <= segs; i++) {
      const pCur = pts[i];
      const pPrev = pts[i === 0 ? segs - 1 : i - 1];
      const pNext = pts[i === segs ? 1 : i + 1];
      const ph = phases[i];

      for (let s = 0; s < 2; s++) {
        const vi = i * 2 + s;
        const v3 = vi * 3;
        positions[v3] = pCur.x;
        positions[v3 + 1] = pCur.y;
        positions[v3 + 2] = pCur.z;
        prevs[v3] = pPrev.x;
        prevs[v3 + 1] = pPrev.y;
        prevs[v3 + 2] = pPrev.z;
        nexts[v3] = pNext.x;
        nexts[v3 + 1] = pNext.y;
        nexts[v3 + 2] = pNext.z;
        sides[vi] = s === 0 ? -1.0 : 1.0;
        phaseAttr[vi] = ph;
      }

      if (i < segs) {
        const idx6 = i * 6;
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices[idx6] = a;
        indices[idx6 + 1] = b;
        indices[idx6 + 2] = c;
        indices[idx6 + 3] = b;
        indices[idx6 + 4] = d;
        indices[idx6 + 5] = c;
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("aPrev", new THREE.BufferAttribute(prevs, 3));
    geo.setAttribute("aNext", new THREE.BufferAttribute(nexts, 3));
    geo.setAttribute("aSide", new THREE.BufferAttribute(sides, 1));
    geo.setAttribute("aPhase", new THREE.BufferAttribute(phaseAttr, 1));
    geo.setIndex(new THREE.BufferAttribute(indices, 1));
    return geo;
  }

  function makeOrbitLine(m, segs = 320) {
    const geo = buildOrbitRibbonGeometry(m, segs);
    const mat = new THREE.ShaderMaterial({
      vertexShader: ORBIT_RIBBON_VERT,
      fragmentShader: ORBIT_RIBBON_FRAG,
      uniforms: {
        uResolution: orbitResolutionUniform,
        uColor: { value: new THREE.Color(getOrbitColorHex(m)) },
        uHeadPhase: { value: 0.0 },
        uWidthPx: { value: m.class === "triton" ? 1.85 : 1.55 },
        uOpacity: { value: m.class === "triton" ? 0.92 : 0.84 },
        uHighlight: { value: 0.0 },
      },
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 2;
    mesh.frustumCulled = false;
    equatorialGroup.add(mesh);
    return mesh;
  }

  const moonNodes = [];
  const moonByKey = new Map();
  const pickTargets = [neptuneHitMesh];

  for (let idx = 0; idx < MOONS.length; idx++) {
    const m = MOONS[idx];
    const vis = MOON_VISUALS[m.key] || {
      realRadiusKm: 30,
      radius: 0.04,
      aspect: [1.1, 0.92, 0.88],
      seed: 100 + idx * 17,
      detail: 4,
      baseColor: 0x7b8393,
      craterColor: 0x4b5260,
      rimColor: 0xb6c2d6,
      rotMode: "tidal",
    };

    const segs = m.e > 0.2 ? 420 : m.class === "triton" ? 380 : 320;
    const orbit = makeOrbitLine(m, segs);

    // Контейнер позиции луны на орбите
    const holder = new THREE.Group();
    holder.name = "MoonHolder_" + m.key;
    equatorialGroup.add(holder);

    // Ось наклона и группа собственного вращения спутника (единичный меш масштабируется через spinGroup.scale)
    const tiltPivot = new THREE.Group();
    tiltPivot.name = "MoonTilt_" + m.key;
    if (vis.tiltDeg) {
      tiltPivot.rotation.z = THREE.MathUtils.degToRad(vis.tiltDeg);
      if (vis.rotMode !== "planetary") {
        tiltPivot.rotation.x = THREE.MathUtils.degToRad((vis.seed || 7) % 19 - 9);
      }
    }
    holder.add(tiltPivot);

    const spinGroup = new THREE.Group();
    spinGroup.name = "MoonSpin_" + m.key;
    spinGroup.scale.setScalar(getActiveMoonRadius(vis));
    tiltPivot.add(spinGroup);

    let modelObj = null;

    if (m.key === "Tr" && vis.albedoMap) {
      // Тритон — сферический ледяной спутник (глобальная карта Voyager 2 + tangent-space normal map + азотно-метановая атмосфера)
      const resolveInlineImage = (relPath) => {
        if (window.__INLINE_IMAGES__) {
          const clean = relPath.replace(/^\.\//, "");
          if (window.__INLINE_IMAGES__[clean]) return window.__INLINE_IMAGES__[clean];
          if (window.__INLINE_IMAGES__[relPath]) return window.__INLINE_IMAGES__[relPath];
        }
        return relPath;
      };

      const tritonGroup = new THREE.Group();
      tritonGroup.name = "Moon_" + m.key;

      const tritonMat = new THREE.MeshStandardMaterial({
        color: vis.tint || 0xffffff,
        roughness: 0.90,
        metalness: 0.0,
        emissive: new THREE.Color(0x161412),
        emissiveIntensity: 0.04,
        normalScale: new THREE.Vector2(0.74, 0.74),
      });

      const tritonMesh = new THREE.Mesh(
        new THREE.SphereGeometry(1.0, 96, 64),
        tritonMat
      );
      tritonMesh.name = "TritonSurface";
      // Ориентируем детальное полушарие пролёта Voyager 2 («дынная» кора + южная азотная шапка) к солнечному ракурсу камеры
      tritonMesh.rotation.y = Math.PI * 0.32;
      tritonGroup.add(tritonMesh);

      const loadTritonTex = (relPath, isSRGB, onReady) => {
        const src = resolveInlineImage(relPath);
        const im = new Image();
        if (!src.startsWith("data:")) {
          im.crossOrigin = "anonymous";
        }
        im.onload = () => {
          const tex = new THREE.Texture(im);
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.ClampToEdgeWrapping;
          tex.minFilter = THREE.LinearMipmapLinearFilter;
          tex.magFilter = THREE.LinearFilter;
          tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 4);
          tex.generateMipmaps = true;
          if (isSRGB) {
            if ("colorSpace" in tex && THREE.SRGBColorSpace) {
              tex.colorSpace = THREE.SRGBColorSpace;
            } else if ("encoding" in tex && THREE.sRGBEncoding !== undefined) {
              tex.encoding = THREE.sRGBEncoding;
            }
          } else if ("encoding" in tex && THREE.LinearEncoding !== undefined) {
            tex.encoding = THREE.LinearEncoding;
          }
          tex.needsUpdate = true;
          onReady(tex);
          tritonMat.needsUpdate = true;
        };
        im.onerror = () => {
          console.warn(`[nep3d] Не удалось загрузить текстуру ${relPath} для Тритона`);
        };
        im.src = src;
      };

      loadTritonTex(vis.albedoMap, true, (tex) => {
        tritonMat.map = tex;
      });
      if (vis.normalMap) {
        loadTritonTex(vis.normalMap, false, (tex) => {
          tritonMat.normalMap = tex;
        });
      }

      // Разрежённая азотно-метановая атмосфера Тритона (две логарифмически-точных оболочки:
      // 1) мягкое внешнее свечение лимба (BackSide) и 2) тонкое касательное рассеяние на самом краю диска)
      const sunDirWorld = sunLight.position.clone().normalize();
      const tritonAtmoVert = `
        #include <common>
        #include <logdepthbuf_pars_vertex>
        varying vec3 vViewNormal;
        varying vec3 vViewDir;
        varying vec3 vWorldNormal;
        void main() {
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vViewNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * mvPos;
          #include <logdepthbuf_vertex>
        }
      `;

      const outerHaloMat = new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color(0xdce8fa) },
          uSunDir: { value: sunDirWorld },
        },
        vertexShader: tritonAtmoVert,
        fragmentShader: `
          #include <common>
          #include <logdepthbuf_pars_fragment>
          uniform vec3 uColor;
          uniform vec3 uSunDir;
          varying vec3 vViewNormal;
          varying vec3 vViewDir;
          varying vec3 vWorldNormal;
          void main() {
            vec3 N = normalize(vViewNormal);
            vec3 V = normalize(vViewDir);
            float edge = max(0.0, dot(-N, V));
            float rim = clamp(edge / 0.3512, 0.0, 1.0);
            float glow = pow(rim, 2.5);
            float sunSide = smoothstep(-0.38, 0.42, dot(normalize(vWorldNormal), uSunDir));
            float alpha = glow * mix(0.08, 0.46, sunSide);
            gl_FragColor = vec4(uColor, alpha);
            #include <logdepthbuf_fragment>
          }
        `,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: true,
        side: THREE.BackSide,
      });
      const outerHalo = new THREE.Mesh(
        new THREE.SphereGeometry(1.068, 64, 48),
        outerHaloMat
      );
      outerHalo.name = "TritonAtmosphereHalo";
      outerHalo.renderOrder = 1;
      tritonGroup.add(outerHalo);

      const innerHazeMat = new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color(0xe6eefc) },
          uSunDir: { value: sunDirWorld },
        },
        vertexShader: tritonAtmoVert,
        fragmentShader: `
          #include <common>
          #include <logdepthbuf_pars_fragment>
          uniform vec3 uColor;
          uniform vec3 uSunDir;
          varying vec3 vViewNormal;
          varying vec3 vViewDir;
          varying vec3 vWorldNormal;
          void main() {
            vec3 N = normalize(vViewNormal);
            vec3 V = normalize(vViewDir);
            float fresnel = pow(1.0 - max(0.0, dot(N, V)), 3.8);
            float sunSide = smoothstep(-0.32, 0.45, dot(normalize(vWorldNormal), uSunDir));
            float alpha = fresnel * mix(0.05, 0.30, sunSide);
            gl_FragColor = vec4(uColor, alpha);
            #include <logdepthbuf_fragment>
          }
        `,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: true,
        side: THREE.FrontSide,
      });
      const innerHaze = new THREE.Mesh(
        new THREE.SphereGeometry(1.006, 64, 48),
        innerHazeMat
      );
      innerHaze.name = "TritonAtmosphereHaze";
      innerHaze.renderOrder = 2;
      tritonGroup.add(innerHaze);

      spinGroup.add(tritonGroup);
      modelObj = tritonGroup;
    } else {
      // Остальные 15 спутников — уникальные геодезические 3D-модели (единичный радиус 1.0)
      modelObj = createSculptedMoonModel(m, vis);
      spinGroup.add(modelObj);
    }

    // Маркер-прицел в стиле NASA Eyes для видимости в реальном масштабе 1:1 и на дальних дистанциях
    const markerMat = new THREE.SpriteMaterial({
      map: MARKER_TEXTURES[m.class] || MARKER_TEXTURES.regular,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      sizeAttenuation: false,
    });
    const marker = new THREE.Sprite(markerMat);
    marker.renderOrder = 12;
    marker.userData.bodyKey = m.key;
    holder.add(marker);

    // Невидимая hit-сфера единичного радиуса (масштабируется динамически от дистанции камеры)
    const hitMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.0, 12, 12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitMesh.userData.bodyKey = m.key;
    holder.add(hitMesh);
    pickTargets.push(hitMesh, marker);

    const useFull = !!(labelModeChk && labelModeChk.checked);
    const label = makeLabelSprite(useFull ? m.name : m.short);
    equatorialGroup.add(label);

    const node = {
      key: m.key,
      data: m,
      vis,
      segs,
      orbit,
      orbitFade: 1.0,
      holder,
      tiltPivot,
      spinGroup,
      model: modelObj,
      marker,
      hitMesh,
      label,
      pos: new THREE.Vector3(),
      worldPos: new THREE.Vector3(),
    };
    moonNodes.push(node);
    moonByKey.set(m.key, node);
  }

  function applyScaleMode(keepFocusZoom = true) {
    useRealScale = !realScaleChk || realScaleChk.checked;
    rebuildRings();
    for (const n of moonNodes) {
      n.spinGroup.scale.setScalar(getActiveMoonRadius(n.vis));
      const newGeo = buildOrbitRibbonGeometry(n.data, n.segs);
      n.orbit.geometry.dispose();
      n.orbit.geometry = newGeo;
    }
    if (keepFocusZoom && focusKey !== "Neptune") {
      const node = moonByKey.get(focusKey);
      if (node) {
        const rAct = getActiveMoonRadius(node.vis);
        radiusT = Math.max(rAct * 4.5, 0.0008);
      }
    }
  }

  // -------------------------------------------------
  // 12. Сферическая камера, Floating Origin, пресеты и фокус
  // -------------------------------------------------
  const DIST_MAX = 25000;
  const PITCH_LIMIT = THREE.MathUtils.degToRad(87);

  function getCurrentMinDist() {
    if (focusKey === "Neptune") return 1.62;
    const node = moonByKey.get(focusKey);
    if (!node) return 0.02;
    return Math.max(getActiveMoonRadius(node.vis) * 1.85, 0.0003);
  }

  const PRESETS = {
    neptune: { focus: "Neptune", radius: 5.2, yaw: 2.64, pitch: 0.28 },
    inner: { focus: "Neptune", radius: 14.8, yaw: 2.66, pitch: 0.34 },
    triton: { focus: "Neptune", radius: 36, yaw: 2.82, pitch: 0.32 },
    system: { focus: "Neptune", radius: 6800, yaw: 2.60, pitch: 0.52 },
  };

  let activePreset = "inner";
  let focusKey = "Neptune";
  let hoveredKey = null;

  let yaw = PRESETS.inner.yaw;
  let yawT = PRESETS.inner.yaw;
  let pitch = PRESETS.inner.pitch;
  let pitchT = PRESETS.inner.pitch;
  let radius = PRESETS.inner.radius;
  let radiusT = PRESETS.inner.radius;

  // Floating Origin: вся система сдвигается в 64-битном JS так, чтобы целевое тело
  // всегда находилось в (0,0,0) WebGL — 0 дрожания float32 даже на Псамафе (19 км, 1896 Rᴺ)
  const panOffset = new THREE.Vector3();
  const panOffsetT = new THREE.Vector3();
  const currentOrigin = new THREE.Vector3();
  const transitionStartOrigin = new THREE.Vector3();
  let transitionProgress = 1; // 1 = перелёт завершён, жёсткое слежение за телом

  const focusSelect = document.getElementById("nep3dFocus");
  const infoBox = document.getElementById("nep3dInfo");
  const presetBtns = Array.from(document.querySelectorAll(".nep3d-btn[data-preset]"));
  const catalogEl = document.getElementById("moonCatalog");
  const catalogBtns = [];

  // Наполняем селектор фокуса и каталог в левой панели всеми лунами
  if (focusSelect) {
    for (const m of MOONS) {
      const opt = document.createElement("option");
      opt.value = m.key;
      opt.textContent = m.name;
      focusSelect.appendChild(opt);
    }
    focusSelect.value = "Neptune";
    focusSelect.addEventListener("change", () => {
      focusBody(focusSelect.value);
    });
  }

  if (catalogEl) {
    const nepBtn = catalogEl.querySelector('[data-focus-body="Neptune"]');
    if (nepBtn) catalogBtns.push(nepBtn);

    for (const m of MOONS) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "catalog-item";
      btn.dataset.focusBody = m.key;
      const dotClass =
        m.class === "triton"
          ? "dot--triton"
          : m.class === "regular"
          ? "dot--regular"
          : "dot--irregular";
      const aLabel = m.a >= 100 ? `${Math.round(m.a)} Rᴺ` : `${m.a.toFixed(1)} Rᴺ`;
      btn.innerHTML =
        `<span class="dot ${dotClass}"></span>` +
        `<span class="catalog-name">${m.name}</span>` +
        `<span class="catalog-meta">${aLabel}</span>`;
      catalogEl.appendChild(btn);
      catalogBtns.push(btn);
    }

    for (const btn of catalogBtns) {
      btn.addEventListener("click", () => {
        const key = btn.dataset.focusBody;
        if (
          typeof window.neptuneGetView === "function" &&
          typeof window.neptuneSetView === "function"
        ) {
          const cur = window.neptuneGetView();
          if (cur !== "3d" && cur !== "split") {
            window.neptuneSetView("3d");
          }
        }
        focusBody(key);
      });
    }
  }

  const moonSearchInput = document.getElementById("moonSearch");
  if (moonSearchInput) {
    moonSearchInput.addEventListener("input", () => {
      const q = moonSearchInput.value.trim().toLowerCase();
      for (const btn of catalogBtns) {
        const txt = btn.textContent.toLowerCase();
        btn.style.display = !q || txt.includes(q) ? "" : "none";
      }
    });
  }

  function updateCatalogSelection(key) {
    for (const btn of catalogBtns) {
      btn.classList.toggle("is-active", btn.dataset.focusBody === key);
    }
  }

  function updatePresetButtons(presetName) {
    activePreset = presetName;
    for (const btn of presetBtns) {
      btn.classList.toggle("is-active", btn.dataset.preset === presetName);
    }
  }

  function formatKm(km) {
    if (!Number.isFinite(km)) return "—";
    if (km >= 1000) {
      return Math.round(km)
        .toString()
        .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
    }
    return km >= 100 ? km.toFixed(0) : km.toFixed(1);
  }

  function updateInfoBox() {
    if (!infoBox) return;
    if (focusKey === "Neptune") {
      infoBox.innerHTML =
        `<div class="nep3d-info__top"><span class="nep3d-info__title">Нептун</span><span class="nep3d-info__pill">Ледяной гигант</span></div>` +
        `<div class="nep3d-info__hero">24 622 <small>км</small></div>` +
        `<div class="nep3d-info__meta"><span>Наклон оси</span><b>28.32°</b></div>` +
        `<div class="nep3d-info__meta"><span>Вращение</span><b>16.11 ч</b></div>` +
        `<div class="nep3d-info__meta"><span>Спутники</span><b>16 · 5 колец</b></div>`;
      return;
    }
    const node = moonByKey.get(focusKey);
    if (!node) return;
    const m = node.data;
    const dir = m.P < 0 ? "ретроградная" : "прямая";
    const aStr = m.a >= 100 ? m.a.toFixed(0) : m.a.toFixed(2);
    const pStr = Math.abs(m.P) >= 10 ? Math.abs(m.P).toFixed(1) : Math.abs(m.P).toFixed(3);
    const rKmStr = formatKm(node.vis.realRadiusKm);
    const pillClass = m.P < 0 ? "nep3d-info__pill nep3d-info__pill--amber" : "nep3d-info__pill";
    infoBox.innerHTML =
      `<div class="nep3d-info__top"><span class="nep3d-info__title">${m.name}</span><span class="${pillClass}">${dir}</span></div>` +
      `<div class="nep3d-info__hero">${aStr} <small>Rᴺ</small></div>` +
      `<div class="nep3d-info__meta"><span>Радиус</span><b>${rKmStr} км</b></div>` +
      `<div class="nep3d-info__meta"><span>Период P</span><b>${pStr} сут</b></div>` +
      `<div class="nep3d-info__meta"><span>Наклон i</span><b>${(m.i_deg || 0).toFixed(1)}°</b></div>` +
      `<div class="nep3d-info__meta"><span>Эксцентриситет e</span><b>${(m.e || 0).toFixed(4)}</b></div>`;
  }

  // Точная 64-битная позиция тела в несмещённых координатах системы (с учётом наклона оси Нептуна)
  function getBodySystemPos(key, outVec) {
    if (key === "Neptune") {
      return outVec.set(0, 0, 0);
    }
    const node = moonByKey.get(key);
    if (!node) return outVec.set(0, 0, 0);
    return outVec.copy(node.pos).applyQuaternion(equatorialGroup.quaternion);
  }

  function startFocusTransition() {
    transitionStartOrigin.copy(currentOrigin);
    transitionProgress = 0;
  }

  function applyPreset(presetName) {
    const p = PRESETS[presetName];
    if (!p) return;
    focusKey = p.focus;
    radiusT = p.radius;
    yawT = p.yaw;
    pitchT = p.pitch;
    panOffsetT.set(0, 0, 0);
    startFocusTransition();
    updatePresetButtons(presetName);
    updateCatalogSelection(focusKey);
    if (focusSelect) focusSelect.value = focusKey;
    updateInfoBox();
  }

  const tmpFocusSysPos = new THREE.Vector3();
  function focusBody(key) {
    if (key === "Neptune") {
      applyPreset("neptune");
      return;
    }
    const node = moonByKey.get(key);
    if (!node) return;
    focusKey = key;
    panOffsetT.set(0, 0, 0);
    const activeR = getActiveMoonRadius(node.vis);
    radiusT = Math.max(activeR * 4.5, 0.0008);

    // NASA Eyes ракурс: для внутренних спутников ставим камеру чуть снаружи орбиты
    // (с учётом наклона экватора и упреждения орбитального движения за время перелёта 0.55с),
    // чтобы за луной величественно возвышался гигантский горизонт Нептуна
    if (node.data.a < 10) {
      const m = node.data;
      const dtGlide = playing3D ? 0.55 * TIME_SPEED_BASE * timeSpeedMul : 0;
      const pFuture = keplerPos3D(
        getActiveOrbitA(m),
        m.e || 0,
        m.P,
        simT + dtGlide,
        m.M0 || 0,
        m.i_deg || 0,
        m.Omega_deg || 0,
        m.omega_deg || 0
      );
      tmpFocusSysPos.copy(pFuture).applyQuaternion(equatorialGroup.quaternion);
      const len = tmpFocusSysPos.length() || 1;
      const outYaw = Math.atan2(tmpFocusSysPos.x, tmpFocusSysPos.z);
      const outPitch = Math.asin(
        THREE.MathUtils.clamp(tmpFocusSysPos.y / len, -0.95, 0.95)
      );
      const sunYaw = Math.atan2(sunLight.position.x, sunLight.position.z);
      const sunSide = Math.sin(sunYaw - outYaw) >= 0 ? 1 : -1;
      const rawYaw = outYaw + sunSide * 0.46;
      const deltaYaw = Math.atan2(Math.sin(rawYaw - yaw), Math.cos(rawYaw - yaw));
      yawT = yaw + deltaYaw;
      pitchT = THREE.MathUtils.clamp(outPitch + 0.14, -PITCH_LIMIT, PITCH_LIMIT);
    }

    startFocusTransition();
    updatePresetButtons(null);
    updateCatalogSelection(key);
    if (focusSelect) focusSelect.value = key;
    updateInfoBox();
  }

  for (const btn of presetBtns) {
    btn.addEventListener("click", () => {
      applyPreset(btn.dataset.preset);
    });
  }

  updateInfoBox();

  // -------------------------------------------------
  // 13. Управление мышью, тачем и клик-фокус (Raycaster)
  // -------------------------------------------------
  const raycaster = new THREE.Raycaster();
  const pointerNDC = new THREE.Vector2();

  let dragMode = null; // "orbit" | "pan" | null
  let dragStart = { x: 0, y: 0 };
  let lastPointer = { x: 0, y: 0 };
  let movedDist = 0;

  function pickBodyAt(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNDC, camera);
    const hits = raycaster.intersectObjects(pickTargets, false);
    for (const h of hits) {
      const key = h.object.userData.bodyKey;
      if (key) return key;
    }
    return null;
  }

  renderer.domElement.addEventListener("contextmenu", (e) => {
    e.preventDefault();
  });

  renderer.domElement.addEventListener("mousedown", (e) => {
    dragMode = e.button === 2 || e.shiftKey ? "pan" : "orbit";
    dragStart = { x: e.clientX, y: e.clientY };
    lastPointer = { x: e.clientX, y: e.clientY };
    movedDist = 0;
    mount.classList.add("is-dragging");
  });

  window.addEventListener("mouseup", (e) => {
    if (!dragMode) return;
    const wasOrbit = dragMode === "orbit";
    dragMode = null;
    mount.classList.remove("is-dragging");

    // Короткий клик без перетаскивания — фокус на спутнике или Нептуне
    if (wasOrbit && movedDist < 6) {
      const hitKey = pickBodyAt(e.clientX, e.clientY);
      if (hitKey) {
        focusBody(hitKey);
      }
    }
  });

  window.addEventListener("mousemove", (e) => {
    if (dragMode) {
      const dx = e.clientX - lastPointer.x;
      const dy = e.clientY - lastPointer.y;
      lastPointer = { x: e.clientX, y: e.clientY };
      movedDist += Math.hypot(dx, dy);

      if (dragMode === "orbit") {
        yawT -= dx * 0.0068;
        pitchT = Math.max(
          -PITCH_LIMIT,
          Math.min(PITCH_LIMIT, pitchT + dy * 0.0068)
        );
      } else {
        const rect = renderer.domElement.getBoundingClientRect();
        const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov) * 0.5);
        const worldH = 2 * radiusT * halfH;
        const worldW = worldH * (rect.width / Math.max(1, rect.height));

        const right = new THREE.Vector3(1, 0, 0).applyQuaternion(
          camera.quaternion
        );
        const up = new THREE.Vector3(0, 1, 0).applyQuaternion(
          camera.quaternion
        );

        panOffsetT.addScaledVector(right, (-dx / Math.max(1, rect.width)) * worldW);
        panOffsetT.addScaledVector(up, (dy / Math.max(1, rect.height)) * worldH);
        updatePresetButtons(null);
      }
      return;
    }

    // Hover-подсветка при наведении на спутник
    const rect = renderer.domElement.getBoundingClientRect();
    const inside =
      e.clientX >= rect.left &&
      e.clientX <= rect.right &&
      e.clientY >= rect.top &&
      e.clientY <= rect.bottom;
    if (!inside) {
      hoveredKey = null;
      mount.classList.remove("is-hovering");
      return;
    }
    const hitKey = pickBodyAt(e.clientX, e.clientY);
    hoveredKey = hitKey && hitKey !== "Neptune" ? hitKey : null;
    mount.classList.toggle("is-hovering", !!hitKey);
  });

  // Колёсико: вверх (deltaY < 0) = приближение, вниз (deltaY > 0) = отдаление
  renderer.domElement.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      const clampedDelta = Math.max(-220, Math.min(220, e.deltaY));
      const k = Math.exp(0.0014 * clampedDelta);
      radiusT = Math.max(getCurrentMinDist(), Math.min(DIST_MAX, radiusT * k));
      updatePresetButtons(null);
    },
    { passive: false }
  );

  renderer.domElement.addEventListener("dblclick", () => {
    applyPreset("inner");
  });

  // Тач-управление (1 палец — орбита, 2 пальца — зум)
  let touchState = null;
  renderer.domElement.addEventListener(
    "touchstart",
    (e) => {
      if (e.touches.length === 1) {
        touchState = {
          mode: "orbit",
          x: e.touches[0].clientX,
          y: e.touches[0].clientY,
        };
      } else if (e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        touchState = { mode: "pinch", dist: Math.hypot(dx, dy) || 1 };
      }
    },
    { passive: true }
  );

  renderer.domElement.addEventListener(
    "touchmove",
    (e) => {
      if (!touchState) return;
      e.preventDefault();
      if (touchState.mode === "orbit" && e.touches.length === 1) {
        const dx = e.touches[0].clientX - touchState.x;
        const dy = e.touches[0].clientY - touchState.y;
        touchState.x = e.touches[0].clientX;
        touchState.y = e.touches[0].clientY;
        yawT -= dx * 0.008;
        pitchT = Math.max(
          -PITCH_LIMIT,
          Math.min(PITCH_LIMIT, pitchT + dy * 0.008)
        );
      } else if (touchState.mode === "pinch" && e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.hypot(dx, dy) || 1;
        const ratio = touchState.dist / dist;
        touchState.dist = dist;
        radiusT = Math.max(getCurrentMinDist(), Math.min(DIST_MAX, radiusT * ratio));
      }
    },
    { passive: false }
  );

  renderer.domElement.addEventListener("touchend", () => {
    touchState = null;
  });

  // -------------------------------------------------
  // 14. Скорость, пауза и синхронизация с чекбоксами
  // -------------------------------------------------
  let simT = 0;
  let playing3D = true;
  // Базовая скорость: 0.15 сут/сек при 1.0× (плавное, читаемое вращение планеты и лун)
  const TIME_SPEED_BASE = 0.15;
  let timeSpeedMul = 1.0;

  const NEPTUNE_ROT_PERIOD_DAYS = 16.11 / 24;
  const NEPTUNE_SPIN_PER_DAY = TAU / NEPTUNE_ROT_PERIOD_DAYS;

  const spinSlider = document.getElementById("spinSpeed");
  const spinValue = document.getElementById("spinValue");
  const play3DBtn = document.getElementById("nep3dPlay");

  function fmtSpin(val) {
    return val.toFixed(2) + "×";
  }

  if (spinSlider) {
    try {
      const saved = localStorage.getItem("nepTimeSpeed");
      if (saved !== null) {
        const parsed = parseFloat(saved);
        if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 10) {
          timeSpeedMul = parsed;
        }
      }
    } catch (_) {}
    spinSlider.value = String(timeSpeedMul);
    if (spinValue) spinValue.textContent = fmtSpin(timeSpeedMul);

    spinSlider.addEventListener("input", (e) => {
      timeSpeedMul = Math.max(0, parseFloat(e.target.value) || 0);
      if (spinValue) spinValue.textContent = fmtSpin(timeSpeedMul);
      try {
        localStorage.setItem("nepTimeSpeed", String(timeSpeedMul));
      } catch (_) {}
    });
  }

  const constellationsChk = document.getElementById("constellations");

  if (play3DBtn) {
    const syncPlay3D = () => {
      play3DBtn.classList.toggle("is-paused", !playing3D);
      play3DBtn.setAttribute("aria-pressed", playing3D ? "true" : "false");
    };
    play3DBtn.addEventListener("click", () => {
      playing3D = !playing3D;
      syncPlay3D();
    });
    syncPlay3D();
  }

  function syncVisualToggles() {
    starsGroup.visible = !starsChk || starsChk.checked;
    if (constellationLines) {
      constellationLines.visible = !!(constellationsChk && constellationsChk.checked);
    }
    ringsGroup.visible = !ringsChk || ringsChk.checked;
    const useFull = !!(labelModeChk && labelModeChk.checked);
    for (const n of moonNodes) {
      n.orbit.material.uniforms.uColor.value.setHex(getOrbitColorHex(n.data));
      const text = useFull ? n.data.name : n.data.short;
      const hi = n.key === focusKey || n.key === hoveredKey;
      refreshLabelSprite(n.label, text, hi);
    }
  }

  for (const el of [
    starsChk,
    constellationsChk,
    ringsChk,
    labelsChk,
    labelModeChk,
    orbitColorsChk,
  ]) {
    if (el) el.addEventListener("change", syncVisualToggles);
  }
  if (realScaleChk) {
    realScaleChk.addEventListener("change", () => {
      applyScaleMode(true);
      updateMoons(0);
      updateCamera(0.016);
    });
  }
  syncVisualToggles();

  // -------------------------------------------------
  // 15. Апдейт спутников, маркеров, подписей и камеры
  // -------------------------------------------------
  const tmpAnchor = new THREE.Vector3();
  const tmpDesiredOrigin = new THREE.Vector3();
  const tmpProjMoon = new THREE.Vector3();
  const tmpProjNep = new THREE.Vector3();
  const tmpCamOffset = new THREE.Vector3();
  const tmpUpOffset = new THREE.Vector3();

  function updateMoons(dtDays) {
    simT += dtDays;

    for (const n of moonNodes) {
      const m = n.data;
      const p = keplerPos3D(
        getActiveOrbitA(m),
        m.e || 0,
        m.P,
        simT,
        m.M0 || 0,
        m.i_deg || 0,
        m.Omega_deg || 0,
        m.omega_deg || 0
      );
      n.pos.copy(p);
      n.holder.position.copy(p);

      // Синхронизируем фазу «головы» кометного шлейфа орбиты с текущим положением спутника
      const period = Math.abs(m.P || 1);
      n.orbit.material.uniforms.uHeadPhase.value = (((simT / period) % 1) + 1) % 1;

      if (n.spinGroup) {
        if (n.vis.rotMode === "planetary") {
          // Тритон — классический планетный спутник: синхронное ретроградное вращение
          // строго вокруг собственной полярной оси (период 5.8769 сут)
          if (dtDays !== 0) {
            const omegaTriton = TAU / Math.abs(m.P || 5.8769);
            n.spinGroup.rotation.y -= dtDays * omegaTriton;
          }
        } else if (n.vis.rotMode === "tidal") {
          // Внутренние регулярные луны находятся в приливном захвате:
          // длинная ось X всегда направлена на Нептун + малая физическая либрация ±1.5°
          const toNeptuneYaw = Math.atan2(p.z, -p.x);
          const libration =
            0.026 * Math.sin(simT * (TAU / Math.abs(m.P || 1)) + (n.vis.seed || 0));
          n.spinGroup.rotation.y = toNeptuneYaw + libration;
        } else if (dtDays !== 0) {
          // Нереида (реальный период 11.594 ч = 0.4831 сут) и внешние нерегулярные луны:
          // точное собственное вращение 2π / |P_rot| вокруг наклонённой оси
          const rotP = n.vis.rotPeriodDays || 2.5;
          const dir = rotP < 0 ? -1 : 1;
          n.spinGroup.rotation.y += dtDays * (TAU / Math.abs(rotP)) * dir;
        }
      }
    }
  }

  function updateCamera(dtSec) {
    const damp = 1 - Math.exp(-9.5 * dtSec);
    const minDist = getCurrentMinDist();
    yaw += (yawT - yaw) * damp;
    pitch += (pitchT - pitch) * damp;
    // Логарифмическое сглаживание дистанции: одинаково плавно и на 0.003 Rᴺ, и при перелёте с 6400 Rᴺ
    const logR = Math.log(Math.max(minDist, radius));
    const logRT = Math.log(Math.max(minDist, radiusT));
    radius = Math.exp(logR + (logRT - logR) * damp);
    panOffset.lerp(panOffsetT, damp);

    // Floating Origin (Float64): сдвигаем всю систему в противоположную сторону,
    // чтобы точка взгляда всегда была ровно в (0, 0, 0) WebGL — 0 дрожания вершин на любых орбитах
    getBodySystemPos(focusKey, tmpAnchor);
    tmpDesiredOrigin.copy(tmpAnchor).add(panOffset);

    if (transitionProgress < 1) {
      transitionProgress = Math.min(1, transitionProgress + dtSec / 0.55);
      const ease = 1 - Math.pow(1 - transitionProgress, 3);
      currentOrigin.lerpVectors(transitionStartOrigin, tmpDesiredOrigin, ease);
    } else {
      currentOrigin.copy(tmpDesiredOrigin);
    }

    system.position.copy(currentOrigin).negate();
    system.updateMatrixWorld(true);
    for (const n of moonNodes) {
      n.holder.getWorldPosition(n.worldPos);
    }

    // Динамический camera.near для масштаба 1:1 (от 7-км S/2021 N 1 до всей системы 6800 Rᴺ)
    const desiredNear = Math.min(0.05, Math.max(0.000003, radius * 0.015));
    if (Math.abs(desiredNear - camera.near) / Math.max(0.000001, camera.near) > 0.05) {
      camera.near = desiredNear;
      camera.updateProjectionMatrix();
    }

    const cosP = Math.cos(pitch);
    tmpCamOffset.set(
      radius * cosP * Math.sin(yaw),
      radius * Math.sin(pitch),
      radius * cosP * Math.cos(yaw)
    );

    camera.position.copy(tmpCamOffset);
    camera.lookAt(0, 0, 0);
  }

  function updateMarkersAndLabels(dtSec = 0.016, overrideW = 0, overrideH = 0) {
    const showLabels = !labelsChk || labelsChk.checked;
    const useFull = !!(labelModeChk && labelModeChk.checked);
    const w = Math.max(1, overrideW || mount.clientWidth);
    const h = Math.max(1, overrideH || mount.clientHeight);
    const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov) * 0.5);
    const fadeDamp = 1 - Math.exp(-8.5 * Math.min(0.05, dtSec || 0.016));

    tmpProjNep.copy(system.position).project(camera);
    const nepScreenX = (tmpProjNep.x * 0.5 + 0.5) * w;
    const nepScreenY = (-tmpProjNep.y * 0.5 + 0.5) * h;
    const labelCandidates = [];

    for (const n of moonNodes) {
      const activeR = getActiveMoonRadius(n.vis);
      const distToCam = camera.position.distanceTo(n.worldPos);
      const isFocused = n.key === focusKey;
      const isHovered = n.key === hoveredKey;
      const isActive = isFocused || isHovered;

      // Проекционный радиус 3D-модели в пикселях экрана (с учётом масштаба 1:1)
      const projectedRadiusPx =
        (activeR / Math.max(0.000001, distToCam * tanHalfFov)) * (h * 0.5);

      // Когда модель маленькая (< 10px) — проявляем маркер-прицел в стиле NASA Eyes;
      // при приближении — маркер плавно исчезает, оставляя чистую 3D-модель
      const markerAlpha = THREE.MathUtils.clamp(
        1 - (projectedRadiusPx - 3.5) / 7,
        0,
        1
      );
      n.marker.visible = markerAlpha > 0.02;
      if (n.marker.visible) {
        const markerSize = isActive ? 0.032 : 0.022;
        n.marker.scale.set(markerSize, markerSize, 1);
        n.marker.material.opacity = isActive
          ? Math.max(0.65, markerAlpha)
          : markerAlpha * 0.92;
      }

      // Удобный размер невидимой hit-сферы единичного радиуса на любом удалении
      const hitWorldRadius = Math.max(activeR * 1.45, distToCam * 0.02);
      n.hitMesh.scale.setScalar(hitWorldRadius);

      // Кометная орбита NASA Eyes: при выборе и приближении к спутнику плавно исчезает,
      // чтобы ничего не мешало наблюдать само тело; при отдалении — плавно проявляется снова
      let targetOrbitFade;
      if (isFocused && radiusT <= activeR * 22) {
        targetOrbitFade = 0.0;
      } else {
        targetOrbitFade = THREE.MathUtils.clamp(
          1 - (projectedRadiusPx - 5.5) / 13.5,
          0,
          1
        );
      }
      n.orbitFade += (targetOrbitFade - n.orbitFade) * fadeDamp;
      const orbitUniforms = n.orbit.material.uniforms;
      const baseOpacity = n.data.class === "triton" ? 0.94 : 0.86;
      const finalOrbitOpacity = (isHovered ? 1.0 : baseOpacity) * n.orbitFade;
      orbitUniforms.uOpacity.value = finalOrbitOpacity;
      orbitUniforms.uHighlight.value = isHovered ? 1.0 : 0.0;
      n.orbit.visible = finalOrbitOpacity > 0.004;

      // Подписи: собираем кандидатов для экранного разведения (чтобы таблички внутренних лун не налезали друг на друга)
      if (!showLabels) {
        n.label.visible = false;
        continue;
      }

      tmpProjMoon.copy(n.worldPos).project(camera);
      const inFront = tmpProjMoon.z >= -1 && tmpProjMoon.z <= 1;
      const mx = (tmpProjMoon.x * 0.5 + 0.5) * w;
      const my = (-tmpProjMoon.y * 0.5 + 0.5) * h;
      const screenDistFromNep = Math.hypot(mx - nepScreenX, my - nepScreenY);

      const shouldShow =
        inFront && (isActive || screenDistFromNep > 28 || isFocused);

      if (!shouldShow) {
        n.label.visible = false;
        continue;
      }

      const text = useFull ? n.data.name : n.data.short;
      refreshLabelSprite(n.label, text, isActive);
      const labelH = isActive ? 0.031 : 0.025;
      const aspect = n.label.userData.aspect || 2;
      const pxH = labelH * h * 1.15;
      const pxW = pxH * aspect;
      const prio = isFocused ? 300 : isHovered ? 200 : n.key === "Tr" ? 120 : n.data.a;

      labelCandidates.push({
        n,
        activeR,
        distToCam,
        isActive,
        mx,
        my,
        pxW,
        pxH,
        labelH,
        aspect,
        prio,
      });
    }

    if (labelCandidates.length) {
      labelCandidates.sort((a, b) => b.prio - a.prio);
      const placed = [];
      const padPx = 4;

      for (const c of labelCandidates) {
        let slot = 0;
        let placedOk = false;
        // Пробуем исходную позицию (0), затем лёгкий сдвиг выше (+1, +2) или ниже (-1)
        const slots = c.isActive ? [0] : [0, 1, -1, 2];
        for (const s of slots) {
          const cy = c.my - c.pxH * 0.9 - s * (c.pxH + 5);
          const bx0 = c.mx - c.pxW * 0.5 - padPx;
          const bx1 = c.mx + c.pxW * 0.5 + padPx;
          const by0 = cy - c.pxH * 0.5 - padPx;
          const by1 = cy + c.pxH * 0.5 + padPx;

          let hit = false;
          if (!c.isActive) {
            for (const p of placed) {
              if (!(bx1 < p.x0 || bx0 > p.x1 || by1 < p.y0 || by0 > p.y1)) {
                hit = true;
                break;
              }
            }
          }
          if (!hit) {
            slot = s;
            placed.push({ x0: bx0, x1: bx1, y0: by0, y1: by1 });
            placedOk = true;
            break;
          }
        }

        if (!placedOk && !c.isActive) {
          c.n.label.visible = false;
          continue;
        }

        c.n.label.visible = true;
        const upFactor = 0.018 + slot * 0.028;
        tmpUpOffset
          .set(0, 1, 0)
          .applyQuaternion(camera.quaternion)
          .multiplyScalar(c.activeR * 1.32 + c.distToCam * upFactor);
        c.n.label.position.copy(c.n.worldPos).add(tmpUpOffset);
        equatorialGroup.worldToLocal(c.n.label.position);
        c.n.label.scale.set(c.labelH * c.aspect, c.labelH, 1);
      }
    }
  }

  // -------------------------------------------------
  // 16. ResizeObserver + экспорт скриншота 3D
  // -------------------------------------------------
  function handleResize() {
    const w = mount.clientWidth;
    const h = mount.clientHeight;
    if (w < 2 || h < 2) return;
    renderer.setSize(w, h);
    starShaderUniforms.uPixelRatio.value = renderer.getPixelRatio();
    orbitResolutionUniform.value.set(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  window.addEventListener("resize", handleResize);
  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(handleResize).observe(mount);
  }

  // Актуальное состояние 3D-сцены для телеметрии на экспортном постере PNG
  window.neptune3DGetState = function () {
    const constellationsOn = !!(constellationsChk && constellationsChk.checked);
    const starsOn = !starsChk || starsChk.checked;
    if (focusKey === "Neptune") {
      return {
        focusKey: "Neptune",
        focusName: "Нептун",
        subtitle: "Ледяной гигант",
        metricA: "24 622 км",
        metricB: "ось 28.32° · 16.11 ч",
        realScale: useRealScale,
        moonCount: MOONS.length,
        constellationsOn,
        starsOn,
        distanceRN: radius,
      };
    }
    const node = moonByKey.get(focusKey);
    if (!node) {
      return {
        focusKey,
        focusName: focusKey,
        subtitle: "",
        metricA: "—",
        metricB: "—",
        realScale: useRealScale,
        moonCount: MOONS.length,
        constellationsOn,
        starsOn,
        distanceRN: radius,
      };
    }
    const m = node.data;
    const aStr = m.a >= 100 ? m.a.toFixed(0) : m.a.toFixed(2);
    const pStr = Math.abs(m.P) >= 10 ? Math.abs(m.P).toFixed(1) : Math.abs(m.P).toFixed(3);
    const rKmStr = formatKm(node.vis.realRadiusKm);
    return {
      focusKey: m.key,
      focusName: m.name,
      subtitle: m.P < 0 ? "ретроградная орбита" : "прямая орбита",
      metricA: `${aStr} Rᴺ · R = ${rKmStr} км`,
      metricB: `P = ${pStr} сут · i = ${(m.i_deg || 0).toFixed(1)}°`,
      realScale: useRealScale,
      moonCount: MOONS.length,
      constellationsOn,
      starsOn,
      distanceRN: radius,
    };
  };

  // Высококачественный 2× Retina экспорт кадра 3D-сцены (работает даже если 3D-вкладка скрыта, без скачка вёрстки)
  window.neptune3DCapture = function (opts = {}) {
    const exportDpr = Math.max(1, Math.min(2.5, opts.dpr || 2));
    const liveW = mount.clientWidth;
    const liveH = mount.clientHeight;
    const prevDpr = renderer.getPixelRatio();
    const prevSize = new THREE.Vector2();
    renderer.getSize(prevSize);

    let targetW = opts.width || 0;
    let targetH = opts.height || 0;
    if (!targetW || !targetH) {
      if (liveW >= 120 && liveH >= 120) {
        const aspect = liveW / liveH;
        targetW = Math.max(1120, Math.round(liveW));
        targetH = Math.round(targetW / aspect);
      } else {
        targetW = 1200;
        targetH = 760;
      }
    }

    const prevAspect = camera.aspect;
    const prevStarDpr = starShaderUniforms.uPixelRatio.value;
    const prevOrbitResX = orbitResolutionUniform.value.x;
    const prevOrbitResY = orbitResolutionUniform.value.y;

    // Рендерим в буфер повышенного разрешения (updateStyle=false — DOM-размеры не дёргаются)
    renderer.setPixelRatio(exportDpr);
    renderer.setSize(targetW, targetH, false);
    starShaderUniforms.uPixelRatio.value = exportDpr;
    orbitResolutionUniform.value.set(targetW, targetH);
    camera.aspect = targetW / targetH;
    camera.updateProjectionMatrix();
    updateMarkersAndLabels(0, targetW, targetH);
    renderer.render(scene, camera);

    const physW = renderer.domElement.width;
    const physH = renderer.domElement.height;
    const temp = document.createElement("canvas");
    temp.width = Math.max(1, physW);
    temp.height = Math.max(1, physH);
    const tctx = temp.getContext("2d");
    tctx.imageSmoothingEnabled = true;
    tctx.imageSmoothingQuality = "high";
    tctx.drawImage(renderer.domElement, 0, 0, physW, physH);

    // Мгновенно восстанавливаем живые параметры рендерера
    renderer.setPixelRatio(prevDpr);
    if (prevSize.x >= 2 && prevSize.y >= 2) {
      renderer.setSize(prevSize.x, prevSize.y, false);
    }
    starShaderUniforms.uPixelRatio.value = prevStarDpr;
    orbitResolutionUniform.value.set(prevOrbitResX, prevOrbitResY);
    camera.aspect = prevAspect;
    camera.updateProjectionMatrix();
    updateMarkersAndLabels(0);
    renderer.render(scene, camera);

    return {
      w: targetW,
      h: targetH,
      dpr: exportDpr,
      img: temp,
    };
  };

  // -------------------------------------------------
  // 17. Главный цикл анимации
  // -------------------------------------------------
  let lastT = performance.now();
  updateMoons(0);
  updateCamera(0.016);
  skyDomeGroup.position.copy(camera.position);

  // Защита от потери WebGL-контекста и аккуратное освобождение GPU-ресурсов при перезагрузке
  let contextLost = false;
  let rafId = 0;
  renderer.domElement.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    contextLost = true;
    console.warn("[nep3d] WebGL-контекст временно потерян — ожидание восстановления.");
  });
  renderer.domElement.addEventListener("webglcontextrestored", () => {
    contextLost = false;
    handleResize();
    console.log("[nep3d] WebGL-контекст восстановлен.");
  });
  window.addEventListener("pagehide", () => {
    if (rafId) cancelAnimationFrame(rafId);
    try {
      renderer.dispose();
    } catch (_) {}
  });

  function animate() {
    rafId = requestAnimationFrame(animate);
    if (contextLost) return;
    const now = performance.now();
    const dtSec = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;

    starShaderUniforms.uTime.value = now * 0.001;

    const dtDays = playing3D ? dtSec * TIME_SPEED_BASE * timeSpeedMul : 0;

    updateMoons(dtDays);
    neptuneSpinGroup.rotation.y += NEPTUNE_SPIN_PER_DAY * dtDays;

    updateCamera(dtSec);
    skyDomeGroup.position.copy(camera.position);
    updateMarkersAndLabels(dtSec);

    renderer.render(scene, camera);
  }
  animate();

  console.log("[nep3d] 3D-сцена Нептуна запущена (оптимизированные модели и сферическая камера).");
})();
