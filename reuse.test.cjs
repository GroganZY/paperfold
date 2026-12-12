// Run with Node.js 18+. The reference solver tries every millimetre of every
// possible division, independent of the strip-count search in jobs.js.
'use strict';
const assert = require('node:assert/strict');
const { pack } = require('./engine.js');
const { examples, reuse } = require('./jobs.js');

function oracle(r, w, h, gap, turn, options) {
  const { minW = 0, minH = 0, inset = 0, mixed = false } = options;
  if (r.w < minW || r.h < minH) return 0;
  const W = r.w - inset * 2, H = r.h - inset * 2;
  if (W <= 0 || H <= 0) return 0;
  function one(x, y, a, b) {
    if (x < a || y < b) return 0;
    return (1 + Math.floor((x - a) / (a + gap))) * (1 + Math.floor((y - b) / (b + gap)));
  }
  const normal = (x, y) => one(x, y, w, h);
  const rotated = (x, y) => one(x, y, h, w);
  let best = normal(W, H);
  if (!turn) return best;
  best = Math.max(best, rotated(W, H));
  if (!mixed) return best;
  for (let t = 1; t + gap < W; t++) {
    best = Math.max(best, normal(t, H) + rotated(W - t - gap, H),
                    rotated(t, H) + normal(W - t - gap, H));
  }
  for (let t = 1; t + gap < H; t++) {
    best = Math.max(best, normal(W, t) + rotated(W, H - t - gap),
                    rotated(W, t) + normal(W, H - t - gap));
  }
  return best;
}

// Can a sequence of end-to-end cuts separate this exact set of emitted
// rectangles? Reconstruct the proof from their geometry alone.
function verifyCuts(items, gap) {
  if (items.length < 2) return;
  for (const [axis, side] of [['x', 'w'], ['y', 'h']]) {
    const sorted = items.slice().sort((a, b) => a[axis] - b[axis]);
    let end = -Infinity;
    for (let i = 1; i < sorted.length; i++) {
      end = Math.max(end, sorted[i - 1][axis] + sorted[i - 1][side]);
      if (end + gap > sorted[i][axis]) continue;
      verifyCuts(sorted.slice(0, i), gap);
      verifyCuts(sorted.slice(i), gap);
      return;
    }
  }
  assert.fail('no straight split through the remaining labels');
}

const totals = { offcuts: 0, mixedUsed: 0, labels: 0, horizontal: 0, vertical: 0 };
function verify(pages, w, h, gap, turn, n, options) {
  const result = reuse(pages, w, h, gap, turn, n, options);
  const { minW = 0, minH = 0, inset = 0, mixed = false } = options;
  const seen = new Set();
  let capacity = 0, remaining = n;
  assert.equal(result.list.length, pages.reduce((sum, p) => sum + p.free.length, 0));
  for (const r of result.list) {
    const src = pages[r.s].free[r.j];
    const key = r.s + '/' + r.j;
    assert.ok(!seen.has(key));
    seen.add(key);
    for (const key of ['x', 'y', 'w', 'h']) assert.equal(r[key], src[key]);
    assert.equal(r.blocked, src.w < minW || src.h < minH);
    const expected = oracle(src, w, h, gap, turn, options);
    assert.equal(r.grid.fit, expected);
    assert.equal(r.labels.length, Math.min(remaining, expected));
    remaining -= r.labels.length;
    capacity += expected;
    totals.offcuts++;
    totals.labels += r.labels.length;
    assert.equal(r.mixed, new Set(r.labels.map(l => l.w)).size > 1);
    if (r.mixed) {
      assert.ok(turn && mixed && w !== h);
      const first = r.labels.filter(t => t.w === w), second = r.labels.filter(t => t.w === h);
      const axis = r.grid.axis, side = axis === 'x' ? 'w' : 'h';
      assert.ok(['x', 'y'].includes(axis));
      const end = Math.max(...first.map(t => t[axis] + t[side]));
      assert.ok(end + gap <= Math.min(...second.map(t => t[axis])));
      assert.equal(r.grid.zones.length, 2);
      assert.equal(r.grid.zones[0].fit + r.grid.zones[1].fit, expected);
      totals.mixedUsed++;
      totals[axis === 'x' ? 'vertical' : 'horizontal']++;
    }
    verifyCuts(r.labels, gap);
    for (const [i, z] of r.labels.entries()) {
      assert.ok([z.x, z.y, z.w, z.h, z.id].every(Number.isInteger));
      assert.equal(z.s, r.s);
      assert.equal(z.j, r.j);
      assert.ok((z.w === w && z.h === h) || (turn && z.w === h && z.h === w));
      assert.ok(z.x >= r.x + inset && z.x + z.w <= r.x + r.w - inset);
      assert.ok(z.y >= r.y + inset && z.y + z.h <= r.y + r.h - inset);
      for (let j = 0; j < i; j++) {
        const t = r.labels[j];
        assert.ok(t.x + t.w + gap <= z.x || z.x + z.w + gap <= t.x ||
                  t.y + t.h + gap <= z.y || z.y + z.h + gap <= t.y);
      }
    }
  }
  assert.equal(result.capacity, capacity);
  assert.equal(result.items.length, Math.min(n, capacity));
  assert.deepEqual(result.list.flatMap(r => r.labels), result.items);
  result.items.forEach((z, i) => assert.equal(z.id, i + 1));
  return result;
}

