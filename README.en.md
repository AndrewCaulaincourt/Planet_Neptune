# Neptune Orbital Studio (`Planet_Neptune`)

[Русский](README.md) | **English**

**Live Demo (GitHub Pages):** https://andrewcaulaincourt.github.io/Planet_Neptune/

Interactive 3D WebGL and 2D Keplerian visualization studio for the **Neptune** system, its **5 rings**, and all **16 known moons**, rendered against a real **ICRS J2000** celestial sphere.

Built with vanilla **HTML5 / CSS3 / JavaScript + Three.js (WebGL)** with zero build tools or backend dependencies — runs directly on GitHub Pages or via any local static HTTP server.

---

## Features

### Four Studio Views
- **3D Kepler (WebGL)** — interactive three-dimensional Neptune system with a `28.32°` axial tilt, atmospheric Fresnel rim, 5 planetary rings, and 16 moons.
- **2D Orbital Plane** — top-down Neptunocentric view supporting both circular and elliptical Keplerian models, ultra-zoom up to `1000×` (down to Neptune's true `1 Rᴺ` disk inside the ring system), and interactive ring hover labels.
- **Relative Trajectory `B − A`** — motion of any object `B` in the reference frame of observer `A`, featuring a continuous trail, `N`-day trajectory forecast, and live telemetry for distance `ρ(A−B)`, longitude `λ`, and apparent direction (prograde / retrograde).
- **Split Studio `3×`** — simultaneous side-by-side view of all three scenes (`3D WebGL` + `2D Plane` + `B − A Trajectory`).

### True 1:1 Physical Scale & 3D Graphics
- **True 1:1 Physical Scale (enabled by default)** — accurate physical radii for all 16 moons (`7 km` to `1,353 km` relative to `Rᴺ = 24,622 km`) and true orbital radii, with a live toggle to switch to overview scale in the **Layers** panel.
- **64-bit Floating Origin + Dynamic `camera.near`** — the entire system is shifted in 64-bit JavaScript so the focused body always sits at WebGL `(0, 0, 0)`, eliminating `float32` vertex jitter even on **S/2021 N 1** (`2,059 Rᴺ`, radius `7 km`).
- **Anti-Aliased Comet-Tail Orbits** — replaces 1-pixel WebGL lines with a screen-space shader ribbon displaying a smooth comet-tail gradient trailing behind each moon; the orbit fades out cleanly upon focusing/zooming in and smoothly reappears when zooming back out.
- **Unique 3D Moon Models & Physical Spin Kinematics**:
  - **Neptune** (`3d/neptune.glb`) — `16.11 h` rotation around its `28.32°` axis.
  - **Triton** (`3d/moons/triton_albedo.webp`, `triton_normal.webp`) — high-tessellation sphere with a seamless Voyager 2 global surface map, scale-invariant tangent-space normal relief (cantaloupe terrain, southern nitrogen frost cap), dual-layer tenuous nitrogen-methane limb atmosphere halo, and synchronous retrograde spin (`5.8769 d`).
  - **15 Inner & Outer Moons** — bespoke procedural geodesic 3D models with impact craters, ridges, and micro-regolith shading (tidal locking + libration for the 7 inner moons, `11.594 h` spin for Nereid, and tumbling rotation for outer irregular bodies).

### Real J2000 Celestial Sphere
- **41,411 real stars** from the Hipparcos / Tycho-2 catalog (`m ≤ 8.0`) with physically based `B−V` color temperatures and Pogson magnitude scaling.
- **4K Milky Way panorama** (`3d/milkyway_j2000.webp`, Gaia DR2) analytically aligned in the shader with the starfield.
- **88 IAU constellations** (toggleable in Layers) in J2000 ecliptic coordinates (`ε = 23.439°`).

### High-Resolution PNG Export (`2× Retina`)
- Exports studio observatory posters at **`2400–2776 px`** (`2× Retina`) with context-aware telemetry cards across all 5 modes: **3D WebGL**, **2D Plane**, **B − A Trajectory**, **Dual 2D**, and **All 3 Scenes (Split)**.
- Uses supersampled offscreen rendering so even hidden tabs export cleanly at full resolution without layout flicker.

---

## Implemented Moons (16 Satellites)

Distances are measured in Neptune equatorial radii (`1 Rᴺ = 24,622 km`), and time is measured in Earth days. Orbital parameters use proper mean elements (all 16 moons satisfy Kepler's Third Law within `0.26%`; maximum Kepler equation solver residual $|E - e\sin E - M|$ is $4.4 \times 10^{-16}$).

| Moon | Code | `a` (km) | `a` (`Rᴺ`) | Period `P` (d) | `e` | Inclination `i` | Radius (km) | Class |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **Naiad** | `Най` | 48,227 | 1.96 | 0.294 | 0.0040 | 4.69° | 30.2 | Inner · prograde |
| **Thalassa** | `Тал` | 50,074 | 2.03 | 0.311 | 0.0002 | 0.21° | 40.7 | Inner · prograde |
| **Despina** | `Дес` | 52,526 | 2.13 | 0.335 | 0.0002 | 0.06° | 78.0 | Inner · prograde |
| **Galatea** | `Гал` | 61,953 | 2.52 | 0.430 | 0.0002 | 0.05° | 87.4 | Inner · prograde |
| **Larissa** | `Лар` | 73,548 | 2.99 | 0.555 | 0.0010 | 0.20° | 97.0 | Inner · prograde |
| **Hippocamp** | `Гип` | 105,283 | 4.28 | 0.950 | 0.0005 | 0.06° | 17.4 | Inner · prograde |
| **Proteus** | `Про` | 117,647 | 4.78 | 1.1223 | 0.0005 | 0.08° | 210.0 | Inner · prograde |
| **Triton** | `Три` | 354,759 | 14.41 | −5.8769 | 0.00002 | 156.8° | 1,353.4 | Major · retrograde |
| **Nereid** | `Нер` | 5,513,400 | 223.9 | 360.13 | 0.7500 | 5.8° | 178.5 | Irregular · prograde |
| **Halimede** | `Хал` | 16,590,500 | 673.8 | −1,879 | 0.5210 | 119.6° | 31.0 | Irregular · retrograde |
| **Sao** | `Сао` | 22,239,900 | 903.3 | 2,919 | 0.2960 | 50.2° | 22.0 | Irregular · prograde |
| **S/2002 N 5** | `02N5` | 23,414,700 | 951.0 | 3,151 | 0.4330 | 46.3° | 11.5 | Irregular · prograde |
| **Laomedeia** | `Лао` | 23,499,900 | 954.4 | 3,168 | 0.4190 | 36.9° | 21.0 | Irregular · prograde |
| **Psamathe** | `Псам` | 47,646,600 | 1,935.1 | −9,149 | 0.4130 | 127.8° | 19.0 | Irregular · retrograde |
| **Neso** | `Нес` | 49,897,800 | 2,026.6 | −9,805 | 0.4550 | 128.4° | 30.0 | Irregular · retrograde |
| **S/2021 N 1** | `21N1` | 50,700,200 | 2,059.1 | −10,043 | 0.5030 | 135.2° | 7.0 | Irregular · retrograde |

---

## Project Structure

```text
Planet_Neptune/
├── index.html                                # Studio layout (4 views, catalog, inspector, layers)
├── reset.css                                 # CSS reset
├── style.css                                 # Studio theme, custom dropdowns, responsive layout
├── script.neptune.js                         # 2D engine, 16-moon data, B−A trajectory, UI, 2× PNG export
├── script.kepler.elements.real.js            # 3D Keplerian elements (i, Ω, ω, M0)
├── script.stars.j2000.js                     # Compact catalog of 41,411 J2000 stars + 88 IAU constellations
├── script.neptune.three.standalone.v3.1.js   # 3D WebGL scene, Floating Origin, shaders, procedural moon sculptor
└── 3d/
    ├── neptune.glb                           # Neptune 3D model (172 KB)
    ├── milkyway_j2000.webp                   # 4K Gaia DR2 Milky Way panorama (1.5 MB)
    └── moons/
        ├── triton_albedo.webp                # Voyager 2 global surface albedo map of Triton (206 KB)
        └── triton_normal.webp                # Tangent-space surface normal map of Triton (258 KB)
```

---

## Running Locally

Because WebGL loads local `.glb` models and `.webp` textures, serve the repository through a local HTTP server rather than opening `index.html` over `file://`:

```bash
git clone https://github.com/AndrewCaulaincourt/Planet_Neptune.git
cd Planet_Neptune
python3 -m http.server 8080
```

Then open `http://localhost:8080` in your browser.

---

## 3D Controls

- **Left-drag** — orbit camera around the focused body
- **Mouse wheel / pinch** — logarithmic zoom in and out
- **Right-drag or `Shift` + Left-drag** — pan camera
- **Click a moon (in 3D or in the sidebar catalog)** — smooth fly-to transition with automatic orbit-line fade
- **Double-click canvas** — reset to inner moons overview
