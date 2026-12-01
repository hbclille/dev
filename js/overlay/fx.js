/* HBCL overlay · Animations : buts, arrêts, séries, sanctions, temps morts */
"use strict";
/* ---- animations rigolotes ---- */
const FUN = q.get("fun") !== "0";
const pick1 = a => a[Math.floor(Math.random() * a.length)];
const BALL = `<svg class="ball" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="#F5C400" stroke="#111" stroke-width="5"/><path d="M50 4v92M4 50h92M18 18c18 14 18 50 0 64M82 18c-18 14-18 50 0 64" fill="none" stroke="#111" stroke-width="4"/></svg>`;
function fx(kind, nm, opt = {}){
  if (!FUN) return;
  const L = $("fx"); L.innerHTML = "";
  const add = h => L.insertAdjacentHTML("beforeend", h);
  const confetti = (cols, n) => { for (let i = 0; i < n; i++) add(`<i class="conf" style="left:${Math.random() * 1920}px;background:${pick1(cols)};--dx:${(Math.random() - .5) * 400}px;--r:${Math.random() * 900}deg;animation-duration:${1.6 + Math.random() * 1.6}s;animation-delay:${Math.random() * .5}s"></i>`); };
  const sweep = c => add(`<div class="sweep" style="--c:${c}"></div>`);
  const burst = (x, y, cols) => { for (let k = 0; k < 26; k++){ const a = k / 26 * 6.283, r = 220 + Math.random() * 160;
    add(`<i class="spark" style="left:${x}px;top:${y}px;background:${pick1(cols)};--tx:${Math.cos(a) * r}px;--ty:${Math.sin(a) * r}px;animation-delay:${Math.random() * .15}s"></i>`); } };
  const streamers = () => { for (let k = 0; k < 40; k++){ const left = k % 2 === 0;
    add(`<i class="stream" style="${left ? "left" : "right"}:-30px;top:${200 + Math.random() * 600}px;background:${pick1(["#F5C400", "#fff", "#111"])};--dx:${(left ? 1 : -1) * (500 + Math.random() * 700)}px;--dy:${-200 - Math.random() * 300}px;animation-delay:${Math.random() * .4}s"></i>`); } };
  if (kind === "but"){
    const txt = opt.double ? "Ça compte double !" : opt.seven ? pick1(["Penalty réussi !", "Transformé !", "Plein centre… ou pas !"].slice(0, 2)) : pick1(["But !", "Et c'est au fond !", "Ça rentre !", "Boum !", "Encore un !", "Imparable !", "Bien joué !", "Filet tremblé !", "Yes !"]);
    const style = Math.floor(Math.random() * 4);
    if (style === 0){ add(BALL); confetti(["#F5C400", "#111", "#fff", "#F5C400"], 90); }
    else if (style === 1){ sweep("#F5C400"); confetti(["#F5C400", "#fff"], 50); }
    else if (style === 2){ burst(560, 420, ["#F5C400", "#fff", "#FFE27A"]); burst(1360, 380, ["#F5C400", "#fff", "#FFE27A"]); setTimeout(() => burst(960, 300, ["#F5C400", "#fff"]), 350); }
    else { streamers(); add(BALL); }
    add(`<div class="big ${style === 1 ? "slide" : ""}">${txt}<small>${opt.double ? "👑 " : opt.seven ? "🎯 " : "🤾 "}${esc(nm)}</small></div>`);
    if (opt.streak >= 3) add(`<div class="badge">🔥 Série de ${opt.streak} buts</div>`);
  } else if (kind === "butAdv"){
    add(`<div class="emo" style="left:860px;top:330px">😬</div>`);
  } else if (kind === "arret"){
    if ((opt.combo || 1) >= 2){
      const n = opt.combo, word = n === 2 ? "Double" : n === 3 ? "Triple" : n === 4 ? "Quadruple" : `${n}×`;
      add(`<div class="fire"></div>`); for (let k = 0; k < 34; k++) add(`<i class="flame" style="left:${Math.random() * 1920}px;animation-delay:${Math.random() * .8}s;font-size:${60 + Math.random() * 70}px">🔥</i>`);
      add(`<div class="big hot" style="top:46%">${word} arrêt !<small>🧤 ${esc(nm)}</small></div>`);
      clearTimeout(L._t); L._t = setTimeout(() => { L.innerHTML = ""; }, 5200); return;
    }
    add(`<div class="emo" style="left:860px;top:300px">${pick1(["🧤", "🧱", "✋"])}</div><div class="big" style="top:64%;font-size:90px">${pick1(["Arrêt !", "Quelle parade !", "Le mur !", "Bien sorti !", "Pas ce soir !", "Repoussé !"])}<small>${esc(nm)}</small></div>`);
  } else if (kind === "deux"){
    add(`<div class="ice" style="left:780px;top:300px">⏱️🧊</div><div class="big" style="top:66%;font-size:86px">Au frigo 2 minutes !<small>${esc(nm)}</small></div>`);
  } else if (kind === "jaune"){
    add(`<div class="emo" style="left:860px;top:300px">🟨</div><div class="big" style="top:66%;font-size:86px">Attention…<small>${esc(nm)}</small></div>`);
  } else if (kind === "rouge"){
    add(`<div class="emo" style="left:860px;top:300px">🟥</div><div class="big shake" style="top:66%;font-size:96px">Dehors !<small>${esc(nm)}</small></div>`);
  } else if (kind === "tm"){
    add(`<div class="emo" style="left:860px;top:330px">☕</div>`);
  }
  clearTimeout(L._t); L._t = setTimeout(() => { L.innerHTML = ""; }, 4200);
}
function onEvents(){
  const all = lastSnap; evs = all; draw();
  const derby = !!twinId;
  // en derby, les buts encaissés sont le reflet des buts de l'autre équipe : on prend les tirs des deux équipes et les arrêts des deux gardiens
  const src = derby ? [...all, ...evs2.filter(e => !(e.kind === "tm"))] : all;
  excl = src.filter(e => e.kind === "sanc" && e.res === "deux");
  const goals = src.filter(e => (e.kind === "tir" && e.res === "but") || (e.kind === "gb" && (derby ? e.res === "arret" : (e.res === "butF" || e.res === "but" || e.res === "arret"))) || e.kind === "sanc" || e.kind === "tm").sort((a, b) => (a.at || 0) - (b.at || 0));
  const g = goals[goals.length - 1];
  if (firstEv){ firstEv = false; lastGoal = g ? g.at : null; return; }
  if (g && g.at !== lastGoal){
    lastGoal = g.at;
    const m = matches[cur] || {}, gm = matches[g.matchId] || m;
    const f = $("flash"), us = g.kind === "tir", nm = (players[g.pid] || {}).name || "", tnm = derby ? teamName(gm) : "";
    if (g.kind === "tm"){ fx("tm"); return; }
    if (g.kind === "gb" && g.res === "arret"){
      // arrêts consécutifs (sans but encaissé entre deux, moins de 3 min d'écart) → double / triple arrêt
      const seq = goals.filter(e => e.kind === "gb" || (e.kind === "tir" && e.res === "but"));
      let combo = 0, prev = null;
      for (let k = seq.length - 1; k >= 0; k--){ const e = seq[k];
        if (e.kind === "gb" && e.res === "arret" && (prev === null || prev - (e.at || 0) < 180000)){ combo++; prev = e.at || 0; } else if (e.kind === "gb") break; }
      fx("arret", nm || "Le gardien", {combo}); return; }
    if (g.kind === "sanc") fx(g.res, nm);
    else if (us){
      // série : nos buts d'affilée sans en encaisser
      let streak = 0; for (let k = goals.length - 1; k >= 0; k--){ const e = goals[k];
        if (derby){ if (e.kind === "tir" && e.res === "but"){ if (e.matchId === g.matchId) streak++; else break; } continue; }
        if (e.kind === "tir" && e.res === "but") streak++; else if (e.kind === "gb" && (e.res === "but" || e.res === "butF")) break; }
      fx("but", nm, {seven:!!g.seven, double:m.femaleDouble !== false && (players[g.pid] || {}).sex === "F" && !g.seven, streak});
    }
    else fx("butAdv");
    if (g.kind === "sanc"){
      const k = {deux:["two", "<b style='color:#D7261E'>2 min</b>"], jaune:["y", "<span class='card' style='background:#F5C400;outline:2px solid #111'></span> Carton jaune"], rouge:["r", "<span class='card' style='background:#fff'></span> Carton rouge"]}[g.res] || ["two", "Sanction"];
      f.className = "flash " + k[0]; f.innerHTML = `${k[1]} · ${nm}${tnm ? ` <small>${esc(tnm)}</small>` : ""}`;
    } else {
      f.className = "flash" + (us ? "" : " them") + (derby && g.matchId !== cur ? " them" : "");
      f.innerHTML = us ? `But ${tnm ? esc(tnm) + " " : ""}! ${nm} ${g.seven ? "<small>7 m</small>" : ""}` : `But ${(matches[cur] || {}).opponent || "adverse"}`;
    }
    requestAnimationFrame(() => f.classList.add("on"));
    clearTimeout(f._t); f._t = setTimeout(() => f.classList.remove("on"), 6000);
  }
}
