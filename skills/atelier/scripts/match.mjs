// match.mjs: how close the build looks to the reference, section by section, in pixels.
// Used by verify.mjs (--ref). Runs inside the canvas workbench (lib.mjs), no extra dependencies.
//
// Three measures per section, on top of verify's height and spacing checks:
//   match    structural similarity (SSIM) of the section against the stretch of the reference it
//            was matched to, on 16px cells, each cell allowed to slide a few px so small drift
//            doesn't count twice (heights already report it). Rows that move on their own (loops,
//            marquees, tickers) are first slid sideways to the frame the reference caught, so a
//            logo strip is judged on its logos, not on where the loop happened to be. Photos are left out: the build uses
//            stand-in stock photos, so their pixels can't match. 100% = the same picture.
//   regions  where the section differs most: clusters of low cells, with the element under them.
//   boxes    buttons, cards, inputs, chips: each box's edges found in the reference by scanning in
//            from outside, exactly as in the build, so a button 15% too big shows as x1.15.
//
// The workbench function is plain browser JS: it gets data URLs and rectangles in build CSS px.
export const MATCH_FN = async ({ ref, build, buildW, secs, media, labels, boxes, moving = [], maxW }) => {
  const [ri, bi] = await Promise.all([loadImg(ref), loadImg(build)]);
  // Work at the reference's width (capped): both images at the same scale, 1 work px ≈ 1 ref px.
  const W = Math.min(maxW, ri.naturalWidth);
  const lowRes = ri.naturalWidth < buildW * 0.75; // a thumbnail-sized reference: scores run lower, boxes are approximate
  const RH = Math.round(ri.naturalHeight * (W / ri.naturalWidth));
  const BH = Math.round(bi.naturalHeight * (W / bi.naturalWidth));
  const k = W / (bi.naturalWidth || buildW); // build CSS px -> work px (the shot is the page's content width)
  const draw = (img, H) => {
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.fillStyle = "#fff"; g.fillRect(0, 0, W, H); g.drawImage(img, 0, 0, W, H);
    return { c, d: g.getImageData(0, 0, W, H).data };
  };
  const R = draw(ri, RH), B = draw(bi, BH);
  // Grey, lightly blurred (3x3): glyph-level anti-aliasing and font hinting stop mattering, shapes don't.
  const grey = (d, H) => {
    const g0 = new Float32Array(W * H), g = new Float32Array(W * H);
    for (let i = 0, j = 0; j < W * H; i += 4, j++) g0[j] = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let s = 0, n = 0;
      for (let dy = -1; dy <= 1; dy++) { const yy = y + dy; if (yy < 0 || yy >= H) continue; for (let dx = -1; dx <= 1; dx++) { const xx = x + dx; if (xx < 0 || xx >= W) continue; s += g0[yy * W + xx]; n++; } }
      g[y * W + x] = s / n;
    }
    return g;
  };
  const RG = grey(R.d, RH), BG = grey(B.d, BH);
  const rgb = (d, x, y) => { const i = (y * W + x) * 4; return [d[i], d[i + 1], d[i + 2]]; };
  const cdist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

  // Row-band alignment: for a strip of build rows, the ref offset (in rows) that fits it best.
  // Compares column signatures (mean grey per 8px column block) so it is cheap and robust.
  const COLS = Math.max(8, Math.floor(W / 8));
  const colSig = (G, H, y) => { const s = new Float32Array(COLS); const bw = W / COLS; for (let c = 0; c < COLS; c++) { let a = 0, n = 0; for (let x = Math.floor(c * bw); x < Math.floor((c + 1) * bw); x += 2) { a += G[Math.min(H - 1, Math.max(0, y)) * W + x]; n++; } s[c] = a / n; } return s; };
  const RS = []; for (let y = 0; y < RH; y++) RS.push(colSig(RG, RH, y));
  const BSg = []; for (let y = 0; y < BH; y++) BSg.push(colSig(BG, BH, y));
  const stripCost = (by0, by1, off) => { let s = 0, n = 0; for (let y = by0; y < by1; y += 2) { const ry = y + off; if (ry < 0 || ry >= RH) return Infinity; const a = BSg[y], b = RS[ry]; for (let c = 0; c < COLS; c++) s += Math.abs(a[c] - b[c]); n += COLS; } return n ? s / n : Infinity; };

  const C = 16, SH = 2; // cell size and per-cell slide, work px
  const C1 = (0.01 * 255) ** 2, C2 = (0.03 * 255) ** 2;
  const cellStats = (G, H, x0, y0) => { let s = 0, s2 = 0, n = 0; for (let y = y0; y < y0 + C; y++) { if (y < 0 || y >= H) continue; for (let x = x0; x < x0 + C; x++) { if (x < 0 || x >= W) continue; const v = G[y * W + x]; s += v; s2 += v * v; n++; } } const m = n ? s / n : 0; return { m, v: n ? s2 / n - m * m : 0 }; };
  const ssim = (bx, by, rx, ry) => {
    let sb = 0, sr = 0, sbb = 0, srr = 0, sbr = 0, n = 0;
    for (let y = 0; y < C; y++) {
      const yb = by + y, yr = ry + y; if (yb < 0 || yb >= BH || yr < 0 || yr >= RH) continue;
      for (let x = 0; x < C; x++) {
        const xb = bx + x, xr = rx + x; if (xb < 0 || xb >= W || xr < 0 || xr >= W) continue;
        const a = BG[yb * W + xb], b = RG[yr * W + xr];
        sb += a; sr += b; sbb += a * a; srr += b * b; sbr += a * b; n++;
      }
    }
    if (n < C * C * 0.5) return 0;
    const mb = sb / n, mr = sr / n, vb = sbb / n - mb * mb, vr = srr / n - mr * mr, cv = sbr / n - mb * mr;
    return ((2 * mb * mr + C1) * (2 * cv + C2)) / ((mb * mb + mr * mr + C1) * (vb + vr + C2));
  };
  const inRect = (x, y, r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
  const mediaW = media.map((m) => ({ x: m.x * k, y: m.y * k, w: m.w * k, h: m.h * k }));
  const labelsW = labels.map((l) => ({ ...l, x: l.x * k, y: l.y * k, w: l.w * k, h: l.h * k }));
  const movingW = moving.map((m) => ({ ...m, x: m.x * k, y: m.y * k, w: m.w * k, h: m.h * k, period: (m.period || m.w) * k, dx: 0 }));
  // Where a build cell of a moving row sits in the reference after sliding by dx: a loop repeats
  // every period, so a cell slid off one end of the row comes back in at the other.
  const wrapX = (m, x, dx) => { let rx = x + dx; const p = m.period; if (p > C * 2) { while (rx < m.x) rx += p; while (rx + C > m.x + m.w && rx - p >= m.x) rx -= p; } return Math.round(rx); };
  const shiftAt = (cx, cy, x0) => { const m = movingW.find((r) => inRect(cx, cy, r)); return m ? wrapX(m, x0, m.dx) - x0 : 0; };

  const rows = [];
  const heat = []; // bad cells for the overlay, work px in build space
  for (const s of secs) {
    const by0 = Math.round(s.y * k), L = Math.max(C, Math.round(s.h * k));
    const ry0 = Math.round(s.ry0f * RH), RL = Math.max(C, Math.round(s.RLf * RH));
    const stretch = RL / L;
    // 1. Strip offsets: start from the linear map, then search around it.
    const STRIP = 48, search = Math.round(Math.min(160, 12 + 0.06 * Math.max(L, RL)));
    const offs = [];
    for (let y = by0; y < by0 + L; y += STRIP) {
      const y1 = Math.min(by0 + L, y + STRIP);
      const lin = Math.round(ry0 + (y - by0) * stretch) - y;
      let best = { c: Infinity, o: lin };
      for (let o = lin - search; o <= lin + search; o += 2) { const c = stripCost(y, y1, o) + Math.abs(o - lin) * 0.02; if (c < best.c) best = { c, o }; }
      for (let o = best.o - 1; o <= best.o + 1; o++) { const c = stripCost(y, y1, o) + Math.abs(o - lin) * 0.02; if (c < best.c) best = { c, o }; }
      offs.push(best.o);
    }
    // Smooth: a strip that jumps far from both neighbours is noise (an empty strip matches anywhere).
    const sm = offs.map((o, i) => { const a = offs[i - 1] ?? o, b = offs[i + 1] ?? o; return Math.abs(o - a) > 24 && Math.abs(o - b) > 24 ? Math.round((a + b) / 2) : o; });
    const offAt = (y) => sm[Math.min(sm.length - 1, Math.max(0, Math.floor((y - by0) / STRIP)))];
    // 1b. Moving rows: find the sideways shift (within one loop period) that lines the row up with
    // the reference's frame. Scored on every other cell of the row; the best shift then applies to all its cells.
    for (const m of movingW) {
      const my = m.y + m.h / 2; if (my < by0 || my >= by0 + L) continue;
      const cells = [];
      for (let y = Math.ceil(m.y / C) * C; y + C <= m.y + m.h; y += C) for (let x = Math.ceil(Math.max(0, m.x) / C) * C; x + C <= Math.min(W, m.x + m.w); x += C * 2) cells.push([x, y]);
      if (!cells.length) continue;
      const span = Math.min(Math.round(m.period / 2), W);
      let best = { s: -Infinity, dx: 0 };
      for (let dx = -span; dx <= span; dx += 2) {
        let t = 0; for (const [x, y] of cells) t += ssim(x, y, wrapX(m, x, dx), y + offAt(y)); t /= cells.length;
        if (t > best.s + 0.005 || (Math.abs(t - best.s) <= 0.005 && Math.abs(dx) < Math.abs(best.dx))) best = { s: Math.max(t, best.s), dx };
      }
      m.dx = best.dx; m.section = s.name;
    }
    // 2. Cells.
    let sum = 0, wsum = 0, flatN = 0, mediaN = 0;
    const gw = Math.ceil(W / C), gh = Math.ceil(L / C);
    const grid = new Float32Array(gw * gh).fill(1);
    for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
      const x0 = gx * C, y0 = by0 + gy * C;
      if (y0 >= BH) continue;
      const cx = x0 + C / 2, cy = y0 + C / 2;
      if (mediaW.some((m) => inRect(cx, cy, m))) { mediaN++; grid[gy * gw + gx] = -1; continue; }
      const off = offAt(y0), mdx = shiftAt(cx, cy, x0);
      const sb = cellStats(BG, BH, x0, y0), sr = cellStats(RG, RH, x0 + mdx, y0 + off);
      let score, w;
      if (sb.v < 30 && sr.v < 30) {
        // Flat in both (background): only the tone can differ. Light weight, or blank space dominates.
        score = Math.max(0, 1 - Math.abs(sb.m - sr.m) / 48); w = 0.15; flatN++;
      } else {
        score = -1;
        for (let dy = -SH; dy <= SH; dy++) for (let dx = -SH; dx <= SH; dx++) score = Math.max(score, ssim(x0, y0, x0 + mdx + dx, y0 + off + dy));
        score = Math.max(0, score); w = 1;
      }
      grid[gy * gw + gx] = score;
      sum += score * w; wsum += w;
    }
    // Mostly photo (a full-bleed hero): too little left to score honestly.
    const score = mediaN > gw * gh * 0.6 || !wsum ? null : sum / wsum;
    // 3. Regions: 4-connected clusters of cells under 0.5, biggest first.
    const seen = new Uint8Array(gw * gh), regions = [];
    for (let i = 0; i < gw * gh; i++) {
      if (seen[i] || grid[i] < 0 || grid[i] >= 0.5) continue;
      const stack = [i]; seen[i] = 1; let n = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, tot = 0;
      while (stack.length) {
        const j = stack.pop(), x = j % gw, y = Math.floor(j / gw); n++; tot += grid[j];
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
        heat.push({ x: x * C, y: by0 + y * C });
        for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue; const q = ny * gw + nx; if (!seen[q] && grid[q] >= 0 && grid[q] < 0.5) { seen[q] = 1; stack.push(q); } }
      }
      if (n < 3) continue; // a lone cell is noise (a word that wraps differently)
      const r = { x: x0 * C, y: by0 + y0 * C, w: (x1 - x0 + 1) * C, h: (y1 - y0 + 1) * C, n, mean: tot / n };
      const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
      // Name it by the smallest labelled element that holds its centre, else the one it overlaps most.
      const hold = labelsW.filter((l) => inRect(cx, cy, l)).sort((a, b) => a.w * a.h - b.w * b.h)[0];
      const ov = (l) => Math.max(0, Math.min(l.x + l.w, r.x + r.w) - Math.max(l.x, r.x)) * Math.max(0, Math.min(l.y + l.h, r.y + r.h) - Math.max(l.y, r.y));
      const over = hold || labelsW.filter((l) => ov(l) > 0).sort((a, b) => ov(b) - ov(a))[0];
      regions.push({ x: Math.round(r.x / k), y: Math.round((r.y - by0) / k), w: Math.round(r.w / k), h: Math.round(r.h / k), n, label: over ? over.label : "" });
    }
    regions.sort((a, b) => b.n - a.n);
    // The section's height in the reference, from where its first and last strips landed: finer than
    // the coarse search that placed it, and blind to what's inside (only the ends matter).
    const lastY = by0 + (sm.length - 1) * STRIP, lastH = Math.min(STRIP, by0 + L - lastY);
    const refH = Math.round(((lastY + lastH + sm[sm.length - 1]) - (by0 + sm[0])) / k);
    rows.push({ name: s.name, refH, score: score == null ? null : Math.round(score * 100), regions: regions.slice(0, 3), offs: sm, by0, L, ry0, RL, cells: gw * gh, mediaN, flatN });
  }

  // Boxes: find each box's edges in the reference the way they are found in the build.
  const T = 26; // colour distance that counts as "something else"
  const boxOut = [];
  for (const b of boxes) {
    const sec = rows.find((r) => b.y * k >= r.by0 && b.y * k < r.by0 + r.L);
    if (!sec) continue;
    const x = Math.round(b.x * k), y = Math.round(b.y * k), w = Math.round(b.w * k), h = Math.round(b.h * k);
    if (w < 12 || h < 10 || x < 2 || x + w > W - 2) continue;
    // Align the box locally: its block (plus a margin) against the ref around the strip offset.
    const off0 = sec.offs[Math.min(sec.offs.length - 1, Math.max(0, Math.floor((y - sec.by0) / 48)))];
    const pad = 6, S = Math.max(16, Math.round(h * 0.6)), SX = Math.max(12, Math.round(w * 0.25));
    const st = Math.max(1, Math.floor(Math.min(w, h) / 12));
    let al = { c: Infinity, dx: 0, dy: off0 };
    for (let dy = off0 - S; dy <= off0 + S; dy += 2) for (let dx = -SX; dx <= SX; dx += 2) {
      let c = 0, n = 0;
      for (let yy = y - pad; yy < y + h + pad; yy += st) { if (yy < 0 || yy >= BH || yy + dy < 0 || yy + dy >= RH) { c += 255; n++; continue; } for (let xx = x - pad; xx < x + w + pad; xx += st) { if (xx < 0 || xx >= W || xx + dx < 0 || xx + dx >= W) continue; c += Math.abs(BG[yy * W + xx] - RG[(yy + dy) * W + xx + dx]); n++; } }
      c = c / Math.max(1, n) + (Math.abs(dy - off0) + Math.abs(dx)) * 0.03;
      if (c < al.c) al = { c, dx, dy };
    }
    // Edge scans. Start outside the box where the build is clear (same colour as just outside),
    // walk inwards to the first pixel that differs. Same start and rule in the ref.
    const scan = (D, H, sx, sy, ex, ey) => {
      const n = Math.max(Math.abs(ex - sx), Math.abs(ey - sy)); if (!n) return null;
      const o = sy >= 0 && sy < H && sx >= 0 && sx < W ? rgb(D, sx, sy) : null; if (!o) return null;
      for (let i = 1; i <= n; i++) { const px = Math.round(sx + (ex - sx) * i / n), py = Math.round(sy + (ey - sy) * i / n); if (py < 0 || py >= H || px < 0 || px >= W) return null; if (cdist(rgb(D, px, py), o) > T) return i; }
      return null;
    };
    const midY = y + Math.round(h / 2), midX = x + Math.round(w / 2);
    const colX = x + Math.min(Math.round(w / 2) - 1, Math.max(4, Math.round(Math.min(b.r || 0, h / 2) * k) + 3)); // just past the corner radius, clear of the content
    // How far out the build is clear on each side (stop at a neighbour), max 40% of the box + 8.
    const clear = (sx, sy, ux, uy, max) => { const o = rgb(B.d, sx, sy); let i = 1; for (; i < max; i++) { const px = sx + ux * i, py = sy + uy * i; if (px < 0 || py < 0 || px >= W || py >= BH || cdist(rgb(B.d, px, py), o) > T) break; } return i - 1; };
    let mL = Math.min(clear(x - 2, midY, -1, 0, Math.round(w * 0.4) + 8), Math.round(w * 0.4) + 8);
    let mR = Math.min(clear(x + w + 1, midY, 1, 0, Math.round(w * 0.4) + 8), Math.round(w * 0.4) + 8);
    let mT = Math.min(clear(colX, y - 2, 0, -1, Math.round(h * 0.5) + 8), Math.round(h * 0.5) + 8);
    let mB = Math.min(clear(colX, y + h + 1, 0, 1, Math.round(h * 0.5) + 8), Math.round(h * 0.5) + 8);
    if (Math.min(mL, mR, mT, mB) < 2) { boxOut.push({ label: b.label, skip: "touches a neighbour" }); continue; }
    mL = Math.max(2, mL - 3); mR = Math.max(2, mR - 3); mT = Math.max(2, mT - 3); mB = Math.max(2, mB - 3); // a px of drift must not start the ref scan on a neighbour
    // The box must stand out from what's outside it in the build, or there is no edge to find.
    const bl = scan(B.d, BH, x - 2 - mL, midY, midX, midY), br = scan(B.d, BH, x + w + 1 + mR, midY, midX, midY);
    const bt = scan(B.d, BH, colX, y - 2 - mT, colX, midY), bb = scan(B.d, BH, colX, y + h + 1 + mB, colX, midY);
    const bL = x - 2 - mL + (bl ?? -99), bR = x + w + 1 + mR - (br ?? -99), bT = y - 2 - mT + (bt ?? -99), bB = y + h + 1 + mB - (bb ?? -99);
    // An axis counts only where the build scan lands on the box's own edge (a shadow the colour of
    // the box, or content touching the edge, hides it): then the same scan in the ref means the same.
    const okX = bl != null && br != null && Math.abs(bL - x) <= 3 && Math.abs(bR - (x + w - 1)) <= 3;
    const okY = bt != null && bb != null && Math.abs(bT - y) <= 3 && Math.abs(bB - (y + h - 1)) <= 3;
    if (!okX && !okY) { boxOut.push({ label: b.label, skip: "no edge in the build" }); continue; }
    const { dx, dy } = al;
    const rl = scan(R.d, RH, x - 2 - mL + dx, midY + dy, midX + dx, midY + dy), rr = scan(R.d, RH, x + w + 1 + mR + dx, midY + dy, midX + dx, midY + dy);
    const rt = scan(R.d, RH, colX + dx, y - 2 - mT + dy, colX + dx, midY + dy), rb = scan(R.d, RH, colX + dx, y + h + 1 + mB + dy, colX + dx, midY + dy);
    // Each ref scan must start on what the build has there: the outside colour (a normal scan), or
    // the box's own colour (the ref box is bigger than the margin: a lower bound). Else it started on
    // something else (a neighbour that moved) and that axis is unknown.
    const side = (sx, sy, ix, iy) => {
      if (sy + dy < 0 || sy + dy >= RH || sx + dx < 0 || sx + dx >= W || iy < 0 || iy >= BH) return "?";
      const r0 = rgb(R.d, sx + dx, sy + dy);
      if (cdist(r0, rgb(B.d, sx, sy)) <= T) return "out";
      return cdist(r0, rgb(B.d, ix, iy)) <= T ? "in" : "?";
    };
    const sL = side(x - 2 - mL, midY, x + 3, midY), sR = side(x + w + 1 + mR, midY, x + w - 4, midY);
    const sT = side(colX, y - 2 - mT, colX, y + 3), sB = side(colX, y + h + 1 + mB, colX, y + h - 4);
    const fx = okX && rl != null && rr != null && sL !== "?" && sR !== "?", fy = okY && rt != null && rb != null && sT !== "?" && sB !== "?";
    if ((!fx && !fy) || al.c > 40) { boxOut.push({ label: b.label, skip: "not found in the reference" }); continue; }
    const bigger = (fx && (sL === "in" || sR === "in")) || (fy && (sT === "in" || sB === "in"));
    const rl0 = sL === "in" ? 0 : rl, rr0 = sR === "in" ? 0 : rr, rt0 = sT === "in" ? 0 : rt, rb0 = sB === "in" ? 0 : rb;
    const rL = x - 2 - mL + (rl0 ?? 0), rR = x + w + 1 + mR - (rr0 ?? 0), rT = y - 2 - mT + (rt0 ?? 0), rB = y + h + 1 + mB - (rb0 ?? 0);
    const bW = bR - bL + 1, bH = bB - bT + 1, rW = fx ? rR - rL + 1 : bW, rH = fy ? rB - rT + 1 : bH;
    if (rW < bW * 0.4 || rH < bH * 0.4) { boxOut.push({ label: b.label, skip: "not found in the reference" }); continue; }
    boxOut.push({ label: b.label, kind: b.kind, section: sec.name, px: b.x, py: b.y, w: Math.round(bW / k), h: Math.round(bH / k), rw: Math.round(rW / k), rh: Math.round(rH / k), axes: (fx ? "w" : "") + (fy ? "h" : ""), dx: fx ? Math.round((bL - rL) / k) : 0, bigger, fit: Math.round(al.c) });
  }

  // Close-ups of the worst sections: reference | build, bad cells tinted, off-size boxes outlined.
  const crops = [];
  const bad = rows.filter((r) => r.score != null && r.score < 85).sort((a, b) => a.score - b.score).slice(0, 3);
  for (const r of bad) {
    const half = Math.min(W, 720), f = half / W, hh = Math.round(Math.max(r.L, r.RL) * f);
    if (hh > 4000) continue;
    const c = document.createElement("canvas"); c.width = half * 2 + 12; c.height = hh + 22;
    const g = c.getContext("2d");
    g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
    g.font = "bold 12px sans-serif"; g.fillStyle = "#111";
    g.fillText(`reference`, 4, 14); g.fillText(`build: ${r.name} ${r.score}%`, half + 16, 14);
    g.drawImage(R.c, 0, r.ry0, W, r.RL, 0, 22, half, Math.round(r.RL * f));
    g.drawImage(B.c, 0, r.by0, W, r.L, half + 12, 22, half, Math.round(r.L * f));
    g.fillStyle = "rgba(255,0,80,.28)";
    for (const h of heat) if (h.y >= r.by0 && h.y < r.by0 + r.L) g.fillRect(half + 12 + h.x * f, 22 + (h.y - r.by0) * f, C * f, C * f);
    g.strokeStyle = "rgba(255,0,80,.95)"; g.lineWidth = 2;
    for (const b of boxOut) if (b.section === r.name && b.w && (Math.abs(b.w / b.rw - 1) > 0.08 || Math.abs(b.h / b.rh - 1) > 0.08)) {
      const bx = b.px * k, by = b.py * k - r.by0;
      g.strokeRect(half + 12 + bx * f, 22 + by * f, b.w * k * f, b.h * k * f);
    }
    crops.push({ name: r.name, url: c.toDataURL("image/png") });
  }
  // Overlay for compare.png: bad cells as fractions of the build height.
  return { rows: rows.map(({ offs, by0, L, ry0, RL, ...r }) => r), heat: heat.map((h) => ({ x: h.x / W, y: h.y / BH, s: C / W })), boxes: boxOut, crops, W, lowRes, moving: movingW.filter((m) => m.section).map((m) => ({ label: m.label, section: m.section, dx: Math.round(m.dx / k) })) };
};

