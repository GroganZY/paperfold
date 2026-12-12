# Can the next order use today's offcuts?

The print room has two orders in hand. The first is a batch of print pieces. The second is a request for 36 identical labels. A different arrangement of the first order might leave more useful shapes for the labels. The decision has to happen **before the first order is printed**.

In the first A3 example, the ordinary three-sheet layout leaves room for 31 labels. Another three-sheet layout fits all 36. The trade-off is two extra cuts on the first job and a second offcut to feed through the printer.

## Compare the same orders

The reference case uses 50 × 25 mm labels, up to 36 per order, with 90° rotation and two-region mixed grids enabled. Each offcut must be at least 70 mm wide and 100 mm high in its original feed direction. Each side has a 3 mm unprintable edge. The spacing between labels equals the first order's gap, 2 mm in all 100 generated jobs.

The [100 inputs](orders.json) come from the existing deterministic trial in [benchmark.cjs](benchmark.cjs), with seed 20261213. They use A3 stock, 10 mm margins and different first-order quantities, sizes and rotation settings. Each order gets its own label request. Unused offcuts cannot transfer to another case. The three examples below are separate from this dataset.

| Across 100 generated jobs | First order planned alone | Both orders known | Change |
| --- | ---: | ---: | ---: |
| Sheets for the first job | 359 | 359 | 0 |
| Labels placed on offcuts, out of 3,600 requested | 2,621 | 2,713 | +92 |
| Share of label demand covered | 72.8% | 75.4% | +2.6 percentage points |
| Labels still outstanding | 979 | 887 | −92 |
| Orders with all 36 labels covered | 55 | 56 | +1 |
| First-job cuts | 7,015 | 7,057 | +42 |
| Offcuts used for labels | 108 | 122 | +14 |

**15 orders placed more labels. The other 85 kept their original layout.** The planner keeps its first choice whenever the label count would stay flat or fall. This design makes a loss in label count impossible within the comparison. Eight orders needed more first-job cuts, three needed fewer and 89 had the same count. Eleven orders used more offcuts and 89 used the same number.

Only order 19 newly met its entire request, going from 30 to 36. Order 45 gained the most labels, going from zero to 14, but it needed 17 more first-job cuts. Order 62 gained one label at a cost of 14 more cuts. A shop with expensive operator time might decline that change. The operator should compare the gain with the additional handling before choosing a layout.

The extra 92 slots are distributed across independent jobs. They cannot directly establish how many fresh sheets a shop would avoid, how much material it would discard or whether the change would save money. The cut totals cover the **first job only**. They exclude initial margin trimming, cutting the labels, refeeding, rejected prints and reprints. Nothing here was measured in a print shop.

## Three examples from the app

Each example uses its own first-job settings and the same 36-label request. All three use 2 mm gaps.

| Example | First-job sheets in both layouts | Labels before → after | First-job cuts | Offcuts used |
| --- | ---: | ---: | ---: | ---: |
| 1 · A3, 23 pieces | 3 | 31 → 36 | 65 → 67 | 1 → 2 |
| 2 · A4, 39 pieces | 4 | 20 → 21 | 118 → 103 | 1 → 1 |
| 3 · A4, 8 pieces | 2 | 0 → 0 | 20 → 20 | 0 → 0 |

## How the decision works

1. Use the regular [first-order search](ENGINE.md). Its preferred layout supplies the reference offcuts.
2. Place the requested labels with the [offcut planner](REUSE.md). Stop if it already places all 36.
3. Otherwise, compare the same row plan and 128 search configurations. Fewer first-job sheets always wins. At the best sheet count, prefer more labels up to the requested number, then fewer offcuts used, then fewer first-job cuts. Remaining ties use the original offcut preferences.
4. Materialize the new plan and its label coordinates. Switch only for a strict improvement in the number of labels placed. The plan that wins is the best among these candidates for this request. Other layouts outside the search may do better.

The production scorer caches one capacity per offcut size for the current job. It adds the largest capacities first until demand is met or the offcuts run out. This mirrors the assignment order in the offcut planner. A label always ranks above any difference in handling cost. At most 120 first-job pieces can create up to 240 free rectangles and 480 cuts.

## Verify the comparison

Run these commands from the repository directory with Node.js 18 or later. No dependencies, network access or external orders are required.

```sh
node engine.test.cjs
node reuse.test.cjs
node benchmark.cjs
node pair.test.cjs
```

The last test uses the same first-job candidate generator but skips the pair scorer's cache and weighted score. It calls `PaperJobs.reuse` with the **full quantity** on every candidate at the fewest sheet count found. For the 100 orders this produces 8,646 evaluations, including repeated layouts from different settings. A separate comparison of ordered criteria determines the reference winner. The test checks the selected layouts, all label coordinates, cut replay, sheet counts, feed constraints and gaps. It also checks three app examples and additional settings such as forbidden rotation and unfeedable stock.

[pairs.csv](pairs.csv) has one row per generated order in the order of `orders.json`, indexed from one. The columns report before and after sheet counts, demand, actual placements capped at demand, label gain, first-job cuts, number of distinct offcuts with assigned labels and the number of minimum-sheet candidates checked. Running `node pair.test.cjs` compares the regenerated rows against this file. Use `node pair.test.cjs --write` only when intentionally replacing the reference data.
