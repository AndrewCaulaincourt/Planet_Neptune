// ======================================================================
// Нептун и спутники — визуализация (максимальное матиматическое
// приближение к реальности, вид сверху)
// Единицы расстояния: радиусы Нептуна (Rᴺ)
// Единицы времени: сутки (взял земные сутки для удобства расчётов)
// ======================================================================

const TAU = Math.PI * 2;
const DAY = 1;

// Кеплерова математика
function solveKepler(M, e) {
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

function posCircular(a, P, t, phase = 0) {
  const th = (TAU / P) * t + phase;
  return { x: a * Math.cos(th), y: a * Math.sin(th) };
}

function posKepler(a, e, P, t, M0 = 0) {
  const n = TAU / P;
  const M = n * t + M0;
  const E = solveKepler(M, e);
  return {
    x: a * (Math.cos(E) - e),
    y: a * Math.sqrt(1 - e * e) * Math.sin(E),
  };
}

// Данные луны Нептуна
const RN = 24622; // км

const MOONS = [
  {
    key: "Na",
    name: "Наяда",
    a_km: 48227,
    P: 0.294,
    e: 0.004,
    color: "#d7e6ff",
    r: 2.0,
  },
  {
    key: "Th",
    name: "Таласса",
    a_km: 50074,
    P: 0.311,
    e: 0.0002,
    color: "#d7e6ff",
    r: 2.0,
  },
  {
    key: "De",
    name: "Деспина",
    a_km: 52526,
    P: 0.335,
    e: 0.0002,
    color: "#d7e6ff",
    r: 2.0,
  },
  {
    key: "Ga",
    name: "Галатея",
    a_km: 61953,
    P: 0.43,
    e: 0.0002,
    color: "#cfe0ff",
    r: 2.2,
  },
  {
    key: "La",
    name: "Ларисса",
    a_km: 73548,
    P: 0.555,
    e: 0.001,
    color: "#cfe0ff",
    r: 2.2,
  },
  {
    key: "Hi",
    name: "Гиппокамп",
    a_km: 105283,
    P: 0.95,
    e: 0.0005,
    color: "#cfe8ff",
    r: 2.1,
  },
  {
    key: "Pr",
    name: "Протей",
    a_km: 117647,
    P: 1.1223,
    e: 0.0005,
    color: "#bfd6ff",
    r: 2.6,
  },
  {
    key: "Tr",
    name: "Тритон",
    a_km: 354759,
    P: -5.8769,
    e: 0.00002,
    color: "#b3d9ff",
    r: 3.4,
  }, // ретроградный
  {
    key: "Nei",
    name: "Нереида",
    a_km: 5513400,
    P: 360.13,
    e: 0.75,
    color: "#e8f0ff",
    r: 2.8,
  },
  {
    key: "Ha",
    name: "Халимеда",
    a_km: 16590500,
    P: -1879,
    e: 0.521,
    color: "#c7d9ff",
    r: 2.2,
  },
  {
    key: "Sao",
    name: "Сао",
    a_km: 22239900,
    P: 2919,
    e: 0.296,
    color: "#dae5ff",
    r: 2.0,
  },
  {
    key: "N5",
    name: "S/2002 N 5",
    a_km: 23414700,
    P: 3151,
    e: 0.433,
    color: "#dce6ff",
    r: 1.9,
  },
  {
    key: "Lao",
    name: "Лаомедея",
    a_km: 23499900,
    P: 3168,
    e: 0.419,
    color: "#d9e7ff",
    r: 2.0,
  },
  {
    key: "Psa",
    name: "Псамафа",
    a_km: 47646600,
    P: -9149,
    e: 0.413,
    color: "#cfe0ff",
    r: 2.0,
  },
  {
    key: "Nes",
    name: "Несо",
    a_km: 49897800,
    P: -9805,
    e: 0.455,
    color: "#cbdfff",
    r: 2.0,
  },
  {
    key: "N1",
    name: "S/2021 N 1",
    a_km: 50700200,
    P: -10043,
    e: 0.503,
    color: "#c6daff",
    r: 1.8,
  },
].map((m) => {
  const mapShort = {
    Наяда: "Най",
    Таласса: "Тал",
    Деспина: "Дес",
    Галатея: "Гал",
    Ларисса: "Лар",
    Гиппокамп: "Гип",
    Протей: "Про",
    Тритон: "Три",
    Нереида: "Нер",
    Халимеда: "Хал",
    Сао: "Сао",
    "S/2002 N 5": "02N5",
    Лаомедея: "Лао",
    Псамафа: "Псам",
    Несо: "Нес",
    "S/2021 N 1": "21N1",
  };

  const REGULAR = new Set(["Na", "Th", "De", "Ga", "La", "Hi", "Pr"]);
  let cls = REGULAR.has(m.key) ? "regular" : "irregular";
  if (m.key === "Tr") cls = "triton";
  const motion = m.P >= 0 ? "prograde" : "retrograde";
  return {
    ...m,
    a: m.a_km / RN,
    short: mapShort[m.name] || m.name,
    full: m.name,
    class: cls,
    motion,
  };
});

const MOON_BY_KEY = Object.fromEntries(MOONS.map((m) => [m.key, m]));
const NEPTUNE = { color: "#7aa0ff", r: 4 };

// ГЛОБАЛЬНЫЕ АТРИБУТЫ (не трогать ни в коем случае!!!)
window.MOONS = MOONS;
window.MOON_BY_KEY = MOON_BY_KEY;
window.NEPTUNE = NEPTUNE;

// Canvas
const hc = document.getElementById("heliocentric");
const gc = document.getElementById("geocentric");
function ensureCanvasScaled(canvas) {
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  const needW = Math.max(1, Math.round(rect.width * dpr));
  const needH = Math.max(1, Math.round(rect.height * dpr));
  if (canvas.width !== needW || canvas.height !== needH) {
    canvas.width = needW;
    canvas.height = needH;
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w: rect.width, h: rect.height };
}

function scaleFor(cnv, maxR) {
  const margin = 30;
  return (Math.min(cnv.clientWidth, cnv.clientHeight) / 2 - margin) / maxR;
}

window.addEventListener("resize", () => {
  ensureCanvasScaled(hc);
  ensureCanvasScaled(gc);
});

// Кольца Нептуна + ховер
// Радиусы колец в радиусах Нептуна (RN)
const NEPTUNE_RINGS = [
  { name: "Galle", inner: 1.66, outer: 1.74 },
  { name: "Le Verrier", inner: 2.14, outer: 2.18 },
  { name: "Lassell", inner: 2.18, outer: 2.33 },
  { name: "Arago", inner: 2.31, outer: 2.35 },
  { name: "Adams", inner: 2.54, outer: 2.58 },
];

// Ховер-инфо (должно быть объявлено ДО использования)
let hoveredRing = null;
let hoverPos = { x: 0, y: 0 };

// Зум для heliocentric-сцены (ультра-зум до Нептуна)
let helioZoom = 1;
let helioZoomTarget = 1;
const HELIO_ZOOM_MIN = 1;
const HELIO_ZOOM_MAX = 1000;

hc.addEventListener("wheel", (e) => {
  e.preventDefault();
  const k = Math.exp(-0.0016 * e.deltaY);
  helioZoomTarget = Math.max(
    HELIO_ZOOM_MIN,
    Math.min(HELIO_ZOOM_MAX, helioZoomTarget * k)
  );
});

hc.addEventListener("dblclick", () => {
  helioZoomTarget = 1;
});

// Наведение мыши: определяем, над каким кольцом курсор (всегда в координатах CSS px)
hc.addEventListener("mousemove", (e) => {
  const rect = hc.getBoundingClientRect();
  const localX = e.clientX - rect.left;
  const localY = e.clientY - rect.top;
  const x = localX - rect.width / 2;
  const y = localY - rect.height / 2;
  const dist = Math.hypot(x, y);
  hoveredRing = null;

  // базовый масштаб как в drawHelio
  let maxR = 0;
  for (const m of MOONS) {
    const ap = m.a * (1 + (m.e || 0));
    if (ap > maxR) maxR = ap;
  }
  const baseAU = (Math.min(rect.width, rect.height) / 2 - 30) / (maxR * 1.02);
  const AU = baseAU * helioZoom;

  if (!(ringsChk && ringsChk.checked)) return;

  for (const ring of NEPTUNE_RINGS) {
    const innerPx = ring.inner * AU;
    const outerPx = ring.outer * AU;
    if (dist >= innerPx && dist <= outerPx) {
      hoveredRing = ring;
      hoverPos = { x: localX, y: localY };
      break;
    }
  }
});

hc.addEventListener("mouseleave", () => {
  hoveredRing = null;
});

// GUI
let running = false;

let simTimeHelio = 0; // верхняя/первая сцена
let simTimeGeo = 0; // по середине/ вторая сцена
let prevSimTimeGeo = simTimeGeo;

let dt = 1.0;

let speedHelio = 1.0;
let speedGeo = 1.0;

// DOM
const modelSel = document.getElementById("model");
const speedHelioInput = document.getElementById("speedHelio");
const speedHeliov = document.getElementById("speedHeliov");
const speedGeoInput = document.getElementById("speedGeo");
const speedGeov = document.getElementById("speedGeov");

const MIN_SPEED = 1e-6;
const MAX_SPEED = 10;
function sliderToSpeed(v) {
  const t = Math.max(0, Math.min(1, v / 100));
  return MIN_SPEED * Math.pow(MAX_SPEED / MIN_SPEED, t);
}

function fmtSpeed(x) {
  if (x >= 0.1) return x.toFixed(1) + "×";
  if (x >= 0.01) return x.toFixed(2) + "×";
  const e = Math.floor(Math.log10(x));
  const m = x / Math.pow(10, e);
  return m.toFixed(1) + "e" + e + "×";
}

if (speedHelioInput) {
  const upd = () => {
    speedHelio = sliderToSpeed(+speedHelioInput.value || 0);
    if (speedHeliov) speedHeliov.textContent = fmtSpeed(speedHelio);
  };
  speedHelioInput.addEventListener("input", upd);
  upd();
}

if (speedGeoInput) {
  const upd = () => {
    speedGeo = sliderToSpeed(+speedGeoInput.value || 0);
    if (speedGeov) speedGeov.textContent = fmtSpeed(speedGeo);
  };
  speedGeoInput.addEventListener("input", upd);
  upd();
}

const dtInput = document.getElementById("dt");
const dtv = document.getElementById("dtv");
const traceChk = document.getElementById("trace");
const resetBtn = document.getElementById("reset");
const toggleBtn = document.getElementById("toggle");

const starsChk = document.getElementById("stars");
const ringsChk = document.getElementById("rings");
const labelsChk = document.getElementById("labels");
const labelModeChk = document.getElementById("labelMode");

const orbitColorsChk = document.getElementById("orbitColors");
const legendChk = document.getElementById("legend");

function syncToggleBtn() {
  if (!toggleBtn) return;
  toggleBtn.classList.toggle("is-running", running);
  toggleBtn.setAttribute("aria-pressed", running ? "true" : "false");
  const lbl = toggleBtn.querySelector(".btn-label");
  if (lbl) lbl.textContent = running ? "Пауза 2D" : "Пуск 2D";
  else toggleBtn.textContent = running ? "Пауза 2D" : "Пуск 2D";
}

// Пуск/Пауза, Δt, Очистить след — обработчики
if (toggleBtn) {
  toggleBtn.addEventListener("click", () => {
    running = !running;
    syncToggleBtn();
  });
  syncToggleBtn();
}

if (dtInput) {
  const updDt = () => {
    dt = +dtInput.value || 1.0;
    if (dtv) dtv.textContent = dt.toFixed(1);
  };
  dtInput.addEventListener("input", updDt);
  updDt();
}

if (resetBtn) {
  resetBtn.addEventListener("click", () => {
    trail.length = 0;
  });
}

// селекты A/B и телеметрия
const obsSel = document.getElementById("obs");
const objSel = document.getElementById("obj");
const rhoEl = document.getElementById("rho");
const lambdaEl = document.getElementById("lambda");
const motionEl = document.getElementById("motion");

if (obsSel && objSel) {
  const makeOpt = (m) => {
    const o = document.createElement("option");
    o.value = m.key;
    o.textContent = m.name;
    return o;
  };
  MOONS.forEach((m) => {
    obsSel.appendChild(makeOpt(m));
    objSel.appendChild(makeOpt(m));
  });
  obsSel.value = "Pr";
  objSel.value = "Tr";
  const onPairChange = () => {
    trail.length = 0;
    clearPath();
  };
  obsSel.addEventListener("change", onPairChange);
  objSel.addEventListener("change", onPairChange);
}

// шаги времени
const stepBackBtn = document.getElementById("stepBack");
const stepFwdBtn = document.getElementById("stepFwd");
function stepTimeBy(delta) {
  running = false;
  syncToggleBtn();
  const useKepler = modelSel && modelSel.value === "kepler";
  const t0 = simTimeGeo;
  const t1 = simTimeGeo + delta;
  simTimeHelio += delta;
  simTimeGeo = t1;
  if (traceChk && traceChk.checked) {
    pushGeoTraceSegment(t0, t1, useKepler);
  }
  prevSimTimeGeo = t1;
}

if (stepBackBtn)
  stepBackBtn.addEventListener("click", () => {
    const step = +dtInput?.value || dt || 1;
    stepTimeBy(-step);
  });

if (stepFwdBtn)
  stepFwdBtn.addEventListener("click", () => {
    const step = +dtInput?.value || dt || 1;
    stepTimeBy(step);
  });

// Раздвижка отключена
function warpR(r) {
  return r;
}

function warpPoint(p) {
  return p;
}

// След/Путь за N суток
const trail = [];
const maxTrail = 40000;

let pathEnabled = false,
  pathDaysVal = 0;
let pathHelio = [],
  pathGeo = [];

const pathDaysInput = document.getElementById("pathDays");
const drawPathBtn = document.getElementById("drawPath");
const clearPathBtn = document.getElementById("clearPath");

function readPathDays() {
  let v = Math.floor(+(pathDaysInput?.value || 0));
  if (!Number.isFinite(v) || v < 0) v = 0;
  if (v > 50000) v = 50000;
  pathDaysVal = v;
  return v;
}

if (pathDaysInput)
  pathDaysInput.addEventListener("input", () => {
    readPathDays();
  });
if (drawPathBtn)
  drawPathBtn.addEventListener("click", () => buildPathFromNow());
if (clearPathBtn) clearPathBtn.addEventListener("click", () => clearPath());

function clearPath() {
  pathEnabled = false;
  pathHelio.length = 0;
  pathGeo.length = 0;
}

function moonPos(m, t, useKepler) {
  const m0 = m.M0 || 0;
  if (!useKepler) return posCircular(m.a, m.P, t, m0);
  return posKepler(m.a, m.e || 0, m.P, t, m0);
}

function buildPathFromNow() {
  const days = readPathDays();
  if (days <= 0) {
    clearPath();
    return;
  }

  // объект B (относительная сцена)
  const moonKey = objSel.value;
  // наблюдатель A
  const obsKey = obsSel.value;

  const moonB = MOON_BY_KEY[moonKey];
  const moonA = MOON_BY_KEY[obsKey];
  if (!moonA || !moonB) return;

  const t0Geo = simTimeGeo;
  const t1Geo = simTimeGeo + days;
  const t0Helio = simTimeHelio;
  const t1Helio = simTimeHelio + days;

  const maxPts = Math.min(2400, Math.max(400, Math.round(days * 12)));

  pathGeo.length = 0;
  pathHelio.length = 0;

  const useKepler = modelSel && modelSel.value === "kepler";

  for (let i = 0; i <= maxPts; i++) {
    const alpha = i / maxPts;
    const ttGeo = t0Geo + (t1Geo - t0Geo) * alpha;
    const ttHelio = t0Helio + (t1Helio - t0Helio) * alpha;

    const pA = moonPos(moonA, ttGeo, useKepler);
    const pBGeo = moonPos(moonB, ttGeo, useKepler);
    const pBHelio = moonPos(moonB, ttHelio, useKepler);

    pathGeo.push({
      x: pBGeo.x - pA.x,
      y: pBGeo.y - pA.y,
    });

    pathHelio.push({
      x: pBHelio.x,
      y: pBHelio.y,
    });
  }

  pathEnabled = true;
}

function pushGeoTraceSegment(t0, t1, useKepler) {
  const A = MOON_BY_KEY[obsSel?.value || "Pr"];
  const B = MOON_BY_KEY[objSel?.value || "Tr"];
  if (!A || !B) return;

  const dtSeg = Math.abs(t1 - t0);

  let steps = Math.ceil(dtSeg / 0.05);
  if (steps < 1) steps = 1;
  if (steps > 200) steps = 200;

  for (let i = 0; i <= steps; i++) {
    const tt = t0 + ((t1 - t0) * i) / steps;

    const pA = moonPos(A, tt, useKepler);
    const pB = moonPos(B, tt, useKepler);

    trail.push({
      x: pB.x - pA.x,
      y: pB.y - pA.y,
    });
  }

  if (trail.length > maxTrail) {
    trail.splice(0, trail.length - maxTrail);
  }
}

// Звёздное поле (исключительно визуальная составляющая)
const STAR_COUNT = 300;
let stars = null;
function ensureStars(w, h) {
  if (!stars || stars.w !== w || stars.h !== h) {
    stars = {
      w,
      h,
      pts: Array.from({ length: STAR_COUNT }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        a: 0.2 + Math.random() * 0.8,
      })),
    };
  }
}

