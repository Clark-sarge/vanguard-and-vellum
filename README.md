# Vanguard & Vellum ⚔️📜

A grand strategy web game combining the fast-paced territorial conquest of *Risk* with the deep civilization empire-building of Sid Meier's *Civilization*.

Built from the ground up with a decoupled headless state machine, enabling seamless play by both human tacticians and autonomous AI agents.

[![License: MIT](https://img.shields.io/badge/License-MIT-gold.svg)](https://opensource.org/licenses/MIT)

---

## 🌟 Core Game Pillars

- **The Vanguard (Risk Combat & Expansion):** March battalions across interconnected province networks. Garrison borders, conquer enemy capitals, and leverage terrain choke points.
- **The Vellum (Civilization Tech & Economy):** Harvest Food, Ore, and Gold. Construct infrastructure like Granaries and Foundries. Research military and civil technologies.
- **First-Class AI Support:** The `/js/engine.js` state machine operates independently of DOM or Canvas renderers, exposing a clean JSON protocol for automated heuristic or LLM agents.

---

## 🗺️ Campaign Progression Roadmap

1. **Level 1: The Fertile Basin (Enhanced / Playable)** — 4 factions, 16 provinces, randomized balanced openings, friendly troop movement, animated assaults, and synthesized sound.
2. **Level 2: Iron & Grain** — Open `iron.html` for the 24-province campaign. Use the field guide to review supply, scouting and both victory paths. Saves are browser-local and separate from Level 1.
3. **Level 3: The Shattered Archipelago** — Open `archipelago.html` to command 30 provinces, trade convoys and fleets against two naval powers. See the in-game sailing guide for all three victory paths.
4. **Level 4: Age of Scholasticism (Wireframe)** — Planned tech tree progression and asymmetric AI factions.
5. **Level 5: Total Hegemonica (Wireframe)** — Planned procedural continents, world wonders, and multi-agent AI tournament mode.

Levels 1 and 2 are playable. Levels 3–5 remain design outlines.

---

## 🚀 Quick Start (Local Play)

Because Vanguard & Vellum is built with standard HTML5, CSS3, and JavaScript, you can run it locally with any static web server:

```bash
# Clone the repository
git clone https://github.com/Clark-sarge/vanguard-and-vellum.git
cd vanguard-and-vellum

# Serve locally (using Python, Node, or any static server)
npx serve .
# or
python3 -m http.server 8080
```

Open `http://localhost:8080` in your browser.

### Run engine tests

```bash
npm test
```

The test suite covers four-region setup, balanced randomized garrisons, reciprocal adjacency,
friendly troop movement, combat troop accounting, all-faction turn order, AI control, and victory detection.

---

## 🤖 Community Extensibility & Agent Protocol

Community contributions and custom mods are encouraged:
- **Map & Scenario Manifests:** Located in `/data/scenarios/` as JSON definitions.
- **Custom AI Agents:** Implement the `VanguardAgent` interface in `/js/ai-bot.js` to create automated bots.

---

## 📄 License

Open source under the [MIT License](LICENSE).
