/* HBCL · Graphiques SVG et horloge */
"use strict";
/* ---- graphiques (SVG, mesurés à la taille de leur boîte) ---- */
function niceMax(v){ const raw = v / 4; const p = Math.pow(10, Math.floor(Math.log10(Math.max(1, raw)))); for (const m of [1, 2, 5, 10]) if (m * p >= raw) return Math.max(4, m * p * 4); return v; }
function drawCharts(){
  for (const c of CHARTS){
    const el = document.getElementById(c.id); if (!el) continue;
    const W = Math.max(260, el.clientWidth), Hh = 220, pad = {l:34, r:14, t:14, b:28};
    const all = c.series.flatMap(s => s.values).filter(v => v != null);
    const yMax = c.yMax || niceMax(Math.max(1, ...all));
    const n = c.labels.length;
    const iw = W - pad.l - pad.r, ih = Hh - pad.t - pad.b;
    const y = v => pad.t + ih * (1 - v / yMax);
    let g = "";
    for (let i = 0; i <= 4; i++){ const v = yMax * i / 4; const yy = y(v);
      g += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${yy}" y2="${yy}" stroke="var(--grid)" stroke-width="1"/><text x="${pad.l - 6}" y="${yy + 4}" text-anchor="end">${Math.round(v)}${c.unit && i === 4 ? "%" : ""}</text>`; }
    if (c.type === "line"){
      const x = i => pad.l + (n === 1 ? iw / 2 : iw * i / (n - 1));
      const step = c.catX ? Math.max(1, Math.ceil(n / Math.max(2, Math.floor(iw / 70)))) : (n > 40 ? 10 : 5);
      for (let i = 0; i < n; i++){
        const show = c.catX ? (i % step === 0 || i === n - 1) : ((i + 1) % step === 0);
        if (show) g += `<text x="${x(i)}" y="${Hh - 8}" text-anchor="middle">${esc(c.catX ? c.labels[i] : c.labels[i] + "'")}</text>`;
      }
      if (c.half && !c.catX){ const hx = (x(c.half - 1) + x(c.half)) / 2; g += `<line x1="${hx}" x2="${hx}" y1="${pad.t}" y2="${pad.t + ih}" stroke="var(--muted)" stroke-dasharray="3 4" stroke-width="1"/><text x="${hx + 4}" y="${pad.t + 10}">Mi-temps</text>`; }
      const ends = [];
      c.series.forEach(s => {
        let d = "", pen = false;
        s.values.forEach((v, i) => { if (v == null){ pen = false; return; } d += (pen ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1); pen = true; });
        g += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
        if (c.catX) s.values.forEach((v, i) => { if (v != null) g += `<circle cx="${x(i)}" cy="${y(v)}" r="4" fill="${s.color}" stroke="var(--surface)" stroke-width="2"/>`; });
        let li = -1; s.values.forEach((v, i) => { if (v != null) li = i; });
        if (li >= 0){ const v = s.values[li]; g += `<circle cx="${x(li)}" cy="${y(v)}" r="4.5" fill="${s.color}" stroke="var(--surface)" stroke-width="2"/>`; ends.push({x:x(li), y:y(v), t:v + (c.unit || "")}); }
      });
      ends.sort((a, b) => a.y - b.y);
      ends.forEach((e, i) => { let ty = e.y - 9; if (i > 0 && ends[i - 1].ly != null && ty - ends[i - 1].ly < 14) ty = e.y + 18; e.ly = ty; g += `<text class="lbl" x="${e.x - 8}" y="${ty}" text-anchor="end">${e.t}</text>`; });
      g += `<line class="guide" x1="0" x2="0" y1="${pad.t}" y2="${pad.t + ih}" stroke="var(--ink)" stroke-width="1" opacity="0"/>`;
      g += `<g class="hdots"></g><rect x="${pad.l}" y="0" width="${iw}" height="${Hh}" fill="transparent" class="hit"/>`;
      el.innerHTML = `<svg width="${W}" height="${Hh}" role="img" aria-label="Graphique">${g}</svg><div class="tip" hidden></div>`;
      const svg = el.querySelector("svg"), tip = el.querySelector(".tip"), guide = el.querySelector(".guide"), hd = el.querySelector(".hdots");
      const move = ev => {
        const r = svg.getBoundingClientRect(); const px = ev.clientX - r.left;
        const i = Math.max(0, Math.min(n - 1, Math.round((px - pad.l) / (n === 1 ? 1 : iw / (n - 1)))));
        guide.setAttribute("x1", x(i)); guide.setAttribute("x2", x(i)); guide.setAttribute("opacity", ".35");
        hd.innerHTML = c.series.map(s => s.values[i] == null ? "" : `<circle cx="${x(i)}" cy="${y(s.values[i])}" r="4.5" fill="${s.color}" stroke="var(--surface)" stroke-width="2"/>`).join("");
        tip.hidden = false;
        tip.innerHTML = `<b>${esc(c.catX ? c.labels[i] : c.labels[i] + "e minute")}</b>` + c.series.map(s => `<span><i class="dot" style="background:${s.color}"></i>${s.name} : ${s.values[i] == null ? "–" : s.values[i] + (c.unit || "")}</span>`).join("");
        const tw = tip.offsetWidth; let left = x(i) + 12; if (left + tw > W) left = x(i) - tw - 12;
        tip.style.left = Math.max(0, left) + "px"; tip.style.top = "8px";
      };
      const leave = () => { tip.hidden = true; guide.setAttribute("opacity", "0"); hd.innerHTML = ""; };
      svg.addEventListener("pointermove", move); svg.addEventListener("pointerdown", move); svg.addEventListener("pointerleave", leave);
    } else {
      const k = c.series.length, gw = iw / n, bw = Math.max(3, Math.min(22, (gw - 6) / k - 2));
      for (let i = 0; i < n; i++){
        const gx = pad.l + gw * i + (gw - (bw * k + 2 * (k - 1))) / 2;
        const lblStep = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(iw / 46))));
        if (i % lblStep === 0) g += `<text x="${pad.l + gw * i + gw / 2}" y="${Hh - 8}" text-anchor="middle">${esc(c.labels[i])}</text>`;
        c.series.forEach((s, j) => { const v = s.values[i] || 0; if (!v) return; const bx = gx + j * (bw + 2), by = y(v), bh = pad.t + ih - by, r = Math.min(4, bw / 2, bh);
          g += `<path d="M${bx} ${pad.t + ih}V${by + r}Q${bx} ${by} ${bx + r} ${by}H${bx + bw - r}Q${bx + bw} ${by} ${bx + bw} ${by + r}V${pad.t + ih}Z" fill="${s.color}"/>`; });
        g += `<rect x="${pad.l + gw * i}" y="${pad.t}" width="${gw}" height="${ih}" fill="transparent" data-i="${i}" class="hit"/>`;
      }
      if (c.half){ const hx = pad.l + gw * c.half; g += `<line x1="${hx}" x2="${hx}" y1="${pad.t}" y2="${pad.t + ih}" stroke="var(--muted)" stroke-dasharray="3 4"/><text x="${hx + 4}" y="${pad.t + 10}">Mi-temps</text>`; }
      g += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${pad.t + ih}" y2="${pad.t + ih}" stroke="var(--line)"/>`;
      el.innerHTML = `<svg width="${W}" height="${Hh}" role="img" aria-label="Graphique en barres">${g}</svg><div class="tip" hidden></div>`;
      const tip = el.querySelector(".tip");
      el.querySelectorAll("rect.hit").forEach(rc => {
        const show = () => { const i = +rc.dataset.i; tip.hidden = false;
          tip.innerHTML = `<b>${esc(c.labels[i])}</b>` + c.series.map(s => `<span><i class="dot" style="background:${s.color}"></i>${s.name} : ${s.values[i] || 0}</span>`).join("");
          const cx = pad.l + gw * i + gw / 2, tw = tip.offsetWidth; let left = cx + 10; if (left + tw > W) left = cx - tw - 10; tip.style.left = Math.max(0, left) + "px"; tip.style.top = "8px";
          rc.setAttribute("fill", "color-mix(in srgb, var(--ink) 6%, transparent)"); };
        const hide = () => { tip.hidden = true; rc.setAttribute("fill", "transparent"); };
        rc.addEventListener("pointerenter", show); rc.addEventListener("pointerdown", show); rc.addEventListener("pointerleave", hide);
      });
    }
  }
}
let rz; window.addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(drawCharts, 150); });

