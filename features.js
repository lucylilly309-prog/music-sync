/* Regression tests (jsdom): leave-a-note, clock + meeting countdown, corner buddy. Run: node test/features.js */
const { JSDOM } = require('jsdom'); const fs = require('fs'); const assert = require('assert');
const root = require('path').join(__dirname, '..') + '/';
const html = fs.readFileSync(root + 'index.html', 'utf8').replace(/<script[^>]*><\/script>/g, '');
const w = new JSDOM(html, { runScripts: 'outside-only', url: 'http://localhost:3000/', pretendToBeVisual: true }).window;
const errors = []; w.addEventListener('error', e => errors.push(e.message));
const handlers = {}, notes = []; let meet = null;
const sharedNow = () => ({ favorites: [], playlists: [], notes: [...notes], roomName: '', queue: [], nextMeet: meet });
w.io = () => ({ on: (e, f) => { handlers[e] = f; }, connected: true, close() {}, emit: (e, p, cb) => {
  // like the real server: broadcast shared:update first, acknowledge afterwards
  if (e === 'note:add') { notes.push({ id: 'n' + notes.length, fromId: 'u1', fromName: 'Me', text: p.text, createdAt: Date.now() }); handlers['shared:update'](sharedNow()); cb && cb({ ok: true }); }
  if (e === 'meet:set') { meet = { at: p.at, title: p.title, setBy: 'Me' }; handlers['shared:update'](sharedNow()); cb && cb({ ok: true }); }
  if (e === 'meet:clear') { meet = null; handlers['shared:update'](sharedNow()); cb && cb({ ok: true }); } } });
w.fetch = async () => ({ ok: true, json: async () => [] });
w.localStorage.setItem('syncpair-account', JSON.stringify({ id: 'u1', name: 'Me', token: 'tok', code: 'ABC123' }));
w.scrollTo = () => {}; w.HTMLMediaElement.prototype.load = () => {}; w.HTMLMediaElement.prototype.pause = () => {};
w.eval(fs.readFileSync(root + 'app.js', 'utf8'));
const q = s => w.document.querySelector(s), qa = s => [...w.document.querySelectorAll(s)];
(async () => {
  handlers['partner:info']({ id: 'p', name: 'Sam', online: true });

  // 1. leave a note: appears on the wall, box is cleared, nothing throws
  const box = () => q('.profile-note-composer textarea');
  box().value = 'hello love'; box().dispatchEvent(new w.Event('input'));
  q('.profile-note-composer button').click();
  assert.strictEqual(qa('.sticky-note').length, 1, 'note shown on the wall');
  assert.strictEqual(box().value, '', 'text box cleared after sending');
  assert.ok(!q('.profile-note-composer button').disabled, 'send button usable again');
  assert.deepStrictEqual(errors, [], 'no uncaught errors: ' + errors.join('; '));

  // a throwing renderer must not stop the rest of the shared update
  handlers['shared:update']({ ...sharedNow(), anniversary: '2020-02-14' });
  assert.match(q('#days-together-display').textContent, /Days together: \d+/, 'anniversary computes locally');

  // 2. clock + shared countdown
  assert.match(q('#clock-time').textContent, /\d/, 'clock ticks');
  q('#meet-at').value = '2099-01-01T10:00'; q('#meet-title').value = 'Airport';
  q('#meet-save').click();
  assert.ok(q('#meet-count').children.length === 4 && !q('#meet-count').classList.contains('hidden'), 'countdown shown');
  assert.ok(Number(q('#meet-count [data-u=d]').textContent) > 1000, 'days counted');
  assert.match(q('#meet-when').textContent, /Airport/, 'title shown');
  q('#meet-clear').click();
  assert.ok(q('#meet-count').classList.contains('hidden'), 'countdown hidden after clear');
  q('#meet-at').value = '2001-01-01T10:00'; q('#meet-save').click();
  assert.strictEqual(meet, null, 'past times are rejected');

  // 3. corner buddy
  w.document.querySelector('#screen-home').classList.remove('hidden');
  await new Promise(r => setTimeout(r, 1100));
  const buddy = q('#corner-buddy'); assert.ok(buddy && !buddy.classList.contains('hidden'), 'buddy visible on home');
  assert.strictEqual(buddy.dataset.mood, 'love', 'sways while partner is online');
  buddy.click(); assert.ok(q('.cb-bubble').textContent.length > 3 && q('.cb-bubble').classList.contains('show'), 'speech bubble');
  assert.ok(qa('.cb-heart').length >= 6, 'hearts burst');
  assert.deepStrictEqual(errors, [], 'no errors at the end: ' + errors.join('; '));
  console.log('features: all passed'); process.exit(0);
})().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
