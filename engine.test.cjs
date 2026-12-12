// Run with Node.js 18+ in this directory. Uses no third-party code.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { pack } = require('./engine.js');
assert.equal(globalThis.PaperEngine.pack, pack);

const sample = {
  width: 297, height: 420, margin: 0, gap: 0, turn: true,
  orders: [{ w: 148, h: 105, n: 8 }, { w: 90, h: 54, n: 12 }, { w: 70, h: 210, n: 3 }]
};
const product = r => r.w * r.h;
const geomKey = r => [r.x, r.y, r.w, r.h].join(':');
const stats = { cases: 0, pages: 0, cuts: 0, placements: 0 };

// Replay from the trimmed stock using the cut coordinates only. Each cut
// must split exactly one current leaf into two positive-area rectangles.
function replay(input, page) {
  const { width, height, margin: m, gap } = input;
  const leaves = [{ x: m, y: m, w: width - m * 2, h: height - m * 2 }];
  const initialArea = product(leaves[0]);
  assert.ok(page.placed.length > 0);
  for (const { axis, at, from, to } of page.cuts) {
    assert.ok(axis === 'x' || axis === 'y');
    assert.ok([at, from, to].every(Number.isInteger) && from < to);
    const hit = leaves.filter(r => axis === 'x'
      ? r.x < at && at < r.x + r.w && r.y === from && r.y + r.h === to
      : r.y < at && at < r.y + r.h && r.x === from && r.x + r.w === to);
    assert.equal(hit.length, 1, 'cut must span exactly one unsplit rectangle');
    const r = hit[0];
    leaves.splice(leaves.indexOf(r), 1);
    if (axis === 'x') {
      leaves.push({ ...r, w: at - r.x }, { ...r, x: at, w: r.x + r.w - at });
    } else {
      leaves.push({ ...r, h: at - r.y }, { ...r, y: at, h: r.y + r.h - at });
    }
  }
  assert.equal(leaves.reduce((sum, r) => sum + product(r), 0), initialArea);
  const remaining = new Map(leaves.map(r => [geomKey(r), r]));
  assert.equal(remaining.size, leaves.length);
  const all = page.placed.concat(page.free);
  let accounted = 0;
  for (const [index, r] of all.entries()) {
    const { x, y, w, h } = r;
    assert.ok([x, y, w, h].every(Number.isInteger));
    assert.ok(w > 0 && h > 0 && x >= m && y >= m && x + w <= width - m && y + h <= height - m);
    assert.ok(remaining.delete(geomKey(r)), 'piece or remnant must be a distinct terminal leaf');
    accounted += w * h;
    for (let j = 0; j < index; j++) {
      const q = all[j];
      const clearance = index < page.placed.length ? gap : 0;
      assert.ok(x >= q.x + q.w + clearance || q.x >= x + w + clearance ||
                y >= q.y + q.h + clearance || q.y >= y + h + clearance,
                'overlap or insufficient clearance');
    }
  }
  for (const r of remaining.values()) {
    // Every unreported fragment must be a reserved gutter or a clipped edge.
    assert.ok(gap > 0 && Math.min(r.w, r.h) <= gap);
    accounted += product(r);
  }
  assert.equal(accounted, initialArea);
  stats.pages++;
  stats.cuts += page.cuts.length;
}

function verify(input, result) {
  const expected = [];
  let area = 0;
  for (const [kind, o] of input.orders.entries()) {
    area += o.w * o.h * o.n;
    for (let i = 0; i < o.n; i++) expected.push(kind + '-' + i);
  }
  const usable = (input.width - 2 * input.margin) * (input.height - 2 * input.margin);
  assert.equal(result.lower, Math.ceil(area / usable));
  assert.equal(result.trials, 128);
  assert.equal(result.area, area);
  assert.equal(result.count, expected.length);
  assert.ok(result.lower <= result.best.length && result.best.length <= result.baseline.length);
  for (const pages of [result.baseline, result.best]) {
    const actual = [];
    for (const page of pages) {
      replay(input, page);
      for (const { kind, i, w, h, rot } of page.placed) {
        assert.ok(Number.isInteger(kind) && Number.isInteger(i));
        assert.equal(typeof rot, 'boolean');
        const order = input.orders[kind];
        assert.ok(order && 0 <= i && i < order.n);
        assert.ok(!rot || (input.turn && !order.lock && order.w !== order.h));
        assert.equal(w, rot ? order.h : order.w);
        assert.equal(h, rot ? order.w : order.h);
        actual.push(kind + '-' + i);
        stats.placements++;
      }
    }
    if (pages === result.baseline) assert.deepEqual(actual, expected);
    assert.deepEqual(actual.sort(), expected.slice().sort());
  }
  stats.cases++;
}

function check(input, pages) {
  const untouched = structuredClone(input);
  const result = pack(input);
  assert.deepEqual(input, untouched);
  verify(input, result);
  if (pages) assert.deepEqual([result.baseline.length, result.best.length, result.lower], pages);
  return result;
}

