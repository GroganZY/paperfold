# Paperfold

A campus print desk has eight postcards, twelve badges and three signs. Should the operator pull three A3 sheets or four? Paperfold lays out the pieces and lets the operator check the cuts and plan a second job on the offcuts.

![Three-sheet plan for a fictional campus print order](preview.png)

## Run locally

Download the repository as a ZIP, extract it and open **index.html** in a current desktop browser. No account, installation, remote scripts or GPU. Use the language switch for Chinese. The only saved user data are field trials explicitly saved in this browser. Orders can be saved as local JSON.

### Try the two-order decision first

Reload the default example. Open **Offcuts**, choose **Feed test · 50 × 25** in the sample menu, then select **Plan both jobs**. Both plans use three sheets. The offcuts fit 31 labels before the change and 36 after it. First-job cuts rise from 65 to 67, excluding edge trim and label finishing. Use **Restore original** to compare. This assumes both jobs use the same plain paper. It only works before the first job is printed.

## Reproduce the key decision

1. Reload the page and select **Rows**. At 10 mm margins, a 2 mm gap and 120 g/m² stock, the sample uses four A3 sheets in input order.
2. Switch to **Optimized**. Three sheets suffice. Select **Area minimum reached**. The pieces require 226,740 mm². Two printable rectangles give only 221,600 mm², even before gaps. That proves the sheet minimum here.
3. Turn rotation off. The search finds four sheets. Turn it back on. Choose **Borderless** and two sheets fit. Use **Press preset** to restore 10 mm margins and a 2 mm gap. The printer's actual settings matter.
4. Select the third sheet. Advance through the cuts, or scrub the slider. Start with trimmed stock. All coordinates refer to the original sheet's top left. The cut CSV includes both sides of the gaps as needed.
5. Open **Offcuts**. A second order for 36 labels, 60 × 30 mm each, fits 30 on four offcuts. The largest supplies 24. Check paper compatibility, feed size and orientation before using them.
6. Open **Benchmark**, then **Field log**. Try the clearly marked sample calculation. It never creates a measurement record. Use a unique anonymous ID for a real pair and export the raw CSV from the same browser.

### Bring an order

Use **Import**. Paste one line per size, no headers, or open [example.csv](example.csv). The fields are width, height, quantity, and optional orientation lock (1 for locked, 0 for free). Dimensions are integer millimeters including any bleed. The gap is extra. CSV uses the current stock settings. JSON restores the stock settings too.

Up to 120 copies across 10 sizes. Sheet edges are 20 to 3,000 mm. Each margin is 0 to 200 mm and must leave room to print. Gaps are 0 to 50 mm. Export includes coordinates, offcuts, a cut sequence and individual SVG diagrams. Diagrams include color and labels. This is a planning tool without artwork imposition, printer drivers or machine control.

## Decide which offcuts to keep

Start with the default first order. In **Offcuts**, pick **Feed test · 50 × 25**. Alternatively open the local index with `#en-press`. This example assumes a minimum 70 × 100 mm feed in the orientation shown, with a 3 mm inset on each side. Orange labels are rotated within a two-zone layout. These are adjustable example settings. Confirm actual minimum feed size, paper type and grain with the operator.

1. The ordinary layout can supply 31 of 36 requested labels. **Plan both jobs** changes the first layout before printing. It must keep the same number of sheets. Here it finds room for all 36 labels across two offcuts. This costs two more cuts on the first job, 67 instead of 65, after trimming.
2. Open **Cut ticket**. Print on A4 or download the independent HTML. The fourth page identifies sheet 3, R1 and R3. The label positions CSV includes both full-sheet and local offcut coordinates. The ticket does not include label finishing cuts in its first-job count. **Restore original** lets the operator reject the trade. A purchased label stock with an adhesive backing cannot be substituted by ordinary paper.
3. **Export** → **Save order** stores layout constraints, the second order and the selected pairing. Import the JSON in a fresh tab to reproduce it. The sheet count minimum is a proof only when the area bound is met. Paired mode does not prove maximum label capacity or minimum finishing time.
4. **Benchmark** → **Replay 100 paired orders** recalculates all 100 generated print jobs on your device. Export individual scores or try your own label settings. Job 62 adds only one label for 14 more cuts. The source includes [every comparison](pairs.csv).
5. **Split test · 80 × 40** starts with a single orientation per remnant. Check **Allow two orientations per offcut** and fit again to increase this order from 12 to 15. This changes the label grid alone.

