/* HBCL · Données : équipes, stockage (Firebase ou démo), comptes, saisons, temps morts, résumé, logos */
"use strict";
let PUB = true;
/* Two stable team slots; their display name can change every season (config/teams in the database). */
const TEAMS = [{id:"vaselille", slot:"Lille 1", name:"Vaselille"}, {id:"lillicoptere", slot:"Lille 2", name:"Lill'icoptère"}];
const nameSeason = sn => sn && sn !== "all" ? sn : curSeason();
function teamName(id, sn){
  const t = TEAMS.find(t => t.id === id); if (!t) return "Équipe à préciser";
  const cfg = ((S.teamCfg || {})[nameSeason(sn)] || {})[id];
  if (cfg) return cfg;
  // no name for that season: reuse the most recent earlier season's name, else the default
  const prev = Object.keys(S.teamCfg || {}).filter(k => k <= nameSeason(sn) && (S.teamCfg[k] || {})[id]).sort().pop();
  return prev ? S.teamCfg[prev][id] : t.name;
}
const mTeamName = m => teamName(m.team, seasonOf(m));
const teamOpt = (id, sn) => { const t = TEAMS.find(t => t.id === id); return `${t.slot} · ${teamName(id, sn)}`; };
const logoKey = (id, sn) => { const t = TEAMS.find(t => t.id === id); return t && teamName(id, sn) === t.name ? id : "club"; };
const RES_LABEL = {but:"But", arret:"Arrêté", cote:"À côté / poteau", rate:"Manqué"};
const GB_LABEL = {arret:"Arrêt", but:"But encaissé", butF:"But encaissé (fille)", cote:"Tir adverse à côté"};
const SANC_LABEL = {deux:"2 minutes", jaune:"Carton jaune", rouge:"Carton rouge"};

const S = {
  mode: "loading", readOnly: false,
  players: {}, matches: {}, events: [], evMatch: null, allEvents: null,
  loaded: {players:false, matches:false},
  route: {view:"accueil", id:null},
  ui: {tab:"joueurs", sheet:null, seven:false, confirm:null, draft:null, sort:{k:"buts", d:-1}, seasonTeam:"all"}
};
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const pct = (a, b) => b ? Math.round(100 * a / b) : null;
const fmtPct = v => v == null ? "–" : v + " %";
const $ = s => document.querySelector(s);