// Подписи
function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function drawTag(ctx, text, x, y, accentColor = null) {
  ctx.save();
  ctx.font = '500 11.5px "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  const padX = 7;
  const m = ctx.measureText(text);
  const w = Math.ceil(m.width) + padX * 2;
  const h = 18;
  ctx.globalAlpha = 0.94;
  ctx.fillStyle = "rgba(15, 17, 22, 0.90)";
  ctx.strokeStyle = accentColor || "rgba(255, 255, 255, 0.18)";
  ctx.lineWidth = 1;
  roundRect(ctx, x, y - h / 2, w, h, 6);
  ctx.fill();
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#f2f4f8";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x + padX, y + 0.5);
  ctx.restore();
}

function rectsOverlap(a, b) {
  return !(
    a.x + a.w < b.x ||
    b.x + b.w < a.x ||
    a.y + a.h < b.y ||
    b.y + b.h < a.y
  );
}

// Палитра/цвета (матовая студийная палитра)
const ORBIT_COLORS = {
  regular: "#5e94ff",
  triton: "#e46e5b",
  irregular: "#8d96ad",
};

const GLOW_COLORS = { prograde: "#7fa8e8", retrograde: "#e48c6a" };
function orbitStrokeFor(m) {
  if (!(orbitColorsChk && orbitColorsChk.checked)) return "#3c4150";
  return ORBIT_COLORS[m.class] || "#3c4150";
}

