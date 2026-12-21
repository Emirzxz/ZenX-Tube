<p align="center">
<img src="public/logo.svg" alt="ZenX Tube Logo" width="360" />
</p>

<h1 align="center">ZenX Tube</h1>
<p align="center">
A polished, independent YouTube alternative with a dark <strong>AMOLED</strong> interface, built on
<strong>Next.js 15</strong>, <strong>React 19</strong>, and <strong>TypeScript</strong>. Featuring
<strong>YouTube InnerTube</strong>, <strong>SponsorBlock</strong>, <strong>DeArrow</strong>, a floating
mini-player, persistent playback, and full <strong>PWA</strong> support.
</p>

<p align="center">
<img src="https://img.shields.io/badge/TypeScript-100%25-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript 100%" />
<img src="https://img.shields.io/badge/Next.js-15.4.9-000000?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js 15" />
<img src="https://img.shields.io/badge/React-19.2.1-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React 19" />
<img src="https://img.shields.io/badge/Tailwind_CSS-v4.1-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS v4" />
<img src="https://img.shields.io/badge/PWA-Ready-FF1E27?style=for-the-badge&logo=pwa&logoColor=white" alt="PWA Ready" />
</p>

<p align="center">
<img src="https://img.shields.io/badge/SponsorBlock-Auto_Skip-FF0000?style=flat-square&logo=youtube&logoColor=white" alt="SponsorBlock" />
<img src="https://img.shields.io/badge/DeArrow-Anti_Clickbait-FF6B00?style=flat-square" alt="DeArrow" />
<img src="https://img.shields.io/badge/License-Apache--2.0-blue?style=flat-square" alt="Apache 2.0" />
</p>

---

**ZenX Tube** is a modern, open-source video streaming and browsing client designed to deliver a fast,
distraction-free, privacy-friendly viewing experience. The entire interface and backend logic are built
**100% in TypeScript** on top of the **Next.js App Router**, combining keyless YouTube data retrieval via
the **InnerTube API** with layered fallbacks, a `youtube-nocookie.com` player, and persistent local
storage in the browser.

ZenX Tube is a **customized fork of Next-Tube** — it builds upon that excellent project with a complete
rebrand, a distinctive dark AMOLED interface, and a set of product-focused enhancements.

---

## ✨ Features

### Core Experience
- **Full streaming & browsing** — Category-based home feed (`CategoryBar` + `VideoGrid`), watch page
  (`WatchPage`), channel pages (`ChannelView`), subscriptions (`SubscriptionsView`), and a vertical
  Shorts feed (`ShortsView` + `ShortsCommentsModal`).
- **Dark AMOLED interface** — Pure-black and charcoal surfaces, white typography, and a signature red
  accent, with smooth transitions and a responsive, mobile-first layout.
- **Desktop sidebar & mobile bottom nav** — Full/mini sidebar on desktop, a slide-in drawer on mobile,
  and a bottom navigation bar for touch devices.

### Playback & Discovery
- **YouTube playback** via a privacy-friendly `youtube-nocookie.com` embed with the IFrame API.
- **Smart recommendations** — Real-time related videos from the YouTube API plus an infinite "Load more
  recommendations" feed on the home page.
- **Continue Watching shelf** — Automatically surfaces in-progress videos with a live progress bar,
  powered by persistent playback positions.
- **Persistent playback position** — Resumes exactly where you left off across sessions and reloads
  (toggleable in Settings → Player).
- **Improved keyboard shortcuts** — `Space` play/pause, `←/→` seek, `↑/↓` volume, `F` fullscreen,
  `M` mute, and `0–9` chapter jumps.
- **Better loading states** — Skeleton cards, poster placeholders, and spinners throughout.
- **Improved search** — Live autocomplete suggestions, recent searches, and a direct "paste a YouTube
  link/ID" player.

### Power-User Features
- **SponsorBlock** — Automatically skips `sponsor`, `intro`, `outro` (and optionally `selfpromo`,
  `interaction`, `music_offtopic`, `preview`, `filler`) segments, with a timeline indicator and a
  4.5-second **Undo** button.
