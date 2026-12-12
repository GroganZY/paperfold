// Independent rescoring for the two-order planner. No network or npm install.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pack } = require('./engine.js');
const { examples, reuse } = require('./jobs.js');
const { compare, press, initial, mixedDemo } = require('./pair.js');
const { clean } = require('./pair.js');
assert.deepEqual(clean({w:60,h:30,n:36,rot:true,mixed:false}),initial);
assert.throws(()=>clean({...press,inset:null}),/labels/);
assert.throws(()=>clean({...press,minW:-1}),/labels/);
assert.equal(pack({...examples[0],orders:[...examples[0].orders].sort((a,b)=>b.h-a.h)}).baseline.length,4);
const orders = require('./orders.json');
const target = { w: 50, h: 25, n: 36, rot: true, mixed: true, minW: 70, minH: 100, inset: 3 };
assert.deepEqual(press, target);
assert.equal(orders.length, 100);
assert.equal(examples.length, 3);

// Keep the generator identical, but bypass pair.js scoring and its capacity
// cache. Enumerate and materialize every candidate with the least sheet count.
function direct(job, labels) {
  const plan = pack(job);
  function evaluate(pages) {
    const fit = reuse(pages, labels.w, labels.h, job.gap, labels.rot, labels.n, labels);
    const used = new Set(fit.items.map(t => t.s + '/' + t.j)).size;
    const cuts = pages.flatMap(p => p.cuts).length;
    const areas = pages.flatMap(p => p.free.map(r => r.w * r.h));
    const rank = [-fit.items.length, used, cuts, -Math.max(0, ...areas),
                  -areas.reduce((a, b) => a + b, 0)];
    return { pages, fit, used, cuts, rank };
  }
  const before = evaluate(plan.best);
  let best = null, examined = 0;
  pack(job, pages => {
    // The engine skips longer plans once a shorter one has been seen.
    // All minimum-sheet candidates necessarily reach this callback.
    if (pages.length === plan.best.length) {
      const trial = evaluate(pages);
      examined++;
      const key = best && trial.rank.findIndex((v, i) => v !== best.rank[i]);
      if (!best || (key !== -1 && trial.rank[key] < best.rank[key])) best = trial;
    }
    return 0;
  });
  assert.ok(best && examined > 0 && examined <= plan.trials + 1);
  assert.ok(best.fit.items.length >= before.fit.items.length);
  const after = best.fit.items.length > before.fit.items.length ? best : before;
  return { before, after, examined };
}

const coordinates = r => [r.x, r.y, r.w, r.h].join(',');
function checkGeometry(job, pages, fit, labels) {
  const copies = new Set();
  for (const p of pages) {
    const m = job.margin;
    const leaves = [{ x: m, y: m, w: job.width - 2 * m, h: job.height - 2 * m }];
    for (const { axis, at, from, to } of p.cuts) {
      assert.ok(axis === 'x' || axis === 'y');
      const [span, other, cross] = axis === 'x' ? ['w','y','h'] : ['h','x','w'];
      const k = leaves.findIndex(r => r[other] === from && from + r[cross] === to &&
                                     r[axis] < at && at < r[axis] + r[span]);
      assert.ok(k >= 0, 'cut must span a current rectangle');
      const r = leaves[k], length = at - r[axis];
      leaves.splice(k, 1, { ...r, [span]: length },
                    { ...r, [axis]: at, [span]: r[span] - length });
    }
    const remaining = new Set(leaves.map(coordinates));
    for (const r of [...p.placed, ...p.free]) assert.ok(remaining.delete(coordinates(r)));
    for (const [i, r] of p.placed.entries()) {
      const order = job.orders[r.kind];
      assert.ok(order && Number.isInteger(r.i) && r.i >= 0 && r.i < order.n);
      assert.ok(!r.rot || (job.turn && !order.lock));
      assert.equal(r.w, r.rot ? order.h : order.w);
      assert.equal(r.h, r.rot ? order.w : order.h);
      const id = r.kind + '/' + r.i;
      assert.ok(!copies.has(id));
      copies.add(id);
      for (let j = 0; j < i; j++) separated(r, p.placed[j], job.gap);
    }
  }
  assert.equal(copies.size, job.orders.reduce((a, b) => a + b.n, 0));
  assert.deepEqual(fit.list.flatMap(r => r.labels), fit.items);
  assert.equal(fit.items.length, Math.min(labels.n, fit.capacity));
  for (const [i, t] of fit.items.entries()) {
    const r = pages[t.s].free[t.j], m = labels.inset;
    assert.equal(t.id, i + 1);
    assert.ok(r.w >= labels.minW && r.h >= labels.minH);
    assert.ok([t.x, t.y, t.w, t.h].every(Number.isInteger));
    assert.ok((t.w === labels.w && t.h === labels.h) ||
              (labels.rot && t.w === labels.h && t.h === labels.w));
    assert.ok(r.x + m <= t.x && t.x + t.w <= r.x + r.w - m);
    assert.ok(r.y + m <= t.y && t.y + t.h <= r.y + r.h - m);
    for (let j = 0; j < i; j++) {
      const q = fit.items[j];
      if (q.s === t.s) separated(t, q, q.j === t.j ? job.gap : 0);
    }
    for (const v of pages[t.s].placed) separated(t, v, 0);
  }
}

