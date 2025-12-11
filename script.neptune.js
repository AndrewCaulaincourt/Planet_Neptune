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
    P: 0.936,
    e: 0.0003,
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
    a_km: 16611000,
    P: -1879,
    e: 0.26,
    color: "#c7d9ff",
    r: 2.2,
  },
  {
    key: "Sao",
    name: "Сао",
    a_km: 22422000,
    P: 2912,
    e: 0.13,
    color: "#dae5ff",
    r: 2.0,
  },
  {
    key: "Lao",
    name: "Лаомедея",
    a_km: 23571000,
    P: 3167,
    e: 0.4,
    color: "#d9e7ff",
    r: 2.0,
  },
  {
    key: "Psa",
    name: "Псамафа",
    a_km: 46695000,
    P: -9074,
    e: 0.45,
    color: "#cfe0ff",
    r: 2.0,
  },
  {
    key: "Nes",
    name: "Несо",
    a_km: 48387000,
    P: -9749,
    e: 0.57,
    color: "#cbdfff",
    r: 2.0,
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
    Лаомедея: "Лао",
    Псамафа: "Псам",
    Несо: "Нес",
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
  { name: "Galle", inner: 1.65, outer: 1.75 },
  { name: "Le Verrier", inner: 2.11, outer: 2.21 },
  { name: "Lassell", inner: 2.32, outer: 2.48 },
  { name: "Arago", inner: 2.31, outer: 2.37 },
  { name: "Adams", inner: 2.52, outer: 2.6 },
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

// Пуск/Пауза, Δt, Очистить след — обработчики
if (toggleBtn) {
  toggleBtn.addEventListener("click", () => {
    running = !running;
    toggleBtn.textContent = running ? "⏸ Пауза" : "▶︎ Пуск";
  });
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
    geoDrawnOnce = false;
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
if (stepBackBtn)
  stepBackBtn.addEventListener("click", () => {
    running = false;
    const step = +dtInput?.value || dt || 1;
    simTimeHelio -= step;
    simTimeGeo -= step;
  });

if (stepFwdBtn)
  stepFwdBtn.addEventListener("click", () => {
    running = false;
    const step = +dtInput?.value || dt || 1;
    simTimeHelio += step;
    simTimeGeo += step;
  });

// Раздвижка отключена
function warpR(r) {
  return r;
}

function warpPoint(p) {
  return p;
}

// След/Путь за N суток (надо поправить!!!)
const trail = [];
const maxTrail = 100000;

let pathEnabled = false,
  pathDaysVal = 0,
  pathStartT = 0;
let pathHelio = [],
  pathGeo = [];

const pathDaysInput = document.getElementById("pathDays");
const drawPathBtn = document.getElementById("drawPath");
const clearPathBtn = document.getElementById("clearPath");

if (pathDaysInput)
  pathDaysInput.addEventListener("input", (e) => {
    let v = Math.floor(+e.target.value || 0);
    if (v < 0) v = 0;
    if (v > 50000) v = 50000;
    pathDaysVal = v;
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
  if (!useKepler)
    return posCircular(m.a, Math.abs(m.P), t, m.P < 0 ? Math.PI : 0);
  return posKepler(m.a, m.e || 0, m.P, t);
}

function buildPathFromNow() {
  // объект B (справа)
  const moonKey = objSel.value;
  // наблюдатель A (слева)
  const obsKey = obsSel.value;

  const moonB = MOON_BY_KEY[moonKey];
  const moonA = MOON_BY_KEY[obsKey];

  const t0 = simTimeGeo;
  const t1 = simTimeGeo + pathDaysVal;

  const maxPts = 900;

  pathGeo.length = 0;
  pathHelio.length = 0;

  const useKepler = modelSel && modelSel.value === "kepler";

  for (let i = 0; i <= maxPts; i++) {
    const alpha = i / maxPts;
    const tt = t0 + (t1 - t0) * alpha;

    const pA = moonPos(moonA, tt, useKepler);
    const pB = moonPos(moonB, tt, useKepler);

    pathGeo.push({
      x: pB.x - pA.x,
      y: pB.y - pA.y,
    });

    pathHelio.push({
      x: pB.x,
      y: pB.y,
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

    // if (trail.length > maxTrail) trail.shift();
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

function drawTag(ctx, text, x, y) {
  ctx.save();
  ctx.font = "12px system-ui, -apple-system, Segoe UI, Roboto, Arial";
  const padX = 6;
  const m = ctx.measureText(text);
  const w = Math.ceil(m.width) + padX * 2;
  const h = 16;
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = "rgba(10,16,35,0.7)";
  ctx.strokeStyle = "rgba(130,150,230,0.35)";
  roundRect(ctx, x, y - h / 2, w, h, 8);
  ctx.fill();
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#eaf0ff";
  ctx.fillText(text, x + padX, y + 4);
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

// Палитра/цвета
const ORBIT_COLORS = {
  regular: "#001affff",
  triton: "#ff0000ff",
  irregular: "#ff02ffff",
};

const GLOW_COLORS = { prograde: "#78a7ff", retrograde: "#ff9c6e" };
function orbitStrokeFor(m) {
  if (!(orbitColorsChk && orbitColorsChk.checked)) return "#2b3866";
  return ORBIT_COLORS[m.class] || "#2b3866";
}

function glowFor(m) {
  if (!(orbitColorsChk && orbitColorsChk.checked)) return m.color || "#cfe0ff";
  return GLOW_COLORS[m.motion] || m.color || "#cfe0ff";
}

function drawLegend(ctx, canvasW, canvasH) {
  const legendEl = document.getElementById("legend");
  if (!legendEl || !legendEl.checked) return;

  const items = [
    { color: ORBIT_COLORS.regular, label: "Регулярные (прямые)" },
    { color: ORBIT_COLORS.triton, label: "Тритон (ретроградный)" },
    { color: ORBIT_COLORS.irregular, label: "Нерегулярные" },
  ];

  ctx.save();
  ctx.font = "13px system-ui, -apple-system, Segoe UI, Roboto";
  ctx.textBaseline = "middle";

  // Вычисляем ширину текста
  let textMaxW = 0;
  for (const it of items) {
    const w = ctx.measureText(it.label).width;
    if (w > textMaxW) textMaxW = w;
  }

  // Размеры плашки
  const rowH = 22; // высота строки
  const boxW = textMaxW + 40 + 16; // отступы + цветной прямоугольник
  const boxH = items.length * rowH + 12; // отступы сверху и снизу

  const PAD_RIGHT = 24;
  const PAD_BOTTOM = 24;
  const x = (canvasW - boxW) / 2.7; // если у тебя используется центрирование
  const y = (canvasH - boxH) / 2.5;

  // Фон с мягкими углами и лёгкой обводкой
  ctx.fillStyle = "rgba(12,18,40,0.85)";
  ctx.strokeStyle = "rgba(130,150,255,0.25)";
  ctx.lineWidth = 1;
  const r = 12;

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
  const startX = x + 14;
  let oy = y + 8 + rowH / 2;

  for (const it of items) {
    // Цветной маркер
    ctx.fillStyle = it.color;
    ctx.fillRect(startX, oy - 3, 18, 4);

    // Текст
    ctx.fillStyle = "rgba(235,240,255,0.96)";
    ctx.fillText(it.label, startX + 26, oy);

    oy += rowH;
  }

  ctx.restore();
}

// Рисование — нижняя (левая) сцена
function drawHelio(t) {
  const { ctx: hctx, w, h } = ensureCanvasScaled(hc);
  ensureStars(w, h);

  // фон
  hctx.clearRect(0, 0, w, h);
  hctx.fillStyle = "#0c1228";
  hctx.fillRect(0, 0, w, h);

  // звёзды
  if (starsChk && starsChk.checked) {
    for (const s of stars.pts) {
      hctx.globalAlpha = s.a * (0.7 + 0.3 * Math.sin(t * 0.02 + s.x * 0.01));
      hctx.fillStyle = "#ffffff";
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
  hctx.arc(0, 0, NEPTUNE.r, 0, TAU);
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

    // подписи
    if (labelsChk && labelsChk.checked) {
      const nx = sx,
        ny = sy;
      const len = Math.hypot(nx, ny) || 1;
      const ux = nx / len,
        uy = ny / len;
      const leader = 8 + m.r;
      const baseX = sx + ux * leader,
        baseY = sy + uy * leader;
      const side = sx >= 0 ? 1 : -1,
        offSide = 10;
      const tx = baseX + side * offSide,
        ty = baseY;
      const text = labelModeChk && labelModeChk.checked ? m.full : m.short;

      hctx.save();
      hctx.font = "12px system-ui, -apple-system, Segoe UI, Roboto, Arial";
      const wText = Math.ceil(hctx.measureText(text).width) + 12;
      const hText = 16;
      hctx.restore();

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

  // Разведение шильдиков
  if (labels.length) {
    const passes = 6;
    for (let pass = 0; pass < passes; pass++) {
      for (let i = 0; i < labels.length; i++) {
        for (let j = 0; j < i; j++) {
          const A = labels[i],
            B = labels[j];
          const ra = { x: A.x, y: A.y - A.h / 2, w: A.w, h: A.h },
            rb = { x: B.x, y: B.y - B.h / 2, w: B.w, h: B.h };
          if (rectsOverlap(ra, rb)) {
            const tx = -A.ny,
              ty = A.nx;
            const overlapX =
              Math.min(ra.x + ra.w, rb.x + rb.w) - Math.max(ra.x, rb.x);
            const overlapY =
              Math.min(ra.y + ra.h, rb.y + rb.h) - Math.max(ra.y, rb.y);
            const shift = Math.max(overlapX, overlapY) + 6;
            A.x += tx * shift * (A.side >= 0 ? 1 : -1);
            A.y += ty * shift * (A.side >= 0 ? 1 : -1);
          }
        }
      }
    }
  }

  for (const L of labels) {
    const px = L.sx + L.nx * 8,
      py = L.sy + L.ny * 8;
    hctx.save();
    hctx.globalAlpha = 0.8;
    hctx.strokeStyle = "rgba(220,230,255,0.6)";
    hctx.lineWidth = 1;
    hctx.beginPath();
    hctx.moveTo(L.sx, L.sy);
    hctx.lineTo(px, py);
    hctx.lineTo(L.x, L.y);
    hctx.stroke();
    hctx.restore();
    drawTag(hctx, L.text, L.x + 6, L.y);
  }

  drawLegend(hctx, w, h);
  hctx.restore(); // вернул систему координат к верхнему левому углу (DPR учтён)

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

    hctx.fillStyle = "rgba(15,25,60,0.8)";
    hctx.strokeStyle = "rgba(130,150,230,0.5)";
    hctx.lineWidth = 1;
    // roundRect может отсутствовать в некоторых окружениях — fallback на rect
    if (hctx.roundRect) {
      hctx.beginPath();
      hctx.roundRect(x - wBox / 2, y - hBox - 10, wBox, hBox, 8);
      hctx.fill();
      hctx.stroke();
    } else {
      hctx.fillRect(x - wBox / 2, y - hBox - 10, wBox, hBox);
      hctx.strokeRect(x - wBox / 2, y - hBox - 10, wBox, hBox);
    }

    hctx.fillStyle = "#eaf0ff";
    hctx.fillText(label, x - m.width / 2, y - hBox / 2 - 2);
    hctx.restore();
  }
}

// Рисование — нижняя (правая) сцена
function drawGeo(t) {
  const { ctx: gctx, w, h } = ensureCanvasScaled(gc);
  gctx.clearRect(0, 0, w, h);
  gctx.fillStyle = "#0c1228";
  gctx.fillRect(0, 0, w, h);

  const useKepler = modelSel && modelSel.value === "kepler";
  const A = MOON_BY_KEY[obsSel?.value || "Pr"];
  const B = MOON_BY_KEY[objSel?.value || "Tr"];
  if (!A || !B) return;

  const maxR = (A.a * (1 + (A.e || 0)) + B.a * (1 + (B.e || 0))) * 1.05;
  const AU = scaleFor(gc, maxR);
  const cx = w / 2,
    cy = h / 2;

  const pA = moonPos(A, t, useKepler);
  const pB = moonPos(B, t, useKepler);
  const rel = { x: pB.x - pA.x, y: pB.y - pA.y };

  // телеметрия
  const rho = Math.hypot(rel.x, rel.y);
  const MOTION_DT = 0.25;
  const pAprev = moonPos(A, t - MOTION_DT, useKepler);
  const pBprev = moonPos(B, t - MOTION_DT, useKepler);
  const relPrev = { x: pBprev.x - pAprev.x, y: pBprev.y - pAprev.y };
  let angNow = Math.atan2(rel.y, rel.x),
    angPrev = Math.atan2(relPrev.y, relPrev.x);
  let d = angNow - angPrev;
  while (d <= -Math.PI) d += TAU;
  while (d > Math.PI) d -= TAU;
  let angDeg = (angNow * 180) / Math.PI;
  if (angDeg < 0) angDeg += 360;
  if (rhoEl) rhoEl.textContent = rho.toFixed(3);
  if (lambdaEl) lambdaEl.textContent = angDeg.toFixed(1);
  if (motionEl) motionEl.textContent = d < 0 ? "ретроградное" : "прямое";

  // сетка
  gctx.save();
  gctx.translate(cx, cy);
  gctx.globalAlpha = 0.25;
  gctx.strokeStyle = "#2a3a76";
  gctx.lineWidth = 1;
  for (const r of [maxR / 3, (2 * maxR) / 3, maxR]) {
    gctx.beginPath();
    gctx.arc(0, 0, r * AU, 0, TAU);
    gctx.stroke();
  }
  gctx.restore();

  // след
  if (trail.length) {
    gctx.save();
    gctx.translate(cx, cy);
    gctx.globalAlpha = 0.9;
    gctx.lineWidth = 1;
    gctx.strokeStyle = "rgba(240,240,240,0.9)";
    gctx.beginPath();
    gctx.moveTo(trail[0].x * AU, trail[0].y * AU);
    for (let i = 1; i < trail.length; i++)
      gctx.lineTo(trail[i].x * AU, trail[i].y * AU);
    gctx.stroke();
    gctx.restore();
  }

  // точки
  gctx.save();
  gctx.translate(cx, cy);
  gctx.fillStyle = A.color || "#d7e6ff";
  gctx.beginPath();
  gctx.arc(0, 0, 4, 0, TAU);
  gctx.fill();
  gctx.fillStyle = B.color || "#e6f0ff";
  gctx.beginPath();
  gctx.arc(rel.x * AU, rel.y * AU, 4, 0, TAU);
  gctx.fill();
  gctx.restore();

  // путь
  if (pathEnabled && pathGeo.length) {
    gctx.save();
    gctx.translate(cx, cy);
    gctx.globalAlpha = 0.95;
    gctx.lineWidth = 2;
    gctx.strokeStyle = "#ffffff";

    // НИЖЕ — сглаженная отрисовка
    if (pathGeo.length === 1) {
      // всего одна точка — просто рисуем её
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

        // контрольная точка = текущая точка
        const cpx = p0.x * AU;
        const cpy = p0.y * AU;

        // конечная точка сегмента = середина между p0 и p1
        const endx = (p0.x + p1.x) * 0.5 * AU;
        const endy = (p0.y + p1.y) * 0.5 * AU;

        gctx.quadraticCurveTo(cpx, cpy, endx, endy);
      }

      // замыкаем на последнюю точку, чтобы хвост не обрезался
      const last = pathGeo[pathGeo.length - 1];
      const prev = pathGeo[pathGeo.length - 2];
      gctx.quadraticCurveTo(prev.x * AU, prev.y * AU, last.x * AU, last.y * AU);

      gctx.stroke();
    }

    gctx.restore();
  }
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

// Скриншот
// =============================================================================
// СКРИНШОТ БЕЗ БИБЛИОТЕК
// =============================================================================

// Скриншот
// =============================================================================
// СКРИНШОТ БЕЗ БИБЛИОТЕК
// =============================================================================

// Берём текущий canvas и "приводим" его к экранному размеру (убираем dpr-раздувание)
function grabCanvasSnapshot(canvasEl) {
  const rect = canvasEl.getBoundingClientRect();

  // создаём временный холст размеров в CSS-пикселях (что человек реально видит)
  const temp = document.createElement("canvas");
  temp.width = Math.round(rect.width);
  temp.height = Math.round(rect.height);

  const tctx = temp.getContext("2d");

  // Рисуем в temp оригинальный холст, рескейлим если retina
  tctx.drawImage(
    canvasEl,
    0,
    0,
    canvasEl.width,
    canvasEl.height,
    0,
    0,
    temp.width,
    temp.height
  );

  return {
    w: temp.width,
    h: temp.height,
    img: temp,
  };
}

// Берём сразу обе сцены (для режима "both")
function grabBothSnapshots() {
  const snapA = grabCanvasSnapshot(hc); // верхняя сцена
  const snapB = grabCanvasSnapshot(gc); // нижняя сцена

  return {
    totalW: Math.max(snapA.w, snapB.w),
    totalH: snapA.h + 24 + snapB.h, // 24 px зазор между сценами
    snapA,
    snapB,
  };
}

// рисуем рамку с красивыми скруглёнными углами
function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// основная генерация PNG
// основная генерация PNG
async function makeScreenshot() {
  // 1. какую сцену сохраняем
  const modeSel = document.getElementById("sceneSelect");
  const mode = modeSel ? modeSel.value : "heliocentric";

  let singleScene = true;
  let snap = null; // снимок одной сцены
  let both = null; // снимок двух сцен

  if (mode === "both") {
    singleScene = false;
    both = grabBothSnapshots();
  } else {
    const srcCanvas = mode === "geocentric" ? gc : hc;
    snap = grabCanvasSnapshot(srcCanvas);
  }

  // 3. соберём данные для текста
  const title = "Нептун и его спутники";

  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const timestamp = `${pad(now.getDate())}.${pad(
    now.getMonth() + 1
  )}.${now.getFullYear()}, ${pad(now.getHours())}:${pad(
    now.getMinutes()
  )}:${pad(now.getSeconds())}`;

  const modelText = modelSel
    ? modelSel.options[modelSel.selectedIndex].textContent.trim()
    : "";

  const zoomText =
    mode === "heliocentric"
      ? `масштаб: ${helioZoom.toFixed(1)}×`
      : `масштаб: 1×`;

  const obsVal = obsSel
    ? obsSel.options[obsSel.selectedIndex].textContent.trim()
    : "";
  const objVal = objSel
    ? objSel.options[objSel.selectedIndex].textContent.trim()
    : "";
  const rhoVal = rhoEl ? rhoEl.textContent.trim() : "—";
  const lambdaVal = lambdaEl ? lambdaEl.textContent.trim() : "—";
  const motionVal = motionEl ? motionEl.textContent.trim() : "—";

  const footerText = "Учебный проект — Нептун и спутники";

  // 4. размеры финального изображения
  const PAD_X = 24;
  const PAD_TOP = 36;

  const LINE_GAP = 6;

  const HEADER_H = 20 + 14 + 18; // шапка

  const SCENE_GAP_TOP = 16;
  const SCENE_GAP_BOTTOM = 20; // между сценой и инфоблоком
  const SCENE_BETWEEN_GAP = 24; // между двумя сценами

  const INFO_LINE_H = 16;
  const INFO_BLOCK_LINES = 5;
  const INFO_BLOCK_H = INFO_BLOCK_LINES * INFO_LINE_H + 8;

  const EXTRA_BOTTOM_PADDING = 24;
  const FOOTER_H = 20;

  // ширина карточки
  const CARD_WIDTH = Math.max(
    (singleScene ? snap.w : both.totalW) + PAD_X * 2,
    800
  );

  // высота карточки
  const sceneBlockHeight = singleScene ? snap.h : both.totalH; // обе сцены подряд + зазор

  const CARD_HEIGHT =
    PAD_TOP +
    HEADER_H +
    SCENE_GAP_TOP +
    sceneBlockHeight +
    SCENE_GAP_BOTTOM +
    INFO_BLOCK_H +
    EXTRA_BOTTOM_PADDING +
    FOOTER_H +
    16;

  // создаём итоговый canvas
  const out = document.createElement("canvas");
  out.width = CARD_WIDTH;
  out.height = CARD_HEIGHT;
  const ctx = out.getContext("2d");

  // фон всего кадра
  ctx.fillStyle = "#0c1228";
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // карточка
  const CARD_RADIUS = 14;
  ctx.save();
  drawRoundedRect(ctx, 8, 8, CARD_WIDTH - 16, CARD_HEIGHT - 16, CARD_RADIUS);
  ctx.fillStyle = "#0f1630";
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = "rgba(120,150,255,0.2)";
  ctx.stroke();
  ctx.restore();

  const innerX = 8 + PAD_X;
  let cursorY = 8 + PAD_TOP;

  // ===== HEADER =====
  ctx.fillStyle = "#ffffff";
  ctx.font = "16px system-ui, -apple-system, Segoe UI, Roboto, Arial";
  ctx.fillText(title, innerX, cursorY);

  cursorY += 18;
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.font = "13px system-ui, -apple-system, Segoe UI, Roboto, Arial";
  ctx.fillText(timestamp, innerX, cursorY);

  cursorY += 20;
  ctx.fillStyle = "#ffffff";
  ctx.font = "13px system-ui, -apple-system, Segoe UI, Roboto, Arial";

  const modelStr = `Модель: ${modelText}`;
  const zoomStr = zoomText;
  ctx.fillText(modelStr, innerX, cursorY);

  const modelWidth = ctx.measureText(modelStr).width;
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.fillText(zoomStr, innerX + modelWidth + 20, cursorY);

  // подпись первой сцены
  cursorY += 24;
  ctx.fillStyle = "rgba(200,205,230,0.6)";
  ctx.font = "12px system-ui, -apple-system, Segoe UI, Roboto, Arial";

  // параметры для выравнивания сцены по центру с оптической коррекцией
  const sceneAvailableLeft = innerX;
  const sceneAvailableRight = CARD_WIDTH - innerX - 24; // симметричная визуальная "подушка"
  const sceneAvailableWidth = sceneAvailableRight - sceneAvailableLeft;
  const OPTICAL_SHIFT = 12; // центрировал Канвансы, визуально они выглядят ровно

  if (singleScene) {
    const sceneLabel =
      mode === "geocentric"
        ? "Относительная траектория (B − A)"
        : "Гелиоцентрическая сцена";
    ctx.fillText(sceneLabel, innerX, cursorY);

    // от подписи до канваса
    cursorY += SCENE_GAP_TOP + 12;

    // позиция сцены по X с учётом оптического сдвига
    const sceneOffsetX =
      sceneAvailableLeft +
      (sceneAvailableWidth - snap.img.width) / 2 +
      OPTICAL_SHIFT;

    // рисуем сцену
    ctx.drawImage(snap.img, sceneOffsetX, cursorY);

    // после сцены → вниз
    cursorY += snap.h + SCENE_GAP_BOTTOM + 20;
  } else {
    // обе сцены
    // ===== первая сцена =====
    ctx.fillText("Гелиоцентрическая сцена", innerX, cursorY);

    cursorY += SCENE_GAP_TOP + 12;

    const sceneOffsetX_A =
      sceneAvailableLeft +
      (sceneAvailableWidth - both.snapA.img.width) / 2 +
      OPTICAL_SHIFT;

    ctx.drawImage(both.snapA.img, sceneOffsetX_A, cursorY);

    cursorY += both.snapA.h + SCENE_BETWEEN_GAP;

    // ===== вторая сцена =====
    ctx.fillText("Относительная траектория (B − A)", innerX, cursorY);

    cursorY += 12;

    const sceneOffsetX_B =
      sceneAvailableLeft +
      (sceneAvailableWidth - both.snapB.img.width) / 2 +
      OPTICAL_SHIFT;

    ctx.drawImage(both.snapB.img, sceneOffsetX_B, cursorY);

    cursorY += both.snapB.h + SCENE_GAP_BOTTOM + 20;
  }

  // ===== INFO BLOCK =====
  ctx.fillStyle = "#ffffff";
  ctx.font = "13px system-ui, -apple-system, Segoe UI, Roboto, Arial";
  ctx.fillText(`Наблюдатель A: ${obsVal}`, innerX, cursorY);
  cursorY += INFO_LINE_H;

  ctx.fillText(`Объект B: ${objVal}`, innerX, cursorY);
  cursorY += INFO_LINE_H;

  ctx.fillText(`ρ(A−B): ${rhoVal} Rᴺ`, innerX, cursorY);
  cursorY += INFO_LINE_H;

  ctx.fillText(`λ: ${lambdaVal}°`, innerX, cursorY);
  cursorY += INFO_LINE_H;

  ctx.fillText(`Движение: ${motionVal}`, innerX, cursorY);
  cursorY += INFO_LINE_H + LINE_GAP;

  cursorY += 20; // воздух перед футером

  // ===== FOOTER =====
  ctx.fillStyle = "rgba(255,255,255,0.6)";
  ctx.font = "12px system-ui, -apple-system, Segoe UI, Roboto, Arial";
  const footerW = ctx.measureText(footerText).width;
  const footerY = CARD_HEIGHT - 36;
  ctx.fillText(footerText, CARD_WIDTH - 16 - footerW - 8, footerY);

  // 5. скачать PNG
  const a = document.createElement("a");
  const tsForName = now.toISOString().replace(/[:.]/g, "-");
  a.download = `neptune_${mode}_${tsForName}.png`;
  a.href = out.toDataURL("image/png");
  a.click();
}

// слушатель кнопки
const screenshotBtn = document.getElementById("screenshot");
if (screenshotBtn) {
  screenshotBtn.addEventListener("click", () => {
    makeScreenshot();
  });
}

tick();