- **DeArrow** — Replaces clickbait titles and thumbnails with the highest-voted community alternatives.
- **Floating mini-player** — Keeps playback going in a floating window while you browse other videos.
- **Customizable player settings** — Autoplay-next, default quality, data saver, resume position, and
  keyboard shortcut reference.
- **Offline-first storage (IndexedDB + localStorage)** — Watch history, Watch Later, subscriptions,
  likes/dislikes, search history, and theme preferences persist locally without requiring an account.
- **Progressive Web App (PWA)** — Installable on desktop and mobile (`manifest.json`) with a
  stale-while-revalidate service worker (`sw.js`).

---

## 🛠️ Tech Stack

| Layer | Technology & Version | Role |
| :--- | :--- | :--- |
| Language | TypeScript | Full static typing across UI, hooks, context, lib, and API routes |
| Framework | Next.js `^15.4.9` (App Router) | Rendering, routing, and backend API proxy |
| UI | React `^19.2.1` & React DOM | Reactive interface components and state |
| Styling & Animation | Tailwind CSS `4.1.11`, `tw-animate-css`, `motion` | Modern responsive design and smooth transitions |
| Icons & Utilities | `lucide-react`, `clsx`, `tailwind-merge`, `class-variance-authority` | Vector icons and dynamic class composition |
| Data & Scraping | Custom InnerTube client, `youtube-sr` `^4.3.12` | Metadata, search, trending, and detail retrieval |
| Media | `sharp` | Icon/asset generation |
| Mobile Packaging | Capacitor `^8.6.0` (`@capacitor/android`, `@capacitor/core`, `@capacitor/app`) | Wraps the web app as an installable Android APK (additional target) |
| Runtime | Node.js / npm | Dependency management and execution |

---

## 📐 Architecture

### 1. Single-page view switcher & global state (`app/page.tsx` & `context/AppContext.tsx`)
The app uses a single-page view switcher driven by `AppContext`, which orchestrates global playback
state (`activeVideo`, current time, duration, playing state) so transitions between `WatchPage` and the
`FloatingMiniPlayer` stay in sync — plus feed data, Shorts, search results, SponsorBlock/DeArrow
preferences, and persistence to IndexedDB/`localStorage`.

### 2. Multi-layer YouTube data engine (`lib/youtube-innertube.ts`, `lib/youtube-fetch.ts`)
Instead of relying on the limited YouTube Data API v3, ZenX Tube uses a multi-layer retrieval
architecture:
1. **InnerTube client** — Emulates YouTube internal clients (`ANDROID`, `WEB`, `TV_HTML5_EMBEDDED`) for
   robust, rate-limit-resistant data fetching.
2. **Safe fetch & HTML scraper** — `safeFetchYouTube()` with manual redirect handling and consent-page
   detection.
3. **Layered fallbacks in API routes** (`app/api/youtube/*`) — In-memory cache, then `ytInitialData`
   scraping, InnerTube, Invidious, `youtube-sr`, and finally local fallback data.

### 3. SponsorBlock & DeArrow (`lib/sponsorblock.ts`, `lib/dearrow.ts`)
- **SponsorBlock** fetches segments via a cached proxy (`/api/sponsorblock`) with a direct fallback to
  `sponsor.ajay.app`, and the player polls playback to auto-skip with an Undo action.
- **DeArrow** normalizes video IDs, caches branding data, and selects the best community title and
  thumbnail (prioritizing locked entries, then highest votes).

### 4. Persistence (`lib/indexedDB.ts`, `lib/playback-position.ts`, `public/sw.js`)
- **IndexedDB** (`ZenXDB`) stores user state and syncs a backup to `localStorage`.
- **Playback positions** are stored per video to power the Continue Watching shelf and resume playback.
- **Service worker** (`zenx-cache-v2`) pre-caches static assets and serves a stale-while-revalidate
  strategy, bypassing API routes and external video domains.

---

## 📁 Project Structure

