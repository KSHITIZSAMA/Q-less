# QueueEase (`Q-less`)

A virtual queue website and operations console built in vanilla HTML, CSS, and JavaScript, styled in a **dusty purple, charcoal, and gold** palette with editorial serif + tracked sans-serif typography.

## Screens

1. **Visitor Site & Live Phone App (`index.html`)**
   - Live display board hero, interactive phone replica, department selection (`General OPD`, `Cardiology`, `Pediatrics`), QR deep-link support (e.g. `index.html?dept=Cardiology#try`), optional visitor name entry, custom messages to the desk, Web Audio chime + optional browser notifications, **English / Hindi (`EN / HI`)** toggle, and Light/Dark theme toggle.
2. **Staff Admin Dashboard (`admin.html`)**
   - Demo login (`admin@citycare.in` / `admin123`), charcoal sidebar, live KPI cards, per-department **Now Serving** console with service & grace timers, search + department filters, FIFO priority queuing, walk-in form, broadcast presets, chat inbox with draft-preserving custom replies, and an audit log.
3. **Waiting-Room TV Display (`display.html`)**
   - Full-screen 3-counter live board (`Counter 1`, `Counter 2`, `Counter 3`) showing current tokens, upcoming chips, broadcast ticker, optional audio chime on token calls, fullscreen mode, and `EN / HI` toggle.

## Architecture & Files

- `tokens.css` — Color tokens, fonts, base typography, shared buttons, and animations.
- `site.css`, `admin.css`, `display.css` — Page-specific layouts and responsive rules.
- `store.js` — Shared queue state, `localStorage` + `BroadcastChannel` cross-tab sync, per-department queue advancement, FIFO priority insertion, live rolling pace calculation, and theme/toast/audio helpers.
- `i18n.js` — English and Hindi UI translation dictionary and toggle helpers.
- `script.js`, `admin.js`, `display.js` — Delegated event listeners and view rendering for each screen.

## Running & Hosting

- Open `index.html` directly in any modern browser (or serve the folder with any static server) and open `admin.html` and `display.html` in separate tabs to see live cross-tab synchronization.
- Ready for static hosting on GitHub Pages, Vercel, or Netlify with `index.html` as the root entry point.

## Next Steps for Multi-Device Production

- Replace `localStorage` + `BroadcastChannel` in `store.js` with a backend API + WebSockets/SSE (e.g., Node/Express + PostgreSQL or Supabase).
- Move staff authentication from client-side demo validation in `admin.js` to server-verified sessions/JWTs with role-based access control.
