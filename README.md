&lt;p align=&quot;center&quot;&gt;
  &lt;img src=&quot;public/logo.svg&quot; alt=&quot;NextTube Logo&quot; width=&quot;360&quot; /&gt;
&lt;/p&gt;

&lt;h1 align=&quot;center&quot;&gt;NextTube&lt;/h1&gt;

&lt;p align=&quot;center&quot;&gt;
  Platform streaming dan penjelajahan video modern berbasis &lt;strong&gt;Next.js 15&lt;/strong&gt;, &lt;strong&gt;React 19&lt;/strong&gt;, dan &lt;strong&gt;TypeScript&lt;/strong&gt; dengan integrasi &lt;strong&gt;YouTube InnerTube&lt;/strong&gt;, &lt;strong&gt;SponsorBlock&lt;/strong&gt;, &lt;strong&gt;DeArrow&lt;/strong&gt;, &lt;strong&gt;Floating Mini Player&lt;/strong&gt;, serta dukungan penuh &lt;strong&gt;PWA&lt;/strong&gt;.
&lt;/p&gt;

&lt;p align=&quot;center&quot;&gt;
  &lt;img src=&quot;https://img.shields.io/badge/TypeScript-100%25-3178C6?style=for-the-badge&amp;logo=typescript&amp;logoColor=white&quot; alt=&quot;TypeScript 100%&quot; /&gt;
  &lt;img src=&quot;https://img.shields.io/badge/Next.js-15.4.9-000000?style=for-the-badge&amp;logo=nextdotjs&amp;logoColor=white&quot; alt=&quot;Next.js 15&quot; /&gt;
  &lt;img src=&quot;https://img.shields.io/badge/React-19.2.1-61DAFB?style=for-the-badge&amp;logo=react&amp;logoColor=black&quot; alt=&quot;React 19&quot; /&gt;
  &lt;img src=&quot;https://img.shields.io/badge/Tailwind_CSS-v4.1-06B6D4?style=for-the-badge&amp;logo=tailwindcss&amp;logoColor=white&quot; alt=&quot;Tailwind CSS v4&quot; /&gt;
  &lt;img src=&quot;https://img.shields.io/badge/Bun-Lockfile-FBF0DF?style=for-the-badge&amp;logo=bun&amp;logoColor=black&quot; alt=&quot;Bun&quot; /&gt;
  &lt;img src=&quot;https://img.shields.io/badge/PWA-Ready-5A0FC8?style=for-the-badge&amp;logo=pwa&amp;logoColor=white&quot; alt=&quot;PWA Ready&quot; /&gt;
&lt;/p&gt;

&lt;p align=&quot;center&quot;&gt;
  &lt;img src=&quot;https://img.shields.io/badge/SponsorBlock-Auto_Skip-FF0000?style=flat-square&amp;logo=youtube&amp;logoColor=white&quot; alt=&quot;SponsorBlock&quot; /&gt;
  &lt;img src=&quot;https://img.shields.io/badge/DeArrow-Anti_Clickbait-FF6B00?style=flat-square&quot; alt=&quot;DeArrow&quot; /&gt;
  &lt;img src=&quot;https://img.shields.io/github/stars/sannnproject/Next-Tube?style=flat-square&amp;color=gold&quot; alt=&quot;GitHub Stars&quot; /&gt;
  &lt;img src=&quot;https://img.shields.io/github/forks/sannnproject/Next-Tube?style=flat-square&quot; alt=&quot;GitHub Forks&quot; /&gt;
  &lt;img src=&quot;https://img.shields.io/github/issues/sannnproject/Next-Tube?style=flat-square&quot; alt=&quot;GitHub Issues&quot; /&gt;
  &lt;img src=&quot;https://img.shields.io/github/last-commit/sannnproject/Next-Tube?style=flat-square&quot; alt=&quot;Last Commit&quot; /&gt;
&lt;/p&gt;

---

