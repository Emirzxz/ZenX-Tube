/**
 * ZenX Tube — Lightning CSS Termux/Android fallback.
 *
 * Lightning CSS ships a native binary per platform (linux-x64-gnu, etc.) via
 * optionalDependencies. There is no `android-arm64` package, and its resolver
 * (node_modules/lightningcss/node/index.js) builds the platform string from
 * `process.platform` + `process.arch`. On Termux/Android, Node reports
 * `process.platform === 'android'`, so the resolver looks for
 * `lightningcss-android-arm64` (absent), falls back to
 * `require('../lightningcss.android-arm64.node')` (absent) and throws:
 *
 *   Cannot find module '../lightningcss.android-arm64.node'
 *
 * @tailwindcss/node does a top-level `require("lightningcss")`, so this breaks
 * both `next dev` and `next build` on Termux.
 *
 * Fix: when running on Android, transparently redirect `require("lightningcss")`
 * to the official, platform-independent WASM build (`lightningcss-wasm`,
 * version-matched). The WASM build exposes the exact same API and produces
 * identical CSS, so Tailwind / PostCSS functionality and production output are
 * fully preserved.
 *
 * On all other platforms (Linux, macOS, Windows, CI) this hook is a complete
 * no-op — the native binary is used exactly as before. No node_modules files
 * are modified, no framework is downgraded, and no features are removed.
 *
 * Set ZENX_FORCE_LIGHTNINGCSS_WASM=1 to force the WASM build on any platform
 * (useful for testing the fallback and for other unsupported native-binary
 * environments).
 */
'use strict';

const Module = require('module');

const useWasm =
  process.platform === 'android' ||
  process.env.ZENX_FORCE_LIGHTNINGCSS_WASM === '1';

if (useWasm) {
  let wasmApi;
  try {
    // Loaded once, then cached for every subsequent require("lightningcss").
    wasmApi = require('lightningcss-wasm');
  } catch (err) {
    // If the WASM build is unavailable, let the original loader run so the
    // error is the genuine native-binary error (rather than a confusing
    // secondary failure).
    console.error(
      '[lightningcss-wasm-shim] lightningcss-wasm is not installed; ' +
        'falling back to the native lightningcss loader. ' +
        'Install it with: npm install lightningcss-wasm'
    );
    wasmApi = null;
  }

  const originalLoad = Module._load;
  Module._load = function (request, parent, isMain) {
    if (request === 'lightningcss' && wasmApi) {
      return wasmApi;
    }
    return originalLoad.apply(this, arguments);
  };
}
