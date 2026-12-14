/* Client login persistence (jsdom): cookie restore, recovery-code sign-in, explicit sign-out. Run: node test/login.js */
const { JSDOM } = require('jsdom'); const fs = require('fs'); const assert = require('assert');
const root = require('path').join(__dirname, '..') + '/';
const html = fs.readFileSync(root + 'index.html', 'utf8').replace(/<script[^>]*><\/script>/g, '');
function boot({ stored, api }) {
  const w = new JSDOM(html, { runScripts: 'outside-only', url: 'http://localhost:3000/', pretendToBeVisual: true }).window;
  const calls = [], tokens = []; w.io = o => { tokens.push(o?.auth?.token); return { on() {}, emit() {}, connected: false, close() {} }; };
  w.fetch = async (url, opts = {}) => { calls.push([url, opts.method || 'GET']); const r = api(url, opts); return { ok: r.ok !== false, status: r.status || 200, json: async () => r.body ?? [] }; };
  if (stored) w.localStorage.setItem('syncpair-account', JSON.stringify(stored));
  w.scrollTo = () => {}; w.confirm = () => true; w.HTMLMediaElement.prototype.load = () => {}; w.HTMLMediaElement.prototype.pause = () => {};
  w.eval(fs.readFileSync(root + 'app.js', 'utf8'));
  return { w, calls, tokens, q: s => w.document.querySelector(s) };
}
const wait = ms => new Promise(r => setTimeout(r, ms));
const account = { userId: 'u1', token: 'tok-cookie', code: 'ABC123', name: 'Ann' };
(async () => {
  // 1. browser purged localStorage, cookie restores the login automatically
  let t = boot({ stored: null, api: url => url === '/api/session' ? { body: account } : {} }); await wait(30);
  assert.deepStrictEqual(t.tokens, ['tok-cookie'], 'connected with the cookie token');
  assert.strictEqual(JSON.parse(t.w.localStorage.getItem('syncpair-account')).token, 'tok-cookie', 'storage repopulated');
  assert.ok(t.q('#create-box').classList.contains('hidden') && !t.q('#pair-box').classList.contains('hidden'), 'no sign-up screen');
  // 2. unreadable saved data is ignored, never deleted or fatal
  t = boot({ stored: null, api: () => ({ ok: false, status: 401, body: {} }) }); t.w.localStorage.setItem('syncpair-account', '{broken'); await wait(30);
  assert.strictEqual(t.w.localStorage.getItem('syncpair-account'), '{broken', 'unparseable data is left alone');
  // 3. recovery code signs in
  t = boot({ stored: null, api: (url, o) => url === '/api/recover' ? { body: { ...account, token: 'tok-new' } } : { ok: false, status: 401, body: {} } }); await wait(20);
  t.q('#inp-recovery').value = 'abcd-efgh-jkmn-pqrs'; t.q('#btn-recover').click(); await wait(30);
  assert.ok(t.tokens.includes('tok-new'), 'connected with the new device token');
  assert.strictEqual(t.q('#recovery-code').textContent, 'ABCD-EFGH-JKMN-PQRS', 'recovery code shown formatted');
  // 4. only an explicit sign-out erases the login (and clears the cookie)
  t.q('#btn-signout').click(); await wait(20);
  assert.strictEqual(t.w.localStorage.getItem('syncpair-account'), null, 'sign out clears storage');
  assert.ok(t.calls.some(([u, m]) => u === '/api/logout' && m === 'POST'), 'sign out clears the cookie');
  console.log('login tests passed'); process.exit(0);
})().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
