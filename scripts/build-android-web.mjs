#!/usr/bin/env node
/**
 * ZenX Tube — Build the static web bundle for the Android (Capacitor) target.
 *
 * Next.js `output: 'export'` (a fully static site, required by Capacitor) does
 * not support Route Handlers (app/api/**). The web build keeps them via the
 * standalone server output. For the Android bundle we temporarily move the API
 * route directory aside, run the static export build, then restore it — the
 * API route modules are self-contained and not imported anywhere else, so this
 * is safe. The web app remains fully functional and unchanged.
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const apiDir = path.join(root, 'app', 'api');
const stashDir = path.join(root, '.api-disabled');
const outDir = path.join(root, 'out');

const log = (msg) => console.log(`[android-web] ${msg}`);

// Idempotent: ensure no stale stash and a clean export output.
if (fs.existsSync(stashDir)) {
  fs.rmSync(stashDir, { recursive: true, force: true });
}
if (fs.existsSync(outDir)) {
  fs.rmSync(outDir, { recursive: true, force: true });
}

if (!fs.existsSync(apiDir)) {
  log('No app/api directory found — building static export directly.');
} else {
  log(`Stashing API routes: ${path.relative(root, apiDir)} -> ${path.relative(root, stashDir)}`);
  fs.renameSync(apiDir, stashDir);
}

let exitCode = 0;
try {
  log('Running Next.js static export build (ANDROID_BUILD=true)...');
  execSync('npx next build', {
    cwd: root,
    stdio: 'inherit',
    env: {
      ...process.env,
      ANDROID_BUILD: 'true',
      // Apply the Lightning CSS WASM fallback on Android/Termux so the
      // static export build works there too (no-op on other platforms).
      NODE_OPTIONS: `${process.env.NODE_OPTIONS || ''} --require=./scripts/lightningcss-wasm-shim.cjs`.trim(),
    },
  });

  const indexHtml = path.join(outDir, 'index.html');
  if (!fs.existsSync(indexHtml)) {
    throw new Error(`Static export did not produce ${path.relative(root, indexHtml)}`);
  }

  log(`✓ Static export built successfully at ${path.relative(root, outDir)}/`);
  log('  Capacitor will use this directory as the web asset root (webDir: out).');
} catch (err) {
  exitCode = 1;
  console.error('[android-web] Build failed:', err);
} finally {
  // Always restore the API routes, even if the build failed.
  if (fs.existsSync(stashDir) && !fs.existsSync(apiDir)) {
    log('Restoring API routes.');
    fs.renameSync(stashDir, apiDir);
  } else if (fs.existsSync(stashDir)) {
    fs.rmSync(stashDir, { recursive: true, force: true });
  }
}

process.exit(exitCode);