/* ---- chrono : rafraîchi chaque seconde sans tout redessiner ---- */
function tick(){
  if (S.route.view !== "live" && S.route.view !== "direct") return;
  const m = S.matches[S.route.id]; if (!m) return;
  const el = elapsed(m);
  document.querySelectorAll("[data-clock]").forEach(x => x.textContent = mmss(el));
  document.querySelectorAll("[data-tmo]").forEach(x => { const l = tmoLeft(m); x.textContent = tmoText(l); x.closest(".tmrun, .tmbanner")?.classList.toggle("over", l <= 0); });
  document.querySelectorAll("[data-min]").forEach(x => x.textContent = curMin(m) + "'" + (x.closest(".sheet") ? " · " + halfName(clockOf(m).half || 1) : ""));
  const half = clockOf(m).half || 1;
  document.querySelectorAll("[data-excl]").forEach(x => {
    const pid = x.dataset.excl;
    const last = [...S.events, ...(S.events2 || [])].filter(e => e.kind === "sanc" && e.pid === pid && (e.res === "deux" || e.res === "rouge") && e.half === half && e.sec != null).pop();
    if (last){ const left = 120 - (el - last.sec); if (left > 0 && left <= 120){ x.hidden = false; x.textContent = "Exclu " + mmss(left); return; } }
    x.hidden = true;
  });
}
setInterval(tick, 500);