// What the page tells the matcher: sections, photos to leave out, element labels, boxes to measure.
// Runs in the page (Playwright $$eval / evaluate). All rectangles in document CSS px.
export const COLLECT_FN = () => {
  const vis = (e) => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return s.display !== "none" && s.visibility !== "hidden" && +s.opacity > 0.05 && r.width > 0 && r.height > 0; };
  const rect = (e) => { const r = e.getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height }; };
  const label = (el) => {
    const c = typeof el.className === "string" ? el.className.trim().split(/\s+/).filter(Boolean).slice(0, 2).join(".") : (el.className && el.className.baseVal) || "";
    const t = (el.getAttribute("aria-label") || el.textContent || el.getAttribute("alt") || "").trim().replace(/\s+/g, " ").slice(0, 24);
    return el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") + (c ? "." + c : "") + (t ? ` "${t}"` : "");
  };
  // Photos and video: stand-ins never match pixel for pixel. Design-file art ([data-art]), logos and icons do.
  const media = [...document.querySelectorAll("img, video, picture, canvas, iframe")].filter(vis)
    .filter((e) => !e.closest("[data-art], .logo, [data-logo]") && !e.matches("[data-art]"))
    .map(rect).filter((r) => r.w >= 120 && r.h >= 80);
  const labels = [...document.querySelectorAll("main *, header *, footer *")].filter((e) => vis(e) && !e.closest("svg") && !e.closest("[data-clone]"))
    .filter((e) => /^(A|BUTTON|INPUT|SELECT|TEXTAREA|IMG|SVG|H1|H2|H3|H4|H5|H6|P|LI|LABEL|FIGURE|BLOCKQUOTE|ARTICLE|SPAN)$/.test(e.tagName.toUpperCase()) || e.className && /card|btn|button|badge|chip|tag|pill|logo/i.test(String(e.className)))
    .slice(0, 1500).map((e) => ({ label: label(e), ...rect(e) }));
  // Boxes: things with an edge you can see (fill different from the parent, or a border), button to card size.
  const bgOf = (e) => { for (let p = e; p; p = p.parentElement) { const c = getComputedStyle(p).backgroundColor; if (c && c !== "rgba(0, 0, 0, 0)" && c !== "transparent") return c; } return "rgb(255, 255, 255)"; };
  const boxes = [...document.querySelectorAll("a, button, input, select, textarea, [role=button], main div, main article, main li, main span, header div, footer div, footer form")]
    .filter((e) => vis(e) && !e.closest("[data-clone], [aria-hidden=true]"))
    .filter((e) => {
      const s = getComputedStyle(e), r = e.getBoundingClientRect();
      if (r.width < 24 || r.height < 16 || r.height > 640 || r.width > innerWidth * 0.9) return false;
      const fill = s.backgroundColor !== "rgba(0, 0, 0, 0)" && s.backgroundColor !== "transparent" && s.backgroundColor !== bgOf(e.parentElement || document.body);
      const border = ["Top", "Right", "Bottom", "Left"].every((d) => parseFloat(s["border" + d + "Width"]) >= 1 && s["border" + d + "Color"] !== s.backgroundColor);
      return fill || border;
    })
    .slice(0, 120).map((e) => ({ label: label(e), kind: /^(A|BUTTON|INPUT|SELECT|TEXTAREA)$/.test(e.tagName) || e.getAttribute("role") === "button" ? "control" : "box", r: parseFloat(getComputedStyle(e).borderTopLeftRadius) || 0, ...rect(e) }));
  // Rows that move on their own. Their frame in the reference is arbitrary, so the matcher slides
  // them sideways (up to one period: the width of the original items, clones excluded) first.
  const moving = [...document.querySelectorAll("[data-loop], [data-ticker], [data-marquee], .marquee")].filter(vis)
    .filter((e, _, arr) => !arr.some((o) => o !== e && o.contains(e)))
    .map((e) => {
      const track = e.firstElementChild;
      const items = track ? [...track.children].filter((c) => !c.hasAttribute("data-clone") && c.getAttribute("aria-hidden") !== "true") : [];
      const gap = track ? parseFloat(getComputedStyle(track).columnGap) || 0 : 0;
      const period = items.reduce((a, c) => a + c.getBoundingClientRect().width + gap, 0);
      return { label: label(e), period: period || e.getBoundingClientRect().width, ...rect(e) };
    });
  return { media, labels, boxes, moving };
};