**NextTube** adalah aplikasi web klien streaming video sumber terbuka yang dirancang untuk memberikan pengalaman menonton yang cepat, bebas gangguan, dan ramah privasi. Seluruh antarmuka dan logika backend dibangun **100% menggunakan TypeScript** di atas **Next.js App Router**, memadukan pengambilan data YouTube tanpa kunci API resmi melalui **InnerTube API** dan fallback bertingkat, pemutar berbasis `youtube-nocookie.com`, serta penyimpanan lokal persisten di browser.

---

## Fitur Utama

- **Streaming & Penjelajahan Lengkap**: Beranda berbasis kategori (`CategoryBar` + `VideoGrid`), halaman tonton (`WatchPage`), tampilan kanal (`ChannelView`), langganan (`SubscriptionsView`), dan umpan video pendek vertikal (`ShortsView` + `ShortsCommentsModal`).
- **SponsorBlock Terintegrasi**: Melewati segmen `sponsor`, `intro`, dan `outro` secara otomatis (dengan opsi tambahan `selfpromo`, `interaction`, `music_offtopic`, `preview`, dan `filler`), lengkap dengan penanda segmen di timeline dan tombol **Undo** selama 4,5 detik.
- **DeArrow Anti-Clickbait**: Mengganti judul dan thumbnail clickbait dengan judul serta cuplikan komunitas pilihan suara terbanyak melalui API DeArrow.
- **Floating Mini Player**: Melanjutkan pemutaran video di jendela mengambang saat pengguna menelusuri halaman lain tanpa memuat ulang iframe.
- **Pencarian Suara & Saran Kata Kunci**: Mendukung *voice search* (`VoiceSearchModal`) dan *autocomplete* pencarian melalui `/api/youtube/suggest`.
- **Penyimpanan Offline-First (IndexedDB + `localStorage`)**: Riwayat tontonan, *Watch Later*, daftar langganan kanal, video yang disukai/tidak disukai, dan preferensi tema gelap tersimpan lokal di browser tanpa wajib login.
- **Progressive Web App (PWA)**: Dapat diinstal di desktop maupun perangkat seluler (`manifest.json`) dengan Service Worker (`sw.js`) berstrategi *stale-while-revalidate*.

---

## Bahasa Pemrograman & Stack Teknologi

Berdasarkan analisis kode repositori, seluruh basis kode NextTube ditulis dengan **TypeScript (100%)**:

| Lapisan | Teknologi & Versi | Peran dalam Proyek |
| :--- | :--- | :--- |
| **Bahasa Utama** | TypeScript | Pengetikan statis penuh untuk UI, *hooks*, *context*, *library*, dan API Routes |
| **Framework** | Next.js `^15.4.9` (App Router) | Rendering sisi klien/server, routing, dan API proxy backend |
| **UI Library** | React `^19.2.1` & React DOM | Komponen antarmuka reaktif dan manajemen state |
| **Styling & Animasi** | Tailwind CSS `4.1.11`, `tw-animate-css`, `motion` | Desain responsif modern dan transisi antarmuka halus |
| **Ikon & Utilitas** | `lucide-react`, `clsx`, `tailwind-merge`, `class-variance-authority` | Ikon vektor dan komposisi kelas CSS dinamis |
| **Data & Scraping** | InnerTube (kustom), `youtube-sr` `^4.3.12` | Pengambilan metadata, pencarian, trending, dan detail video |
| **AI & Media** | `@google/genai` `^2.4.0`, `sharp` | Kapabilitas integrasi Gemini API sisi server dan pemrosesan gambar |
| **Runtime / Package Manager** | Bun (`bun.lock`) / Node.js | Manajemen dependensi dan eksekusi skrip proyek |

---

## Arsitektur & Logika Inti Aplikasi

### 1. Single-Page View Switcher & Global State (`app/page.tsx` & `context/AppContext.tsx`)
Aplikasi menggunakan pola *single-page view switcher* di dalam `app/page.tsx` yang dikendalikan oleh `AppContext.tsx` (1.367 baris). `AppContext` menjadi pusat orkestrasi untuk:
- Status pemutaran global (`activeVideo`, `globalCurrentTime`, `Duration`, `IsPlaying`) agar perpindahan antara `WatchPage` dan `FloatingMiniPlayer` tetap sinkron.
- Manajemen daftar feed video, Shorts, hasil pencarian, autentikasi demo (`LoginModal`), serta preferensi **SponsorBlock** dan **DeArrow**.
- Persistensi state pengguna ke IndexedDB dan `localStorage`.