/* ---------------- Store: Firebase (site) or demo (this device) ---------------- */
function fbReady(){
  return new Promise(r => {
    if (window.HBCL_FB !== undefined) return r(window.HBCL_FB);
    window.addEventListener("hbcl-fb", () => r(window.HBCL_FB), {once:true});
    setTimeout(() => r(window.HBCL_FB || null), 12000);
  });
}
const Store = {
  fb: null, local: null, subs: [],
  async init(){
    const FB = await fbReady();
    if (FB && FB.db){ this.fb = FB; S.mode = "cloud"; return; }
    S.mode = "local"; S.fbError = FB && FB.error;
    try { this.local = JSON.parse(localStorage.getItem("hbcl-demo-v1") || "null"); } catch(e){}
    if (!this.local){
      try { const d = await (await fetch("data/import.json")).json(); this.local = {players:d.players || {}, matches:d.matches || {}, events:d.events || {}}; }
      catch(e){ this.local = {players:{}, matches:{}, events:{}}; }
    }
  },
  saveLocal(){ try { localStorage.setItem("hbcl-demo-v1", JSON.stringify(this.local)); } catch(e){} this.subs.forEach(s => s.fire()); },
  sub(coll, filter, cb, onErr){
    if (this.fb){
      const {fs, db} = this.fb;
      let q = fs.collection(db, coll);
      if (filter) q = fs.query(q, fs.where(filter[0], "==", filter[1]));
      return fs.onSnapshot(q, snap => cb(snap.docs.map(d => ({id:d.id, ...d.data()})), snap.metadata), e => onErr && onErr(e));
    }
    const s = {fire: () => {
      const all = Object.entries(this.local[coll] || {}).map(([id, d]) => ({id, ...d}));
      cb(filter ? all.filter(d => d[filter[0]] === filter[1]) : all, {fromCache:false});
    }};
    this.subs.push(s); setTimeout(s.fire, 0);
    return () => { this.subs = this.subs.filter(x => x !== s); };
  },
  async getAll(coll){
    if (this.fb){ const {fs, db} = this.fb; const snap = await fs.getDocs(fs.collection(db, coll)); return snap.docs.map(d => ({id:d.id, ...d.data()})); }
    return Object.entries(this.local[coll] || {}).map(([id, d]) => ({id, ...d}));
  },
  async put(coll, id, data, opt){
    if (S.readOnly && !(opt && opt.self)){ toast("Connecte-toi avec un accès de saisie pour modifier les stats."); throw new Error("ro"); }
    if (coll === "players" && data && "birth" in data){ data = {...data}; delete data.birth; } // jamais de date de naissance complète (fiche publique)
    if (this.fb){
      const {fs, db} = this.fb;
      try { await fs.setDoc(fs.doc(db, coll, id), data); } catch(e){ handleWriteError(e); throw e; }
      return;
    }
    (this.local[coll] ||= {})[id] = data; this.saveLocal();
  },
  async del(coll, id){
    if (S.readOnly){ toast("Connecte-toi avec un accès de saisie pour modifier les stats."); throw new Error("ro"); }
    if (this.fb){ const {fs, db} = this.fb; try { await fs.deleteDoc(fs.doc(db, coll, id)); } catch(e){ handleWriteError(e); throw e; } return; }
    delete (this.local[coll] || {})[id]; this.saveLocal();
  }
};
function handleWriteError(e){
  const code = e && e.code;
  if (code === "permission-denied"){ toast("Ton compte n'a pas les droits de saisie. Demande un accès à Jules."); }
  else if (code === "resource-exhausted") toast("Quota Firebase atteint pour aujourd'hui. Réessaie demain.");
  else toast("Enregistrement impossible pour l'instant. Vérifie ta connexion et réessaie.");
}

/* ---------------- accounts (Firebase Auth) ---------------- */
const AUTH = {user:null, role:"viewer", super:false, pid:null, request:false, admins:[], editors:[], unsubEditors:null, links:[], requests:[], unsubs:[]};
const SEXL = {H:"Garçon", F:"Fille", X:"Non précisé"};
const sexLabel = x => SEXL[x] || "Non précisé";
const sexOpts = cur => Object.entries(SEXL).map(([k, v]) => `<option value="${k}" ${cur === k ? "selected" : ""}>${k === "X" ? "Ne se prononce pas" : v}</option>`).join("");
const PERSO = ["photo", "height", "weight", "birthYear", "num", "poste", "hand"];
const HANDS = ["Droitier", "Gaucher", "Ambidextre"];
const handSel = (attrs, cur) => `<select ${attrs}><option value="">—</option>${HANDS.map(x => `<option ${cur === x ? "selected" : ""}>${x}</option>`).join("")}</select>`;
const isSelf = pid => !!(AUTH.user && AUTH.pid && AUTH.pid === pid && AUTH.user.emailVerified);
const canEditP = pid => !PUB || isSelf(pid);
const isAdmin = () => AUTH.role === "admin";
const isSuper = () => isAdmin() && AUTH.super;
const ROLES_FN = () => ({player:"Joueur : modifie sa fiche", editor:"Liveur : saisie des matchs en direct",
  ...Object.fromEntries(TEAMS.map(t => ["captain:" + t.id, `Capitaine ${t.slot} · ${teamName(t.id, curSeason())} : compos + saisie`])),
  admin:"Admin : tout, dont les accès"});
