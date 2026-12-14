/* Staying signed in: cookie restore, recovery code, multi-device tokens, explicit logout. Run: node test/session.js */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert');
const { io } = require('socket.io-client');
const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'session-')), PORT = 3900 + Math.floor(Math.random() * 300), BASE = `http://127.0.0.1:${PORT}`;
const start = () => new Promise(res => { const c = spawn('node', [path.join(__dirname, '..', 'index.js')], { env: { ...process.env, PORT, DATA_DIR }, stdio: ['ignore', 'pipe', 'inherit'] }); c.stdout.on('data', d => String(d).includes('listening') && res(c)); });
const post = (url, body, headers = {}) => fetch(BASE + url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body || {}) });
const connect = token => new Promise((res, rej) => { const s = io(BASE, { auth: { token } }); s.on('connect', () => res(s)); s.on('connect_error', rej); });
const cookieOf = r => (r.headers.getSetCookie?.() || []).map(c => c.split(';')[0]).find(c => c.startsWith('sp_session='));
(async () => {
  let server = await start();
  try {
    const created = await post('/api/users', { name: 'ann' }); const acct = await created.json();
    assert.match(acct.recoveryCode, /^[A-Z2-9]{4}(-[A-Z2-9]{4}){3}$/, 'recovery code issued');
    const setCookie = created.headers.getSetCookie().join(';'); assert.ok(/HttpOnly/.test(setCookie) && /Max-Age=\d{7,}/.test(setCookie), 'long-lived HttpOnly cookie');
    const cookie = cookieOf(created); assert.ok(cookie);

    // storage wiped -> the cookie alone restores the same account
    const restored = await (await fetch(BASE + '/api/session', { headers: { Cookie: cookie } })).json();
    assert.strictEqual(restored.userId, acct.userId); assert.strictEqual(restored.token, acct.token);
    assert.strictEqual((await fetch(BASE + '/api/session')).status, 401, 'no cookie, no session');

    // recovery code signs in on another device WITHOUT signing out the first one
    const bad = await post('/api/recover', { code: 'AAAA-AAAA-AAAA-AAAA' }); assert.strictEqual(bad.status, 401);
    const phone2 = await (await post('/api/recover', { code: acct.recoveryCode.toLowerCase().replace(/-/g, ' ') })).json();
    assert.strictEqual(phone2.userId, acct.userId); assert.notStrictEqual(phone2.token, acct.token);
    (await connect(acct.token)).close(); (await connect(phone2.token)).close();

    // everything survives a server restart (tokens, recovery code, extra devices)
    server.kill('SIGTERM'); await new Promise(r => server.once('exit', r)); server = await start();
    (await connect(acct.token)).close(); (await connect(phone2.token)).close();
    assert.strictEqual((await post('/api/recover', { code: acct.recoveryCode })).status, 200, 'recovery works after restart');
    assert.strictEqual((await fetch(BASE + '/api/session', { headers: { Cookie: cookie } })).status, 200, 'cookie still valid after restart');

    // older accounts without a cookie get one; a new recovery code replaces the old
    assert.ok(cookieOf(await post('/api/session', {}, { Authorization: 'Bearer ' + acct.token })), 'cookie issued for an existing login');
    const fresh = await (await post('/api/recovery', { regenerate: true }, { Authorization: 'Bearer ' + acct.token })).json();
    assert.notStrictEqual(fresh.recoveryCode, acct.recoveryCode);
    assert.strictEqual((await post('/api/recover', { code: acct.recoveryCode })).status, 401, 'old code retired');
    assert.strictEqual((await post('/api/recover', { code: fresh.recoveryCode })).status, 200);
    assert.ok(/Max-Age=0/.test((await post('/api/logout')).headers.getSetCookie().join(';')), 'logout clears the cookie');
    console.log('session tests passed');
  } finally { await new Promise(r => { server.once('exit', r); server.kill('SIGTERM'); }); fs.rmSync(DATA_DIR, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); }
})().catch(e => { console.error('FAILED', e); process.exit(1); });