### 2. Mesin Pengambilan Data YouTube & Fallback Bertingkat (`lib/youtube-innertube.ts`, `lib/youtube-fetch.ts`)
Alih-alih bergantung pada kuota YouTube Data API v3 yang terbatas, NextTube menggunakan arsitektur pengambilan data multi-lapis:
1. **InnerTube Client (`lib/youtube-innertube.ts`, 651 baris)**: Mengemulasikan klien internal YouTube (`ANDROID`, `WEB`, dan `TV_HTML5_EMBEDDED`) untuk mengambil data video, detail, dan feed secara langsung dengan ketahanan lebih baik terhadap *rate limit*.
2. **Safe Fetch & HTML Scraper (`lib/youtube-fetch.ts`)**: Menggunakan `safeFetchYouTube()` dengan `redirect: 'manual'` (maksimal 3 redirect, timeout 6 detik), menyertakan header Chrome desktop (`Accept-Language: id-ID`) serta cookie `CONSENT`/`SOCS`/`PREF`, dan secara otomatis membatalkan permintaan jika diarahkan ke halaman persetujuan (`consent.youtube.com` / `consent.google.com`).
3. **Fallback Berjenjang pada API Routes (`app/api/youtube/*`)**: Endpoint seperti `search` dan `trending` menggunakan cache memori (TTL 5 menit pada `search`), lalu mencoba scraping `ytInitialData`, InnerTube, Invidious, `youtube-sr`, hingga fallback ke data lokal (`data/videos.ts`) apabila seluruh sumber eksternal gagal.

### 3. Filter Kesegaran Video & Parser Penayangan (`lib/video-freshness.ts`, `lib/youtube-views.ts`)
- **Video Freshness (`lib/video-freshness.ts`)**: Fungsi `isFreshAndHotVideo()` dan `filterFreshVideos()` menyaring konten agar beranda tetap relevan (~1 minggu hingga 1 bulan terakhir), menolak video bertanda tahun lalu (`years ago` / `tahun lalu`), judul dengan penanda tahun lawas (`2010–2023`), serta unggahan yang lebih tua dari 1 bulan.
- **Multi-Language View Parser (`lib/youtube-views.ts`)**: `parseYouTubeViews()` mengekstrak jumlah penayangan dari teks format bahasa Inggris maupun Indonesia (`Billion`/`Miliar`, `Million`/`Juta`, `Thousand`/`Ribu`, serta pemisah titik/koma) lalu memformatnya melalui `formatCompactViews()` dan `formatExactViews()`.

### 4. Logika SponsorBlock (`lib/sponsorblock.ts` & `components/Watch/YouTubePlayer.tsx`)
- `SponsorBlockService.getSegments(videoId)` memeriksa cache memori `Map` (TTL 30 menit), lalu memanggil proxy `/api/sponsorblock?videoID=...` (timeout 6 detik via `AbortController`). Jika proxy gagal, klien melakukan fallback langsung ke `https://sponsor.ajay.app/api/skipSegments`. Respons `404` tetap di-cache sebagai array kosong `[]` untuk mencegah permintaan berulang.
- Di dalam `YouTubePlayer.tsx`, pemutar berbasis `https://www.youtube-nocookie.com/embed/...` melakukan polling waktu putar setiap **250 ms**. Ketika `shouldSkip()` mengembalikan segmen aktif yang belum dilewati (`lastSkippedUUID`), pemutar memanggil `seekTo()` ke akhir segmen, menampilkan penanda warna pada `#sponsorblock-timeline-markers`, dan memunculkan notifikasi skip berdurasi **4,5 detik** lengkap dengan tombol **Undo** (`handleUndoSkip`).