## Reproduce the checks

From this directory, with Node.js 18 or newer, run

```sh
node engine.test.cjs
node benchmark.cjs
node reuse.test.cjs
node pair.test.cjs
node ticket.test.cjs
```

The last three check the offcut grid against exhaustive splits, the paired decision against uncached evaluation, and the correspondence between the ticket and each job. The first independently replays cuts, checks gaps and dimensions, and tests damaged plans. The second regenerates 100 simulated orders and compares [orders.json](orders.json), [results.csv](results.csv) and [summary.js](summary.js) with the stored results. It also checks label bounds, overlap and measurement math. Use `node benchmark.cjs --write` only to deliberately regenerate these three files.

| Method | Sheets across 100 generated jobs |
| --- | ---: |
| Input-order rows | 453 |
| Tallest unrotated height first, then rows | 446 |
| Paperfold | 359 |

All methods use the same quantities, rotation restrictions and stock. The search retains input rows as a fallback. Against those rows, 62 jobs improved and 38 tied. Against tall-first rows, 58 improved and 42 tied. The solver reached the area bound on 56 jobs. For the 23-piece example, the six possible input orders require four or five sheets with rows, and all six use three with Paperfold. No commercial optimizer was tested.

For the example, one fewer A3 sheet at 120 g/m² is 14.97 g less predicted input stock. A useful remnant may never be used, and a bad cut may cost a reprint. The proposed pilot compares matched runs, tracks accepted pieces and reprints and weighs discarded paper after seven days. The measure is grams discarded per 100 accepted pieces. No field results are claimed.

For a real comparison, print the [one-page field worksheet](Pilot.html). Use existing batches with matching quantities. Include rejected prints and keep unused inventory separate from paper that has already been discarded.

The follow-up experiment kept all 359 first-job sheets. The number of labels that fit rose from 2,621 to 2,713 out of 3,600 requested. Fifteen orders improved. The other 85 kept the original plan. Orders filled completely rose from 55 to 56. First-job cuts rose from 7,015 to 7,057, and offcuts used rose from 108 to 122. No discarded mass or labour time was measured.

### Implementation

- [engine.js](engine.js) and [ENGINE.md](ENGINE.md) cover the 128 candidate configurations, cut replay, bounds and assumptions.
- [jobs.js](jobs.js) handles offcut grid fitting and the two measured waste rates. A split into two grids is optional. In the cut CSV, step 0 means no cuts remain on that page after edge trimming.
- [app.js](app.js) and base.js provide the interface, local import, export and field log. Keep exports before clearing site data or moving files. Anonymous records stay in browser storage, up to 200 pairs.
- [pair.js](pair.js) and [PAIR.md](PAIR.md) cover two-order planning. [REUSE.md](REUSE.md) shows the separate two-zone label algorithm. [ticket.js](ticket.js) produces the printable cutting ticket. [batch.js](batch.js) replays the 100 jobs in the browser.
- [NOTICES.txt](NOTICES.txt) contains the notices for DM Sans and Lucide.

### Credits

Built for the Rethinking Waste track of [Arbiter Hacks V1](https://arbiter-hacks-v1.devpost.com/). OpenAI Codex generated the software, tests, drafts and demo workflow. Antigravity reviewed the claims and wording. All order data are synthetic. The planner uses deterministic JavaScript. The demonstration uses Playwright, Edge, Pillow, FFmpeg and Kokoro synthetic narration. No API receives user orders.
