# AGENTS.md

Electron desktop app (electron-vite + React 19 + TS) for LAN file transfer. Early stage: no tests, no CI, no ESLint/Prettier. The renderer is a single page (incoming requests, active transfers, nearby devices).

## Commands
- `npm run dev` → `electron-vite dev -w`: `-w` rebuilds main/preload and restarts Electron on change.
- `npm run typecheck` → `typecheck:node` (main, preload, `src/core`) then `typecheck:web` (renderer), each with `--composite false`.
- `npm run build` → typecheck, then all three targets to `out/` (generated, gitignored). `npm run start` previews existing `out/` without building.
- `build:win` runs typecheck; `build:mac` / `build:linux` skip it. `build:unpack` runs `electron-builder --dir` (packaging check). `postinstall` runs `electron-builder install-app-deps`.
- There is no formatter, linter, or test runner. `npm test`, `npm run lint`, `npm run format`, and `npm run mock-peer` do not exist.

## Wiring (not obvious from filenames)
- Entrypoints: `src/main/index.ts`, `src/preload/index.ts`, `src/renderer/src/main.tsx` → `App.tsx`. Package `main` is `out/main/index.js`.
- `src/core/communication/Main.ts` self-boots the backend on `app.whenReady()` and fills the exported `api` singleton; `src/main/index.ts` imports it for that side effect. **Initialization order matters**: `api.server` must exist before `HosterOptions`/`Hoster` because `Hoster` registers its route on `api.server.app`.
- `shutdown()` in `Main.ts` stops discovery/server and resets TLS agents; `src/main/index.ts` calls it once via a guarded `before-quit`.
- State lives in `src/core/store/BackendStore.ts` (`getState` / `setState` / `subscribe`; `setState` fires all subscribers). `main` forwards changes over `IPC.stateChanged`; preload exposes `window.backend` (Bridge in `src/shared/types.ts`): `getBackendState`, `onBackendState`, `decideTransfer`, `selectFilesToSend`, `windowControls`. Renderer store (`FrontendStore.ts`) uses top-level `await window.backend.getBackendState()`.
- **Types**: `src/shared/types.ts` is the single source of truth for types used on both sides (domain models `Device`/`File`/`Transfer`/`BackendState`, MIME map, `Bridge`, `IPC`). `src/core/types/types.ts` holds backend-only component options and HTTP request bodies. Renderer imports shared types as `@src/shared/types`; nothing in the renderer imports from `src/core/**`. The single `window.backend` global declaration is in `src/shared/global.d.ts` (included by both tsconfigs).
- `src/core/**` is node-only (node built-ins, express, axios, selfsigned) — keep it out of renderer runtime code.
- The window is frameless (`frame: false` in `src/main/index.ts`). `TitleBar.tsx` is the custom bar: its drag region uses `-webkit-app-region: drag`, the buttons use `no-drag`, and double-click toggles maximize. Minimize/toggleMaximize/close/isMaximized and the maximize event go through `IPC.window*` handlers in `main` and `windowControls` on the bridge.
- Aliases `@renderer` → `src/renderer/src`, `@src` → `src` in both `electron.vite.config.ts` and `tsconfig.web.json`.
- Preload builds as CJS `[name].cjs`; `src/main/index.ts` loads `../preload/index.cjs`.
- UI uses CSS Modules per component; design tokens and reset live in `src/renderer/src/global.css` and are imported through `assets/main.css`. `src/renderer/public/icon.svg` is a copy of `icons/icon.svg` so both dev and `loadFile` HTML can reference `./icon.svg`. Roboto (body, `--font-body`) and Montserrat (headings/brand, `--font-display`) come from the Google Fonts `<link>` in `index.html`. Scrollbars are hidden globally via CSS while scrolling stays enabled.

## Transfer protocol / gotchas
- HTTPS control server uses `myDevice.port` = 8787 (set by `getLocalDevice(8787)` in `BackendStore`); UDP discovery broadcasts on 41234, stale devices are evicted after `max(4 × interval, 8000)` ms. A peer's IP is overwritten with the UDP packet source address.
- `Transfer.direction` (`incoming` / `outgoing`) distinguishes sides; `resolveTransfer()` only accepts incoming pending transfers.
- Flow: `POST /api/request` → user accepts/declines via IPC → `POST /api/accept` or `/api/reject` → sender's `Hoster.host()` returns a manifest → `POST /api/ready` → receiver's `Downloader` fetches `GET /transfer/:transferId/:fileId` into `app.getPath('downloads')/transends/<transferId>` → `POST /api/complete` flips the sender's transfer to `completed`.
- Progress: sender reports streamed bytes via `HosterOptions.onProgress`; receiver via axios `onDownloadProgress`; both use `reportTransferProgress()` in `BackendStore`.
- Self-signed certs are generated at boot via `selfsigned`. `Ssl.pin()` exists but `Client`/`Downloader` use `rejectUnauthorized: false` agents — pinning is not wired. `node-forge` is an unused dependency.

## Packaging
- `electron-builder.yml` points `directories.buildResources` at the repo's `icons/` folder (icon.png/ico/icns + `entitlements.mac.plist`). `files` explicitly includes `out/**` and `icons/**`; omitting `out/**` breaks the packaged entrypoint.
- electron-builder 26 moved NSIS options to the **root** `nsis:` key (not nested under `win:`); validation rejects the old shape.
