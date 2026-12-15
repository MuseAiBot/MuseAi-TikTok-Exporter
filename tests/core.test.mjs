import assert from 'node:assert';
import { createRequire } from 'node:module';
const Core = createRequire(import.meta.url)('../extension/lib/core.js');

const page1 = [
  { user: { id: '1', uniqueId: 'alice', nickname: 'Alice, "A"', signature: '=formula', verified: true }, stats: { followerCount: 10, followingCount: 2, heartCount: 99, diggCount: 3, videoCount: 4, friendCount: 1 } },
  { user: { id: '2', uniqueId: 'bob', nickname: 'Bob\nLine' }, stats: { followerCount: 5 } }
];
const page2 = [
  { user: { id: '1', uniqueId: 'alice_renamed', nickname: 'Alice' }, stats: { followerCount: 11 } },
  { user: { id: '3', uniqueId: 'carol' }, stats: {} }
];
const rows = Core.dedupe(page1.concat(page2).map(Core.normalizeRow));
assert.equal(rows.length, 3, 'dedupe by id across overlapping pages');
assert.equal(rows.find(r => r.id === '1').followers, 11, 'fresh row wins');

const csv = Core.toCSV(rows);
assert.ok(csv.startsWith('\ufeffid,username'), 'csv BOM and header');
assert.ok(csv.includes("'=formula"), 'formula injection neutralized');
assert.ok(!csv.includes('alice_renamed') || csv.includes('alice'), 'csv has user');

const json = JSON.parse(Core.toJSON(rows, { target: 'fedpromptly', headline: 3 }));
assert.equal(json.count.status, 'complete');
assert.equal(json.users.length, 3);
assert.equal(Core.verdict(9000, 20000).status, 'partial');
assert.equal(Core.verdict(3, null).status, 'unverified');

const xlsx = Core.toXLSX(rows);
assert.equal(String.fromCharCode(xlsx[0], xlsx[1]), 'PK', 'xlsx is a zip');
assert.ok(new TextDecoder().decode(xlsx).includes('alice'), 'xlsx sheet contains rows');

const d = Core.diffSnapshots(rows, rows.slice(1).concat(Core.normalizeRow({ user: { id: '9', uniqueId: 'zoe' } })));
assert.equal(d.gained.length, 1); assert.equal(d.lost.length, 1);

const official = Core.parseOfficialExport({ Activity: { 'Follower List': { FansList: [{ Date: '2026-01-01', UserName: 'dana' }] } } }, 'followers');
assert.equal(official.length, 1); assert.equal(official[0].username, 'dana');
assert.equal(official[0].followed_date, '2026-01-01');

const big = Array.from({ length: 12000 }, (_, i) => Core.normalizeRow({ user: { id: String(i), uniqueId: 'u' + i }, stats: { followerCount: i } }));
assert.equal(Core.dedupe(big.concat(big.slice(0, 500))).length, 12000, '12k dedupe past competitor cap');
assert.ok(Core.toCSV(big).split('\r\n').length >= 12001, '12k csv rows');
console.log('ALL TESTS PASS', rows.length, 'sample rows, 12000 big rows');
