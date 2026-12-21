#!/usr/bin/env node
/**
 * Share the local ZenX Tube server with friends through an ngrok tunnel.
 *
 *   npm run share            # port 3000
 *   PORT=4000 npm run share  # custom port
 *
 * - Starts `npm run start` automatically when nothing is listening on the port
 *   (run `npm run build` first). An already-running server is reused.
 * - Uses `ngrok` from PATH / node_modules/.bin. Set NGROK_AUTHTOKEN (ngrok v3
 *   reads it directly) or run `ngrok config add-authtoken <token>` once.
 * - Ctrl+C stops the tunnel and any server this script started.
 */
import { spawn, spawnSync } from 'node:child_process';
import path from 'node:path';

const PORT = Number(process.env.PORT) || 3000;
const BASE = `http://127.0.0.1:${PORT}`;
const API = 'http://127.0.0.1:4040/api/tunnels';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function isAlive(url) {
  return fetch(url, { signal: AbortSignal.timeout(2000) })
    .then((res) => res.ok)
    .catch(() => false);
}

function findNgrok() {
  const candidates = [
    process.env.NGROK_BIN,
    'ngrok',
    path.resolve('node_modules/.bin/ngrok'),
  ].filter(Boolean);
  let wrongArch = false;
  for (const bin of candidates) {
    const check = spawnSync(bin, ['version'], { encoding: 'utf8' });
    if (!check.error && check.status === 0) return { bin, wrongArch: false };
    const detail = `${check.error?.code || ''} ${check.error?.message || ''} ${check.stderr || ''}`;
    // Termux's exec falls back to the shell for foreign binaries, which exits
    // with 127 instead of surfacing ENOEXEC.
    if (
      check.error?.code === 'ENOEXEC' ||
      /ENOEXEC|Exec format error/i.test(detail) ||
      (!check.error && check.status === 127)
    ) {
      wrongArch = true;
    }
  }
  return { bin: null, wrongArch };
}

async function main() {
  const { bin: ngrok, wrongArch } = findNgrok();
  if (!ngrok) {
    if (wrongArch) {
      const arch = process.arch === 'arm64' ? 'linux-arm64' : 'linux-amd64';
      console.error(
        [
          'The ngrok binary on this machine is for a different platform (Exec format error).',
          '',
          'This commonly happens on Termux/Android when the npm ngrok package installs',
          'a macOS (Mach-O) binary. Install the official Linux binary instead:',
          '',
          '  curl -sSL "https://bin.equinox.io/c/bNyj1mQVY4c/ngrok-v3-stable-' + arch + '.tgz" | tar -xz -C "$PREFIX/bin"',
          '  ngrok version',
          '',
          'Then authenticate once:',
          '  ngrok config add-authtoken <your-token>',
        ].join('\n')
      );
    } else {
      console.error(
        [
          'ngrok was not found.',
          '',
          'Install it first (one of):',
          '  - Official binary: https://ngrok.com/download (pick your platform)',
          '  - npm:  npm install -g ngrok   (or: npx ngrok)',
          '',
          'Then authenticate once:',
          '  ngrok config add-authtoken <your-token>',
          '  # or: export NGROK_AUTHTOKEN=<your-token>',
        ].join('\n')
      );
    }
    process.exit(1);
  }

  let server = null;
  if (await isAlive(BASE)) {
    console.log(`Reusing running server at ${BASE}`);
  } else {
    console.log(`Starting production server on port ${PORT} ...`);
    server = spawn('npm', ['run', 'start'], {
      env: { ...process.env, PORT: String(PORT) },
      stdio: 'inherit',
      shell: process.platform === 'win32',
    });
    server.on('exit', (code) => {
      if (code && code !== 0) console.error(`Server exited with code ${code}`);
    });

    let up = false;
    for (let i = 0; i < 40; i++) {
      await sleep(500);
      if (await isAlive(BASE)) {
        up = true;
        break;
      }
    }
    if (!up) {
      console.error('Server did not start. Run `npm run build` first, then retry.');
      server.kill();
      process.exit(1);
    }
  }

  console.log('Opening ngrok tunnel ...');
  // ngrok v3 reads NGROK_AUTHTOKEN from the environment OR its saved config.
  const tunnel = spawn(ngrok, ['http', String(PORT), '--log', 'stdout'], {
    env: process.env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let publicUrl = null;
  const printUrl = (url) => {
    if (!url || url === publicUrl) return;
    publicUrl = url;
    console.log('\n==================================================');
    console.log(`  Share this URL:  ${url}`);
    console.log('  Anyone with the link can open ZenX Tube.');
    console.log('  Press Ctrl+C to stop sharing.');
    console.log('==================================================\n');
  };

  const scan = (chunk) => {
    const text = chunk.toString();
    const match = text.match(/url=(https:\/\/[^\s"]+)/);
    if (match) printUrl(match[1]);
  };
  tunnel.stdout.on('data', scan);
  tunnel.stderr.on('data', scan);

  // Fallback for older ngrok output formats: ask the local ngrok API.
  const poll = setInterval(async () => {
    if (publicUrl) return clearInterval(poll);
    try {
      const res = await fetch(API, { signal: AbortSignal.timeout(1500) });
      const data = await res.json();
      const url = data?.tunnels?.[0]?.public_url;
      if (url) printUrl(url);
    } catch {
      // ngrok not ready yet
    }
  }, 1500);

  let tunnelError = '';
  tunnel.stderr.on('data', (chunk) => {
    tunnelError += chunk.toString();
  });

  const shutdown = () => {
    clearInterval(poll);
    tunnel.kill();
    server?.kill();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  tunnel.on('exit', (code) => {
    clearInterval(poll);
    if (code && !publicUrl) {
      console.error('\nngrok exited before a tunnel was ready.');
      if (/authtoken|ERR_NGROK_4018/i.test(tunnelError)) {
        console.error('Authenticate first: ngrok config add-authtoken <token> (or set NGROK_AUTHTOKEN).');
      } else if (tunnelError.trim()) {
        console.error(tunnelError.trim().split('\n').slice(-3).join('\n'));
      }
    }
    server?.kill();
    process.exit(code || 0);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