const pages = pack(examples[0]).best;
const originalPages = structuredClone(pages);
const feed = { minW: 70, minH: 100 }, stock = { ...feed, inset: 3 };
const old = reuse(pages, 60, 30, 2, true, 36);
assert.deepEqual(old, verify(pages, 60, 30, 2, true, 36, {}));
assert.equal(old.capacity, 30);
assert.deepEqual(old.list.filter(r => r.grid.fit).map(r => r.grid.fit), [24, 4, 1, 1]);
assert.deepEqual(old.items[0], { x: 10, y: 154, w: 60, h: 30, s: 2, j: 2, id: 1 });
for (const [options, a, b, c] of [[{}, 30, 17, 17], [feed, 24, 15, 15],
                                  [{ inset: 3 }, 30, 14, 17], [stock, 24, 12, 15]]) {
  for (const mixed of [false, true]) {
    const settings = { ...options, mixed };
    const badges = verify(pages, 60, 30, 2, true, 36, settings);
    assert.equal(badges.capacity, a);
    assert.equal(badges.list.filter(r => r.blocked).length, options.minW ? 11 : 0);
    assert.equal(verify(pages, 80, 40, 2, true, 15, settings).capacity, mixed ? c : b);
  }
}
const split = { ...stock, mixed: true };
const labels = verify(pages, 80, 40, 2, true, 15, split);
assert.equal(labels.list[0].mixed, true);
assert.equal(labels.items.filter(t => t.w === 40).length, 3);
assert.equal(labels.items[12].x, 177);
assert.equal(labels.items[12].y, 157);
assert.equal(verify(pages, 80, 40, 2, true, 12, split).list[0].mixed, false);
assert.equal(verify(pages, 80, 40, 2, false, 15, split).capacity, 12);
assert.deepEqual(originalPages, pages);

const offcut = (w, h) => [{ free: [{ x: 9, y: 6, w, h }] }];
assert.equal(verify(offcut(100, 70), 60, 30, 0, true, 5, feed).list[0].blocked, true);
assert.equal(verify(offcut(70, 100), 60, 30, 0, true, 5, feed).list[0].blocked, false);
const zero = verify(offcut(70, 100), 60, 30, 0, true, 5, { ...feed, inset: 35 });
assert.equal(zero.capacity, 0);
assert.equal(zero.list[0].blocked, false);
assert.equal(verify(offcut(100, 100), 94, 94, 50, true, 1, { inset: 3 }).capacity, 1);
assert.equal(verify([], 50, 30, 0, false, 2, split).capacity, 0);
for (const options of [null, [], 7, { minW: -1 }, { minH: '100' }, { minH: 3001 },
                       { inset: Infinity }, { inset: 0.1 }, { mixed: 1 }]) {
  assert.throws(() => reuse(pages, 80, 40, 2, true, 15, options), { message: 'labels' });
}

// Each random case compares a full plan with the exact coordinate scan.
let seed = 721932;
const random = n => (seed = seed * 16807 % 2147483647) % n;
for (let i = 0; i < 2000; i++) {
  const offcuts = offcut(1 + random(320), 1 + random(320));
  const w = 1 + random(95), h = 1 + random(95), g = random(8);
  const turn = i % 7 !== 0;
  const options = { minW: random(40), minH: random(45), inset: random(12), mixed: i % 6 !== 0 };
  const result = verify(offcuts, w, h, g, turn, 1 + random(100), options);
  const ordinary = reuse(offcuts, w, h, g, turn, 1, { ...options, mixed: false });
  assert.ok(result.capacity >= ordinary.capacity);
  if (!turn || !options.mixed) assert.equal(result.capacity, ordinary.capacity);
}
assert.ok(totals.horizontal > 0 && totals.vertical > 0);
// Stress the capacity calculation without expanding every theoretical slot.
const giant = Array.from({ length: 120 }, () => ({ free: [{ x: 0, y: 0, w: 3000, h: 3000 }] }));
const huge = reuse(giant, 1, 1, 0, true, 500, { mixed: true });
assert.equal(huge.capacity, 1080000000);
assert.equal(huge.items.length, 500);
const tall = Array.from({ length: 120 }, () => ({ free: [{ x: 0, y: 0, w: 2999, h: 2999 }] }));
const tiny = reuse(tall, 1, 2, 0, true, 500, { mixed: true });
assert.equal(tiny.capacity, Math.floor(2999 * 2999 / 2) * 120);
assert.equal(tiny.items.length, 500);
console.log('Offcut fixtures and 2,000 seeded jobs passed. Seed 721932.');
console.log(totals);