```text
ZenX-Tube/
├── app/
│   ├── api/
│   │   ├── dearrow/branding/      # DeArrow proxy endpoint
│   │   ├── sponsorblock/          # SponsorBlock proxy endpoint
│   │   └── youtube/
│   │       ├── channel/           # Channel data & video lists
│   │       ├── details/           # Video metadata (InnerTube + fallback)
│   │       ├── live/              # Live stream replays
│   │       ├── related/           # Related/recommended videos
│   │       ├── search/            # Search + 5-min cache
│   │       ├── shorts/            # Shorts feed
│   │       ├── suggest/           # Search autocomplete
│   │       └── trending/          # Home & trending feeds
│   ├── error.tsx                  # Error boundary
│   ├── globals.css                # ZenX design system (Tailwind v4)
│   ├── layout.tsx                 # Root layout, PWA metadata, AppProvider
│   ├── not-found.tsx              # 404 page
│   └── page.tsx                   # Single-page view switcher
├── components/
│   ├── Auth/                      # LoginModal
│   ├── Channel/                   # ChannelView
│   ├── Feed/                      # CategoryBar, ContinueWatching, ShortsShelf, VideoCard, VideoGrid, skeletons
│   ├── FloatingPlayer/            # FloatingMiniPlayer
│   ├── Icons/                     # ShortsIcon
│   ├── Navbar/                    # Navbar, BottomNav, ZenXLogo, modals
│   ├── PWA/                       # PWARegister
│   ├── Settings/                  # SettingsView (incl. About & Credits)
│   ├── Shorts/                    # ShortsView, ShortsCommentsModal
│   ├── Sidebar/                   # Sidebar
│   ├── Subscriptions/             # SubscriptionsView
│   └── Watch/                     # WatchPage, YouTubePlayer, CommentSection
├── context/AppContext.tsx         # Global app state
├── data/                          # Initial seed videos, channels, shorts
├── hooks/                         # use-mobile, useDeArrow
├── lib/                           # InnerTube, fetch, sponsorblock, dearrow, indexedDB, playback-position, utils
├── public/                        # Logo, PWA icons, manifest.json, sw.js
├── scripts/                       # Icon generator (generate-zenx-icons.mjs)
└── types/                         # Shared TypeScript types
```

---

## 📸 Screenshots

> Screenshots are generated from the live app. Drop them into a `screenshots/` folder and reference them
> below to showcase the ZenX Tube interface.

| Home Feed | Watch Page | Shorts | Settings |
| :--- | :--- | :--- | :--- |
| _Home with Continue Watching & grid_ | _Player with SponsorBlock & related_ | _Vertical Shorts feed_ | _About & Credits_ |

_(Replace the placeholder captions with actual image paths, e.g. `![Home](screenshots/home.png)`.)_

---

## 🚀 Getting Started

### Prerequisites
- **Node.js** 18.18+ (20+ recommended)
- **npm** 9+ (or Bun)

### Installation
1. **Clone the repository:**
   ```bash
   git clone https://github.com/Emirzxz/ZenX-Tube.git
   cd ZenX-Tube
   ```

2. **Install dependencies:**
   ```bash
   npm install
   # or, if you use Bun:
   bun install
   ```