### 5. Logika DeArrow Anti-Clickbait (`lib/dearrow.ts` & `hooks/useDeArrow.ts`)
- `extractCleanYouTubeId()` menormalisasi ID video (membersihkan prefix `yt-` dan mengekstrak 11 karakter ID YouTube).
- `getBranding()` menggunakan cache 30 menit dan `inFlightRequests` untuk deduplikasi permintaan paralel, memanggil `/api/dearrow/branding` (timeout 8 detik) dengan fallback ke `https://sponsor.ajay.app/api/branding`.
- `selectBestTitle()` dan `selectBestThumbnailUrl()` memilih judul serta thumbnail komunitas terbaik dengan memprioritaskan entri berstatus `locked`, diikuti jumlah *vote* tertinggi.

### 6. Persistensi Lokal IndexedDB & Service Worker PWA (`lib/indexedDB.ts` & `public/sw.js`)
- **IndexedDB (`NextTubeDB` v1)**: Menyimpan objek `userState` (`subscribedChannelIds`, `likedVideoIds`, `dislikedVideoIds`, `watchLaterIds`, `historyVideoIds`, `isDarkMode`) melalui koneksi singleton `openDB()`, sekaligus melakukan sinkronisasi cadangan ke `localStorage` (`nexttube_<key>`) jika IndexedDB tidak tersedia.
- **Service Worker (`nexttube-cache-v2`)**: Melakukan *pre-cache* aset statis (`/`, `/manifest.json`, ikon PWA, logo) saat `install`, membersihkan cache lama saat `activate`, dan menerapkan strategi **stale-while-revalidate** pada event `fetch` (melewati metode non-`GET`, rute `/api/`, serta domain eksternal `youtube.com`, `googlevideo.com`, `ytimg.com`, `googleusercontent.com`).

---

## Struktur Proyek

```text
Next-Tube/
├── app/
│   ├── api/
│   │   ├── dearrow/branding/      # Proxy endpoint branding DeArrow
│   │   ├── sponsorblock/          # Proxy endpoint segmen SponsorBlock
│   │   └── youtube/
│   │       ├── channel/           # Data & daftar video kanal
│   │       ├── details/           # Detail metadata video (InnerTube + fallback)
│   │       ├── live/              # Stream siaran langsung
│   │       ├── related/           # Video terkait
│   │       ├── search/            # Pencarian video + cache 5 menit
│   │       ├── shorts/            # Feed YouTube Shorts
│   │       ├── suggest/           # Autocomplete saran pencarian
│   │       └── trending/          # Feed beranda & topik viral/trending
│   ├── error.tsx                  # Error boundary (UI Bahasa Indonesia)
│   ├── globals.css                # Konfigurasi gaya global Tailwind v4
│   ├── layout.tsx                 # Root layout, metadata PWA, AppProvider
│   ├── not-found.tsx              # Halaman 404
│   └── page.tsx                   # Single-page view switcher utama
├── components/
│   ├── Auth/                      # LoginModal.tsx
│   ├── Channel/                   # ChannelView.tsx
│   ├── Feed/                      # CategoryBar, ShortsShelf, SmoothThumbnail, VideoCard, VideoGrid
│   ├── FloatingPlayer/            # FloatingMiniPlayer.tsx
│   ├── Icons/                     # ShortsIcon.tsx
│   ├── Navbar/                    # Navbar, BottomNav, NextTubeLogo, ShareModal, UploadModal, VoiceSearchModal
│   ├── PWA/                       # PWARegister.tsx
│   ├── Settings/                  # SettingsView.tsx
│   ├── Shorts/                    # ShortsView.tsx, ShortsCommentsModal.tsx
│   ├── Sidebar/                   # Sidebar.tsx
│   ├── Subscriptions/             # SubscriptionsView.tsx
│   └── Watch/                     # WatchPage.tsx, YouTubePlayer.tsx, CommentSection.tsx
├── context/
│   └── AppContext.tsx             # Manajemen state global aplikasi
├── data/                          # Data fallback lokal (channels.ts, shorts.ts, videos.ts)
├── hooks/                         # use-mobile.ts, useDeArrow.ts
├── lib/                           # Core logic (InnerTube, SponsorBlock, DeArrow, IndexedDB, Freshness, Views)
├── public/                        # Logo (logo.svg, nexttube-logo.png), ikon PWA, manifest.json, sw.js
├── scripts/                       # Skrip utilitas (termasuk generator ikon PWA)
├── types/                         # Definisi tipe TypeScript (index.ts)
├── metadata.json                  # Metadata kapabilitas & izin aplikasi (microphone)
├── next.config.ts                 # Konfigurasi Next.js & remotePatterns gambar
└── package.json                   # Dependensi & skrip proyek
```

