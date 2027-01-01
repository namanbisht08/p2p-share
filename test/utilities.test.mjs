import test from 'node:test'; import assert from 'node:assert/strict';
import { zip, unique, size } from '../public/shared/files.js'; import { hidden } from '../public/image/meta.js'; import { hide } from '../public/redact/find.js'; import * as box from '../public/lock/box.js';
import * as j from '../public/jwt/decode.js'; import * as csv from '../public/csv/csv.js'; import * as cron from '../public/cron/cron.js'; import * as zone from '../public/cron/zone.js'; import { wifi } from '../public/qr/words.js';
import { execFileSync } from 'node:child_process'; import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'; import { tmpdir } from 'node:os';
test('zip opens with a real unzip, with names that repeat or are not English', async () => {
  const z = await zip([['a.txt', 'one'], ['a.txt', 'two'], ['हिंदी.txt', 'three']].map(([name, t]) => ({ name, blob: new Blob([t]) }))), d = mkdtempSync(tmpdir() + '/zip'); writeFileSync(d + '/x.zip', new Uint8Array(await z.arrayBuffer()));
  const out = execFileSync('python3', ['-I', '-c', 'import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print("|".join(n+"="+z.read(n).decode() for n in z.namelist()))', d + '/x.zip'], { encoding: 'utf8', env: { ...process.env, PYTHONIOENCODING: 'utf8' } }); rmSync(d, { recursive: true });
  assert.equal(out.trim(), 'a.txt=one|a (2).txt=two|हिंदी.txt=three'); assert.deepEqual(unique(['A', 'a']), ['A', 'a (2)']); assert.equal(size(1234567), '1.2 MB');
});
test('finds a position hidden in a photo', () => {
  const tiff = [0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 0x88, 0x25, 0, 4, 0, 0, 0, 1, 0, 0, 0, 26, 0, 0, 0, 0, 0, 1, 0, 2, 0, 5, 0, 0, 0, 3, 0, 0, 0, 0], seg = (d) => [0xff, 0xe1, 0, d.length + 8, 0x45, 0x78, 0x69, 0x66, 0, 0, ...d], jpg = (...s) => new Uint8Array([0xff, 0xd8, ...s.flat(), 0xff, 0xda, 0, 2, 0, 0]);
  assert.deepEqual(hidden(jpg(seg(tiff))), { any: true, place: true }); assert.deepEqual(hidden(jpg()), { any: false, place: false }); const none = [...tiff]; none[11] = 0x26; assert.deepEqual(hidden(jpg(seg(none))), { any: true, place: false });
});
test('hides private details and nothing else', () => {
  const r = hide('mail asha@example.com or asha@example.com, call +91 98765 43210, card 4111 1111 1111 1111, from 10.0.0.12 PAN ABCPE1234F uid 2345 6789 0123 upi ravi@okaxis');
  assert.equal(r.text, 'mail [email 1] or [email 1], call [phone 1], card [card 1], from [ip 1] PAN [pan 1] uid [aadhaar 1] upi [upi 1]'); assert.equal(r.total, 8);
  assert.equal(hide('GSTIN 27AAPFU0939F1ZV').text, 'GSTIN [gstin 1]');
  assert.equal(hide('DB_PASSWORD=hunter2 "token": "abc def" postgres://me:pw123@db/x').text, 'DB_PASSWORD=[password 1] "token": [password 2] postgres://me:[password 3]@db/x');
  assert.equal(hide('Authorization: Bearer abcdefghijklmnop1234').text, 'Authorization: Bearer [key 1]'); assert.equal(hide('key AKIAIOSFODNN7EXAMPLE').text, 'key [key 1]');
  for (const t of ['2026-12-31 10:22:33 took 1234 ms', 'version 1.2.3', 'order 12345678', '4111 1111 1111 1112 x']) assert.equal(hide(t).count.card, undefined, t); assert.equal(hide('2026-12-31 10:22:33 took 1234 ms, v1.2.3').total, 0);
  assert.equal(hide('asha@example.com, asha 10.0.0.1x', new Set(), ['asha', 'asha 10']).text, '[email 1], [ip 1]x'.replace('[ip 1]x', '[hidden 1].0.0.1x'));
  assert.equal(hide('Asha met ASHA', new Set(), ['asha']).text, '[hidden 1] met [hidden 1]'); assert.equal(hide('a@b.co', new Set(['email', 'upi'])).total, 0);
});
test('a locked file opens only with its password, and only whole', async () => {
  const data = new Uint8Array(box.PIECE + 1000).map((_, i) => i * 7), f = new File([data], 'नोट.bin', { type: 'x/y' }), l = await box.lock(f, 'pass one'); assert.ok(await box.isLocked(l)); assert.ok(!(await box.isLocked(f)));
  const o = await box.unlock(l, 'pass one'); assert.equal(o.name, 'नोट.bin'); assert.equal(o.blob.type, 'x/y'); assert.deepEqual(new Uint8Array(await o.blob.arrayBuffer()), data);
  await assert.rejects(box.unlock(l, 'pass two'), /password/); await assert.rejects(box.unlock(l.slice(0, box.HEAD + box.PIECE + box.TAG), 'pass one')); const b = new Uint8Array(await l.arrayBuffer()); b[b.length - 1] ^= 1; await assert.rejects(box.unlock(new Blob([b]), 'pass one'), /damaged/);
  const e = await box.unlock(await box.lock(new File([], 'empty'), 'x'), 'x'); assert.equal(e.blob.size, 0); assert.match(box.password(), /^(\w{5}-){3}\w{5}$/);
});
test('tokens and Base64', () => {
  const t = [{ alg: 'HS256' }, { name: 'आशा', exp: 5 }].map((x) => j.encode(new TextEncoder().encode(JSON.stringify(x)), true)).join('.') + '.sig'; assert.equal(j.token('Bearer ' + t).payload.name, 'आशा');
  assert.throws(() => j.token('a.b'), /three parts/); assert.throws(() => j.token('a.b.c.d.e'), /encrypted/); assert.throws(() => j.token('!!.b.c'), /not readable/); assert.throws(() => j.toBytes('ab*c'), /\*/); assert.throws(() => j.toBytes('abcde'), /cut short/);
  assert.equal(j.toText(j.toBytes('aMOp\n')), 'hé'); assert.equal(j.toText(new Uint8Array([255, 254])), null); assert.equal(j.kindOf(j.toBytes('iVBORw0KGgo=')), 'png'); assert.equal(j.encode(new Uint8Array([251, 255]), true), '-_8'); assert.equal(j.ago(-7200000), '2 hours ago');
});
test('CSV both ways', () => {
  assert.deepEqual(csv.toJson('\ufeffname,zip,n\r\n"A ""B"", C",007,1.50\n"two\nlines",x,\n').data, [{ name: 'A "B", C', zip: '007', n: 1.5 }, { name: 'two\nlines', zip: 'x', n: '' }]);
  assert.equal(csv.guess('a;b;c\n1,5;2;3'), ';'); assert.deepEqual(csv.toJson('a,a,__proto__\n1,2,3,4').data.map((x) => JSON.stringify(x)), ['{"a":1,"a_2":2,"__proto__":3,"column_4":4}']); assert.equal(csv.toJson('n\n12345678901234567890').data[0].n, '12345678901234567890');
  assert.throws(() => csv.parse('a\n"b'), /line 2/); assert.equal(csv.toCsv('[{"a":{"b":1},"c":[1,2]},{"d":"x,y"}]').text, 'a.b,c,d\r\n1,"[1,2]",\r\n,,"x,y"'); assert.throws(() => csv.toCsv('5'), /list/);
});
test('cron in words', () => {
  for (const [c, w] of [['* * * * *', 'Every minute.'], ['*/5 * * * *', 'Every 5 minutes.'], ['*/7 * * * *', 'Every 7 minutes, counted from the start of each hour.'], ['0 * * * *', 'Every hour, on the hour.'], ['15 * * * *', 'Every hour, 15 minutes past.'], ['30 9 * * 1-5', 'At 09:30, Monday to Friday.'], ['0 9,18 * * *', 'At 09:00 and 18:00, every day.'], ['*/15 9-17 * * mon-fri', 'Every 15 minutes, from 09:00 to 17:59, Monday to Friday.'], ['0 0 1 * *', 'At 00:00, on day 1 of the month.'], ['0 0 13 * 5', 'At 00:00, on day 13 of the month and also every Friday.'], ['0 6 1 jan,jul *', 'At 06:00, on day 1 of the month, in January and July.'], ['@weekly', 'At 00:00, on Sunday.'], ['0 9 * * 5-7', 'At 09:00, on Sunday, Friday and Saturday.'], ['0 */2 * * *', 'Every 2 hours from midnight, on the hour.']]) assert.equal(cron.describe(cron.parse(c)), w, c);
  for (const c of ['', '* * * *', '60 * * * *', '* * * * 8', '5-1 * * * *', '*/0 * * * *', 'a * * * *', '1- * * * *']) assert.throws(() => cron.parse(c), undefined, c);
});
test('cron times, across clock changes', () => {
  const at = (c, from, z, n) => cron.next(cron.parse(c), Date.parse(from), z, n).map((x) => new Date(x).toISOString().slice(0, 16));
  assert.deepEqual(at('30 9 * * 1-5', '2026-12-31T04:00:00Z', 'Asia/Kolkata', 2), ['2027-01-01T04:00', '2027-01-04T04:00']); assert.deepEqual(at('0 0 29 2 *', '2026-01-01T00:00:00Z', 'UTC', 2), ['2028-02-29T00:00', '2032-02-29T00:00']); assert.deepEqual(at('0 0 31 2 *', '2026-01-01T00:00:00Z', 'UTC'), []);
  assert.deepEqual(at('30 2 * * *', '2026-03-07T12:00:00Z', 'America/New_York', 1), ['2026-03-09T06:30']); assert.deepEqual(at('30 1 * * *', '2026-11-01T00:00:00Z', 'America/New_York', 2), ['2026-11-01T05:30', '2026-11-02T06:30']);
  assert.equal(zone.moment(Date.UTC(2026, 0, 1, 12), 'Asia/Kolkata'), Date.UTC(2026, 0, 1, 6, 30)); assert.equal(zone.utcName(330), 'UTC+5:30'); assert.equal(zone.utcName(-480), 'UTC−8');
});
test('Wi-Fi in a QR code', () => { assert.equal(wifi({ name: 'My;Net', pass: 'a:b', kind: 'WPA' }), 'WIFI:T:WPA;S:My\\;Net;P:a\\:b;;'); assert.equal(wifi({ name: 'x', pass: '', hidden: true }), 'WIFI:T:nopass;S:x;H:true;;'); });
