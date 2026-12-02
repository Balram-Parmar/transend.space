<div align="center">

<img src="icons/icon.svg" alt="Transends logo" width="180" />

# Transends

**Fast, private, peer-to-peer file transfers between devices on the same local network.**

No cloud, no accounts, no uploads to a third party — files go directly from one machine to another over your LAN.

[Website](https://transends.space) · [Source](https://github.com/Balram-Parmar/transend.space) · [Issues](https://github.com/Balram-Parmar/transend.space/issues)

![Version](https://img.shields.io/badge/version-1.0.0-00e5ff?style=flat-square)
![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-8b5cff?style=flat-square)
![Stack](https://img.shields.io/badge/stack-Electron%20%7C%20React%2019%20%7C%20TypeScript-ff5f9e?style=flat-square)
![License](https://img.shields.io/badge/license-not%20specified-lightgrey?style=flat-square)

</div>

## Table of contents

- [What is Transends?](#what-is-transends)
- [Features](#features)
- [Getting started](#getting-started)
- [Usage](#usage)
- [How it works](#how-it-works)
  - [Networking](#networking)
  - [Transfer protocol](#transfer-protocol)
  - [Process & state model](#process--state-model)
- [Project structure](#project-structure)
- [Scripts](#scripts)
- [Configuration](#configuration)
- [Security & trust model](#security--trust-model)
- [Troubleshooting](#troubleshooting)
- [Known limitations & roadmap](#known-limitations--roadmap)
- [Contributing](#contributing)
- [License](#license)

## What is Transends?

Transends is a desktop application built with Electron, React and TypeScript. It discovers other computers running Transends on the same local network, lets you pick files from a native file dialog, and streams those files directly to the receiving device over HTTPS.

The interface is deliberately small and focused on three things:

1. **Waiting for you** — incoming transfer requests you can accept or decline. Nothing is written to disk until you accept.
2. **In progress** — live status and byte-level progress for every active transfer.
3. **Nearby devices** — machines discovered on the LAN; click one to send files.

The window is frameless with a custom title bar that shows a live "Ready / In progress" indicator and a badge for pending requests.

## Features

- **Automatic LAN discovery** — peers announce themselves over UDP broadcast; they appear in the UI without manual IP entry.
- **Explicit consent** — incoming transfers stay pending until you click *Accept*. Declining tells the sender immediately.
- **Multi-file transfers** — select several files at once with the native OS file picker.
- **Live bidirectional progress** — both the sender and the receiver report streamed bytes, shown as a progress bar with byte counts and percentage.
- **Direct device-to-device streaming** — the sender hosts the files and the receiver downloads them; no intermediary server is involved.
- **HTTPS control channel** — peer communication runs over a locally generated TLS certificate.
- **Sensible file handling** — MIME types are inferred from extensions (with an `application/octet-stream` fallback), and downloads are organized into a folder per transfer.
- **Cross-platform packaging** — NSIS installer and a portable executable for Windows, DMG for macOS, and AppImage / deb / rpm for Linux.
- **Context-isolated renderer** — a preload bridge exposes only the specific APIs the UI needs.

## Getting started

### Prerequisites

- **Node.js** 20.19+ or 22.12+ (22 LTS recommended) and npm
- A local network where UDP broadcast and direct device-to-device traffic are allowed
- Two machines with Transends installed to test sending and receiving

### Install & run in development

```bash
git clone https://github.com/Balram-Parmar/transend.space.git
cd transend.space
npm install
npm run dev
```

`npm run dev` uses `electron-vite dev -w`, which rebuilds the main and preload bundles and restarts Electron when source files change.

### Verify & build

```bash
npm run typecheck   # type-check main/preload/core and the renderer
npm run build       # typecheck + production build into out/
npm run start       # preview the existing out/ build without rebuilding
```

### Package for your platform

```bash
npm run build:win      # NSIS installer (.exe) + portable executable (.exe)
npm run build:mac      # DMG (.dmg)
npm run build:linux    # AppImage, .deb and .rpm
npm run build:unpack   # unpacked directory (packaging smoke test)
```

Build artifacts are written to `out/` (and the packaged installers to `dist/`); both are gitignored.

## Usage

1. **Open Transends on both devices** and connect them to the same LAN. Make sure UDP port `41234` and TCP port `8787` are not blocked by a firewall.
2. **Wait for discovery.** Each device should appear under *Nearby devices* within a couple of seconds, with its IP, port, and network interface shown.
3. **Send files.** Click a device card, choose one or more files in the native dialog, and the transfer appears under *In progress* as **Waiting**.
4. **Accept on the receiver.** The incoming request appears under *Waiting for you* with the sender's name, file count, and total size. Click **Accept** or **Decline**. Nothing is saved to disk before acceptance.
5. **Watch progress.** Both sides update as bytes stream: **Sending** on the sender, **Receiving** on the receiver, then **Complete**.
6. **Find your files.** Received files are stored in your system Downloads folder under `transends/<transferId>/`.

## How it works

### Networking

| Port | Transport | Purpose |
| --- | --- | --- |
| `41234` | UDP broadcast | Peer discovery announcements (every 1.5 s). Peers not seen for 8 s are evicted. |
| `8787` | TCP / HTTPS | Control API (`/api/*`) and file streaming (`/transfer/:transferId/:fileId`). |

Each device is identified by a UUID generated at startup, along with its hostname, LAN IP, subnet mask and network interface. When a discovery packet arrives, the peer's IP is replaced with the actual UDP packet source address, so the UI always shows a reachable address.

### Transfer protocol

```mermaid
sequenceDiagram
    participant A as Sender (Transends)
    participant B as Receiver (Transends)

    A->>B: POST /api/request — transfer id, files, device id
    B->>B: Request shown as "Waiting for you"
    B->>A: POST /api/accept (or /api/reject)
    A->>A: Hoster.host() builds a file manifest
    A->>B: POST /api/ready — manifest with per-file URLs
    B->>A: GET /transfer/:transferId/:fileId (for each file)
    A-->>B: Streamed file bytes (progress on both sides)
    B->>A: POST /api/complete — transfer finished
    A->>A: Mark complete, stop hosting files
```

Transfer statuses flow through `pending → accepted → uploading / downloading → completed`, with `rejected` and `cancelled` as terminal alternatives. Only *incoming* pending transfers can be decided by the user.

### Process & state model

```
src/main/index.ts        Electron main process, BrowserWindow, IPC handlers
src/preload/index.ts     contextIsolated bridge → window.backend
src/renderer/src/App.tsx React UI (TitleBar + three sections)
```

- The backend is self-booted by `src/core/communication/Main.ts` on `app.whenReady()`. It creates a self-signed certificate, starts UDP discovery, the HTTPS control server, and the file hoster. Initialization order matters: the server must exist before the `Hoster` registers its route.
- The single source of truth for backend state is `BackendStore.ts` (`getState` / `setState` / `subscribe`). The main process forwards every change to the renderer over the `state:changed` IPC channel; the renderer subscribes through `window.backend.onBackendState`.
- The preload bridge exposes only: `getBackendState`, `onBackendState`, `decideTransfer`, `selectFilesToSend`, and `windowControls` (minimize / maximize / close / maximize-change).
- On quit, a guarded `before-quit` handler stops discovery and the server and resets TLS agents before the app exits.

## Project structure

```
.
├── electron-builder.yml        Packaging configuration (NSIS, DMG, AppImage/deb/rpm)
├── electron.vite.config.ts     Vite config for main, preload and renderer
├── icons/                      App icon (png/ico/icns/svg) + macOS entitlements
└── src/
    ├── main/                   Electron main process entrypoint
    ├── preload/                Preload bridge (window.backend)
    ├── shared/                 Types & IPC contracts shared by both processes
    └── core/                   Node-only backend (never imported by the renderer)
        ├── communication/
        │   ├── Main.ts         Bootstraps and wires all backend components
        │   ├── Discover.ts     UDP broadcast peer discovery
        │   ├── Server.ts       HTTPS control API & transfer decisions
        │   ├── Client.ts       Outgoing peer requests / notifications
        │   ├── Hoster.ts       Serves selected files with a manifest
        │   └── Downloader.ts   Streams received files to disk
        ├── store/BackendStore.ts   Central backend state
        ├── types/types.ts      Backend-only options & HTTP bodies
        └── utils/              MIME lookup and TLS helpers
```

Types used on both sides of the bridge live in `src/shared/types.ts`; backend-only option types stay in `src/core/types/types.ts`. Renderer code imports shared types via the `@src` alias and its own code via `@renderer`.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Development mode with rebuild-and-restart on file changes |
| `npm run typecheck` | Type-check both the Node (main/preload/core) and web (renderer) projects |
| `npm run build` | Typecheck, then build all three targets into `out/` |
| `npm run start` | Preview an existing `out/` build without rebuilding |
| `npm run build:win` / `build:mac` / `build:linux` | Build platform-specific installers |
| `npm run build:unpack` | Build and produce an unpacked directory for verification |
| `npm run postinstall` | Runs `electron-builder install-app-deps` (called automatically by npm) |

> There is currently no test runner, linter, or formatter configured. `npm test`, `npm run lint`, and `npm run format` do not exist.

## Configuration

Most networking values are constants in the backend:

| Setting | Value | Location |
| --- | --- | --- |
| Control server port | `8787` | `getLocalDevice(8787)` in `BackendStore.ts` |
| Discovery port | `41234` | `Discover.ts` |
| Discovery interval | `1500 ms` | `DiscoverOptions` in `Main.ts` |
| Stale device timeout | `max(4 × interval, 8000) ms` | `Discover.ts` |
| HTTP client timeout | `10 s` | `ClientOptions` in `Main.ts` |
| Download directory | `<Downloads>/transends/<transferId>/` | `DownloaderOptions` in `Main.ts` |
| Progress reporting throttle | ~`150 ms` (sender side) | `Hoster.ts` |

The packaged app ID is `space.transends` and the product name is **Transends**.

## Security & trust model

- Control traffic uses HTTPS with a **self-signed certificate generated at boot** for the local hostname. Because the certificate is ephemeral and not signed by a public CA, peers cannot verify identity out of the box.
- Currently the HTTP clients use `rejectUnauthorized: false`, so certificates are not verified during transfers. `Ssl.pin()` exists and can verify a certificate fingerprint, but it is **not wired into the client or downloader yet**.
- **Use Transends only on networks you trust.** Discovery broadcasts device metadata to the local subnet, and any device on the LAN can attempt to initiate a transfer (which still requires you to accept it).

Hardening TLS verification via certificate pinning is a priority for a future release.

## Troubleshooting

**No nearby devices show up**
- Confirm both machines run Transends and are on the same LAN/subnet.
- Allow UDP `41234` and TCP `8787` through firewalls; some networks isolate clients (e.g. guest Wi-Fi AP isolation).
- Discovery removes peers not seen for 8 seconds — a device that goes offline disappears automatically.

**A transfer is stuck at "Waiting"**
- The sender is waiting for the receiver to accept the request. Check the receiver's *Waiting for you* section.

**A transfer fails or gets cancelled**
- The sender's HTTP client times out after 10 seconds, and a failed download marks the transfer `cancelled`.
- Verify the sending device is still online and reachable at the IP shown on its card.

**Received files aren't where I expected**
- Look in your system Downloads folder under `transends/<transferId>/`; each transfer gets its own folder.

**The window looks unusual**
- The window is frameless by design; use the custom title bar to minimize, maximize/restore, and close.

## Known limitations & roadmap

- TLS certificate pinning is implemented in `Ssl` but not yet used by `Client` / `Downloader`.
- The unused `node-forge` dependency is still present.
- Completed, rejected and cancelled transfers are filtered out of the active list; there is no transfer history view yet.
- No resumable downloads, bandwidth limiting, or end-to-end encryption on top of TLS.
- No automated tests, CI, ESLint or Prettier setup at this stage.

## Contributing

Issues and pull requests are welcome at [Balram-Parmar/transend.space](https://github.com/Balram-Parmar/transend.space). Before opening a PR:

1. Run `npm install`, then `npm run typecheck` and `npm run build`.
2. Keep renderer code free of `src/core/**` imports — shared types belong in `src/shared/types.ts`.
3. Match the existing structure: CSS Modules per component, shared design tokens in `src/renderer/src/global.css`, and the `@renderer` / `@src` aliases.
4. Remember that initialization order in `src/core/communication/Main.ts` matters — the server must exist before the `Hoster` registers its route.

## License

No license file is currently included in this repository. Unless a license is added, all rights are reserved by the project maintainers. Contact the maintainers via the [repository](https://github.com/Balram-Parmar/transend.space) for reuse permission.
