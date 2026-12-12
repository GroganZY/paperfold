# A second job on the offcuts

After cutting the first job, a print room needs fifteen labels, each 80 × 40 mm. Which leftover pieces can go back through the printer? Can the shop complete that order without taking another sheet?

The example below starts from the 23-piece A3 job. The original layout uses a 10 mm sheet margin, a 2 mm gap and rotation. All dimensions in this example are hypothetical. Check the actual printer's minimum feed size, printable area, stock and feed direction before using an offcut.

## Reproduce the decision

Run this example in a Node.js 18+ prompt from the repository directory. In a browser the equivalent exports are `globalThis.PaperEngine` and `globalThis.PaperJobs`.

```js
const { pack } = require('./engine.js')
const { examples, reuse } = require('./jobs.js')
const pages = pack(examples[0]).best
const printer = { minW: 70, minH: 100, inset: 3 }
const single = reuse(pages, 80, 40, 2, true, 15, printer)
const split = reuse(pages, 80, 40, 2, true, 15, { ...printer, mixed: true })
console.log(single.capacity, split.capacity, split.items.length) // 12 15 15
console.table(split.items)
```

Only one of the twelve offcuts meets the assumed feed size in its original direction. On sheet three it measures 210 × 256 mm. Removing a 3 mm unprintable edge all the way around leaves **204 × 250 mm**.

1. A single grid fits two columns of six labels, or four rotated columns of three. Either arrangement yields twelve labels.
2. The first two upright columns occupy 162 mm, including their 2 mm gap. Reserve another 2 mm between the two regions. That leaves exactly 40 mm for a rotated column.
3. Three rotated labels occupy 244 mm vertically. All fifteen labels fit on the same offcut. With the original sheet as the coordinate frame, the strip between the two regions spans x = 175 to 177 mm. After printing, separate the two regions along that strip and cut each grid on its own.

Here the new label job fits on the existing material. The result depends on the assumed feed limits and the ability to print rotated labels together. This calculation makes no claim about actual disposal or the weight of saved paper.

## Sensitivity to the printer settings

Each cell gives the total possible label count, including slots beyond the requested quantity. The gap is 2 mm throughout. The label types are separate alternative orders on the same offcuts.

| Minimum feed width × height | Edge inset | Offcuts blocked by feed size | 60 × 30 mm, single / split allowed | 80 × 40 mm, single / split allowed |
| --- | ---: | ---: | ---: | ---: |
| No minimum | 0 mm | 0 | 30 / 30 | 17 / 17 |
| 70 × 100 mm | 0 mm | 11 | 24 / 24 | 15 / 15 |
| No minimum | 3 mm | 0 | 30 / 30 | 14 / 17 |
| 70 × 100 mm | 3 mm | 11 | 24 / 24 | 12 / 15 |

The original six-argument call, `reuse(pages, 60, 30, 2, true, 36)`, has no feed or inset restriction. It places 24, 4, 1 and 1 labels on four offcuts and leaves six labels outstanding. Specifying a 70 × 100 mm feed minimum reduces the capacity to 24. The 148 × 79 mm offcut fails because its height is below 100 mm, even though turning the offcut itself could have changed that.

## Interface

`reuse(pages, w, h, gap, turn, n, options = {})` accepts pages from either layout returned by `pack`. Use integer label dimensions of 1–3000 mm, a gap of 0–50 mm, a boolean rotation setting and a requested quantity of 1–500. Invalid dimensions, counts, gaps and option values throw `Error('labels')`.

| Option | Default | Meaning |
| --- | --- | --- |
| `minW`, `minH` | 0, 0 | Minimum physical width and height for the printer feed, each 0–3000 mm. Checked before any inset. The feed direction stays fixed. |
| `inset` | 0 | Unprintable strip on all four sides of each offcut, 0–3000 mm. If the printable area vanishes, capacity is zero. |
| `mixed` | false | When `turn` is true, allow a straight division between upright and rotated grids. |

The original `list`, `items` and `capacity` outputs are retained. The list ranks offcuts by decreasing capacity, then by physical area, preserving the source order on ties. Each entry retains its original physical coordinates, zero-based sheet index `s` and free-rectangle index `j`. The flag `blocked` means at least one feed dimension failed, independent of inset or label fit.

`grid.fit` is the maximum count in the supported layout family for that offcut. A single grid has `cols`, `rows`, `w` and `h`. When a split strictly improves capacity, `grid.axis` records a vertical (`x`) or horizontal (`y`) division and `grid.zones` contains the two grids. Their `dx` and `dy` offsets start at the printable top left of the offcut.

`labels` contains the actual assignments, up to the requested quantity. `mixed` on an offcut is true only when those assignments actually use both orientations. If twelve labels suffice in the worked example, the planner uses a single grid even though `grid.fit` remains fifteen. Use `labels` to draw the current job and `grid` to explain its potential capacity.

The flattened `items` array gives every emitted rectangle in original sheet coordinates with a one-based `id` and its source `s` and `j`. No item duplicates an offcut inset. The caller should deduct fulfilled quantities when planning another order. The function leaves the original pages untouched and does not keep inventory across calls.

## What the search guarantees

For a printable span of length L, label side d and gap g, a row fits `floor((L + g) / (d + g))` labels. The added gap makes the final outside edge free. Single-grid mode compares both allowed orientations independently on every offcut.

For a vertical split, each upright column costs w + g in padded width and each turned column costs h + g. Each column earns as many labels as fit vertically. The search tries each possible positive number of wider columns and fills the remaining width with as many narrower columns as possible. At a fixed wider-column count, fewer narrow columns cannot improve the result. The horizontal case exchanges the two axes. A split with the turned region first has the same capacity as its mirror.

This gives the best count for one uniform grid or two perpendicular grids separated by one straight division, with no rotation if disabled. Ties keep the single grid. More elaborate mosaics, material defects, artwork alignment and nonrectangular shapes fall outside this model.

The search counts slots arithmetically. It stops early on reaching the padded area bound. The per-offcut iteration count is bounded by the sum of the two padded stock spans divided by the larger padded label side. It allocates only the requested labels, up to 500, even for very large capacities.

## Verify

Run `node reuse.test.cjs` for the fixtures and 2,000 generated checks with seed 721932. An independent reference tries every integer cut position on both axes and both region orders. The verifier checks coordinates, clearance, orientation, feed limits, requested counts and an independent reconstruction of straight cuts. The large cases check capacity above one billion without materializing that many labels.

Run `node benchmark.cjs` to compare the original 100 generated print orders with their archived figures. These checks validate the geometry and calculations. Field measurements require actual accepted output, reprints and discarded material after the observation period.