function glowFor(m) {
  if (!(orbitColorsChk && orbitColorsChk.checked)) return m.color || "#d8dce6";
  return GLOW_COLORS[m.motion] || m.color || "#d8dce6";
}

function drawLegend(ctx, canvasW, canvasH) {
  const legendEl = document.getElementById("legend");
  if (!legendEl || !legendEl.checked) return;
  if (canvasW < 420 || canvasH < 400) return;

  const items = [
    { color: ORBIT_COLORS.regular, label: "Регулярные (прямые)" },
    { color: ORBIT_COLORS.triton, label: "Тритон (ретроградный)" },
    { color: ORBIT_COLORS.irregular, label: "Нерегулярные" },
  ];

  ctx.save();
  ctx.font = "12px Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto";
  ctx.textBaseline = "middle";

  // Вычисляем ширину текста
  let textMaxW = 0;
  for (const it of items) {
    const w = ctx.measureText(it.label).width;
    if (w > textMaxW) textMaxW = w;
  }

  // Размеры плашки
  const rowH = 21;
  const boxW = textMaxW + 40 + 16;
  const boxH = items.length * rowH + 12;

  const PAD_RIGHT = 14;
  const PAD_BOTTOM = 14;
  const x = Math.max(12, canvasW - boxW - PAD_RIGHT);
  const y = Math.max(12, canvasH - boxH - PAD_BOTTOM);

  // Матовый обсидиановый фон с hairline-рамкой
  ctx.fillStyle = "rgba(17,18,22,0.88)";
  ctx.strokeStyle = "rgba(255,255,255,0.11)";
  ctx.lineWidth = 1;
  const r = 10;

  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + boxW, y, x + boxW, y + boxH, r);
  ctx.arcTo(x + boxW, y + boxH, x, y + boxH, r);
  ctx.arcTo(x, y + boxH, x, y, r);
  ctx.arcTo(x, y, x + boxW, y, r);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Элементы внутри
  const startX = x + 13;
  let oy = y + 6 + rowH / 2;

  for (const it of items) {
    ctx.fillStyle = it.color;
    ctx.fillRect(startX, oy - 1.5, 16, 3);

    ctx.fillStyle = "#e6e8ee";
    ctx.fillText(it.label, startX + 24, oy);

    oy += rowH;
  }

  ctx.restore();
}

// Рисование — нептуноцентрическая 2D сцена
function drawHelio(t, exportTarget = null) {
  let hctx, w, h;
  if (exportTarget) {
    hctx = exportTarget.ctx;
    w = exportTarget.w;
    h = exportTarget.h;
  } else {
    const rect = hc.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return;
    ({ ctx: hctx, w, h } = ensureCanvasScaled(hc));
  }
  ensureStars(w, h);

  // фон
  hctx.clearRect(0, 0, w, h);
  hctx.fillStyle = "#08090c";
  hctx.fillRect(0, 0, w, h);

  // звёзды
  if (starsChk && starsChk.checked) {
    for (const s of stars.pts) {
      hctx.globalAlpha = s.a * (0.7 + 0.3 * Math.sin(t * 0.02 + s.x * 0.01));
      hctx.fillStyle = "#e6eaf2";
      hctx.fillRect(s.x, s.y, 1, 1);
    }
    hctx.globalAlpha = 1;
  }

  const cx = w / 2,
    cy = h / 2;
  const useKepler = modelSel && modelSel.value === "kepler";
  const steps = 360;

  // масштаб AU (базовый по макс. радиусу) + плавный зум
  let maxR = 0;
  for (const m of MOONS) {
    const ap = m.a * (1 + (m.e || 0));
    if (ap > maxR) maxR = ap;
  }
  const baseAU = (Math.min(w, h) / 2 - 30) / (maxR * 1.02);
  helioZoom += (helioZoomTarget - helioZoom) * 0.1;
  const AU = baseAU * helioZoom;

  // Нептун
  hctx.save();
  hctx.translate(cx, cy);
  hctx.fillStyle = NEPTUNE.color;
  hctx.shadowColor = "#7aa0ff66";
  hctx.shadowBlur = 18;
  hctx.beginPath();
  hctx.arc(0, 0, Math.max(NEPTUNE.r, AU), 0, TAU);
  hctx.fill();
  hctx.shadowBlur = 0;

  // Кольца (масштабируются с AU и зумом)
  if (ringsChk && ringsChk.checked) {
    hctx.save();
    hctx.globalAlpha = 0.38;
    hctx.strokeStyle = "rgba(170,190,255,0.45)";
    for (const ring of NEPTUNE_RINGS) {
      const mid = (ring.inner + ring.outer) * 0.5 * AU;
      const thickness = Math.max(1, (ring.outer - ring.inner) * AU);
      hctx.lineWidth = thickness;
      hctx.beginPath();
      hctx.arc(0, 0, mid, 0, TAU);
      hctx.stroke();
    }

    hctx.restore();
  }

  const labels = [];

  // Орбиты + луны
  for (const m of MOONS) {
    // орбита
    hctx.globalAlpha = 0.3;
    hctx.strokeStyle = orbitStrokeFor(m);
    hctx.lineWidth = 1.2;
    hctx.beginPath();
    if (useKepler && (m.e || 0) > 0) {
      for (let i = 0; i <= steps; i++) {
        const E = (i / steps) * TAU;
        const base = {
          x: m.a * (Math.cos(E) - (m.e || 0)),
          y: m.a * Math.sqrt(1 - (m.e || 0) ** 2) * Math.sin(E),
        };
        const wp = warpPoint(base);
        const x = wp.x * AU,
          y = wp.y * AU;
        if (i === 0) hctx.moveTo(x, y);
        else hctx.lineTo(x, y);
      }
    } else {
      for (let i = 0; i <= steps; i++) {
        const th = (i / steps) * TAU;
        const base = { x: m.a * Math.cos(th), y: m.a * Math.sin(th) };
        const wp = warpPoint(base);
        const x = wp.x * AU,
          y = wp.y * AU;
        if (i === 0) hctx.moveTo(x, y);
        else hctx.lineTo(x, y);
      }
    }

    hctx.closePath();
    hctx.stroke();
    hctx.globalAlpha = 1;

    // позиция луны
    const pRaw = moonPos(m, t, useKepler);
    const p = warpPoint(pRaw);
    const sx = p.x * AU,
      sy = p.y * AU;

    // свечение
    const glow = glowFor(m);
    hctx.save();
    hctx.shadowColor = glow + "88";
    hctx.shadowBlur = 12;
    hctx.fillStyle = glow;
    hctx.beginPath();
    hctx.arc(sx, sy, m.r, 0, TAU);
    hctx.fill();
    hctx.restore();

    // ядро + обводка
    hctx.fillStyle = "#ffffff";
    hctx.beginPath();
    hctx.arc(sx, sy, Math.max(1, m.r * 0.55), 0, TAU);
    hctx.fill();
    hctx.strokeStyle = "rgba(230,240,255,0.8)";
    hctx.lineWidth = 0.8;
    hctx.beginPath();
    hctx.arc(sx, sy, m.r, 0, TAU);
    hctx.stroke();

    // подписи (левосторонние шильдики выносятся наружу влево, правосторонние — вправо)
    if (labelsChk && labelsChk.checked) {
      const nx = sx,
        ny = sy;
      const len = Math.hypot(nx, ny) || 1;
      const ux = nx / len,
        uy = ny / len;
      const isCompact = w < 420 || h < 420;
      const leader = (isCompact ? 10 : 12) + m.r;
      const baseX = sx + ux * leader,
        baseY = sy + uy * leader;
      const side = sx >= 0 ? 1 : -1;
      const offSide = isCompact ? 6 : 10;
      const text = labelModeChk && labelModeChk.checked ? m.full : m.short;

      hctx.save();
      hctx.font = '500 11.5px "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      const wText = Math.ceil(hctx.measureText(text).width) + 14;
      const hText = 18;
      hctx.restore();

      // Якорь X — левый край плашки; для левой полуплоскости сдвигаем на ширину плашки влево!
      const tx = side >= 0 ? baseX + offSide : baseX - offSide - wText;
      const ty = baseY;

      labels.push({
        text,
        x: tx,
        y: ty,
        w: wText,
        h: hText,
        sx,
        sy,
        nx: ux,
        ny: uy,
        side,
      });
    }
  }

  // Разведение шильдиков: отталкивание от центра Нептуна + взаимное расталкивание + строгий clamp в границы холста
  if (labels.length) {
    const padEdgeX = 8;
    const padEdgeY = 13;
    const minX = -w / 2 + padEdgeX;
    const maxRight = w / 2 - padEdgeX;
    const minY = -h / 2 + padEdgeY;
    const maxY = h / 2 - padEdgeY;
    const centerExclR = Math.max(24, Math.min(46, AU * 1.15 + 18));

    const clampLabel = (L) => {
      L.x = Math.max(minX, Math.min(maxRight - L.w, L.x));
      L.y = Math.max(minY, Math.min(maxY, L.y));
    };

    const passes = 12;
    for (let pass = 0; pass < passes; pass++) {
      // 1. Выталкиваем шильдики из центральной зоны Нептуна
      for (const L of labels) {
        const cxL = L.x + L.w * 0.5;
        const cyL = L.y;
        const distC = Math.hypot(cxL, cyL);
        if (distC < centerExclR) {
          const push = centerExclR - distC + 4;
          const dx = distC > 1e-3 ? cxL / distC : L.nx;
          const dy = distC > 1e-3 ? cyL / distC : L.ny;
          L.x += dx * push;
          L.y += dy * push;
        }
        clampLabel(L);
      }

      // 2. Попарное мягкое разведение перекрытий по оси наименьшего пересечения
      for (let i = 0; i < labels.length; i++) {
        for (let j = 0; j < i; j++) {
          const A = labels[i],
            B = labels[j];
          const gap = 3;
          const ra = { x: A.x - gap, y: A.y - A.h / 2 - gap, w: A.w + gap * 2, h: A.h + gap * 2 };
          const rb = { x: B.x - gap, y: B.y - B.h / 2 - gap, w: B.w + gap * 2, h: B.h + gap * 2 };
          if (rectsOverlap(ra, rb)) {
            const overlapX = Math.min(ra.x + ra.w, rb.x + rb.w) - Math.max(ra.x, rb.x);
            const overlapY = Math.min(ra.y + ra.h, rb.y + rb.h) - Math.max(ra.y, rb.y);
            if (overlapY <= overlapX) {
              const dirY = A.y >= B.y ? 1 : -1;
              const shiftY = overlapY * 0.55 + 1;
              A.y += dirY * shiftY;
              B.y -= dirY * shiftY;
            } else {
              const dirX = A.x + A.w * 0.5 >= B.x + B.w * 0.5 ? 1 : -1;
              const shiftX = overlapX * 0.55 + 1;
              A.x += dirX * shiftX;
              B.x -= dirX * shiftX;
            }
            clampLabel(A);
            clampLabel(B);
          }
        }
      }
    }
  }

  // Путь за N суток для объекта B на нептуноцентрической сцене
  if (pathEnabled && pathHelio.length > 1) {
    hctx.save();
    hctx.globalAlpha = 0.92;
    hctx.lineWidth = 2;
    hctx.strokeStyle = "#ffffff";
    hctx.shadowColor = "rgba(130, 180, 255, 0.7)";
    hctx.shadowBlur = 8;
    hctx.beginPath();
    const first = warpPoint(pathHelio[0]);
    hctx.moveTo(first.x * AU, first.y * AU);
    for (let i = 1; i < pathHelio.length; i++) {
      const pt = warpPoint(pathHelio[i]);
      hctx.lineTo(pt.x * AU, pt.y * AU);
    }
    hctx.stroke();
    hctx.restore();
  }

  for (const L of labels) {
    // Присоединяем выносную линию к ближайшему краю плашки (левому или правому)
    const attachX = L.sx < L.x ? L.x : L.sx > L.x + L.w ? L.x + L.w : L.x + L.w * 0.5;
    const attachY = L.y;
    const distLine = Math.hypot(attachX - L.sx, attachY - L.sy);
    if (distLine > 3) {
      hctx.save();
      hctx.globalAlpha = 0.58;
      hctx.strokeStyle = "rgba(210, 224, 252, 0.7)";
      hctx.lineWidth = 1;
      hctx.beginPath();
      hctx.moveTo(L.sx, L.sy);
      hctx.lineTo(attachX, attachY);
      hctx.stroke();
      hctx.restore();
    }
    drawTag(hctx, L.text, L.x, L.y);
  }

  hctx.restore(); // вернул систему координат к верхнему левому углу (DPR учтён)
  drawLegend(hctx, w, h);

  // Плашка при наведении на кольцо
  if (hoveredRing) {
    const { x, y } = hoverPos;
    const label = "Кольцо " + hoveredRing.name;

    hctx.save();
    hctx.font = "13px system-ui, -apple-system, Segoe UI, Roboto";
    const padX = 8,
      padY = 5;
    const m = hctx.measureText(label);
    const wBox = m.width + padX * 2,
      hBox = 22;

    hctx.fillStyle = "rgba(17,18,22,0.9)";
    hctx.strokeStyle = "rgba(255,255,255,0.16)";
    hctx.lineWidth = 1;
    // roundRect может отсутствовать в некоторых окружениях — fallback на rect
    if (hctx.roundRect) {
      hctx.beginPath();
      hctx.roundRect(x - wBox / 2, y - hBox - 10, wBox, hBox, 7);
      hctx.fill();
      hctx.stroke();
    } else {
      hctx.fillRect(x - wBox / 2, y - hBox - 10, wBox, hBox);
      hctx.strokeRect(x - wBox / 2, y - hBox - 10, wBox, hBox);
    }

    hctx.fillStyle = "#f2f3f6";
    hctx.fillText(label, x - m.width / 2, y - hBox / 2 - 2);
    hctx.restore();
  }
}