3. **Run the development server:**
   ```bash
   npm run dev
   ```
   Then open [http://localhost:3000](http://localhost:3000) in your browser.

### Production build
```bash
npm run build
npm run start
```

### Deploying the web app

The web app is the **primary** target and is a standard Next.js server app (`output: 'standalone'`),
so it needs a host that can run Node.js: **any platform that runs a Next.js server** works (Docker,
Fly.io, Railway, Render, a VPS, or Vercel by removing the standalone output). Hosts that only serve
static files **cannot** run ZenX Tube: the `/api/youtube/*`, `/api/dearrow/*`, and `/api/sponsorblock`
Route Handlers scrape YouTube and call external APIs server-side, and static export drops them.

> ⚠️ Do **not** set `ANDROID_BUILD=true` for a web deployment: that switches to static export
> (`output: 'export'`) for Capacitor and removes the API routes.

**Option A: Docker (included `Dockerfile`)**
```bash
docker build -t zenx-tube .
docker run -p 3000:3000 zenx-tube
```

**Option B: Node directly**
```bash
npm ci
npm run build
npm run start                          # http://localhost:3000
```

**Option C: Vercel / managed Next.js host**
No special config is needed: connect the repo, keep the default build (`npm run build`) and set no
`ANDROID_BUILD` variable. The `standalone` output is ignored by Vercel, which runs the app natively.

**Environment variables:** none are required for the web app (see [Environment Variables](#️-environment-variables)).
Copy `.env.example` to `.env.local` only if you need the optional Android bridge settings.

**Web preview URL:** the preview is simply where the server listens:
- Local: `http://localhost:3000` (or `http://<device-ip>:3000` from another device on the same network)
- Deployed: your host's URL (for example `https://zenx-tube.example.com`)
- Android APK bridge: set `ZENX_WEB_URL` to that deployed URL before `npm run android:sync`.

### Share with friends via ngrok (quick testing)

Expose your local server on a public HTTPS URL so friends can test it from their phones:

```bash
# 1. Build once
npm run build

# 2. Authenticate ngrok once (get a free token at https://dashboard.ngrok.com)
ngrok config add-authtoken <your-token>
#    or: export NGROK_AUTHTOKEN=<your-token>

# 3. Share (starts the server if needed, then prints the public URL)
npm run share
#    PORT=4000 npm run share   # custom port
```

The script prints a `https://<random>.ngrok-free.app` URL — share that link. All API routes work
through the same tunnel because the app calls them with relative paths. Press `Ctrl+C` to stop the
tunnel (and the server if the script started it). Requires the `ngrok` binary in `PATH` or
`node_modules/.bin` (download from https://ngrok.com/download if `npm run share` reports it missing).

**Health checks:** open `/` for the app, and `/api/youtube/suggest?q=test` to confirm API routes work
(it returns JSON suggestions, or an error JSON with a non-200 status when the upstream is unreachable).

### Development debug panel

In development (`npm run dev`) a bug button appears in the bottom-left corner. It opens an overlay with
live API request status, the current player state, and captured application errors. It is disabled in
production builds and never reads environment variables, so no secrets can leak through it.

### Available scripts
| Script | Description |
| :--- | :--- |
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Build the production bundle |
| `npm run start` | Serve the production build |
| `npm run lint` | Run ESLint across the project |
| `npm run clean` | Clear the Next.js build cache |
| `npm run android:web` | Build the static web bundle used by the Android (Capacitor) app |
| `npm run android:sync` | Rebuild the web bundle and sync it into the Android project |
| `npm run android:add` | Rebuild the web bundle and add the Android platform |
| `npm run android:open` | Open the Android project in Android Studio |
| `npm run android:build:debug` | Build a debug APK locally (`android/app/build/outputs/apk/debug/`) |
| `npm run android:build:release` | Build a release APK locally (signed if a keystore is configured) |

### Regenerating brand icons
The ZenX logo and PWA icons are generated from a single vector master:
```bash
node scripts/generate-zenx-icons.mjs
```

---

## 📲 Android App

ZenX Tube ships as a web app (the **primary** deployment) and, additionally, as an
installable **Android app** built with [Capacitor](https://capacitorjs.com/). The
Android app wraps the same Next.js source — there is no separate rewrite.

> **Architecture note.** ZenX Tube relies on server-side Route Handlers
> (`/api/youtube/*`, `/api/dearrow/*`, `/api/sponsorblock`) that scrape YouTube /
> call external APIs and cannot run in a browser. The Android app therefore loads
> the **deployed web app** inside a WebView so those API routes keep working. A
> bundled static export is included as an offline fallback. The web app stays
> fully functional and unchanged.

### Install the APK

1. Download the latest `ZenX-Tube-v<version>.apk` from the [Releases](../../releases) page.
2. On your device, allow **"Install unknown apps"** for the browser/file manager you
   used to download it.
3. Tap the APK to install. Requires **Android 8.0+ (API 26+)**.

- **Package ID:** `id.zenx.tube`
- **App name:** ZenX Tube

### Build locally

Prerequisites: Node.js 22+, Java 17, and the Android SDK (with platform 36 and
build-tools 35.0.0).

```bash
# 1. Build the static web bundle and sync it into the Android project
npm run android:sync

# 2. (Optional) point the app at a deployed web app so API routes work
export ZENX_WEB_URL="https://your-zenx-tube.example"
npm run android:sync

# 3. Build a debug APK
npm run android:build:debug
#   -> android/app/build/outputs/apk/debug/app-debug.apk

# 4. Or build a release APK (signed only if a keystore is provided, see below)
npm run android:build:release
#   -> android/app/build/outputs/apk/release/app-release.apk
```

To develop in Android Studio: `npm run android:open`.

### How the web bundle is produced

`npm run android:web` (`scripts/build-android-web.mjs`) runs a Next.js **static
export** build (`output: 'export'`, enabled via the `ANDROID_BUILD` env var in
`next.config.ts`). Route Handlers are incompatible with static export, so the
script temporarily moves `app/api/` aside, builds, and restores it — the API
route modules are self-contained and not imported elsewhere, so this is safe.
The resulting `out/` directory is Capacitor's `webDir`.

### GitHub Actions — automated releases

The workflow [`.github/workflows/android-release.yml`](.github/workflows/android-release.yml)
builds and publishes an APK automatically:

- **Triggers:** pushing a version tag (`v*`, e.g. `v1.0.0`) or a manual
  `workflow_dispatch`.
- **Steps:** install Node.js + Java + Android SDK → install dependencies → build
  the web bundle → sync into Android → build the APK → verify it → upload the
  APK artifact → create a GitHub Release (on tag triggers) and attach the APK.
- **Naming:** APK `ZenX-Tube-v<version>.apk`; release title `ZenX Tube v<version>`.
- **Verification:** the workflow fails if no APK is produced, and asserts the
  package ID (`id.zenx.tube`), the application name (`ZenX Tube`), and a valid
  `minSdk`, so an incomplete/invalid release is never published.

#### Manual run

Go to **Actions → Android Release → Run workflow**, enter a version (e.g. `1.0.0`)
and optionally the deployed web app URL. The APK artifact is uploaded (a release
is created automatically only for tag-triggered runs).

### Versioning & release

1. Bump the version in `package.json` (used as a fallback) — or just rely on the tag.
2. Push a version tag:
   ```bash
   git tag v1.0.0
   git push origin v1.0.0
   ```
   This auto-triggers the workflow, which builds, verifies, and publishes
   `ZenX-Tube-v1.0.0.apk` to a GitHub Release titled **ZenX Tube v1.0.0**.

The APK's `versionName` is taken from the tag (e.g. `1.0.0`); `versionCode` is
derived automatically (`major*10000 + minor*100 + patch`).

### Signing configuration (optional)

Release APKs are **signed** when signing secrets are configured, otherwise a
**debug APK** is produced. Set the following GitHub Actions **secrets** (all
optional; never commit or log them):

| Secret | Description |
| :--- | :--- |
| `ANDROID_KEYSTORE_BASE64` | Base64-encoded contents of your signing keystore (`keystore.jks`) |
| `ANDROID_KEYSTORE_PASSWORD` | Keystore password |
| `ANDROID_KEY_ALIAS` | Key alias |
| `ANDROID_KEY_PASSWORD` | Key password |

**Generate a keystore:**
```bash
keytool -genkeypair -v \
  -keystore android/keystore.jks \
  -storetype JKS \
  -keyalg RSA -keysize 2048 \
  -validity 10000 \
  -alias zenx
```
Then base64-encode it and add the four secrets above. With no secrets set, the
workflow builds a debug APK (still installable, but unsigned for release).

### Pointing the APK at your web app

Set the **`ZENX_WEB_URL`** GitHub Actions *variable* (or pass `web_url` on a
manual run) to the deployed web app URL. The Android app loads that URL so the
server-side API routes work. If unset, the app uses the bundled static export
(offline fallback).

---

## 📱 Termux (Android ARM64 / aarch64)

ZenX Tube runs on **Termux** (Android ARM64) without the Lightning CSS native
binary issue.

### The problem

Tailwind CSS v4 uses **Lightning CSS**, which ships a native binary per platform
via optionalDependencies (`lightningcss-linux-x64-gnu`, etc.). There is **no**
`android-arm64` package. Lightning CSS's resolver builds the platform string from
`process.platform` + `process.arch`; on Termux/Android Node reports
`process.platform === 'android'`, so it looks for a non-existent binary and
throws:

```
Cannot find module '../lightningcss.android-arm64.node'
```

Because `@tailwindcss/node` loads Lightning CSS at startup, this breaks both
`next dev` and `next build`.

### The fix

`scripts/lightningcss-wasm-shim.cjs` is a tiny `--require` hook (added to the
`dev` and `build` scripts) that transparently redirects `require("lightningcss")`
to the official, platform-independent **WASM** build (`lightningcss-wasm`,
version-matched to the native `lightningcss`). The WASM build exposes the exact
same API and produces functionally identical CSS (verified — only harmless
floating-point noise differs in `oklab()` color channels).

- **On Android/Termux:** the hook activates and uses the WASM build → builds and
  dev server work.
- **On Linux, macOS, Windows, and GitHub Actions:** the hook is a complete
  **no-op** — the native binary is used exactly as before (no slowdown, no
  behavior change).
- No `node_modules` files are patched, no framework is downgraded, and no
  Tailwind features are removed.

### Commands in Termux

```bash
# 1. Install Node.js (use Node 20+ from Termux's package repos)
pkg install nodejs

# 2. Clone & install
git clone https://github.com/Emirzxz/ZenX-Tube.git
cd ZenX-Tube
npm install

# 3. Run the dev server
npm run dev

# 4. Or build for production
npm run build
npm run start
```

### Forcing the WASM build (optional)

If you are on another platform where the native binary is unavailable, or want
to test the fallback, force the WASM build:

```bash
ZENX_FORCE_LIGHTNINGCSS_WASM=1 npm run build
```

---

## ⚙️ Environment Variables

ZenX Tube uses the keyless **InnerTube** API, so **no YouTube API key is required**. The only optional
variable is for development:

| Variable | Required | Description |
| :--- | :--- | :--- |
| `DISABLE_HMR` | No | Set to `true` to disable Hot Module Replacement / file watching during development (useful in constrained environments to avoid flicker). |
| `ZENX_WEB_URL` | No | (Android build only) Deployed web app URL the APK loads so server-side API routes work. Unset → the APK uses the bundled static export. |
| `ANDROID_BUILD` | No | (Internal) Set to `true` by `npm run android:web` to enable the static `output: 'export'` build for Capacitor. |
| `ZENX_FORCE_LIGHTNINGCSS_WASM` | No | (Termux/fallback) Set to `1` to force the Lightning CSS WASM build on any platform (auto-enabled on Android). |

Example (`.env.local`):
```bash
DISABLE_HMR=true
```

See `.env.example` for a ready-to-copy template.

---

## 📜 License & Attribution

ZenX Tube is a **customized fork of Next-Tube**, originally created by **sannnproject**.

We sincerely appreciate the original developer and all contributors for making this open-source project
possible.

Original project: [https://github.com/sannnproject/Next-Tube](https://github.com/sannnproject/Next-Tube)

ZenX Tube builds upon their work with additional branding, UI improvements, and future enhancements.

### Credits

- **ZenX Tube** — Rebranding, UI/UX transformation, and ZenX feature work.
- **sannnproject** — Original creator of **Next-Tube** (upstream).
- **Next-Tube contributors** — Open-source community contributions.
- **SponsorBlock & DeArrow** — Community-powered APIs by [ajay.app](https://sponsor.ajay.app/).

### License

Licensed under the **Apache License 2.0**. The original Next-Tube copyright and license are preserved, and
third-party licenses and notices are retained as required. See the [`LICENSE`](./LICENSE) file for the
full text.

> ZenX Tube does **not** claim to have been developed entirely from scratch. It is a fork that respects
> and builds upon the original work of sannnproject and the Next-Tube contributors.
