/* HBCL · Overlay du stream (scène 1920×1080 : score, animations, écrans de pause et de stats) */
const stage = document.getElementById("stage");
// recalage immédiat quand la fenêtre du widget change (rotation du téléphone, redimensionnement) :
// événements resize / orientationchange / visualViewport + ResizeObserver + vérification toutes les 250 ms (certaines applis ne préviennent pas)
let lastWH = "";
function fit(){
  const W = document.documentElement.clientWidth || innerWidth, H = document.documentElement.clientHeight || innerHeight;
  const key = W + "x" + H; if (key === lastWH) return; lastWH = key;
  const s = Math.min(W / 1920, H / 1080);
  stage.style.transform = `translate(${(W - 1920 * s) / 2}px,${(H - 1080 * s) / 2}px) scale(${s})`;
  dispatchEvent(new Event("hbcl-fit"));
}
addEventListener("resize", fit); addEventListener("orientationchange", () => { lastWH = ""; fit(); setTimeout(fit, 100); setTimeout(fit, 400); });
if (window.visualViewport) visualViewport.addEventListener("resize", fit);
try { new ResizeObserver(fit).observe(document.documentElement); } catch(e){}
setInterval(fit, 250); fit();
if (new URLSearchParams(location.search).get("calib")){
  const c = document.createElement("div"); c.className = "calib"; document.body.appendChild(c);
  const upd = () => { const r = innerWidth / innerHeight; c.innerHTML = `<i></i><i></i><i></i><i></i><div>Étire ce cadre rouge<br>jusqu'aux 4 coins de l'écran</div><small>Fenêtre du widget : ${innerWidth} × ${innerHeight} · format ${r.toFixed(2)} ${Math.abs(r - 16 / 9) < .03 ? "✅ 16/9" : "⚠️ pas en 16/9 (vise 1,78)"}</small><small>Les 4 coins jaunes doivent toucher les bords de l'image. Ensuite, enlève « calib=1 » de l'adresse.</small>`; };
  addEventListener("hbcl-fit", upd); addEventListener("resize", upd); upd();
}
const q = new URLSearchParams(location.search);
if (q.get("bg")) document.body.classList.add("test");
const wrap = document.getElementById("wrap");
if (q.get("pos")) wrap.classList.add(q.get("pos"));
wrap.style.transform = `scale(${1.2 * +(q.get("scale") || 1)})`;   // le bandeau du score, un peu plus grand que la base 1920

const V = "10.12.2";
const { firebaseConfig, IS_DEV } = await import("../firebase-config.js");
if (IS_DEV){ const t = document.createElement("div"); t.textContent = "TEST"; t.style.cssText = "position:fixed;top:6px;right:6px;z-index:99;background:#7C3AED;color:#fff;font:700 12px sans-serif;padding:3px 8px;border-radius:4px;opacity:.85"; document.body.appendChild(t); }
const appMod = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`);
const fs = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-firestore.js`);
const db = fs.getFirestore(appMod.initializeApp(firebaseConfig));

const DEF = {vaselille:"Vaselille", lillicoptere:"Lill'icoptère"};
let cfg = {}, players = {}, matches = {}, cur = null, unsubEv = null, lastGoal = null, firstEv = true;
const $ = id => document.getElementById(id);
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const season = m => { if (m.season) return m.season; const d = m.date || today(); const [y, mo] = d.split("-").map(Number); return mo >= 7 ? `${y}-${y + 1}` : `${y - 1}-${y}`; };
const teamName = m => { const s = cfg[season(m)] || {}; return s[m.team] || DEF[m.team] || "HBCL"; };
const clockOf = m => m.clock || {half:1, base:0, running:false};
const elapsed = m => { const c = clockOf(m); return Math.max(0, (c.base || 0) + (c.running && c.startedAt ? (Date.now() - c.startedAt) / 1000 : 0)); };
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[c]);
const mmss = s => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

