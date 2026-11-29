// Take the entry's screenshots (node tools/shoot.mjs [--only name] [--out dir]): starts the
// local server, opens each scene in shots.json in headless Chrome at 1280x720 over the DevTools
// protocol, waits for the game to set window.__shotReady, and saves a JPEG under 256 KiB.
// Needs Chrome or Edge installed; CHROME=<path> picks the browser.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';

const root = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
const outDir = args.includes('--out') ? args[args.indexOf('--out') + 1] : join(root, 'screenshots');
const port = 8181;
const debugPort = 9333;
// --query '?shot=cover&at=2' --name probe.jpg takes one extra frame instead of the list.
const shots = args.includes('--query')
  ? [{ name: args[args.indexOf('--name') + 1] ?? 'probe.jpg', query: args[args.indexOf('--query') + 1] }]
  : JSON.parse(readFileSync(join(root, 'shots.json'), 'utf8'));

const browsers = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);
const browserPath = browsers.find((p) => existsSync(p));
if (!browserPath) throw new Error('No Chrome or Edge found; set CHROME to its path');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const server = spawn(process.execPath, [join(root, 'serve.ts'), '--port', String(port)], { stdio: 'ignore' });
const profile = join(tmpdir(), `rivetfall-shoot-${process.pid}`);
const chrome = spawn(browserPath, ['--headless=new', `--remote-debugging-port=${debugPort}`, `--user-data-dir=${profile}`, '--hide-scrollbars', '--mute-audio', '--window-size=1280,720', 'about:blank'], { stdio: 'ignore' });

async function pageSocket() {
  for (let i = 0; i < 50; i += 1) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch {
      // Chrome is still starting.
    }
    await sleep(200);
  }
  throw new Error('Chrome did not open a page');
}

function connect(url) {
  const ws = new WebSocket(url);
  let id = 0;
  const pending = new Map();
  ws.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
    }
  });
  const ready = new Promise((resolve) => ws.addEventListener('open', resolve));
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      id += 1;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  return { ready, send, close: () => ws.close() };
}

try {
  await sleep(500);
  const cdp = connect(await pageSocket());
  await cdp.ready;
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  mkdirSync(outDir, { recursive: true });
  for (const shot of shots) {
    if (only && !shot.name.startsWith(only)) continue;
    await cdp.send('Page.navigate', { url: `http://localhost:${port}/${shot.query}` });
    let ready = false;
    for (let i = 0; i < 150 && !ready; i += 1) {
      await sleep(100);
      const result = await cdp.send('Runtime.evaluate', { expression: 'window.__shotReady === true', returnByValue: true });
      ready = result.result.value === true;
    }
    if (!ready) throw new Error(`${shot.name}: the scene never set window.__shotReady`);
    await sleep(150);
    let quality = 90;
    let bytes;
    do {
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality });
      bytes = Buffer.from(data, 'base64');
      quality -= 4;
    } while (bytes.length > 250 * 1024 && quality > 40);
    writeFileSync(join(outDir, shot.name), bytes);
    console.log(`${shot.name}: ${bytes.length} bytes at quality ${quality + 4}`);
  }
  cdp.close();
} finally {
  chrome.kill();
  server.kill();
}
