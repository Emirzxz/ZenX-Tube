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

### Available scripts
| Script | Description |
| :--- | :--- |
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Build the production bundle |
| `npm run start` | Serve the production build |
| `npm run lint` | Run ESLint across the project |
| `npm run clean` | Clear the Next.js build cache |

### Regenerating brand icons
The ZenX logo and PWA icons are generated from a single vector master:
```bash
node scripts/generate-zenx-icons.mjs
```

---

## ⚙️ Environment Variables

ZenX Tube uses the keyless **InnerTube** API, so **no YouTube API key is required**. The only optional
variable is for development:

| Variable | Required | Description |
| :--- | :--- | :--- |
| `DISABLE_HMR` | No | Set to `true` to disable Hot Module Replacement / file watching during development (useful in constrained environments to avoid flicker). |

Example (`.env.local`):
```bash
DISABLE_HMR=true
```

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