// Рисование — относительная 2D сцена (B - A)
function drawGeo(t, exportTarget = null) {
  const useKepler = modelSel && modelSel.value === "kepler";
  const A = MOON_BY_KEY[obsSel?.value || "Pr"];
  const B = MOON_BY_KEY[objSel?.value || "Tr"];
  if (!A || !B) return;

  const pA = moonPos(A, t, useKepler);
  const pB = moonPos(B, t, useKepler);
  const rel = { x: pB.x - pA.x, y: pB.y - pA.y };

  // телеметрия обновляется всегда (даже когда открыт 3D-вид)
  if (!exportTarget) {
    const rho = Math.hypot(rel.x, rel.y);
    if (A.key === B.key || rho < 1e-9) {
      if (rhoEl) rhoEl.textContent = "0.000";
      if (lambdaEl) lambdaEl.textContent = "0.0";
      if (motionEl) motionEl.textContent = "совпадают";
    } else {
      // Адаптивный малый шаг для мгновенной угловой скорости dλ/dt — без алиасинга на быстрых лунах (Наяда P=0.294 сут)
      const minP = Math.min(Math.abs(A.P || 1), Math.abs(B.P || 1));
      const MOTION_DT = Math.min(0.01, Math.max(1e-5, minP * 0.002));
      const pAprev = moonPos(A, t - MOTION_DT, useKepler);
      const pBprev = moonPos(B, t - MOTION_DT, useKepler);
      const relPrev = { x: pBprev.x - pAprev.x, y: pBprev.y - pAprev.y };
      const angNow = Math.atan2(rel.y, rel.x);
      const angPrev = Math.atan2(relPrev.y, relPrev.x);
      let d = angNow - angPrev;
      while (d <= -Math.PI) d += TAU;
      while (d > Math.PI) d -= TAU;
      let angDeg = (angNow * 180) / Math.PI;
      if (angDeg < 0) angDeg += 360;
      if (rhoEl) rhoEl.textContent = rho.toFixed(3);
      if (lambdaEl) lambdaEl.textContent = angDeg.toFixed(1);
      if (motionEl) motionEl.textContent = d < 0 ? "ретроградное" : "прямое";
    }
  }

  let gctx, w, h;
  if (exportTarget) {
    gctx = exportTarget.ctx;
    w = exportTarget.w;
    h = exportTarget.h;
  } else {
    const rect = gc.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return;
    ({ ctx: gctx, w, h } = ensureCanvasScaled(gc));
  }
  gctx.clearRect(0, 0, w, h);
  gctx.fillStyle = "#08090c";
  gctx.fillRect(0, 0, w, h);

  const maxR = (A.a * (1 + (A.e || 0)) + B.a * (1 + (B.e || 0))) * 1.05;
  const padGeo = Math.min(w, h) < 340 ? 24 : 34;
  const AU = (Math.min(w, h) / 2 - padGeo) / maxR;
  const cx = w / 2,
    cy = h / 2;
  const outerPx = maxR * AU;

  const fmtRingR = (r) => {
    if (r >= 100) return `${Math.round(r)} Rᴺ`;
    if (r >= 10) return `${r.toFixed(1)} Rᴺ`;
    return `${r.toFixed(2)} Rᴺ`;
  };

  // Координатное перекрестие и концентрическая шкала дистанций (Rᴺ)
  gctx.save();
  gctx.translate(cx, cy);

  gctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
  gctx.lineWidth = 1;
  gctx.setLineDash([3, 5]);
  gctx.beginPath();
  gctx.moveTo(-outerPx, 0);
  gctx.lineTo(outerPx, 0);
  gctx.moveTo(0, -outerPx);
  gctx.lineTo(0, outerPx);
  gctx.stroke();
  gctx.setLineDash([]);

  const ringRadii = [maxR / 3, (2 * maxR) / 3, maxR];
  for (let idx = 0; idx < ringRadii.length; idx++) {
    const r = ringRadii[idx];
    const rPx = r * AU;
    gctx.strokeStyle = idx === 2 ? "rgba(255, 255, 255, 0.18)" : "rgba(255, 255, 255, 0.11)";
    gctx.lineWidth = 1;
    gctx.beginPath();
    gctx.arc(0, 0, rPx, 0, TAU);
    gctx.stroke();

    // Подпись шкалы дистанции на верхней оси каждого кольца
    if (rPx >= 34 && (w >= 260 || idx > 0)) {
      const lbl = fmtRingR(r);
      gctx.font = '500 10px "JetBrains Mono", ui-monospace, monospace';
      gctx.textAlign = "center";
      gctx.textBaseline = "middle";
      const tw = gctx.measureText(lbl).width + 8;
      gctx.fillStyle = "rgba(8, 9, 12, 0.88)";
      gctx.fillRect(-tw / 2, -rPx - 7, tw, 13);
      gctx.fillStyle = "#8f98ad";
      gctx.fillText(lbl, 0, -rPx);
    }
  }
  gctx.restore();

  // Непрерывный след
  if (trail.length) {
    gctx.save();
    gctx.translate(cx, cy);
    gctx.globalAlpha = 0.88;
    gctx.lineWidth = 1.25;
    gctx.strokeStyle = "rgba(182, 208, 252, 0.85)";
    gctx.beginPath();
    gctx.moveTo(trail[0].x * AU, trail[0].y * AU);
    for (let i = 1; i < trail.length; i++)
      gctx.lineTo(trail[i].x * AU, trail[i].y * AU);
    gctx.stroke();
    gctx.restore();
  }

  // Прогнозный путь за N суток
  if (pathEnabled && pathGeo.length) {
    gctx.save();
    gctx.translate(cx, cy);
    gctx.globalAlpha = 0.95;
    gctx.lineWidth = 2;
    gctx.strokeStyle = "#f5f7fb";
    gctx.shadowColor = "rgba(130, 174, 240, 0.55)";
    gctx.shadowBlur = 7;

    if (pathGeo.length === 1) {
      gctx.beginPath();
      gctx.arc(pathGeo[0].x * AU, pathGeo[0].y * AU, 2, 0, TAU);
      gctx.fillStyle = "#ffffff";
      gctx.fill();
    } else {
      gctx.beginPath();
      gctx.moveTo(pathGeo[0].x * AU, pathGeo[0].y * AU);
      for (let i = 1; i < pathGeo.length - 1; i++) {
        const p0 = pathGeo[i];
        const p1 = pathGeo[i + 1];
        const cpx = p0.x * AU;
        const cpy = p0.y * AU;
        const endx = (p0.x + p1.x) * 0.5 * AU;
        const endy = (p0.y + p1.y) * 0.5 * AU;
        gctx.quadraticCurveTo(cpx, cpy, endx, endy);
      }
      const last = pathGeo[pathGeo.length - 1];
      const prev = pathGeo[pathGeo.length - 2];
      gctx.quadraticCurveTo(prev.x * AU, prev.y * AU, last.x * AU, last.y * AU);
      gctx.stroke();
    }
    gctx.restore();
  }

  // Вектор визирования A → B, точки и чёткие подписи наблюдателя A и объекта B
  const bx = rel.x * AU;
  const by = rel.y * AU;
  const distAB = Math.hypot(bx, by);

  gctx.save();
  gctx.translate(cx, cy);

  if (distAB > 8) {
    gctx.strokeStyle = "rgba(235, 176, 96, 0.34)";
    gctx.lineWidth = 1;
    gctx.setLineDash([4, 4]);
    gctx.beginPath();
    gctx.moveTo(0, 0);
    gctx.lineTo(bx, by);
    gctx.stroke();
    gctx.setLineDash([]);
  }

  // Наблюдатель A в центре (прицельное кольцо + ядро)
  gctx.strokeStyle = "rgba(130, 174, 240, 0.55)";
  gctx.lineWidth = 1.25;
  gctx.beginPath();
  gctx.arc(0, 0, 7.5, 0, TAU);
  gctx.stroke();

  gctx.fillStyle = A.color || "#82aef0";
  gctx.beginPath();
  gctx.arc(0, 0, 4, 0, TAU);
  gctx.fill();

  // Объект B (лёгкое свечение + маркер)
  gctx.fillStyle = "rgba(235, 176, 96, 0.24)";
  gctx.beginPath();
  gctx.arc(bx, by, 8.5, 0, TAU);
  gctx.fill();

  gctx.fillStyle = B.color || "#ebb060";
  gctx.beginPath();
  gctx.arc(bx, by, 4.2, 0, TAU);
  gctx.fill();

  // Подписи A и B с защитой от обрезки у краёв холста
  const useLong = w >= 430;
  const labelA = `A · ${useLong ? A.full : A.short}`;
  const labelB = `B · ${useLong ? B.full : B.short}`;

  gctx.font = '500 11.5px "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  const wA = Math.ceil(gctx.measureText(labelA).width) + 14;
  const wB = Math.ceil(gctx.measureText(labelB).width) + 14;
  const clampX = (x, bw) => Math.max(-w / 2 + 8, Math.min(w / 2 - bw - 8, x));
  const clampY = (y) => Math.max(-h / 2 + 14, Math.min(h / 2 - 14, y));

  // Располагаем шильдик A со стороны, противоположной направлению на B, чтобы они не сталкивались
  const axOff = bx >= 0 ? -wA - 12 : 12;
  const ayOff = by >= 0 ? -14 : 16;
  drawTag(gctx, labelA, clampX(axOff, wA), clampY(ayOff), "rgba(130, 174, 240, 0.45)");

  if (A.key !== B.key) {
    const bxOff = bx >= 0 ? bx + 11 : bx - wB - 11;
    const byOff = by >= 0 ? by + 13 : by - 13;
    drawTag(gctx, labelB, clampX(bxOff, wB), clampY(byOff), "rgba(235, 176, 96, 0.5)");
  }

  gctx.restore();
}