const roleLabel = r => (ROLES_FN()[r] || r).split(" :")[0];
const canCompo = m => isAdmin() || (AUTH.role === "editor" && AUTH.captain && (!m.team || AUTH.captain === m.team));
const roleSel = (attrs, cur) => `<select ${attrs}>${Object.entries(ROLES_FN()).filter(([k]) => k !== "admin" || isSuper() || cur === "admin").map(([k, v]) => `<option value="${k}" ${cur === k ? "selected" : ""}>${v}</option>`).join("")}</select>`;
const NOTIFY_URL = "https://formsubmit.co/ajax/jules.letombe@gmail.com";
function applyRole(){
  PUB = !(AUTH.role === "admin" || AUTH.role === "editor");
  S.readOnly = PUB;
  const show = (k, on) => { const a = document.querySelector(`[data-nav="${k}"]`); if (a) a.hidden = !on; };
  show("effectif", true); show("acces", isAdmin());
  const nl = document.getElementById("navLogin");
  if (nl){
    const u = AUTH.user, ini = u ? (u.email || "?")[0].toUpperCase() : "";
    nl.classList.toggle("on", !!u); nl.classList.toggle("pend", AUTH.role === "pending");
    nl.setAttribute("aria-label", u ? (AUTH.role === "pending" ? "Valider mon e-mail" : "Mon compte") : "Connexion");
    nl.title = u ? (u.email || "") : "Connexion pour la saisie";
    nl.innerHTML = u ? `<span class="av">${esc(ini)}</span><span class="lbl-long">${AUTH.role === "pending" ? "Valider l'e-mail" : "Mon compte"}</span>`
      : `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="12" cy="8" r="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><span class="lbl-long">Connexion</span>`;
  }
  if (isAdmin() && Store.fb && !AUTH.unsubEditors){
    const re = () => { if (S.route.view === "acces" || S.route.view === "effectif") render(); else updateBadges(); };
    AUTH.unsubEditors = Store.sub("editors", null, docs => { AUTH.editors = docs.sort((a, b) => (a.name || a.id).localeCompare(b.name || b.id, "fr")); re(); });
    AUTH.unsubs = [Store.sub("admins", null, docs => { AUTH.admins = docs; re(); }), Store.sub("links", null, docs => { AUTH.links = docs; re(); }), Store.sub("requests", null, docs => { AUTH.requests = docs.sort((a, b) => (b.at || 0) - (a.at || 0)); re(); }), Store.sub("ideas", null, docs => { AUTH.ideas = docs.sort((a, b) => (b.at || 0) - (a.at || 0)); re(); }), Store.sub("signups", null, docs => { AUTH.signups = docs; re(); })];
  }
  if (!isAdmin() && AUTH.unsubEditors){ AUTH.unsubEditors(); AUTH.unsubs.forEach(f => f && f()); AUTH.unsubEditors = null; AUTH.unsubs = []; AUTH.editors = []; AUTH.links = []; AUTH.requests = []; AUTH.admins = []; AUTH.ideas = []; AUTH.signups = []; }
}
/* suivi des inscriptions : permet aux admins de repérer les comptes bloqués (e-mail jamais validé, pas de demande…) */
async function trackSignup(u, extra){
  try {
    const FB = Store.fb, email = (u.email || "").toLowerCase(); if (!FB || !email) return;
    let name = ""; try { name = (JSON.parse(localStorage.getItem("hbcl-signup") || "{}").name || "").slice(0, 80); } catch(e){}
    const d = {email, verified:!!u.emailVerified, last:Date.now(), created:Date.parse(u.metadata && u.metadata.creationTime) || Date.now(), ...(name ? {name} : {}), ...(extra || {})};
    await FB.fs.setDoc(FB.fs.doc(FB.db, "signups", email), d, {merge:true});
  } catch(e){}
}
async function resolveRole(u){
  const FB = Store.fb;
  AUTH.user = u || null;
  AUTH.role = "viewer"; AUTH.super = false; AUTH.captain = null;
  if (!u){ return; }
  trackSignup(u);
  if (!u.emailVerified){ AUTH.role = "pending"; return; }
  const email = (u.email || "").toLowerCase();
  AUTH.super = email === String(FB.ADMIN_EMAIL || "").toLowerCase();
  if (AUTH.super) AUTH.role = "admin";
  else {
    try { const a = await FB.fs.getDoc(FB.fs.doc(FB.db, "admins", email)); if (a.exists()) AUTH.role = "admin"; } catch(e){}
    if (AUTH.role !== "admin"){ try { const d = await FB.fs.getDoc(FB.fs.doc(FB.db, "editors", email)); AUTH.role = d.exists() ? "editor" : "viewer"; AUTH.captain = d.exists() && d.data().role === "captain" ? d.data().team : null; } catch(e){ AUTH.role = "viewer"; } }
  }
  try { const l = await FB.fs.getDoc(FB.fs.doc(FB.db, "links", email)); AUTH.pid = l.exists() ? l.data().pid : null; } catch(e){ AUTH.pid = null; }
  if (AUTH.role === "viewer"){
    try { const r = await FB.fs.getDoc(FB.fs.doc(FB.db, "requests", email)); AUTH.request = r.exists();
      if (r.exists()) AUTH.request = r.data();
      if (!AUTH.pid && !r.exists() && !localStorage.getItem("hbcl-req-" + email)){
        let info = {}; try { info = JSON.parse(localStorage.getItem("hbcl-signup") || "{}"); } catch(e){}
        await sendRequest(email, info);
        try { localStorage.setItem("hbcl-req-" + email, "1"); } catch(e){}
      }
    } catch(e){}
  }
}
function authMsg(e){
  const c = (e && e.code) || "";
  return ({
    "auth/invalid-credential":"E-mail ou mot de passe incorrect.", "auth/wrong-password":"E-mail ou mot de passe incorrect.",
    "auth/user-not-found":"Aucun compte avec cet e-mail.", "auth/invalid-email":"Cet e-mail n'est pas valide.",
    "auth/email-already-in-use":"Un compte existe déjà avec cet e-mail : utilise « Mot de passe oublié ».",
    "auth/weak-password":"Mot de passe trop court : 6 caractères minimum.", "auth/too-many-requests":"Trop d'essais. Attends quelques minutes.",
    "auth/network-request-failed":"Pas de connexion internet."
  })[c] || "Ça n'a pas marché. Réessaie dans un instant.";
}
function randomPwd(){ const a = new Uint8Array(18); crypto.getRandomValues(a); return Array.from(a, b => "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b % 56]).join("") + "!7"; }

/* ---------------- helpers on data ---------------- */
const playersArr = () => Object.values(S.players).sort((a, b) => a.name.localeCompare(b.name, "fr"));
const pl = id => S.players[id] || (id === "_" || !id ? {name:"Gardien non précisé", sex:"H"} : {name:"Joueur supprimé", sex:"H"});
/* ---- seasons (1 July -> 30 June) ---- */
const seasonFromDate = d => { if (!d) return null; const [y, mo] = d.split("-").map(Number); return mo >= 7 ? `${y}-${y + 1}` : `${y - 1}-${y}`; };
const curSeason = () => { const n = new Date(); return seasonFromDate(`${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-01`); };
const seasonOf = m => m.season || seasonFromDate(m.date) || "2025-2026";
const seasonsList = () => [...new Set([curSeason(), ...Object.values(S.matches).map(seasonOf)])].sort().reverse();
function selSeason(){
  if (S.ui.season) return S.ui.season;
  const cur = curSeason();
  return cur;   // current season by default (2026–2027); "Toutes les saisons" stays one click away
}
const seasonLabel = v => v === "all" ? "toutes saisons" : v.replace("-", "–");
const inFilter = (m, team = S.ui.seasonTeam) => (selSeason() === "all" || seasonOf(m) === selSeason()) && (team === "all" || m.team === team);
function filterBar(withTeam = true){
  const ss = selSeason(), team = S.ui.seasonTeam, st = 'style="border:1px solid var(--line);background:var(--surface);border-radius:8px;padding:8px"';
  return `<div class="row filters">
    <label class="f" style="flex-direction:row;align-items:center;gap:8px">Saison <select id="season-sel" ${st}>${seasonsList().map(x => `<option value="${x}" ${ss === x ? "selected" : ""}>${x.replace("-", "–")}</option>`).join("")}<option value="all" ${ss === "all" ? "selected" : ""}>Toutes les saisons</option></select></label>
    ${withTeam ? `<label class="f" style="flex-direction:row;align-items:center;gap:8px">Équipe <select id="season-team" ${st}><option value="all" ${team === "all" ? "selected" : ""}>Tout le club</option>${TEAMS.map(t => `<option value="${t.id}" ${team === t.id ? "selected" : ""}>${esc(teamOpt(t.id, ss))}</option>`).join("")}</select></label>` : ""}
  </div>`;
}
const POSTES = ["Gardien", "Ailier gauche", "Ailier droit", "Arrière gauche", "Arrière droit", "Pivot", "Demi-centre"];
const inTeam = (p, team) => !team || teamIdByName(p.team) === team;
const lineupPool = d => playersArr().filter(p => (p.active !== false || d.lineup.includes(p.id)) && (S.ui.allPlayers || inTeam(p, d.team) || d.lineup.includes(p.id)));
const posteSel = (attrs, cur) => `<select ${attrs}><option value="">—</option>${POSTES.map(x => `<option ${cur === x ? "selected" : ""}>${x}</option>`).join("")}</select>`;
const matchesArr = () => Object.values(S.matches).sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.createdAt || 0) - (a.createdAt || 0));
const clockOf = m => m.clock || {half:1, base:0, running:false, startedAt:null};
const elapsed = m => { const c = clockOf(m); return Math.max(0, (c.base || 0) + (c.running && c.startedAt ? (Date.now() - c.startedAt) / 1000 : 0)); };
const curMin = m => Math.min(m.halfLen || 30, Math.floor(elapsed(m) / 60) + 1);
const mmss = s => { s = Math.floor(s); return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0"); };
const halfName = h => h === 1 ? "1re MT" : "2e MT";
const matchGks = m => (m.gks || (m.lineup || []).filter(id => pl(id).gk)).filter(id => (m.lineup || []).includes(id));
const evSort = (a, b) => (a.half - b.half) || (a.min - b.min) || ((a.sec ?? 0) - (b.sec ?? 0)) || ((a.at || 0) - (b.at || 0));

function matchStats(m, evs){
  const H = m.halfLen || 30, dbl = m.femaleDouble !== false, n = 2 * H;
  const P = {}, G = {};
  const np = () => ({tirs:0, buts:0, arret:0, cote:0, rate:0, pts:0, st:0, sb:0, deux:0, jaune:0, rouge:0, h:[{tirs:0,buts:0},{tirs:0,buts:0}]});
  const ng = () => ({cadres:0, arrets:0, buts:0, cote:0, pts:0, h:[{cadres:0,arrets:0},{cadres:0,arrets:0}]});
  const tl = Array.from({length:n}, () => ({us:0, them:0, shots:0, goals:0, faced:0, saves:0}));
  let gF = 0, gH = 0;
  for (const e of evs){
    const hi = e.half === 2 ? 1 : 0;
    const idx = Math.min(n, Math.max(1, hi * H + (e.min || 1))) - 1;
    if (e.kind === "tir"){
      const p = P[e.pid] ||= np();
      p.tirs++; p[e.res] = (p[e.res] || 0) + 1; p.h[hi].tirs++; tl[idx].shots++;
      if (e.seven){ p.st++; if (e.res === "but") p.sb++; }
      if (e.res === "but"){
        const isF = pl(e.pid).sex === "F"; const pts = dbl && isF && !e.seven ? 2 : 1;
        p.buts++; p.pts += pts; p.h[hi].buts++; tl[idx].goals++; tl[idx].us += pts; isF ? gF++ : gH++;
      }
    } else if (e.kind === "gb"){
      const g = G[e.pid || "_"] ||= ng();
      if (e.res === "cote"){ g.cote++; continue; }
      g.cadres++; g.h[hi].cadres++; tl[idx].faced++;
      if (e.res === "arret"){ g.arrets++; g.h[hi].arrets++; tl[idx].saves++; }
      else { const pts = e.res === "butF" && dbl && !e.seven ? 2 : 1; g.buts++; g.pts += pts; tl[idx].them += pts; }
    } else if (e.kind === "sanc"){
      const p = P[e.pid] ||= np(); p[e.res] = (p[e.res] || 0) + 1;
    }
  }
  const cum = [], acc = {us:0, them:0, shots:0, goals:0, faced:0, saves:0};
  tl.forEach(t => { for (const k in acc) acc[k] += t[k]; cum.push({...acc}); });
  const T = cum[cum.length - 1] || acc;
  return {P, G, tl, cum, T, H, n, gF, gH, dbl,
    sanctions: evs.filter(e => e.kind === "sanc").length};
}
/* ---- temps morts : 3 par équipe et par match, 2 au plus par mi-temps ---- */
const TMO_LEN = 60;
function tmoCount(evs, side, half){ const t = evs.filter(e => e.kind === "tm" && e.res === side); return {all:t.length, half:t.filter(e => (e.half || 1) === half).length}; }
const tmoLeft = m => m.tmo && m.tmo.at ? TMO_LEN - (Date.now() - m.tmo.at) / 1000 : -1;
const tmoActive = m => !!(m.tmo && m.tmo.at) && m.status !== "done" && tmoLeft(m) > -20;
const tmoSideName = (m, side) => side === "us" ? mTeamName(m) : (m.opponent || "Adversaire");
const tmoText = s => { if (s <= 0) return "reprise"; const k = Math.ceil(s); return `${Math.floor(k / 60)}:${String(k % 60).padStart(2, "0")}`; };
/* ---- résumé d'après-match (calculé à « Fin du match », stocké sur le match) ---- */
function buildSummary(m, evs){
  const st = matchStats(m, evs), H = st.H;
  const top = Object.entries(st.P).filter(([, x]) => x.buts).sort((a, b) => b[1].buts - a[1].buts || b[1].pts - a[1].pts).slice(0, 3)
    .map(([pid, x]) => ({pid, name:pl(pid).name, buts:x.buts, tirs:x.tirs}));
  const g = Object.entries(st.G).filter(([pid, x]) => pid !== "_" && x.cadres).sort((a, b) => b[1].arrets - a[1].arrets)[0];
  const mt = st.cum[H - 1] || {us:0, them:0};
  return {top, gk:g ? {pid:g[0], name:pl(g[0]).name, arrets:g[1].arrets, cadres:g[1].cadres} : null, mt:{us:mt.us, them:mt.them},
    tirs:st.T.shots, buts:st.T.goals, arrets:st.T.saves, cadres:st.T.faced};
}
function postMatchBox(m, title){
  const sc = m.score || {us:0, them:0}, sm = m.summary;
  const res = sc.us > sc.them ? ["w", "Victoire"] : sc.us < sc.them ? ["l", "Défaite"] : ["", "Match nul"];
  return `<section class="pmbox">
    <div class="pm-h"><span class="eyebrow">${esc(title || "Après-match")} · ${esc(fmtDate(m.date))}</span><span class="chip ${res[0]}">${res[1]}</span></div>
    <div class="pm-score"><span>${esc(mTeamName(m))}</span><b class="num">${sc.us} – ${sc.them}</b><span>${esc(m.opponent || "Adversaire")}</span></div>
    ${sm ? `<div class="pm-sub muted num">Mi-temps ${sm.mt.us} – ${sm.mt.them} · ${sm.buts} buts sur ${sm.tirs} tirs · ${sm.arrets} arrêts</div>
    <div class="pm-grid">
      <div><div class="l">Meilleurs buteurs</div>${sm.top.length ? sm.top.map((x, i) => `<div class="pm-row"><span>${["🥇","🥈","🥉"][i]} <a class="plink" href="#joueur-${x.pid}">${esc(x.name)}</a></span><b class="num">${x.buts}</b></div>`).join("") : `<div class="muted">–</div>`}</div>
      <div><div class="l">Gardien</div>${sm.gk ? `<div class="pm-row"><span>🧤 <a class="plink" href="#joueur-${sm.gk.pid}">${esc(sm.gk.name)}</a></span><b class="num">${sm.gk.arrets} arrêts</b></div><div class="muted num" style="font-size:13px">${fmtPct(pct(sm.gk.arrets, sm.gk.cadres))} des tirs cadrés</div>` : `<div class="muted">–</div>`}</div>
    </div>` : ""}
    <div class="row" style="margin-top:12px"><a class="btn small primary" href="#stats-${m.id}">Stats du match</a>${(m.videos || []).length ? `<a class="btn small" href="#stats-${m.id}">▶ Revoir le match</a>` : ""}${m.debrief ? `<a class="btn small" href="#debrief-${m.id}">📝 Lire le débrief</a>` : canDebrief(m) ? `<a class="btn small" href="#debrief-${m.id}">+ Débrief</a>` : ""}</div>
  </section>`;
}
const scoreOf = (m, evs) => { const s = matchStats(m, evs); return {us:s.T.us, them:s.T.them}; };


/* ---------------- logos ---------------- */
const LOGO = {
  club: `<img class="crest" src="data:image/png;base64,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" alt="">`,
  lillicoptere: `<svg viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="9" fill="#F5C400"/><path d="M5 8h30" stroke="#16150F" stroke-width="2.6" stroke-linecap="round"/><path d="M20 8v4" stroke="#16150F" stroke-width="2.6"/><path d="M20 12l-3 5h6z" fill="#16150F"/><rect x="16.5" y="17" width="7" height="16" fill="#16150F"/><rect x="14" y="23" width="12" height="3" fill="#16150F"/><rect x="12" y="33" width="16" height="3" rx="1" fill="#16150F"/><rect x="18.8" y="19.5" width="2.4" height="2.4" fill="#F5C400"/><circle cx="20" cy="29.5" r="1.6" fill="#F5C400"/></svg>`,
  vaselille: `<svg viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="9" fill="#16150F"/><rect x="11" y="7" width="18" height="6" rx="2" fill="#F5C400"/><path d="M10 15h20v15a6 6 0 0 1-6 6h-8a6 6 0 0 1-6-6z" fill="#F5C400"/><rect x="13" y="20" width="14" height="9" rx="2" fill="#16150F"/><text x="20" y="27.4" text-anchor="middle" font-family="Big Shoulders Display,Impact,sans-serif" font-weight="900" font-size="7" fill="#F5C400">VL</text><path d="M26 16.5c1.5 1 2 3 2 5" stroke="#fff" stroke-opacity=".7" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>`
};
function teamIdByName(n){ const t = TEAMS.find(t => t.name === n || t.id === n); return t ? t.id : null; }
function ctxSeason(){ const v = S.route.view, m = S.matches[S.route.id]; return ["live","stats","edit"].includes(v) && m ? seasonOf(m) : v === "nouveau" && S.ui.draft ? S.ui.draft.season : selSeason(); }
function contextTeam(){
  const v = S.route.view, id = S.route.id;
  if (["live","stats","edit"].includes(v)) return teamIdByName((S.matches[id] || {}).team);
  if (v === "nouveau" && S.ui.draft) return teamIdByName(S.ui.draft.team);
  if (v === "joueur") return teamIdByName((S.players[id] || {}).team);
  if (v === "saison" && S.ui.seasonTeam !== "all") return S.ui.seasonTeam;
  return null;
}
function updateMark(){
  const t = contextTeam();
  const el = document.getElementById("markLogo"); if (!el) return;
  const sn = ctxSeason(), key = t ? logoKey(t, sn) : "club";
  if (el.dataset.k !== key){ el.dataset.k = key; el.innerHTML = LOGO[key]; }
  document.getElementById("markTitle").textContent = t ? teamName(t, sn) : "HBCL Stats";
  document.getElementById("markSub").textContent = t ? "Handball Club de Lille" : TEAMS.map(x => teamName(x.id, sn)).join(" · ");
}
/* logo animations: one per logo */
let eggBusy = false;
function egg(){
  if (eggBusy) return true; eggBusy = true;
  const k = (document.getElementById("markLogo") || {}).dataset?.k || "club";
  const d = document.createElement("div"); d.className = "egg egg-" + k;
  if (k === "lillicoptere") d.innerHTML = `<div class="egg-heli">${LOGO.lillicoptere}<i></i></div><p>On décolle ensemble,<br>l'ego reste au sol.</p>`;
  else if (k === "vaselille") d.innerHTML = `<div class="egg-slide"><span class="trail"></span>${LOGO.vaselille}</div><p>Ça glisse<br>tout seul !</p>`;
  else d.innerHTML = `<div class="egg-crest">${LOGO.club}</div><div class="confetti">${Array.from({length:28}, (_, i) => `<b style="--x:${(Math.random() * 2 - 1).toFixed(2)};--d:${(Math.random() * .5).toFixed(2)}s;--c:${i % 2 ? "#F5C400" : "#16150F"}"></b>`).join("")}</div><p>Allez<br>le HBCL !</p>`;
  document.body.appendChild(d);
  setTimeout(() => { d.remove(); eggBusy = false; }, 3600);
  return true;
}