let evs = [], evs2 = [], twinId = null, unsub2 = null, lastSnap = [];
const H = m => (m.halfLen || 30);
const initials = s => String(s || "?").split(/\s+/).map(w => w[0]).join("").slice(0, 3).toUpperCase();
const crest = `<img src="img/hbcl.png" alt="">`;
const oppCrest = m => m.derby ? crest : `<span class="opp">${esc(initials(m.opponent))}</span>`;
const fmtDate = d => d ? new Date(d + "T12:00").toLocaleDateString("fr-FR", {weekday:"long", day:"numeric", month:"long"}) : "";
const pct = (a, b) => b ? Math.round(100 * a / b) + " %" : "–";
function stats(m, half, list = evs){
  const dbl = m.femaleDouble !== false, P = {}, G = {};
  let us = 0, them = 0, tirs = 0, buts = 0, cadres = 0, arrets = 0, sev = 0, sevB = 0, deux = 0, cartons = 0;
  const cum = [];
  for (const e of [...list].sort((a, b) => (a.half - b.half) || (a.min - b.min) || ((a.at || 0) - (b.at || 0)))){
    if (half && (e.half || 1) !== half) continue;
    if (e.kind === "tir"){
      const p = P[e.pid] ||= {tirs:0, buts:0}; p.tirs++; tirs++;
      if (e.seven){ sev++; if (e.res === "but") sevB++; }
      if (e.res === "but"){ p.buts++; buts++; us += dbl && (players[e.pid] || {}).sex === "F" && !e.seven ? 2 : 1; }
    } else if (e.kind === "gb"){
      if (e.res === "cote") continue;
      const g = G[e.pid || "_"] ||= {cadres:0, arrets:0}; g.cadres++; cadres++;
      if (e.res === "arret"){ g.arrets++; arrets++; } else them += e.res === "butF" && dbl && !e.seven ? 2 : 1;
    } else if (e.kind === "sanc"){ if (e.res === "deux") deux++; else cartons++; }
    if (e.kind === "tir" || e.kind === "gb") cum.push({t:((e.half || 1) - 1) * H(m) + (e.min || 0), us, them});
  }
  const top = Object.entries(P).filter(([, x]) => x.buts).sort((a, b) => b[1].buts - a[1].buts).map(([pid, x]) => ({name:(players[pid] || {}).name || "?", ...x}));
  const gk = Object.entries(G).filter(([pid]) => pid !== "_").sort((a, b) => b[1].arrets - a[1].arrets).map(([pid, x]) => ({name:(players[pid] || {}).name || "?", ...x}));
  return {us, them, tirs, buts, cadres, arrets, sev, sevB, deux, cartons, top, gk, cum};
}
function derbyCol(m, a, b, n){
  const side = (nm, x) => `<div class="l">🔥 ${esc(nm)}</div>${x.top.slice(0, n).map(y => `<div class="r"><span>${esc(y.name)}</span><b>${y.buts}</b></div>`).join("") || '<div class="r"><span>–</span></div>'}${x.gk[0] ? `<div class="r"><span>🧤 ${esc(x.gk[0].name)}</span><em>${pct(x.gk[0].arrets, x.gk[0].cadres)}</em><b>${x.gk[0].arrets}</b></div>` : ""}`;
  return side(teamName(m), a) + side(teamName(matches[twinId] || {}), b);
}
function sceneOf(m){
  const f = q.get("scene"); if (f && f !== "auto") return f;
  if (!m) return "none";
  if (m.scene && m.scene !== "auto") return m.scene;
  if (m.status !== "done" && m.tmo && m.tmo.at && Date.now() - m.tmo.at < 62000) return "tmo";
  if (m.status === "done") return q.get("end") === "0" ? "live" : "post";
  const c = clockOf(m);
  if (!c.running && (c.half || 1) === 1 && !(c.base > 0) && !evs.length) return "pre";
  if (!c.running && (((c.half || 1) === 1 && c.base >= H(m) * 60 - 1) || (c.half === 2 && !(c.base > 0)))) return "half";
  return "live";
}
const nrm = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
function isDerby(m){
  const o = nrm(m.opponent); if (!o || !m.team) return false;
  const oth = m.team === "vaselille" ? "lillicoptere" : "vaselille", s = cfg[season(m)] || {};
  return [DEF[oth], s[oth], oth === "lillicoptere" ? "helicoptere" : "vaselille", oth === "lillicoptere" ? "lille2" : "lille1"].map(nrm).filter(x => x.length > 3).some(n => o.includes(n) || (n.includes(o) && o.length > 5));
}
function vsBlock(m, mid){
  return `${isDerby(m) ? '<div class="derbytag">🔥 Derby lillois 🔥</div>' : ""}<div class="vs"><div class="t">${crest}<span>${esc(teamName(m))}</span></div><div class="mid ${mid ? "" : "v"}">${mid || "VS"}</div><div class="t"><span>${esc(m.opponent || "Adversaire")}</span>${oppCrest(m)}</div></div>`;
}
/* fenêtre centrale (transparente) : laisse voir le milieu de l'image de la caméra, là où se joue le match */
const WIN = {x:400, y:236, w:1120, h:630};
const winStyle = () => `left:${WIN.x}px;top:${WIN.y}px;width:${WIN.w}px;height:${WIN.h}px`;
const maskSvg = () => `<svg class="mask" viewBox="0 0 1920 1080"><path fill="#111" fill-rule="evenodd" d="M0 0H1920V1080H0Z M${WIN.x} ${WIN.y}h${WIN.w}v${WIN.h}h-${WIN.w}Z"/></svg>`;
const tilesHtml = a => [
  `<div class="tile"><small>Réussite au tir</small><b>${pct(a.buts, a.tirs)}</b><em>${a.buts} buts / ${a.tirs} tirs</em></div>`,
  `<div class="tile"><small>Arrêts</small><b>${pct(a.arrets, a.cadres)}</b><em>${a.arrets} sur ${a.cadres} cadrés</em></div>`,
  `<div class="tile"><small>Jets de 7 m</small><b>${a.sevB}/${a.sev}</b><em>${pct(a.sevB, a.sev)}</em></div>`,
  `<div class="tile"><small>Exclusions</small><b>${a.deux}</b><em>${a.cartons} carton${a.cartons > 1 ? "s" : ""}</em></div>`,
  `<div class="tile"><small>Buts encaissés</small><b>${a.cadres - a.arrets}</b><em>${a.them} points adverses</em></div>`];