function tick() {
  const useKepler = modelSel && modelSel.value === "kepler";
  const tracing = traceChk && traceChk.checked;

  if (running) {
    const frameDaysHelio = dt * speedHelio;
    const frameDaysGeo = dt * speedGeo;
    const STEP_CAP = 0.25;

    {
      // левая сцена
      const sub = Math.max(
        1,
        Math.min(200, Math.ceil(Math.abs(frameDaysHelio) / STEP_CAP))
      );
      const ds = frameDaysHelio / sub;
      for (let i = 0; i < sub; i++) {
        simTimeHelio += ds;
      }
    }
    {
      // правая сцена
      const sub = Math.max(
        1,
        Math.min(200, Math.ceil(Math.abs(frameDaysGeo) / STEP_CAP))
      );
      const ds = frameDaysGeo / sub;
      for (let i = 0; i < sub; i++) {
        const t0 = prevSimTimeGeo;
        const t1 = t0 + ds;
        simTimeGeo = t1;

        if (tracing) {
          pushGeoTraceSegment(t0, t1, useKepler);
        }

        prevSimTimeGeo = t1;
      }
    }
  }

  drawHelio(simTimeHelio);
  drawGeo(simTimeGeo);
  requestAnimationFrame(tick);
}

// =============================================================================
// ВЫСОКОКАЧЕСТВЕННЫЙ 2× RETINA ЭКСПОРТ СКРИНШОТА PNG (SONORA OBSERVATORY POSTER)
// =============================================================================

function drawRoundedRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

// Рендерит 2D-сцену напрямую в чистый 2× HiDPI offscreen-холст (работает даже при скрытой 2D-вкладке)
function render2DSnapshot(kind, targetW, targetH, dpr = 2) {
  const temp = document.createElement("canvas");
  temp.width = Math.max(1, Math.round(targetW * dpr));
  temp.height = Math.max(1, Math.round(targetH * dpr));
  const tctx = temp.getContext("2d");
  tctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  tctx.imageSmoothingEnabled = true;
  tctx.imageSmoothingQuality = "high";

  if (kind === "geocentric") {
    drawGeo(simTimeGeo, { ctx: tctx, w: targetW, h: targetH });
  } else {
    drawHelio(simTimeHelio, { ctx: tctx, w: targetW, h: targetH });
  }
  return { w: targetW, h: targetH, dpr, img: temp };
}