---

## Daftar Endpoint API

| Endpoint | Fungsi Utama |
| :--- | :--- |
| `/api/youtube/trending` | Mengambil video trending dan kurasi topik (`MASTER_TOPIC_POOLS`) dengan filter kesegaran |
| `/api/youtube/search` | Mencari video dengan cache memori 5 menit dan fallback multi-sumber |
| `/api/youtube/details` | Mengambil detail lengkap video melalui InnerTube dan fallback |
| `/api/youtube/related` | Mengambil daftar video terkait untuk halaman tonton |
| `/api/youtube/channel` | Mengambil informasi dan daftar video dari kanal tertentu |
| `/api/youtube/shorts` | Mengambil daftar video vertikal Shorts |
| `/api/youtube/suggest` | Menyediakan saran kata kunci pencarian secara real-time |
| `/api/youtube/live` | Mengambil konten siaran langsung |
| `/api/sponsorblock` | Proxy lokal untuk segmen skip SponsorBlock (`sponsor.ajay.app`) |
| `/api/dearrow/branding` | Proxy lokal untuk judul dan thumbnail komunitas DeArrow |

---

## Instalasi & Menjalankan Secara Lokal

### Prasyarat
- **Bun** (direkomendasikan karena proyek menggunakan `bun.lock`) atau **Node.js 18+** dengan `npm`

### Langkah Instalasi

1. **Kloning repositori**
   ```bash
   git clone https://github.com/sannnproject/Next-Tube.git
   cd Next-Tube
   ```

2. **Pasang dependensi**
   ```bash
   bun install
   # atau menggunakan npm
   npm install
   ```

3. **Jalankan server pengembangan**
   ```bash
   bun run dev
   # atau
   npm run dev
   ```
   Buka `http://localhost:3000` di browser Anda.

### Skrip Tersedia

| Perintah | Deskripsi |
| :--- | :--- |
| `bun run dev` | Menjalankan server pengembangan Next.js (`next dev`) |
| `bun run build` | Membangun aplikasi untuk produksi (`next build`) |
| `bun run start` | Menjalankan hasil build produksi (`next start`) |
| `bun run lint` | Memeriksa kualitas kode menggunakan ESLint (`eslint .`) |
| `bun run clean` | Membersihkan cache build Next.js (`next clean`) |

---

## Kontribusi Open Source

Kontribusi dari komunitas sangat terbuka untuk pengembangan **NextTube** (perbaikan bug, optimalisasi InnerTube/scraper, peningkatan aksesibilitas UI, atau fitur baru):

1. *Fork* repositori ini.
2. Buat *branch* fitur baru (`git checkout -b feat/nama-fitur`).
3. Pastikan kode bebas galat lint dan build (`bun run lint && bun run build`).
4. *Commit* perubahan Anda dengan pesan yang jelas dan ajukan **Pull Request**.

---

## Lisensi & Catatan Repositori

Saat ini belum terdapat berkas `LICENSE` di direktori utama repositori dan `package.json` masih menandai `"private": true` (`"name": "ai-studio-applet"`). Jika repositori ini akan dipublikasikan secara penuh sebagai proyek open source, disarankan untuk menambahkan berkas `LICENSE` (misalnya lisensi **MIT**) serta memperbarui metadata `name` dan `private` pada `package.json`.
