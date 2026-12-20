import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Android / Termux build-script integrity checks. These do not run Gradle (not
 * available in CI-less environments) but guard the wiring that the Android
 * build workflow depends on.
 */

const root = path.resolve(__dirname, '..');
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');

describe('android build configuration', () => {
  it('declares the Capacitor Android scripts', () => {
    const pkg = JSON.parse(read('package.json'));
    expect(pkg.scripts['android:web']).toContain('build-android-web.mjs');
    expect(pkg.scripts['android:sync']).toContain('cap sync android');
    expect(pkg.scripts['android:build:debug']).toContain('assembleDebug');
  });

  it('keeps the Termux Lightning CSS shim wired into dev and build', () => {
    const pkg = JSON.parse(read('package.json'));
    for (const script of ['dev', 'build'] as const) {
      expect(pkg.scripts[script]).toContain('lightningcss-wasm-shim.cjs');
    }
    expect(pkg.dependencies['lightningcss-wasm']).toBeTruthy();
  });

  it('builds the Android bundle as a static export', () => {
    const config = read('next.config.ts');
    expect(config).toContain("ANDROID_BUILD === 'true'");
    expect(config).toContain("output: isAndroidBuild ? 'export' : 'standalone'");
    expect(config).toContain('unoptimized: isAndroidBuild');
  });

  it('restores API routes after the Android export build', () => {
    const script = read('scripts/build-android-web.mjs');
    expect(script).toContain('finally');
    expect(script).toContain('fs.renameSync(stashDir, apiDir)');
  });

    it('points Capacitor at the static export with an optional remote URL', () => {
    const config = read('capacitor.config.ts');
    expect(config).toContain("appId: 'id.zenx.tube'");
    expect(config).toContain("webDir: 'out'");
    expect(config).toContain('ZENX_WEB_URL');
  });

  it('targets a modern Android SDK with internet permission', () => {
    const vars = read('android/variables.gradle');
    expect(vars).toMatch(/minSdkVersion = 26/);
    expect(vars).toMatch(/compileSdkVersion = 36/);

    const manifest = read('android/app/src/main/AndroidManifest.xml');
    expect(manifest).toContain('android.permission.INTERNET');
    expect(manifest).toContain('android:configChanges');
    expect(manifest).toContain('singleTask');
  });

  it('registers the Capacitor App plugin for hardware back-button handling', () => {
    const gradle = read('android/app/capacitor.build.gradle');
    expect(gradle).toContain("project(':capacitor-app')");
  });
});
