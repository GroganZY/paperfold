# Paperfold layout engine

The planner answers two questions. How many sheets will this order use, and can the pieces actually be separated with straight cuts? Every plan includes both piece positions and an ordered set of cuts. You can replay a plan from trimmed stock without running the packing algorithm again.

## Reproduce the example

Use Node.js 18 or later. From the directory containing this file, run `node engine.test.cjs` to verify both layouts. No installation, network, GPU or user data is needed.

The following code runs at the Node prompt. On a web page, load `engine.js` as a classic script and use `const { pack } = globalThis.PaperEngine` in place of the first line.

```js
const { pack } = require('./engine.js')
const job = {
  width: 297, height: 420, margin: 10, gap: 2, turn: true,
  orders: [
    { w: 148, h: 105, n: 8 },
    { w: 90, h: 54, n: 12 },
    { w: 70, h: 210, n: 3 }
  ]
}
const plan = pack(job)
console.log(plan.baseline.length, plan.best.length, plan.lower) // 4 3 3
console.table(plan.best[0].cuts)
```

The 23 finished pieces occupy 226,740 mm². With 10 mm reserved at each edge, a trimmed A3 sheet offers 277 × 400 mm. Two sheets offer only 221,600 mm², even before allowing gaps. A valid three-sheet plan therefore uses the fewest possible sheets under those settings.

| Edge margin | Gap | Allow 90° turns | Row layout | Selected layout | Area bound |
| --- | --- | --- | --- | --- | --- |
| 0 mm | 0 mm | Yes | 3 | 2 | 2 |
| 0 mm | 0 mm | No | 3 | 3 | 2 |
| 10 mm | 2 mm | Yes | 4 | 3 | 3 |
| 10 mm | 2 mm | No | 4 | 4 | 3 |

The zero-margin example assumes usable stock extends to every edge. Check your printer's printable area first. At 10 mm and 2 mm with rotation enabled, the ordered row plan uses 74 cuts across four sheets. The selected plan uses 65 cuts across three sheets. These counts exclude the initial trim. They describe individual split operations with no stack cutting.

The input order matters to the row method. Trying all six permutations of the three order lines at 10 mm and 2 mm with rotation enabled gives five four-sheet row plans and one five-sheet row plan. The search fits every permutation on three sheets. All of these numbers describe the sample geometry. Real savings depend on the existing shop process, equipment and rejected prints.

## Inputs and errors

Use integer millimetres. Numeric strings are rejected. A finished piece fits only if its complete rectangle lies inside the trimmed sheet in at least one permitted orientation.

| Input field | Accepted values | Error message |
| --- | --- | --- |
| `width`, `height`, `turn` | Sheet sides 20–3000 each and a boolean for global rotation | `sheet` |
| `margin` | 0–200 at each edge, leaving positive usable width and height | `margin` |
| `gap` | 0–50 between pieces | `gap` |
| `orders`, `n` | 1–10 lines, each with a positive integer quantity, 120 pieces total at most | `count` |
| `w`, `h`, optional `lock` | Positive sides that fit, optional boolean lock to prevent rotation on that line | `size:k` where k is the zero-based line |

Rotations are clockwise quarter turns. A global `turn` of false locks every line. A line with `lock: true` stays upright even when global rotation is enabled. A square stays upright. The input is read without modification.

## Read a plan

`pack(job)` returns two lists of pages, `baseline` and `best`. The other fields are `area` in square millimetres of finished product, `count` in pieces, `lower` in sheets, and `trials` in evaluated search configurations.

Each page uses absolute millimetres from the **top left of the original sheet**. The x axis points right and the y axis points down. The edge margin is already included in all coordinates.

- `placed` gives the zero-based order line `kind`, zero-based copy `i` within that line, top left `x, y`, final dimensions `w, h`, and boolean `rot`.
- `free` lists independent rectangular offcuts after all cuts. Each has `x, y, w, h`. Those pieces are disjoint. Physical separation, print quality and a later job's margins can limit whether they are useful.
- `cuts` lists straight cuts in execution order. For `axis: "x"`, cut vertically at x = `at` from y = `from` to y = `to`. For `axis: "y"`, cut horizontally at y = `at` from x = `from` to x = `to`. Coordinates remain in the original sheet frame after every cut.

Trim the margins before following the list. Each cut spans exactly one current rectangle, dividing it into two. No cut crosses a finished piece. The gap is a clearance between pieces along at least one axis. It adds no outer border and assumes zero material lost to the blade. A split removes a separate gutter strip when the tail exceeds the gap. A tail as narrow as the gap or narrower is discarded in full. Neither these strips nor the edge margins count as free offcuts. A useful check on each page is

```text
gross sheet area = edge trim + finished area + free offcuts + discarded strips
```

## What the search optimizes

This section describes the first-order planner. Optional paired mode inserts the label score immediately after sheet count. See [the separate experiment](PAIR.md) for its priorities and costs.

Both methods use the same input, margins, inter-piece gaps, rotation policy and line locks.

1. The **row layout** processes the original order from left to right. The first item fixes each row's height. The next copy tries its original orientation first, then rotation if allowed. When neither fits, a new row starts below. A fresh sheet is used if the remaining height is insufficient. Leftover spaces in prior rows are set aside.
2. The **search** places each piece at the top left of a fitting free rectangle and tries existing sheets before opening a new one. A vertical-first cut preserves a full-height strip on the right. A horizontal-first cut preserves a full-width strip below. Either way, the smaller second cut finishes the piece. Both remaining offcuts stay available.
3. The selected plan minimizes sheet count first. Ties prefer the largest single free rectangle by area, then fewer cuts, then more total offcut area. A complete tie keeps the first plan seen. Including the row plan as the first candidate guarantees the selected plan uses no more sheets than this baseline.

The engine evaluates 8 orderings × 4 fitting scores × 4 split policies, plus the baseline. Equal dimensions can yield identical layouts, so 128 counts configurations. It does not count unique layouts.

| Choice | Variants |
| --- | --- |
| Ordering | Descending area, long side, short side, width, height or perimeter, followed by input order and ascending area |
| Fit | Smallest leftover area, shortest leftover side, longest leftover side or least vertical slack, each minimized with a deterministic tie break |
| Split | Compare horizontal and vertical slack, compare potential full strips by area, always horizontal first or always vertical first |

The area bound `ceil(area / ((width − 2 × margin) × (height − 2 × margin)))` ignores shape and gap constraints. Matching the bound certifies the minimum sheet count for this job. A result above the bound leaves optimality open. The planner assumes rectangular stock of one kind and one thickness. It does not model artwork bleed, duplex alignment, grain beyond rotation locks, mechanical clamp clearance, minimum offcut width or machine-specific tolerances.

## Independent checks

`engine.test.cjs` starts with the trimmed sheet and replays each cut independently, checking for exactly one matching rectangle. It matches each piece and offcut to a distinct final rectangle and accounts for every strip. It also checks ordered copy identities, bounds, dimensions, gaps, rotation locks, objective bounds, repeatability and the browser export. Damaged sample cuts and shifted coordinates must fail verification.

The test suite includes 1,000 reproducible generated jobs with seed 20261213, 11 fixed examples and boundary jobs, and separate invalid-input cases. The generated jobs exercise geometry. They are unsuitable for estimating a print shop's typical savings. To measure that, compare matched runs on the same stock and settings, count actual sheets including reprints, and record cutting time and rejected pieces.
