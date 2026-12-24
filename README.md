<div align="center">

# Lucky Draw

**A fast, offline-ready, cryptographically fair randomizer workspace with three modes.**

[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![Vitest](https://img.shields.io/badge/Vitest-Tested-6E9F18?style=for-the-badge&logo=vitest&logoColor=white)](https://vitest.dev/)

**[Live Demo](https://scmlewis.github.io/lottery_tool/)** · **[Report Bug](https://github.com/scmlewis/lottery_tool/issues)** · **[Request Feature](https://github.com/scmlewis/lottery_tool/issues)**

</div>

---

## Features

### Wheel Mode
- Cryptographically fair (`crypto.getRandomValues`) spins with normalized pointer alignment
- Optional entry weights (`Alice * 3` syntax or inline `-`/`+` weight controls)
- Physics-synced peg tick audio that decelerates with the wheel
- Selectable wheel palettes (Obsidian & Gold, Jewel Carnival, High Contrast)
- Import `.txt` / `.csv` lists, save/load shared rosters, and export winner history as UTF-8 CSV
- Optional auto-remove winner after draw and configurable auto-advance countdown

### Number Mode
- Draw unbiased random numbers across ranges up to `±1,000,000,000` in $O(k)$ time & memory
- Quick presets (`6/49`, `1–100`, `Dice 1–6`, `-50..50`) and numeric quantity input (1–100)
- Exclude previously drawn numbers with live remaining-pool progress bar and one-click reset
- Optional duplicates-allowed mode (sampling with replacement)
- Exact log-space odds display (percentage + `1 in X`) that never overflows
- Save, copy, or delete individual batches

### Group Mode
- Split rosters into balanced teams **By Count** or **By Size** (up to 50 groups/members)
- Optional **Keep Apart** / **Keep Together** pair rules
- Persisted member drafts, shared rosters, and one-click **Import from Wheel**
- Post-shuffle manual member moves between groups
- Copy as plain text or Markdown, or export as Excel-safe UTF-8 BOM CSV

### Across All Modes
- Unified versioned `localStorage` workspace (`v2`) with automatic migration from `v1`
- Full workspace JSON backup & restore + Undo toast notifications for destructive actions
- Keyboard shortcuts (`Space` to spin/draw, `1`–`4` to switch views, `F` for Display Mode, `?` for shortcuts)
- Presenter / Display Mode with auto-hidden cursor and spotlight wheel stage
- Offline-ready PWA (`manifest.webmanifest` + service worker) and zero-FOUT `lucide-react` SVG icons
- Full `prefers-reduced-motion` support and accessible dialogs/focus management

---

## Local Development

```bash
npm install
npm run dev      # http://localhost:3000
```

## Verification & Quality Gates

```bash
npm run lint     # TypeScript check + ESLint (react-hooks + jsx-a11y)
npm test         # Vitest unit & React Testing Library integration suite
npm run build    # Production build to dist/
npm run format   # Format src/ with Prettier
```

CI runs `npm run lint`, `npm test`, and `npm run build` on Node 22 for every push and PR, deploying `dist/` to GitHub Pages on `main`.

---

## Project Structure

```
lottery_tool/
├── index.html
├── public/
│   ├── favicon.svg
│   ├── manifest.webmanifest
│   └── sw.js
├── src/
│   ├── main.tsx                    # Entry point + SW registration
│   ├── App.tsx                     # App shell, LazyMotion, shortcuts, dialogs
│   ├── index.css                   # Tailwind + Display Mode stage rules
│   ├── types.ts                    # Shared domain & workspace types
│   ├── grouping.ts                 # Name/weight parsing & rule-aware grouping
│   ├── storageKeys.ts              # LocalStorage keys (v2 + v1 migration)
│   ├── utils.ts                    # Activity, clipboard, reduced-motion helpers
│   ├── lib/
│   │   ├── random.ts               # CSPRNG, O(k) draw, log-space odds
│   │   ├── wheelMath.ts            # Weighted segments & normalized angle math
│   │   ├── csv.ts                  # UTF-8 BOM & formula-safe CSV builder
│   │   ├── audio.ts                # Singleton Web Audio synthesizer
│   │   └── confetti.ts             # Canvas confetti particle engine
│   ├── store/
│   │   └── workspaceStore.tsx      # Versioned Context + reducer + JSON backup
│   ├── hooks/
│   │   ├── useConfetti.ts
│   │   ├── useDisplayMode.ts
│   │   ├── useSoundEffects.ts
│   │   └── useTransientFlag.ts
│   └── components/
│       ├── DashboardView.tsx
│       ├── WheelView.tsx
│       ├── NumberView.tsx
│       ├── GroupView.tsx
│       ├── SettingsDrawer.tsx
│       └── ui/                     # ConfirmDialog, ToastProvider, Switch, RosterBar, ShortcutsModal
├── eslint.config.js
├── vite.config.ts                  # Vite + Vitest configuration
└── .github/workflows/deploy.yml    # Node 22 CI/CD pipeline
```

## License

MIT
