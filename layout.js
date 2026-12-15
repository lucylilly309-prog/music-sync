/* Deploy-layout guard: a placeholder index.html must produce a clear error page, never a blank screen. Run: node test/layout.js */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert');
const root = path.join(__dirname, '..'), PORT = 4300 + Math.floor(Math.random() * 300);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'layout-')), data = fs.mkdtempSync(path.join(os.tmpdir(), 'layout-data-'));
for (const f of ['index.js', 'app.js', 'style.css', 'embed.html', 'sw.js', 'manifest.webmanifest', 'package.json']) fs.copyFileSync(path.join(root, f), path.join(dir, f));
fs.symlinkSync(path.join(root, 'node_modules'), path.join(dir, 'node_modules'));
fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html><title>SyncPair</title><body>Loading SyncPair…</body>'); // the app-shell placeholder
const child = spawn('node', ['index.js'], { cwd: dir, env: { ...process.env, PORT, DATA_DIR: data }, stdio: ['ignore', 'pipe', 'pipe'] });
let err = ''; child.stderr.on('data', d => { err += d; });
child.stdout.on('data', async d => { if (!String(d).includes('listening')) return;
  try {
    const bad = await fetch(`http://127.0.0.1:${PORT}/`); const body = await bad.text();
    assert.strictEqual(bad.status, 500); assert.match(body, /not the SyncPair app page/); assert.match(err, /FATAL SETUP ERROR/);
    fs.copyFileSync(path.join(root, 'index.html'), path.join(dir, 'index.html')); // fixed without restarting
    const good = await fetch(`http://127.0.0.1:${PORT}/`); assert.strictEqual(good.status, 200); assert.match(await good.text(), /id="screen-home"/);
    assert.strictEqual((await fetch(`http://127.0.0.1:${PORT}/health`)).status, 200, 'server itself stays healthy');
    console.log('layout guard passed'); process.exitCode = 0;
  } catch (e) { console.error('FAILED', e.message); process.exitCode = 1; }
  finally { child.kill('SIGKILL'); setTimeout(() => { fs.rmSync(dir, { recursive: true, force: true }); fs.rmSync(data, { recursive: true, force: true }); process.exit(); }, 150); } });
setTimeout(() => { console.error('timeout'); child.kill('SIGKILL'); process.exit(1); }, 20000);