function drawFramedSnapshot(ctx, snap, x, y, w, h, caption, dotColor) {
  const r = 12;
  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, r);
  ctx.fillStyle = "#08090c";
  ctx.fill();
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(snap.img, 0, 0, snap.img.width, snap.img.height, x, y, w, h);
  ctx.restore();

  // Тонкая hairline-рамка кадра
  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, r);
  ctx.lineWidth = 1;
  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.stroke();

  // Аккуратный бейдж подписи сцены в левом верхнем углу кадра (для композиций из 2–3 сцен)
  if (caption) {
    ctx.font = "500 11.5px Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif";
    const tw = ctx.measureText(caption).width;
    const bw = tw + 30;
    const bh = 24;
    const bx = x + 12;
    const by = y + 12;
    drawRoundedRect(ctx, bx, by, bw, bh, 8);
    ctx.fillStyle = "rgba(13,14,19,0.82)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(bx + 12, by + bh / 2, 3.2, 0, TAU);
    ctx.fillStyle = dotColor || "#e8a855";
    ctx.fill();

    ctx.fillStyle = "#e8ecf4";
    ctx.textBaseline = "middle";
    ctx.fillText(caption, bx + 21, by + bh / 2 + 0.5);
  }
  ctx.restore();
}

function composeScreenshotPoster(mode) {
  const EXPORT_DPR = 2;

  // 1. Захват сцен в высоком разрешении (2× Retina)
  let layout = "single";
  let snapMain = null;
  let snapA = null;
  let snapB = null;

  if (mode === "split") {
    layout = "split";
    snapMain =
      typeof window.neptune3DCapture === "function"
        ? window.neptune3DCapture({ width: 760, height: 696, dpr: EXPORT_DPR })
        : render2DSnapshot("heliocentric", 760, 696, EXPORT_DPR);
    snapA = render2DSnapshot("heliocentric", 480, 340, EXPORT_DPR);
    snapB = render2DSnapshot("geocentric", 480, 340, EXPORT_DPR);
  } else if (mode === "both") {
    layout = "both";
    snapA = render2DSnapshot("heliocentric", 640, 560, EXPORT_DPR);
    snapB = render2DSnapshot("geocentric", 640, 560, EXPORT_DPR);
  } else if (mode === "scene3d" && typeof window.neptune3DCapture === "function") {
    snapMain = window.neptune3DCapture({ dpr: EXPORT_DPR });
    // Ограничиваем пропорции, чтобы карточка всегда выглядела гармонично
    if (snapMain.w > 1280) {
      const k = 1280 / snapMain.w;
      snapMain = { ...snapMain, w: Math.round(snapMain.w * k), h: Math.round(snapMain.h * k) };
    }
  } else if (mode === "geocentric") {
    snapMain = render2DSnapshot("geocentric", 1120, 780, EXPORT_DPR);
  } else {
    snapMain = render2DSnapshot("heliocentric", 1200, 760, EXPORT_DPR);
  }

  // 2. Сбор актуальной телеметрии
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const timestamp = `${pad(now.getDate())}.${pad(now.getMonth() + 1)}.${now.getFullYear()} · ${pad(
    now.getHours()
  )}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;

  const state3d =
    typeof window.neptune3DGetState === "function" ? window.neptune3DGetState() : null;

  const modelText = modelSel
    ? modelSel.options[modelSel.selectedIndex].textContent.trim()
    : "Круговая";
  const obsVal = obsSel
    ? obsSel.options[obsSel.selectedIndex].textContent.trim()
    : "Протей";
  const objVal = objSel
    ? objSel.options[objSel.selectedIndex].textContent.trim()
    : "Тритон";
  const rhoVal = rhoEl ? rhoEl.textContent.trim() : "—";
  const lambdaVal = lambdaEl ? lambdaEl.textContent.trim() : "—";
  const motionVal = motionEl ? motionEl.textContent.trim() : "—";

  const TITLES = {
    scene3d: "3D Кеплер · Система Нептуна",
    heliocentric: "Нептуноцентрическая плоскость (2D)",
    geocentric: `Относительная траектория (${objVal} − ${obsVal})`,
    both: "2D Орбитальная плоскость и траектория B − A",
    split: "Neptune Studio · Сплит-композиция 3D + 2D",
  };
  const posterTitle = TITLES[mode] || "Нептун и 16 спутников";

  const modePill =
    mode === "scene3d"
      ? state3d && state3d.realScale
        ? "Масштаб 1:1 NASA"
        : "Обзорный масштаб 3D"
      : mode === "split"
      ? `${state3d && state3d.realScale ? "1:1 NASA" : "Обзорный 3D"} · ${modelText}`
      : `${modelText} · ${mode === "heliocentric" ? `зум ${helioZoom.toFixed(1)}×` : "16 лун"}`;

  // 4 контекстных карточки телеметрии под кадром
  let cards;
  if (mode === "scene3d" && state3d) {
    cards = [
      {
        label: "ФОКУС СЦЕНЫ",
        value: state3d.focusName,
        sub: state3d.subtitle || "Система Нептуна",
      },
      {
        label: state3d.focusKey === "Neptune" ? "ЭКВАТ. РАДИУС" : "ОРБИТА И РАЗМЕР",
        value: state3d.metricA,
        sub: state3d.metricB,
      },
      {
        label: "МАСШТАБ И СПУТНИКИ",
        value: state3d.realScale ? "1:1 NASA (физический)" : "Обзорный масштаб",
        sub: `${state3d.moonCount} спутников · 5 колец`,
      },
      {
        label: "НЕБЕСНАЯ СФЕРА J2000",
        value: state3d.starsOn ? "41 411 звёзд · 4K Gaia" : "Звёздный фон скрыт",
        sub: state3d.constellationsOn ? "88 созвездий IAU включены" : "Эклиптика J2000 (ε = 23.44°)",
      },
    ];
  } else {
    cards = [
      {
        label: "ПАРА НАБЛЮДЕНИЯ A → B",
        value: `${obsVal} → ${objVal}`,
        sub: "Относительная система B − A",
      },
      {
        label: "ДИСТАНЦИЯ ρ(A−B)",
        value: `${rhoVal} Rᴺ`,
        sub: "1 Rᴺ = 24 622 км",
      },
      {
        label: "ДОЛГОТА λ И ДВИЖЕНИЕ",
        value: `${lambdaVal}°`,
        sub: `Движение: ${motionVal}`,
      },
      {
        label: "МОДЕЛЬ И СИСТЕМА",
        value: modelText,
        sub: `16 спутников · 5 колец · зум ${helioZoom.toFixed(1)}×`,
      },
    ];
  }

  // 3. Геометрия постера (логические CSS-пиксели; физический PNG = ×2)
  const OUTER = 18;
  const PAD_X = 28;
  const HEADER_H = 68;
  const GAP = 16;
  const CARDS_H = 74;
  const FOOTER_H = 26;

  let contentW, contentH;
  if (layout === "split") {
    contentW = snapMain.w + GAP + snapA.w;
    contentH = snapMain.h;
  } else if (layout === "both") {
    contentW = snapA.w + GAP + snapB.w;
    contentH = Math.max(snapA.h, snapB.h);
  } else {
    contentW = snapMain.w;
    contentH = snapMain.h;
  }

  const CARD_W = Math.max(contentW + PAD_X * 2, 920);
  const CARD_H = PAD_X + HEADER_H + 14 + contentH + 18 + CARDS_H + 14 + FOOTER_H + 16;
  const TOTAL_W = CARD_W + OUTER * 2;
  const TOTAL_H = CARD_H + OUTER * 2;

  const out = document.createElement("canvas");
  out.width = Math.round(TOTAL_W * EXPORT_DPR);
  out.height = Math.round(TOTAL_H * EXPORT_DPR);
  const ctx = out.getContext("2d");
  ctx.setTransform(EXPORT_DPR, 0, 0, EXPORT_DPR, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  // Внешний фон
  ctx.fillStyle = "#07080b";
  ctx.fillRect(0, 0, TOTAL_W, TOTAL_H);

  // Основная матово-обсидиановая карточка
  ctx.save();
  drawRoundedRect(ctx, OUTER, OUTER, CARD_W, CARD_H, 16);
  ctx.fillStyle = "#111318";
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = "rgba(255,255,255,0.1)";
  ctx.stroke();
  ctx.restore();

  const leftX = OUTER + PAD_X;
  const rightX = OUTER + CARD_W - PAD_X;
  const topY = OUTER + PAD_X;

  // ===== ШАПКА ПОСТЕРА =====
  ctx.save();
  ctx.beginPath();
  ctx.arc(leftX + 4, topY + 7, 3.5, 0, TAU);
  ctx.fillStyle = mode === "geocentric" ? "#e46e5b" : mode === "heliocentric" ? "#689eff" : "#e8a855";
  ctx.fill();

  ctx.font = "600 10.5px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";
  ctx.fillStyle = "rgba(255,255,255,0.48)";
  ctx.textBaseline = "middle";
  ctx.fillText("NEPTUNE · ORBITAL STUDIO · ICRS J2000 · Rᴺ = 24 622 KM", leftX + 15, topY + 7.5);

  ctx.font = "600 21px Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif";
  ctx.fillStyle = "#f3f5fa";
  ctx.fillText(posterTitle, leftX, topY + 34);

  // Правая часть шапки: дата + плашка режима
  ctx.font = "500 11px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";
  const tsW = ctx.measureText(timestamp).width;
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  ctx.fillText(timestamp, rightX - tsW, topY + 8);

  ctx.font = "500 11.5px Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif";
  const pillW = ctx.measureText(modePill).width + 22;
  const pillH = 26;
  const pillX = rightX - pillW;
  const pillY = topY + 21;
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 9);
  ctx.fillStyle = "rgba(255,255,255,0.06)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = "#dde3f0";
  ctx.fillText(modePill, pillX + 11, pillY + pillH / 2 + 0.5);

  // Тонкий разделитель под шапкой
  const sepY = topY + HEADER_H - 4;
  ctx.beginPath();
  ctx.moveTo(leftX, sepY);
  ctx.lineTo(rightX, sepY);
  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  // ===== ОБЛАСТЬ СЦЕН(Ы) — СТРОГО ПО ЦЕНТРУ =====
  const stageY = topY + HEADER_H + 14;
  const innerW = CARD_W - PAD_X * 2;
  const startX = leftX + Math.round((innerW - contentW) / 2);

  if (layout === "split") {
    drawFramedSnapshot(ctx, snapMain, startX, stageY, snapMain.w, snapMain.h, "3D Кеплер · WebGL", "#e8a855");
    const col2X = startX + snapMain.w + GAP;
    drawFramedSnapshot(ctx, snapA, col2X, stageY, snapA.w, snapA.h, "2D Плоскость", "#689eff");
    drawFramedSnapshot(
      ctx,
      snapB,
      col2X,
      stageY + snapA.h + GAP,
      snapB.w,
      snapB.h,
      `Траектория ${objVal} − ${obsVal}`,
      "#e46e5b"
    );
  } else if (layout === "both") {
    drawFramedSnapshot(ctx, snapA, startX, stageY, snapA.w, snapA.h, "Нептуноцентрическая плоскость (2D)", "#689eff");
    drawFramedSnapshot(
      ctx,
      snapB,
      startX + snapA.w + GAP,
      stageY,
      snapB.w,
      snapB.h,
      `Относительная траектория (${objVal} − ${obsVal})`,
      "#e46e5b"
    );
  } else {
    drawFramedSnapshot(ctx, snapMain, startX, stageY, snapMain.w, snapMain.h, null, null);
  }

  // ===== 4 КАРТОЧКИ ТЕЛЕМЕТРИИ =====
  const cardsY = stageY + contentH + 18;
  const cardGap = 12;
  const singleCardW = (innerW - cardGap * 3) / 4;

  ctx.save();
  for (let i = 0; i < cards.length; i++) {
    const c = cards[i];
    const cx = leftX + i * (singleCardW + cardGap);
    drawRoundedRect(ctx, cx, cardsY, singleCardW, CARDS_H, 10);
    ctx.fillStyle = "#171920";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.textBaseline = "top";
    ctx.font = "600 9.5px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";
    ctx.fillStyle = "rgba(255,255,255,0.44)";
    ctx.fillText(c.label, cx + 14, cardsY + 12, singleCardW - 28);

    ctx.font = "600 14.5px Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif";
    ctx.fillStyle = "#f2f4f8";
    ctx.fillText(c.value, cx + 14, cardsY + 29, singleCardW - 28);

    ctx.font = "400 11px Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.56)";
    ctx.fillText(c.sub, cx + 14, cardsY + 51, singleCardW - 28);
  }
  ctx.restore();

  // ===== ФУТЕР =====
  const footerY = cardsY + CARDS_H + 22;
  ctx.save();
  ctx.textBaseline = "middle";
  ctx.font = "500 10.5px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";
  ctx.fillStyle = "rgba(255,255,255,0.38)";
  ctx.fillText(
    `PNG ${out.width}×${out.height} px (2× Retina) · NASA JPL / Hipparcos J2000 / Gaia DR2`,
    leftX,
    footerY
  );
  const brand = "Neptune Orbital Studio";
  const brandW = ctx.measureText(brand).width;
  ctx.fillText(brand, rightX - brandW, footerY);
  ctx.restore();

  return { canvas: out, now, mode };
}

window.neptuneRenderScreenshotCanvas = function (mode) {
  const modeSel = document.getElementById("sceneSelect");
  const m = mode || (modeSel ? modeSel.value : "scene3d");
  return composeScreenshotPoster(m).canvas;
};

async function makeScreenshot() {
  const modeSel = document.getElementById("sceneSelect");
  const mode = modeSel ? modeSel.value : "scene3d";

  const { canvas: out, now } = composeScreenshotPoster(mode);
  const tsForName = now.toISOString().slice(0, 19).replace(/[:T]/g, "-");
  const filename = `neptune_${mode}_${tsForName}.png`;

  window.neptuneLastScreenshotMeta = {
    mode,
    width: out.width,
    height: out.height,
    filename,
  };

  // Надёжное скачивание через Blob (без ограничения длины dataURL на больших 2× PNG)
  const triggerDownload = (url, revoke) => {
    const a = document.createElement("a");
    a.download = filename;
    a.href = url;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    if (revoke) setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  if (out.toBlob) {
    out.toBlob((blob) => {
      if (blob) {
        triggerDownload(URL.createObjectURL(blob), true);
      } else {
        triggerDownload(out.toDataURL("image/png"), false);
      }
    }, "image/png");
  } else {
    triggerDownload(out.toDataURL("image/png"), false);
  }

  // Тактильный отклик на кнопке экспорта
  if (screenshotBtn) {
    const labelSpan = screenshotBtn.querySelector("span");
    if (labelSpan) {
      const orig = labelSpan.dataset.origText || labelSpan.textContent;
      labelSpan.dataset.origText = orig;
      labelSpan.textContent = `PNG ${out.width}×${out.height} ✓`;
      clearTimeout(screenshotBtn._resetTimer);
      screenshotBtn._resetTimer = setTimeout(() => {
        labelSpan.textContent = orig;
      }, 1800);
    }
  }
}

// слушатель кнопки скриншота
const screenshotBtn = document.getElementById("screenshot");
if (screenshotBtn) {
  screenshotBtn.addEventListener("click", () => {
    makeScreenshot();
  });
}

// =============================================================================
// ПЕРЕКЛЮЧАТЕЛЬ РАБОЧИХ СЦЕН, ВКЛАДОК ИНСПЕКТОРА И МОДЕЛИ (SONORA STUDIO)
// =============================================================================
(function initStudioUI() {
  const stageArea = document.getElementById("stageArea");
  const titleEl = document.getElementById("activeViewTitle");
  const topbar3dPresets = document.getElementById("topbar3dPresets");
  const viewBtns = Array.from(document.querySelectorAll("[data-view]"));

  const VIEW_TITLES = {
    "3d": "3D Кеплер · Система Нептуна",
    helio: "Нептуноцентрическая плоскость (2D)",
    geo: "Относительная траектория (B − A)",
    split: "Сплит-студия · Все сцены",
  };

  const VIEW_TO_EXPORT_SCENE = {
    "3d": "scene3d",
    helio: "heliocentric",
    geo: "geocentric",
    split: "split",
  };
  const sceneSelectEl = document.getElementById("sceneSelect");

  function setView(view) {
    if (!stageArea) return;
    if (!VIEW_TITLES[view]) view = "3d";
    stageArea.setAttribute("data-active-view", view);
    if (titleEl) titleEl.textContent = VIEW_TITLES[view];
    if (topbar3dPresets) {
      topbar3dPresets.style.display =
        view === "3d" || view === "split" ? "" : "none";
    }
    if (sceneSelectEl && VIEW_TO_EXPORT_SCENE[view]) {
      sceneSelectEl.value = VIEW_TO_EXPORT_SCENE[view];
    }
    for (const btn of viewBtns) {
      const active = btn.dataset.view === view;
      btn.classList.toggle("is-active", active);
      if (btn.getAttribute("role") === "tab") {
        btn.setAttribute("aria-selected", active ? "true" : "false");
      }
    }
    requestAnimationFrame(() => {
      window.dispatchEvent(new Event("resize"));
    });
  }

  for (const btn of viewBtns) {
    btn.addEventListener("click", () => setView(btn.dataset.view));
  }

  if (stageArea) {
    window.neptuneSetView = setView;
    window.neptuneGetView = () => stageArea.getAttribute("data-active-view") || "3d";
    setView(stageArea.getAttribute("data-active-view") || "3d");
  }

  // Вкладки правого инспектора
  const inspTabs = Array.from(document.querySelectorAll(".insp-tab[data-insp-tab]"));
  const inspPanels = Array.from(document.querySelectorAll(".insp-panel[data-insp-panel]"));
  for (const tab of inspTabs) {
    tab.addEventListener("click", () => {
      const target = tab.dataset.inspTab;
      for (const t of inspTabs) {
        const active = t.dataset.inspTab === target;
        t.classList.toggle("is-active", active);
        t.setAttribute("aria-selected", active ? "true" : "false");
      }
      for (const p of inspPanels) {
        p.classList.toggle("is-active", p.dataset.inspPanel === target);
      }
    });
  }

  // Сегмент-переключатель модели орбит (Круговая / Кеплер)
  const modelSegBtns = Array.from(
    document.querySelectorAll("#modelSegmented [data-model]")
  );
  if (modelSel && modelSegBtns.length) {
    const syncModelSeg = (val) => {
      modelSel.value = val;
      for (const b of modelSegBtns) {
        b.classList.toggle("is-active", b.dataset.model === val);
      }
    };
    for (const b of modelSegBtns) {
      b.addEventListener("click", () => {
        syncModelSeg(b.dataset.model);
        modelSel.dispatchEvent(new Event("change"));
      });
    }
    modelSel.addEventListener("change", () => {
      trail.length = 0;
      if (pathEnabled) buildPathFromNow();
    });
    syncModelSeg(modelSel.value || "circular");
  }

  // Кастомные выпадающие списки (.studio-dropdown) вместо системных <select>
  (function initStudioDropdowns() {
    const CHEVRON_SVG =
      '<svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true">' +
      '<path d="M2.75 4.5L6 7.75L9.25 4.5" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/>' +
      "</svg>";
    const CHECK_SVG =
      '<svg class="studio-dropdown__check" viewBox="0 0 14 14" aria-hidden="true">' +
      '<path d="M2.8 7.3L5.6 10.1L11.2 4.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' +
      "</svg>";

    const instances = [];
    const nativeValueDesc = Object.getOwnPropertyDescriptor(
      HTMLSelectElement.prototype,
      "value"
    );

    function closeAll(except) {
      for (const inst of instances) {
        if (inst !== except) inst.close();
      }
    }

    function enhanceSelect(selectEl) {
      if (!selectEl || selectEl.dataset.dropdownEnhanced === "1") return;
      selectEl.dataset.dropdownEnhanced = "1";

      const isPill = selectEl.classList.contains("studio-select--pill");
      const wrap = document.createElement("div");
      wrap.className = "studio-dropdown" + (isPill ? " studio-dropdown--pill" : "");

      const trigger = document.createElement("button");
      trigger.type = "button";
      trigger.className = "studio-dropdown__trigger";
      trigger.setAttribute("aria-haspopup", "listbox");
      trigger.setAttribute("aria-expanded", "false");
      const ariaLabel = selectEl.getAttribute("aria-label");
      if (ariaLabel) trigger.setAttribute("aria-label", ariaLabel);

      const labelSpan = document.createElement("span");
      labelSpan.className = "studio-dropdown__label";
      const chevronSpan = document.createElement("span");
      chevronSpan.className = "studio-dropdown__chevron";
      chevronSpan.innerHTML = CHEVRON_SVG;

      trigger.appendChild(labelSpan);
      trigger.appendChild(chevronSpan);

      const menu = document.createElement("div");
      menu.className = "studio-dropdown__menu";
      menu.setAttribute("role", "listbox");
      document.body.appendChild(menu);

      // Встраиваем wrapper на место select, оставляя сам select синхронизированным
      selectEl.parentNode.insertBefore(wrap, selectEl);
      wrap.appendChild(selectEl);
      wrap.appendChild(trigger);
      selectEl.classList.add("is-enhanced");
      selectEl.tabIndex = -1;

      let isOpen = false;
      let optionBtns = [];
      let activeIdx = -1;

      function syncLabel() {
        const selOpt =
          selectEl.options[selectEl.selectedIndex] || selectEl.options[0];
        labelSpan.textContent = selOpt ? selOpt.textContent : "—";
        const curVal = selectEl.value;
        for (const btn of optionBtns) {
          const matched = btn.dataset.val === curVal;
          btn.classList.toggle("is-selected", matched);
          btn.setAttribute("aria-selected", matched ? "true" : "false");
        }
      }

      function rebuildOptions() {
        menu.innerHTML = "";
        optionBtns = [];
        const curVal = selectEl.value;
        for (let i = 0; i < selectEl.options.length; i++) {
          const opt = selectEl.options[i];
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "studio-dropdown__option";
          btn.setAttribute("role", "option");
          btn.dataset.val = opt.value;
          btn.dataset.idx = String(i);
          const matched = opt.value === curVal;
          if (matched) btn.classList.add("is-selected");
          btn.setAttribute("aria-selected", matched ? "true" : "false");

          const textSpan = document.createElement("span");
          textSpan.textContent = opt.textContent;
          btn.appendChild(textSpan);
          btn.insertAdjacentHTML("beforeend", CHECK_SVG);

          btn.addEventListener("click", (e) => {
            e.stopPropagation();
            if (selectEl.value !== opt.value) {
              selectEl.value = opt.value;
              selectEl.dispatchEvent(new Event("change", { bubbles: true }));
            }
            syncLabel();
            inst.close();
            trigger.focus();
          });

          menu.appendChild(btn);
          optionBtns.push(btn);
        }
        syncLabel();
      }

      function positionMenu() {
        const rect = trigger.getBoundingClientRect();
        const menuW = Math.max(rect.width, isPill ? 168 : rect.width);
        const estH = Math.min(276, Math.max(44, optionBtns.length * 32 + 12));
        const spaceBelow = window.innerHeight - rect.bottom - 10;
        const flipUp = spaceBelow < estH && rect.top > estH + 10;

        let left = rect.left;
        if (left + menuW > window.innerWidth - 10) {
          left = Math.max(10, window.innerWidth - menuW - 10);
        }

        menu.style.width = `${Math.round(menuW)}px`;
        menu.style.left = `${Math.round(left)}px`;
        menu.classList.toggle("is-flipped", flipUp);
        if (flipUp) {
          menu.style.top = "auto";
          menu.style.bottom = `${Math.round(window.innerHeight - rect.top + 6)}px`;
        } else {
          menu.style.bottom = "auto";
          menu.style.top = `${Math.round(rect.bottom + 6)}px`;
        }
      }

      function highlight(idx) {
        if (!optionBtns.length) return;
        activeIdx = (idx + optionBtns.length) % optionBtns.length;
        for (let i = 0; i < optionBtns.length; i++) {
          optionBtns[i].classList.toggle("is-highlighted", i === activeIdx);
        }
        optionBtns[activeIdx].scrollIntoView({ block: "nearest" });
      }

      const inst = {
        open() {
          if (isOpen) return;
          closeAll(inst);
          rebuildOptions();
          positionMenu();
          isOpen = true;
          wrap.classList.add("is-open");
          menu.classList.add("is-open");
          trigger.setAttribute("aria-expanded", "true");
          const selIdx = Math.max(0, selectEl.selectedIndex);
          highlight(selIdx);
        },
        close() {
          if (!isOpen) return;
          isOpen = false;
          wrap.classList.remove("is-open");
          menu.classList.remove("is-open");
          trigger.setAttribute("aria-expanded", "false");
          for (const b of optionBtns) b.classList.remove("is-highlighted");
        },
      };

      trigger.addEventListener("click", (e) => {
        e.stopPropagation();
        if (isOpen) inst.close();
        else inst.open();
      });

      trigger.addEventListener("keydown", (e) => {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          if (!isOpen) {
            inst.open();
          } else {
            highlight(activeIdx + (e.key === "ArrowDown" ? 1 : -1));
          }
        } else if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          if (!isOpen) {
            inst.open();
          } else if (activeIdx >= 0 && optionBtns[activeIdx]) {
            optionBtns[activeIdx].click();
          }
        } else if (e.key === "Escape" && isOpen) {
          e.preventDefault();
          inst.close();
        }
      });

      // Поддержка клика по <label for="...">
      if (selectEl.id) {
        const lbl = document.querySelector(`label[for="${selectEl.id}"]`);
        if (lbl) {
          lbl.addEventListener("click", (e) => {
            e.preventDefault();
            trigger.focus();
            if (isOpen) inst.close();
            else inst.open();
          });
        }
      }

      // 2-сторонняя синхронизация с программным selectEl.value = ... и добавлением <option>
      if (nativeValueDesc && nativeValueDesc.set && nativeValueDesc.get) {
        Object.defineProperty(selectEl, "value", {
          configurable: true,
          get() {
            return nativeValueDesc.get.call(this);
          },
          set(v) {
            nativeValueDesc.set.call(this, v);
            syncLabel();
          },
        });
      }
      selectEl.addEventListener("change", syncLabel);
      if (typeof MutationObserver !== "undefined") {
        new MutationObserver(() => rebuildOptions()).observe(selectEl, {
          childList: true,
          subtree: true,
        });
      }

      rebuildOptions();
      instances.push(inst);
    }

    document.querySelectorAll("select.studio-select").forEach(enhanceSelect);

    document.addEventListener("click", (e) => {
      if (
        !e.target.closest(".studio-dropdown") &&
        !e.target.closest(".studio-dropdown__menu")
      ) {
        closeAll(null);
      }
    });
    window.addEventListener("resize", () => closeAll(null));
    document.addEventListener(
      "scroll",
      (e) => {
        if (!e.target || !e.target.closest || !e.target.closest(".studio-dropdown__menu")) {
          closeAll(null);
        }
      },
      true
    );
  })();
})();

tick();
