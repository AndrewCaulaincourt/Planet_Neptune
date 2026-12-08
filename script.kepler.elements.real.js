
// ============================================================================
// Реалистичные наклоны орбит (упрощённые средние значения) для лун Нептуна.
// Единицы: градусы для i_deg/Omega_deg/omega_deg; M0 в радианах (t=0 — как в твоей симуляции).
// Подключать ПОСЛЕ script.neptune.js
// Ключи должны совпасть с MOON_BY_KEY (проверь названия в script.neptune.js).
// Я использую сокращения: Na, Th, De, Ga, La, Hi, Pr, Tr, Nei, Ha, Sao, Lao, Psa, Nes.
// ============================================================================
(function () {
  if (!window.MOON_BY_KEY) {
    console.warn("[kepler-elements-real] MOON_BY_KEY недоступен — подключите после script.neptune.js");
    return;
  }
  const S = (k, v) => Object.assign(MOON_BY_KEY[k] || {}, v);

  // Внутренние регулярные — реальные наклоны NASA JPL (вкл. Наяду 4.69° — «танец уклонения» с Талассой)
  // и разнесённые начальные фазы M0 по окружности, чтобы луны не сбивались в кучу на старте
  S("Na",  { name:"Наяда",     i_deg:  4.69, Omega_deg: 120, omega_deg:  10, M0: 0.25 });
  S("Th",  { name:"Таласса",   i_deg:  0.21, Omega_deg: 210, omega_deg:  40, M0: 2.35 });
  S("De",  { name:"Деспина",   i_deg:  0.06, Omega_deg:  15, omega_deg:  85, M0: 4.40 });
  S("Ga",  { name:"Галатея",   i_deg:  0.05, Omega_deg: 280, omega_deg: 120, M0: 1.25 });
  S("La",  { name:"Ларисса",   i_deg:  0.20, Omega_deg: 330, omega_deg: 160, M0: 3.45 });
  S("Hi",  { name:"Гиппокамп", i_deg:  0.06, Omega_deg:  60, omega_deg: 200, M0: 5.35 });
  S("Pr",  { name:"Протей",    i_deg:  0.08, Omega_deg: 140, omega_deg: 300, M0: 0.75 });

  // Тритон — ретроградный, почти круговой, наклон ~157° к экватору Нептуна
  S("Tr",  { name:"Тритон",    i_deg: 156.8, Omega_deg:  80, omega_deg:  20, M0: 0 });

  // Нерегулярные (наклоны относительно эклиптики; для экватора Нептуна ~похоже визуально)
  S("Nei", { name:"Нереида",   i_deg:   5.8, Omega_deg: 326, omega_deg: 290, M0: 0 }); // e большая задаётся в базовых данных
  S("Ha",  { name:"Халимеда",   i_deg: 119.6, Omega_deg: 218, omega_deg:  45, M0: 0 });
  S("Sao", { name:"Сао",        i_deg:  50.2, Omega_deg:  62, omega_deg: 110, M0: 0 });
  S("N5",  { name:"S/2002 N 5", i_deg:  46.3, Omega_deg: 174, omega_deg: 185, M0: 2.15 });
  S("Lao", { name:"Лаомедея",   i_deg:  36.9, Omega_deg:  52, omega_deg: 260, M0: 0 });
  S("Psa", { name:"Псамафа",    i_deg: 127.8, Omega_deg: 130, omega_deg: 330, M0: 0 });
  S("Nes", { name:"Несо",       i_deg: 128.4, Omega_deg: 190, omega_deg:  70, M0: 0 });
  S("N1",  { name:"S/2021 N 1", i_deg: 135.2, Omega_deg: 278, omega_deg:  90, M0: 3.85 });

  console.log("[kepler-elements-real] Прописал i/Ω/ω (упрощённые реалистичные значения для 16 спутников).");
})();




