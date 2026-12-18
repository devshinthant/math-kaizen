# Kaizen Math

A mobile-first PWA for daily olympiad-style math training: 3 timed warm-ups, 1 new idea, 1 core problem, 1 stretch problem, about 15 minutes a day.

Stack: React 19 + TypeScript + Vite 8 + vite-plugin-pwa (Workbox). Progress is stored on the device (localStorage).

## Commands

```sh
npm install
npm run dev       # dev server, also reachable from your phone on the same Wi-Fi (http://<your-mac-ip>:5173)
npm run check     # validate problems.txt and heuristics.txt
npm run smoke     # simulate placement + 30 days of sessions through the real engine
npm run build     # check + typecheck + build to dist/
npm run preview   # serve dist/ (service worker active on localhost)
```

## Install on your phone

A PWA must be served over HTTPS to install. Upload `dist/` to any static host, such as Cloudflare Pages, Netlify or GitHub Pages; paths are relative, so a subfolder works too. Then:
- **iPhone:** open the site in Safari, tap Share, then Add to Home Screen.
- **Android:** open it in Chrome and tap Install app.

After installing, the app works fully offline.

## Adding problems

Edit `src/content/problems.txt`. Each block:

```
## nt5a | NT | 4 | 1450 | mod | small
Q: Statement with $math$.
A: 42
H: Nudge (a question, no tool named)
H: Tool (name the idea)
H: Direction
H: Key step
S: Solution step
I: The reusable insight
E: 41 | off-by-one | Explanation shown when someone answers 41
```

Domains: NT, COMB, ALG, GEOM. Tiers: 1–4. A rating of around 800 + 200 × (tier − 1) fits the tier. The key idea must be an id from `src/content/heuristics.txt`. Answers are non-negative integers. `npm run check` catches mistakes.

## How it adapts

- **Ratings:** each area and each idea has an Elo-style rating. Hints reduce the credit you earn, and only the first attempt counts.
- **Weak ideas:** an idea is marked weak if you miss the problem, need the key-step hint, or pick the wrong tool. A weak idea comes back the next day as its concept card plus a problem.
- **Reviews:** missed problems return in the warm-up slot after 1, 2, 4 and 8 days (Leitner boxes).
