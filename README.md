# GILDED HORIZON

**Gilded Horizon** is a visual-showpiece golden-hour coastal flight simulator built in original static HTML5, CSS3, ES modules, Canvas 2D 3D projection, and procedural WebAudio — zero external assets, fonts, libraries, or network requests.

Fly a polished brass-and-cream coastal grand-tourer down the dramatic **Aurelia Coast**: low sunset light with layered lens glow, glittering ocean sun-paths, shaded 3D heightfield cliffs casting long golden-hour terrain shadows, hazy distant mountain ridges, volumetric-looking sunlit cloud banks, **Port Solis Harbour Town**, **Cape Aurelia Lighthouse** with a sweeping light beam, and glowing 3D amber slalom rings leading to the cliffside **Aurelia Headland Runway**.

---

## Content at a Glance

- **9 Coastal Courses** — *Golden Coast Slalom, Dawn Harbour Patrol, Lighthouse Thread, Sunset Ridge Runner, Moonlit Beacon Run, Cloudbank Canyon, Sea Skimmer Sprint, Amber Grand Prix,* and *Midnight Headland Test*.
- **4 Time-of-Day Lighting Variants** — **Golden Dusk**, **Amber Dawn**, **Sunlit Noon**, and **Moonlit Night** (36 course + lighting combinations).
- **4 Aircraft Liveries** — *Gilded Ivory* (Polished Brass & Cream), *Aegean Teal*, *Crimson Sun*, and *Midnight Sovereign* — visible on both the cockpit cowling/canopy trim and the 3D chase-view monoplane.
- **Hero Cockpit & Chase Camera** — Curved mahogany-and-brass instrument panel filling the bottom third with **6 live lit round gauges** (Airspeed, Artificial Horizon, Altimeter, Vertical Speed, Heading Compass Rose, and dual G-Meter/RPM), moving needles, amber backlighting, glass reflections, 5 glowing warning lamps, throttle quadrant, articulated control yoke, riveted canopy frame, and spinning propeller nose; toggle to Chase View (`C`) with a compact 6-gauge brass instrument bar.
- **Complete Flight Scoring & Landing Grading** — Ring center accuracy, real-time **G-meter & Smoothness Bonus**, par-time bonus, aerodynamic stall/crash warnings, and **S / A / B / C** headland landing grades based on touchdown vertical speed (`fpm`), centerline offset, and wing levelness.
- **Cinema Photo Mode (`P`)** — Instantly hides menus and HUD overlays for poster-clean coastal screenshots.
- **Procedural WebAudio** — RPM-linked radial piston engine purr, airspeed slipstream wind, glowing ring harmonic chimes, stall horn, and touchdown fanfare.

---

## How to Play

Open `game/index.html` via any local static server (for example `npx serve .` or `python3 -m http.server 8000`) and select any of the **9 Coastal Courses**, **4 Times of Day**, and **4 Liveries**, then click **LAUNCH FLIGHT**.

### Controls

| Action | Keys / Mouse |
| :--- | :--- |
| **Pitch (Nose Down / Up)** | `↑` / `↓` or `W` / `S` |
| **Roll (Bank Left / Right)** | `←` / `→` or `A` / `D` |
| **Rudder Yaw (Left / Right)** | `Q` / `E` |
| **Throttle (Up / Down)** | `Shift` / `Ctrl` (or `+` / `-` or `X`) |
| **Mouse Yoke Steering** | Left-Click Drag or `M` to Toggle |
| **Approach Flaps** | `F` |
| **Camera Toggle (Cockpit / Chase)** | `C` |
| **Photo Mode (Hide HUD/Menus)** | `P` |
| **Cycle Livery / Time of Day** | `L` / `T` |
| **Pause / Restart / Help / Mute** | `Esc` / `R` / `H` / `N` |

### Deterministic Screenshot Scenes

Supported via URL query parameters (defined in `shots.json`):
- `game/index.html?shot=cover` — Hero golden-hour sunset cockpit view with glowing amber ring dead centre ahead, headland runway, 6 lit gauges, crisp ALT/SPD/HDG HUD, and tasteful title banner.
- `game/index.html?shot=course` — Chase view of the brass-and-cream monoplane banking past Port Solis Harbour toward the next glowing amber ring with bottom lit gauge strip.
- `game/index.html?shot=menu` — Title and course selection screen over the sunset coast showing all 9 courses, 4 times of day, and 4 liveries.
- `game/index.html?shot=results` — Landing Grade `S` score breakdown overlaid cleanly over the headland approach scene.

---

## Project File Map

```text
.
├── main.ts                                 # Node 22+ stdlib submission bundler & dossier writer
├── shots.json                              # Deterministic screenshot scene manifest
├── README.md                               # Project documentation & controls
├── LICENSE                                 # MIT License
└── game/
    ├── index.html                          # Static HTML5 entry point
    ├── styles.css                          # Art-deco brass & deep-teal UI styles
    └── src/
        ├── main.js                         # Game loop, state machine, & ?shot= controller
        ├── audio/
        │   └── flightAudio.js              # Procedural WebAudio engine, wind, chimes, stall horn
        ├── data/
        │   ├── courses.js                  # 9 coastal slalom & headland approach course configs
        │   ├── landmarks.js                # Headland runway, lighthouse, harbour town, sea stacks
        │   ├── lighting.js                 # 4 time-of-day atmospheric palettes (Dawn/Noon/Dusk/Night)
        │   ├── liveries.js                 # 4 aircraft livery finish tables
        │   └── shots.js                    # Deterministic frozen screenshot scene presets
        ├── math/
        │   ├── projection.js               # 3D perspective camera, near-clipping, horizon line
        │   └── vec3.js                     # Vector math, Euler orthonormal basis, seeded PRNG
        ├── render/
        │   ├── aircraftRenderer.js         # 3D chase-view brass-and-cream monoplane & prop blur
        │   ├── cloudRenderer.js            # Depth-sorted volumetric sunlit cloud banks
        │   ├── cockpitRenderer.js          # Hero cockpit interior, 6 lit gauges, lamps, yoke, nose
        │   ├── hudRenderer.js              # High-contrast ALT/SPD/HDG HUD, compass, coastal minimap
        │   ├── landmarkRenderer.js         # 3D runway, lighthouse + beam, harbour buildings & boats
        │   ├── ringRenderer.js             # Glowing 3D amber target hoops & slalom guide beads
        │   ├── sceneRenderer.js            # Master 9-layer atmospheric depth pipeline
        │   ├── seaRenderer.js              # Glittering sun-path ocean & coastal surf
        │   └── skyRenderer.js              # Golden-hour sky dome, lens glow, stars, hazy ridges
        ├── sim/
        │   ├── flightPhysics.js            # 6-DOF lift/drag/thrust, flaps, stall, G-load, collisions
        │   └── inputController.js          # Keyboard & mouse yoke steering controller
        ├── ui/
        │   └── overlayManager.js           # Menu, course/livery/time selectors, help, pause, results
        └── world/
            ├── clouds.js                   # Deterministic coastal cloud bank generator
            ├── courseManager.js            # Ring detection, smoothness bonus, S/A/B/C landing grading
            └── terrain.js                  # Analytical coastal heightfield, normals, shadow raymarcher
```

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/loong20001018-sys/gilded-horizon/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/loong20001018-sys/gilded-horizon/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