function separated(a, b, gap) {
  assert.ok(a.x + a.w + gap <= b.x || b.x + b.w + gap <= a.x ||
            a.y + a.h + gap <= b.y || b.y + b.h + gap <= a.y);
}

function verify(job, labels, id) {
  const beforeInput = JSON.stringify([job, labels]);
  const actual = compare(job, labels);
  const ref = direct(job, labels);
  assert.equal(JSON.stringify([job, labels]), beforeInput);
  assert.equal(actual.first.best.length, actual.second.best.length);
  for (const [p, r, used, cuts, expected] of [
    [actual.first.best, actual.now, actual.beforeUsed, actual.beforeCuts, ref.before],
    [actual.second.best, actual.after, actual.afterUsed, actual.afterCuts, ref.after]
  ]) {
    assert.deepEqual(p, expected.pages);
    assert.deepEqual(r, expected.fit);
    assert.equal(used, expected.used);
    assert.equal(cuts, expected.cuts);
    checkGeometry(job, p, r, labels);
  }
  assert.equal(actual.gain, ref.after.fit.items.length - ref.before.fit.items.length);
  assert.ok(actual.gain >= 0);
  if (!actual.gain) assert.deepEqual(actual.first, actual.second);
  return {
    id, sheets_before: actual.first.best.length, sheets_after: actual.second.best.length,
    demand: labels.n, labels_before: actual.now.items.length, labels_after: actual.after.items.length,
    gain: actual.gain, cuts_before: actual.beforeCuts, cuts_after: actual.afterCuts,
    offcuts_before: actual.beforeUsed, offcuts_after: actual.afterUsed,
    min_sheet_candidates: ref.examined
  };
}

const fixtures = examples.map((job, i) => verify(job, target, i + 1));
assert.deepEqual(fixtures.map(r => [r.sheets_before, r.labels_before, r.labels_after,
  r.cuts_before, r.cuts_after, r.offcuts_before, r.offcuts_after]), [
  [3, 31, 36, 65, 67, 1, 2],
  [4, 20, 21, 118, 103, 1, 1],
  [2, 0, 0, 20, 20, 0, 0]
]);
for (const j of examples) {
  for (const labels of [initial, mixedDemo, { ...target, n: 1 },
                        { ...target, rot: false }, { ...target, minW: 3000 }]) {
    verify(j, labels, 0);
  }
}
const rows = orders.map((job, i) => verify(job, target, i + 1));
const sum = key => rows.reduce((s, r) => s + r[key], 0);
const count = fn => rows.filter(fn).length;
const totals = Object.fromEntries(Object.keys(rows[0]).slice(1).map(key => [key, sum(key)]));
const counts = {
  improved: count(r => r.gain > 0),
  tied: count(r => !r.gain),
  completed_before: count(r => r.labels_before === r.demand),
  completed_after: count(r => r.labels_after === r.demand),
  more_cuts: count(r => r.cuts_after > r.cuts_before),
  fewer_cuts: count(r => r.cuts_after < r.cuts_before),
  more_offcuts: count(r => r.offcuts_after > r.offcuts_before),
  fewer_offcuts: count(r => r.offcuts_after < r.offcuts_before)
};
assert.equal(totals.sheets_before, totals.sheets_after);
const csv = [Object.keys(rows[0]).join(','), ...rows.map(r => Object.values(r).join(','))].join('\n') + '\n';
const output = path.join(__dirname, 'pairs.csv');
if (process.argv.includes('--write')) fs.writeFileSync(output, csv);
assert.equal(fs.readFileSync(output, 'utf8').replaceAll('\r',''), csv);
console.log('Verified all three examples and 100 generated orders against uncached placement.');
console.log(totals, counts);