// Contract, determinism, browser script export and two reproducible examples.
const demo = check(sample, [3, 2, 2]);
assert.equal(demo.area, 226740);
assert.deepEqual(demo, pack(sample));
const sandbox = {};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'engine.js'), 'utf8'), sandbox);
assert.equal(JSON.stringify(sandbox.PaperEngine.pack(sample)), JSON.stringify(demo));
check({ ...sample, turn: false }, [3, 3, 2]);
const print = { ...sample, margin: 10, gap: 2 };
check(print, [4, 3, 3]);
check({ ...print, turn: false }, [4, 4, 3]);

// Negative controls: check the verifier itself rejects a damaged proof.
const broken = structuredClone(demo.best[0]);
broken.cuts[0].from++;
assert.throws(() => replay(sample, broken), /exactly one/);
const shifted = structuredClone(demo.best[0]);
shifted.placed[0].x++;
assert.throws(() => replay(sample, shifted));

// The gap is between pieces, never charged against an outside edge.
const narrow = { width: 30, height: 20, margin: 3, gap: 2, turn: true,
                 orders: [{ w: 11, h: 14, n: 2, lock: true }] };
const exact = check(narrow, [1, 1, 1]);
assert.equal(exact.best[0].cuts.length, 2);
assert.deepEqual(exact.best[0].cuts[0], { axis: 'x', at: 14, from: 3, to: 17 });
assert.equal(exact.best[0].free.length, 0);
check({ ...narrow, gap: 3 }, [2, 2, 1]);
check({ ...narrow, orders: [{ w: 22, h: 14, n: 1 }] }, [1, 1, 1]);
const forced = check({ ...narrow, gap: 50, orders: [{ w: 14, h: 24, n: 1 }] }, [1, 1, 1]);
assert.equal(forced.best[0].placed[0].rot, true);
assert.equal(forced.best[0].cuts.length, 0);
check({ ...narrow, margin: 9, gap: 50, orders: [{ w: 1, h: 2, n: 4 }] }, [4, 4, 1]);
check({ width: 3000, height: 3000, margin: 200, gap: 50, turn: false,
        orders: [{ w: 2600, h: 2600, n: 120 }] }, [120, 120, 120]);
check({ ...sample, orders: Array.from({ length: 10 }, (_, k) =>
  ({ w: k + 1, h: 10 - k, n: 12, lock: k % 2 === 0 })) });

function reject(input, message) {
  assert.throws(() => pack(input), { message });
}
for (const bad of [null, 1, 'A3', {}, { ...sample, width: 19 }, { ...sample, height: 3001 },
                   { ...sample, turn: 'true' }, { ...sample, width: '297' }]) reject(bad, 'sheet');
for (const margin of [null, -1, 148.5, 149, 201, '0', undefined]) reject({ ...sample, margin }, 'margin');
for (const gap of [-1, 51, 0.1, NaN, null, false, '0', undefined]) reject({ ...sample, gap }, 'gap');
for (const orders of [null, [], {}, [null], Array(11).fill(sample.orders[0]),
                      [{ w: 1, h: 1, n: 120 }, { w: 1, h: 1, n: 1 }]]) reject({ ...sample, orders }, 'count');
for (const n of [-1, 0, 1.5, '2', 121, Infinity]) reject({ ...sample, orders: [{ w: 1, h: 1, n }] }, 'count');
for (const w of [0, -1, null, '3', 1.1, Infinity, 421]) {
  reject({ ...sample, orders: [sample.orders[0], { w, h: 1, n: 1 }] }, 'size:1');
}
reject({ ...narrow, orders: [{ w: 14, h: 24, n: 1, lock: true }] }, 'size:0');
reject({ ...narrow, turn: false, orders: [{ w: 14, h: 24, n: 1 }] }, 'size:0');
reject({ ...narrow, orders: [{ w: 14, h: 24, n: 1, lock: 'no' }] }, 'size:0');

// Seeded generation includes sheets with tiny usable interiors and gaps larger
// than one piece. Swap some input sides to force the rotation-only path.
const runs = 1000;
let seed = 20261213;
function random(n) {
  seed = (seed * 16807) % 2147483647;
  return seed % n;
}
for (let k = 0; k < runs; k++) {
  const width = 20 + random(681), height = 20 + random(681);
  const m = random(Math.min(201, Math.ceil(Math.min(width, height) / 2)));
  const gap = k % 3 === 0 ? 0 : random(51);
  const turn = !!random(2);
  const orders = Array.from({ length: 1 + random(7) }, () => {
    const lock = !!random(2);
    let w = 1 + random(width - 2 * m), h = 1 + random(height - 2 * m);
    if (turn && !lock && random(2)) [w, h] = [h, w];
    return { w, h, lock, n: 1 + random(6) };
  });
  const input = { width, height, margin: m, gap, turn, orders };
  try {
    const result = check(input);
    if (k % 50 === 0) assert.deepEqual(result, pack(input));
  } catch (error) {
    console.error('Reproduce case ' + k + ' with ' + JSON.stringify(input));
    throw error;
  }
}
console.log('Verified 1,000 seeded orders and edge cases, both layouts. Seed 20261213.');
console.log(stats);