function renderScene(m){
  const sc = sceneOf(m), card = $("card"), w = $("wait"), r = $("recap");
  const show = (el, on) => el.classList.toggle("on", on);
  // bandeau score : visible en direct, mi-temps, fin
  $("wrap").style.display = ["live", "half"].includes(sc) ? "" : "none";
  show($("end"), false);
  if (!m){ show(card, false); show(r, false); show($("fin"), false); show($("waitbg"), sc === "wait");
    if (sc === "wait"){ w.innerHTML = `<div class="in">${crest.replace("<img", '<img class="bigcrest"')}<div class="ttl">Handball Club de Lille</div><div class="msg">${esc(q.get("msg") || "Le direct commence bientôt")}</div><div class="dots"><i></i><i></i><i></i></div></div><div class="bar"></div>`; show(w, true); } else show(w, false);
    return; }
  const s = m.score || {us:0, them:0}, started = evs.length || (m.clock && (m.clock.base || m.clock.running));
  // écran d'attente
  if (sc === "wait"){
    const msg = q.get("msg") || m.waitMsg || (m.status === "done" ? "Merci d'avoir suivi le match !" : started ? "Le direct reprend dans un instant" : "Le match commence bientôt");
    const key = [sc, s.us, s.them, msg, m.opponent, m.date].join("|");
    if (w.dataset.k !== key){ w.dataset.k = key;
      w.innerHTML = `<div class="in"><div class="ttl">${started ? (m.status === "done" ? "Score final" : "Score en cours") : esc(fmtDate(m.date)) + (m.time ? " · " + esc(m.time.replace(":", "h")) : "")}</div>
        ${vsBlock(m, started ? `${s.us} – ${s.them}` : "")}
        <div class="msg">${esc(msg)}</div><div class="dots"><i></i><i></i><i></i></div></div><div class="bar"></div>`; }
  }
  show(w, sc === "wait");
  // cartes du bas
  let html = "";
  if (sc === "pre"){
    const conv = m.compo ? [...new Set(Object.values(m.compo).flat())] : (m.lineup || []);
    const refs = m.place === "Domicile" ? (m.refs || []).filter(Boolean) : [];
    html = `<div class="hd"><span>Avant-match</span><span>${esc(fmtDate(m.date))}</span></div>${vsBlock(m, "")}
      <div class="info">${m.time ? `<span>Coup d'envoi <b>${esc(m.time.replace(":", "h"))}</b></span>` : ""}${m.place ? `<span>${esc(m.place)}</span>` : ""}${refs.length ? `<span>Arbitres : <b>${refs.map(esc).join(" · ")}</b></span>` : ""}</div>
      ${conv.length ? `<div class="names"><small>Les convoqués</small>${conv.map(id => esc((players[id] || {}).name || "")).filter(Boolean).join(" · ")}</div>` : ""}`;
  } else if (sc === "half"){
    const a = stats(m, 1);
    html = `<div class="hd"><span>Mi-temps</span><span>${a.us > a.them ? "On mène" : a.us < a.them ? "On est menés" : "Égalité"}</span></div>${vsBlock(m, `${a.us} – ${a.them}`)}
      <div class="kv"><div><small>Réussite au tir</small><b>${pct(a.buts, a.tirs)}</b></div><div><small>Arrêts</small><b>${a.arrets}</b> <span style="opacity:.6">${pct(a.arrets, a.cadres)}</span></div>
      <div><small>Meilleur buteur</small><b style="font-size:26px">${a.top[0] ? esc(a.top[0].name) + " · " + a.top[0].buts : "–"}</b></div><div><small>Exclusions</small><b>${a.deux}</b></div></div>`;
  }
  if (card.dataset.k !== html){ card.dataset.k = html; card.innerHTML = html; }
  show(card, !!html);
  // écran de fin plein écran : stats autour d'une grande fenêtre centrale qui laisse voir le milieu de l'image (le terrain)
  const fin = $("fin");
  if (sc === "post"){
    const a = stats(m), h1 = stats(m, 1);
    const res = s.us > s.them ? "Victoire" : s.us < s.them ? "Défaite" : "Match nul";
    const key = JSON.stringify([s, a.us, a.tirs, a.cadres, a.deux, Object.keys(players).length, evs2.length]);
    if (fin.dataset.k !== key){ fin.dataset.k = key;
      fin.innerHTML = maskSvg() + `<div class="win" style="${winStyle()}"><span>● Le terrain</span></div>
      <div class="hdr">${crest}<div><div class="tt">Fin du match · ${esc(fmtDate(m.date))}</div><h1>${esc(teamName(m))} – ${esc(m.opponent || "")}</h1></div>
        <div class="res"><b>${s.us} – ${s.them}</b><em><span class="chip">${res}</span>Mi-temps ${h1.us} – ${h1.them}</em></div></div>
      <div class="colL">${tilesHtml(a).slice(0, 4).join("")}</div>
      <div class="colR">${twinId ? derbyCol(m, a, stats(matches[twinId] || {}, 0, evs2), 3) : `<div class="l">Meilleurs buteurs</div>${a.top.slice(0, 3).map((x, i) => `<div class="r"><span>${["🥇","🥈","🥉"][i]} ${esc(x.name)}</span><b>${x.buts}</b></div>`).join("") || "–"}
        ${a.gk[0] ? `<div class="l">Gardien</div><div class="r"><span>🧤 ${esc(a.gk[0].name)}</span><b>${a.gk[0].arrets}</b></div><div class="sub">${pct(a.gk[0].arrets, a.gk[0].cadres)} des tirs cadrés</div>` : ""}`}</div>
      <div class="foot">Merci d'avoir suivi le match ! <span>Débrief et stats complètes sur le site du club.</span></div>`; }
  }
  show(fin, sc === "post");
  show($("waitbg"), sc === "wait");
  // résumé plein écran
  const band = (sc === "tmo" || sc === "recap") && m.status !== "done" && m.tmo && m.tmo.at && Date.now() - m.tmo.at < 80000;
  $("tband").classList.toggle("on", !!band); r.classList.toggle("withband", !!band);
  if (sc === "recap" || sc === "tmo"){
    const a = stats(m), h1 = stats(m, 1), done = m.status === "done";
    const n = 2 * H(m), mx = Math.max(5, ...a.cum.map(x => Math.max(x.us, x.them)));
    const X = t => 10 + (1100 * t / n), Y = v => 140 - 130 * v / mx;
    const path = k => "M" + [{t:0, us:0, them:0}, ...a.cum].map(p => `${X(p.t).toFixed(1)},${Y(p[k]).toFixed(1)}`).join("L");
    const key = JSON.stringify([s, a.us, a.them, a.tirs, a.cadres, a.deux, done, Object.keys(players).length, evs2.length]);
    if (r.dataset.k !== key){ r.dataset.k = key;
      r.innerHTML = maskSvg() + `<div class="win" style="${winStyle()}"><span>● ${done ? "Le terrain" : "En direct"}</span></div>
      <div class="hdr">${crest}<div><div class="tt">${done ? "Résumé du match" : "Le match en chiffres"} · ${esc(fmtDate(m.date))}</div><h1>${esc(teamName(m))} – ${esc(m.opponent || "")}</h1></div>
        <div class="res"><b>${s.us} – ${s.them}</b><em>Mi-temps ${h1.us} – ${h1.them}</em></div></div>
      <div class="colL">${tilesHtml(a).join("")}</div>
      <div class="colR">${twinId ? derbyCol(m, a, stats(matches[twinId] || {}, 0, evs2), 3) : `<div class="l">Buteurs</div>${a.top.slice(0, 5).map(x => `<div class="r"><span>${esc(x.name)}</span><em>${x.tirs} tirs</em><b>${x.buts}</b></div>`).join("") || "–"}
        <div class="l">Gardiens</div>${a.gk.slice(0, 2).map(x => `<div class="r"><span>${esc(x.name)}</span><em>${pct(x.arrets, x.cadres)}</em><b>${x.arrets}</b></div>`).join("") || "–"}`}</div>
      <div class="foot chart"><span class="l">Évolution du score</span><svg viewBox="0 0 1120 150" preserveAspectRatio="none"><line x1="${X(H(m))}" y1="0" x2="${X(H(m))}" y2="140" stroke="#555" stroke-dasharray="6 6"/><path d="${path("them")}" fill="none" stroke="#888" stroke-width="4"/><path d="${path("us")}" fill="none" stroke="#F5C400" stroke-width="5"/></svg></div>`; }
  }
  show(r, sc === "recap" || sc === "tmo");
}
function pick(){
  if (q.get("m")) return matches[q.get("m")] ? q.get("m") : null;
  const live = Object.entries(matches).filter(([, m]) => m.status !== "done" && (clockOf(m).running || m.date === today() || (m.clock && m.clock.startedAt && Date.now() - m.clock.startedAt < 4 * 3600e3)));
  live.sort((a, b) => (clockOf(b[1]).running - clockOf(a[1]).running) || ((b[1].clock || {}).startedAt || 0) - ((a[1].clock || {}).startedAt || 0) || ((b[0] === cur) - (a[0] === cur)) || ((a[1].team === "vaselille") - (b[1].team === "vaselille")) * -1);
  if (live.length) return live[0][0];
  if (["wait", "pre"].includes(q.get("scene"))){ // écran d'attente ou avant-match : le prochain match
    const up = Object.entries(matches).filter(([, m]) => m.status !== "done" && (m.date || "") >= today()).sort((a, b) => ((a[1].date || "") + (a[1].time || "")).localeCompare((b[1].date || "") + (b[1].time || "")));
    if (up.length) return up[0][0];
  }
  // pas de match en cours : on garde l'écran de fin du dernier match pendant 2 h
  const ended = Object.entries(matches).filter(([, m]) => m.status === "done" && m.endedAt && Date.now() - m.endedAt < 2 * 3600e3).sort((a, b) => b[1].endedAt - a[1].endedAt);
  return ended.length ? ended[0][0] : null;
}
function draw(){
  const id = pick();
  if (id !== cur){ cur = id; lastGoal = null; firstEv = true; evs = []; lastSnap = []; if (unsubEv) unsubEv(); unsubEv = id ? fs.onSnapshot(fs.query(fs.collection(db, "events"), fs.where("matchId", "==", id)), sn => { lastSnap = sn.docs.map(d => d.data()); onEvents(); }) : null; }
  // derby : on suit aussi les actions de l'autre équipe du club (buteurs et gardiens des deux côtés)
  const tw = cur && matches[cur] && matches[cur].derby && matches[cur].twin && matches[matches[cur].twin] ? matches[cur].twin : null;
  if (tw !== twinId){ twinId = tw; evs2 = []; if (unsub2) unsub2(); unsub2 = tw ? fs.onSnapshot(fs.query(fs.collection(db, "events"), fs.where("matchId", "==", tw)), sn => { if (!evs2.ok) firstEv = true; evs2 = sn.docs.map(d => d.data()); evs2.ok = true; onEvents(); }) : null; }
  const m = cur && matches[cur];
  $("bug").hidden = !m; $("idle").style.display = m || !q.get("bg") || q.get("scene") === "wait" ? "none" : "block";
  renderScene(m);
  if (!m) return;
  const sc = m.score || {us:0, them:0};
  $("tUs").textContent = teamName(m); $("tThem").textContent = m.opponent || "Adversaire";
  $("sUs").textContent = sc.us; $("sThem").textContent = sc.them;
  const c = clockOf(m);
  $("half").textContent = m.status === "done" ? "Fin" : (c.half === 2 ? "2e MT" : "1re MT") + (c.running ? "" : " · pause");
  const e = $("end"), sm = m.summary;
  if (m.status === "done"){
    const res = sc.us > sc.them ? "Victoire" : sc.us < sc.them ? "Défaite" : "Match nul";
    e.innerHTML = `<div class="hd"><span>Fin du match</span><span>${res}</span></div>
      <div class="sc"><span>${esc(teamName(m))}</span><b>${sc.us} – ${sc.them}</b><span>${esc(m.opponent || "Adversaire")}</span></div>
      ${sm ? `<div class="mt">Mi-temps ${sm.mt.us} – ${sm.mt.them}</div>
      <div class="cols"><div><div class="l">Meilleurs buteurs</div>${sm.top.map(x => `<div class="r"><span>${esc(x.name)}</span><b>${x.buts}</b></div>`).join("") || "–"}</div>
        <div><div class="l">Gardien</div>${sm.gk ? `<div class="r"><span>${esc(sm.gk.name)}</span><b>${sm.gk.arrets} arrêts</b></div><div style="opacity:.7;font-size:16px;margin-top:4px">${sm.gk.cadres ? Math.round(100 * sm.gk.arrets / sm.gk.cadres) : 0} % des tirs cadrés</div>` : "–"}</div></div>` : `<div style="height:16px"></div>`}`;
    e.classList.remove("on");
  } else e.classList.remove("on");
}
let excl = [];   // active 2-minute suspensions
function tick(){
  const m = cur && matches[cur]; if (!m) return;
  const now = elapsed(m), half = clockOf(m).half || 1;
  $("clk").textContent = mmss(now);
  const t = $("tmo"), left = m.tmo && m.tmo.at && m.status !== "done" ? 60 - (Date.now() - m.tmo.at) / 1000 : -99;
  t.classList.toggle("on", left > -20 && !$("tband").classList.contains("on")); t.classList.toggle("over", left <= 0);
  if (left > -20){ $("tmoT").textContent = m.tmo.side === "us" ? teamName(m) : (m.opponent || "Adversaire"); $("tmoC").textContent = left > 0 ? Math.floor(Math.ceil(left) / 60) + ":" + String(Math.ceil(left) % 60).padStart(2, "0") : "Reprise"; }
  if (left > -99){ $("tbT").textContent = m.tmo.side === "us" ? teamName(m) : (m.opponent || "Adversaire"); $("tbC").textContent = $("tmoC").textContent; $("tband").classList.toggle("over", left <= 0);
    const sc = m.score || {}; $("tbS").textContent = `${teamName(m)} ${sc.us ?? 0} – ${sc.them ?? 0} ${m.opponent || ""}`; }
  if (left <= -20 && sceneOf(m) === "tmo") draw();   // fin du temps mort : retour au score
  const act = excl.filter(e => (e.half || 1) === half && typeof e.sec === "number" && now - e.sec < 120 && now >= e.sec);
  $("excl").innerHTML = act.map(e => `<span><b>2'</b>${(players[e.pid] || {}).name || ""} ${mmss(120 - (now - e.sec))}</span>`).join("");
}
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
fs.onSnapshot(fs.collection(db, "matches"), s => { matches = Object.fromEntries(s.docs.map(d => [d.id, d.data()])); draw(); });
fs.onSnapshot(fs.collection(db, "players"), s => { players = Object.fromEntries(s.docs.map(d => [d.id, d.data()])); ["card", "wait", "recap"].forEach(k => delete $(k).dataset.k); draw(); });
fs.onSnapshot(fs.doc(db, "config", "teams"), d => { cfg = (d.exists() && d.data().seasons) || {}; draw(); });
setInterval(tick, 500); setInterval(draw, 30000);
