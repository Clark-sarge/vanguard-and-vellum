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

1. **Level 1: The Fertile Basin (Ready / Playable)** — 2 factions, 8 provinces, introductory troop mobilization and border assault.
2. **Level 2: Iron & Grain (In Development)** — 14 provinces, infrastructure building, and manpower caps.
3. **Level 3: The Shattered Archipelago** — Naval transport, straits, and island choke points.
4. **Level 4: Age of Scholasticism** — Full tech tree progression and asymmetric AI factions.
5. **Level 5: Total Hegemonica** — Procedural continents, world wonders, and multi-agent AI tournament mode.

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

---

## 🤖 Community Extensibility & Agent Protocol

Community contributions and custom mods are encouraged:
- **Map & Scenario Manifests:** Located in `/data/scenarios/` as JSON definitions.
- **Custom AI Agents:** Implement the `VanguardAgent` interface in `/js/ai-bot.js` to create automated bots.

---

## 📄 License

Open source under the [MIT License](LICENSE).
