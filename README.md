<div align="center">

# 🎰 Lucky Draw

**A modern web-based lottery drawing application with three powerful modes.**

[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![GitHub Pages](https://img.shields.io/badge/GitHub_Pages-222222?style=for-the-badge&logo=githubpages&logoColor=white)](https://pages.github.com/)

<br>

[![License](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](#license)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen?style=flat-square)](#contributing)

<br>

**[Live Demo](https://scmlewis.github.io/lottery_tool/)** · **[Report Bug](https://github.com/scmlewis/lottery_tool/issues)** · **[Request Feature](https://github.com/scmlewis/lottery_tool/issues)**

</div>

---

## Features

### 🎡 Wheel Mode
- Create a lucky wheel with custom items
- Spin and draw random winners
- Optionally remove winners after each draw
- Track winner history and session stats

### 🎲 Number Mode
- Draw random numbers within a custom range (zero and negatives supported)
- Adjustable quantity slider (1–20) for batch draws
- Exclude previously drawn numbers — persisted across reloads
- Individual number reveal animations
- Save draws to a batch history and copy results

### 👥 Group Mode
- Divide people into groups with two strategies:
  - **By Size** — each group gets up to N members (remainder in the last group)
  - **By Count** — divide into K balanced groups
- Shuffle members before grouping
- Custom group names (optional)
- Copy group lists or export as CSV
- Visual group cards with colored headers

### ✨ Across All Modes
- 🌙 Dark glassmorphism theme with per-mode accent colors
- 📱 Fully responsive design
- 💾 LocalStorage persistence for contestants, winners, batches, activities, drawn numbers, groups, and settings
- ⚡ Smooth animations and transitions
- 🖥️ Fullscreen display mode with auto-hidden cursor
- ⏱️ Optional auto-advance that dismisses the winner overlay after a set delay
- 🔊 Sound effects and confetti, individually toggleable
- 🎨 Material Symbols icons and Plus Jakarta Sans typography

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Framework** | React 19 |
| **Language** | TypeScript (strict) |
| **Styling** | Tailwind CSS 3 + a small amount of custom CSS for confetti/scrollbars |
| **Build** | Vite 6 |
| **Animation** | Motion (Framer Motion) |
| **Wheel Rendering** | SVG |
| **Audio** | Web Audio API (synthesized tones, no audio assets) |
| **Persistence** | LocalStorage |
| **Hosting** | GitHub Pages (via GitHub Actions) |

---

## Quick Start

**[Open the app](https://scmlewis.github.io/lottery_tool/)** in any modern browser — no installation required!

1. **Wheel Mode** → Add items, click **Spin Wheel**
2. **Number Mode** → Set range and quantity, click **Draw Numbers**
3. **Group Mode** → Add members, choose strategy, click **Organize Assembly**

### Local Development

```bash
# Clone the repository
git clone https://github.com/scmlewis/lottery_tool.git
cd lottery_tool

# Install dependencies
npm install

# Start the dev server (http://localhost:3000)
npm run dev
```

### Production Build

```bash
npm run build    # type-check, then build to dist/
npm run preview  # serve the production build locally
```

---

## Project Structure

```
lottery_tool/
├── index.html
├── src/
│   ├── main.tsx              # React entry point
│   ├── App.tsx               # App shell, navigation, persisted state
│   ├── index.css             # Tailwind entry + confetti/scrollbar styles
│   ├── types.ts              # Shared domain types
│   ├── state.ts              # Settings load/save and safe JSON parsing
│   ├── storageKeys.ts        # Single source of truth for LocalStorage keys
│   ├── utils.ts              # Activity feed helpers
│   ├── components/
│   │   ├── DashboardView.tsx
│   │   ├── WheelView.tsx
│   │   ├── NumberView.tsx
│   │   ├── GroupView.tsx
│   │   └── SettingsDrawer.tsx
│   └── hooks/
│       ├── usePersistedState.ts
│       ├── useDisplayMode.ts
│       ├── useSoundEffects.ts
│       └── useConfetti.ts
├── vite.config.ts
├── tailwind.config.js
├── tsconfig.json
└── .github/workflows/deploy.yml
```

---

## Verification

There is no automated test suite yet. The checks currently available are:

```bash
npm run lint     # tsc --noEmit
npm run build    # tsc && vite build
```

CI runs `npm ci` and `npm run build` on every push to `main`, then deploys `dist/` to GitHub Pages.

---

## Browser Compatibility

| Browser | Version |
|---------|---------|
| Chrome / Edge | 88+ |
| Firefox | 85+ |
| Safari | 14+ |

---

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## License

This project is open source and available under the [MIT License](LICENSE).

---

<div align="center">

**Built with ❤️ for random selection and group division tasks.**

</div>
