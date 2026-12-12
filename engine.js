/* Paperfold — deterministic rectangular imposition in integer millimetres. */
(function expose(root) {
  'use strict';

  const isInt = (v, min, max) => Number.isInteger(v) && min <= v && v <= max;
  const area = r => r.w * r.h;

  function prepare(input) {
    const { width, height, margin, gap, turn, orders } = input || {};
    if (!isInt(width, 20, 3000) || !isInt(height, 20, 3000) || typeof turn !== 'boolean') {
      throw new Error('sheet');
    }
    if (!isInt(margin, 0, 200) || 2 * margin >= Math.min(width, height)) throw new Error('margin');
    if (!isInt(gap, 0, 50)) throw new Error('gap');
    if (!Array.isArray(orders) || !isInt(orders.length, 1, 10)) throw new Error('count');

    const box = { x: margin, y: margin, w: width - 2 * margin, h: height - 2 * margin };
    const pieces = [];
    let total = 0;
    for (let kind = 0; kind < orders.length; kind++) {
      const { w, h, n, lock = false } = orders[kind] || {};
      if (!isInt(n, 1, 120 - pieces.length)) throw new Error('count');
      const rotate = turn && !lock && w !== h;
      if (typeof lock !== 'boolean' || !isInt(w, 1, 3000) || !isInt(h, 1, 3000) ||
          ((w > box.w || h > box.h) && !(rotate && h <= box.w && w <= box.h))) {
        throw new Error('size:' + kind);
      }
      const variants = [{ w, h, rot: false }];
      if (rotate) variants.push({ w: h, h: w, rot: true });
      for (let i = 0; i < n; i++) pieces.push({ kind, i, w, h, variants });
      total += w * h * n;
    }
    return { box, gap, pieces, total };
  }

  const sheet = () => ({ placed: [], free: [], cuts: [] });
  const fits = (r, d) => r && d.w <= r.w && d.h <= r.h;
  function occupy(page, r, piece, d) {
    page.placed.push({ kind: piece.kind, i: piece.i, x: r.x, y: r.y, w: d.w, h: d.h, rot: d.rot });
  }

  // The head is the left/top rectangle. Split the tail again to remove the
  // gutter. A tail no wider than the gutter is scrap and needs no second cut.
  function divide(page, r, axis, length, gap) {
    const vertical = axis === 'x';
    const span = vertical ? r.w : r.h;
    if (span === length) return [r, null];
    const at = r[axis] + length;
    const from = vertical ? r.y : r.x;
    const to = from + (vertical ? r.h : r.w);
    page.cuts.push({ axis, at, from, to });
    const head = vertical ? { x: r.x, y: r.y, w: length, h: r.h }
                          : { x: r.x, y: r.y, w: r.w, h: length };
    const remaining = span - length - gap;
    if (remaining <= 0) return [head, null];
    if (gap > 0) page.cuts.push({ axis, at: at + gap, from, to });
    const tail = vertical ? { x: at + gap, y: r.y, w: remaining, h: r.h }
                          : { x: r.x, y: at + gap, w: r.w, h: remaining };
    return [head, tail];
  }

  // Reproduce a simple print-room workflow. The first piece determines row
  // height. A shorter piece leaves a usable rectangle directly below it.
  function rows(pieces, box, gap) {
    const pages = [];
    let page = null, remaining = null, row = null;
    for (const piece of pieces) {
      let d = piece.variants.find(v => fits(row, v));
      if (!d) {
        if (row) page.free.push(row);
        d = piece.variants.find(v => fits(remaining, v));
        if (!d) {
          if (remaining) page.free.push(remaining);
          page = sheet();
          pages.push(page);
          remaining = box;
          d = piece.variants.find(v => fits(remaining, v));
        }
        [row, remaining] = divide(page, remaining, 'y', d.h, gap);
      }
      const [column, next] = divide(page, row, 'x', d.w, gap);
      const [part, below] = divide(page, column, 'y', d.h, gap);
      if (below) page.free.push(below);
      occupy(page, part, piece, d);
      row = next;
    }
    if (row) page.free.push(row);
    if (remaining) page.free.push(remaining);
    return pages;
  }

  function score(r, d, mode) {
    const dx = r.w - d.w, dy = r.h - d.h;
    const lo = Math.min(dx, dy), hi = Math.max(dx, dy);
    // All side lengths are <= 3000, so a full unit of the first key always
    // outranks any difference in the secondary key.
    switch (mode) {
      case 0: return (area(r) - area(d)) * 4096 + lo;
      case 1: return lo * 4096 + hi;
      case 2: return hi * 4096 + lo;
      default: return dy * 4096 + dx;
    }
  }

  function verticalFirst(r, d, split) {
    const dx = r.w - d.w, dy = r.h - d.h;
    switch (split) {
      case 0: return dx > dy;
      case 1: return dx * r.h > dy * r.w;
      case 2: return false;
      default: return true;
    }
  }

  function greedy(pieces, box, gap, mode, split) {
    const pages = [];
    for (const piece of pieces) {
      let best = Infinity, page, rect, index, choice;
      // Only open a fresh page if no offcut fits in any existing page.
      for (let p = 0; p <= pages.length; p++) {
        const fresh = p === pages.length;
        if (fresh && page) break;
        const candidate = fresh ? sheet() : pages[p];
        if (fresh) candidate.free.push(box);
        for (let i = 0; i < candidate.free.length; i++) {
          const r = candidate.free[i];
          for (const d of piece.variants) {
            if (!fits(r, d)) continue;
            const cost = score(r, d, mode);
            if (cost >= best) continue;
            best = cost;
            page = candidate;
            rect = r;
            index = i;
            choice = d;
          }
        }
        if (fresh) {
          pages.push(candidate);
          break;
        }
      }
      const v = verticalFirst(rect, choice, split);
      const [strip, outside] = v ? divide(page, rect, 'x', choice.w, gap)
                                 : divide(page, rect, 'y', choice.h, gap);
      const [part, inside] = v ? divide(page, strip, 'y', choice.h, gap)
                                : divide(page, strip, 'x', choice.w, gap);
      // Stable order for equal scores: right remainder, then bottom remainder.
      const tails = v ? [outside, inside] : [inside, outside];
      page.free.splice(index, 1, ...tails.filter(Boolean));
      occupy(page, part, piece, choice);
    }
    return pages;
  }

  function compareKey(pages) {
    let largest = 0, freeArea = 0, cuts = 0;
    for (const page of pages) {
      cuts += page.cuts.length;
      for (const rect of page.free) {
        largest = Math.max(largest, area(rect));
        freeArea += area(rect);
      }
    }
    return [pages.length, -largest, cuts, -freeArea];
  }

  function better(a, b) {
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] < b[i];
    return false;
  }

  const sorts = [
    area, p => Math.max(p.w, p.h), p => Math.min(p.w, p.h), p => p.w,
    p => p.h, p => p.w + p.h, () => 0, p => -area(p)
  ];

  function pack(input, followUp) {
    const { box, gap, pieces, total } = prepare(input);
    const baseline = rows(pieces, box, gap);
    // A second order can break a sheet-count tie, never buy a new sheet.
    const rank = pages => {
      const key = compareKey(pages);
      if (followUp) key.splice(1, 0, -followUp(pages));
      return key;
    };
    let best = baseline, key = rank(baseline), trials = 0;
    for (const by of sorts) {
      const ordered = pieces.slice().sort((a, b) => by(b) - by(a));
      for (let mode = 0; mode < 4; mode++) {
        for (let split = 0; split < 4; split++) {
          const pages = greedy(ordered, box, gap, mode, split);
          trials++;
          if (pages.length > best.length) continue;
          const candidate = rank(pages);
          if (better(candidate, key)) {
            best = pages;
            key = candidate;
          }
        }
      }
    }
    return { baseline, best, area: total, count: pieces.length, lower: Math.ceil(total / area(box)), trials };
  }

  const engine = Object.freeze({ pack });
  root.PaperEngine = engine;
  if (typeof module !== 'undefined' && module.exports) module.exports = engine;
})(globalThis);
