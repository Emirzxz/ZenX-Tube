import type { CapacitorConfig } from '@capacitor/cli';

// The Android app loads the deployed ZenX Tube web app inside a WebView so the
// server-side Route Handlers (/api/youtube/*, /api/dearrow/*, /api/sponsorblock)
// keep working — they do YouTube scraping / external API calls that cannot run
// in a browser. The static export in `webDir` is kept as an offline fallback.
//
// Override the web app URL with the ZENX_WEB_URL environment variable (set in
// CI from the `ZENX_WEB_URL` GitHub Actions variable). When unset, the app
// loads the bundled static export from webDir.
const webUrl = process.env.ZENX_WEB_URL;

const config: CapacitorConfig = {
  // Android application ID (package name)
  appId: 'id.zenx.tube',
  // Human-readable app name
  appName: 'ZenX Tube',
  // Static web bundle produced by `npm run android:web` (Next.js static export)
  // — used as the local/offline fallback when no web URL is configured.
  webDir: 'out',
  // Splash screen background (AMOLED black)
  backgroundColor: '#000000',
  // Load the deployed web app when a URL is provided, otherwise use webDir.
  server: webUrl
    ? {
        url: webUrl,
        cleartext: false,
        androidScheme: 'https',
      }
    : undefined,
  android: {
    // Splash / theme background
    backgroundColor: '#000000',
    // Block mixed content for security
    allowMixedContent: false,
    // Allow the web view to capture input (e.g. voice search)
    captureInput: true,
  },
};

export default config;
