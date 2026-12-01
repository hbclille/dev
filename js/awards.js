/* HBCL · Gamification : trophées de chaque match, palmarès de la saison, cartes à collectionner.
   Tout est calculé à partir des actions saisies : rien de plus n'est enregistré dans la base. */
"use strict";

const AWARDS = {
  mvp:    {icon:"⭐", label:"MVP du match", short:"MVP"},
  top:    {icon:"🎯", label:"Meilleur buteur", short:"Meilleur buteur"},
  topF:   {icon:"💫", label:"Meilleure buteuse", short:"Meilleure buteuse"},
  gk:     {icon:"🧤", label:"Meilleur gardien", short:"Meilleur gardien"},
  donkey: {icon:"🫏", label:"Bonnet d'âne", short:"Bonnet d'âne", sub:"Tu feras mieux la prochaine fois !"},
};
const AWARD_ORDER = ["mvp", "top", "topF", "gk", "donkey"];
const pctTxt = (a, b) => b ? Math.round(100 * a / b) + " %" : "–";

/* note d'un joueur sur un match (sert à élire le MVP) :
   les points marqués, un bonus d'efficacité au tir, les arrêts (bonus si gros pourcentage), moins les sanctions */
function playerRating(P, G){
  let r = 0;
  if (P){
    r += P.pts;
    if (P.tirs >= 3) r += (P.buts / P.tirs - 0.5) * 3;
    r -= 0.5 * (P.deux || 0) + 2 * (P.rouge || 0);
  }
  if (G && G.cadres){
    r += 0.6 * G.arrets;
    if (G.cadres >= 5) r += (G.arrets / G.cadres - 0.3) * 5;
  }
  return Math.round(r * 10) / 10;
}

/* trophées d'un match : {mvp, top, topF, gk, donkey}, chacun {pid, why} (absent si personne ne le mérite) */
function matchAwards(m, evs){
  if (!evs || !evs.length) return {};
  const st = matchStats(m, evs), out = {};
  const ids = new Set([...Object.keys(st.P), ...Object.keys(st.G)].filter(id => id !== "_" && S.players[id]));
  const rows = [...ids].map(id => ({id, P:st.P[id], G:st.G[id], r:playerRating(st.P[id], st.G[id])}));
  const best = rows.filter(x => x.r > 0).sort((a, b) => b.r - a.r)[0];
  if (best){
    const bits = [];
    if (best.P && best.P.buts) bits.push(`${best.P.buts} but${best.P.buts > 1 ? "s" : ""}${best.P.tirs ? " sur " + best.P.tirs + " tirs" : ""}`);
    if (best.G && best.G.arrets) bits.push(`${best.G.arrets} arrêt${best.G.arrets > 1 ? "s" : ""} (${pctTxt(best.G.arrets, best.G.cadres)})`);
    out.mvp = {pid:best.id, why:bits.join(" · ") || "le plus décisif", score:best.r};
  }
  const scorers = rows.filter(x => x.P && x.P.buts).sort((a, b) => b.P.buts - a.P.buts || b.P.buts / b.P.tirs - a.P.buts / a.P.tirs);
  if (scorers[0]){ const x = scorers[0]; out.top = {pid:x.id, why:`${x.P.buts} but${x.P.buts > 1 ? "s" : ""} · ${pctTxt(x.P.buts, x.P.tirs)} de réussite`}; }
  const girls = scorers.filter(x => pl(x.id).sex === "F");
  if (girls[0]){ const x = girls[0]; out.topF = {pid:x.id, why:`${x.P.buts} but${x.P.buts > 1 ? "s" : ""} · ${pctTxt(x.P.buts, x.P.tirs)} de réussite`}; }
  const keepers = rows.filter(x => x.G && x.G.cadres >= 3).sort((a, b) => b.G.arrets - a.G.arrets || b.G.arrets / b.G.cadres - a.G.arrets / a.G.cadres);
  if (keepers[0] && keepers[0].G.arrets){ const x = keepers[0]; out.gk = {pid:x.id, why:`${x.G.arrets} arrêts sur ${x.G.cadres} tirs cadrés (${pctTxt(x.G.arrets, x.G.cadres)})`}; }
  // bonnet d'âne : plus faible réussite au tir, à partir de 4 tirs et sous 40 %
  const cold = rows.filter(x => x.P && x.P.tirs >= 4 && x.P.buts / x.P.tirs < 0.4 && x.id !== (out.mvp || {}).pid)
    .sort((a, b) => a.P.buts / a.P.tirs - b.P.buts / b.P.tirs || b.P.tirs - a.P.tirs);
  if (cold[0]){ const x = cold[0]; out.donkey = {pid:x.id, why:`${x.P.buts} but${x.P.buts > 1 ? "s" : ""} sur ${x.P.tirs} tirs`}; }
  return out;
}

/* toutes les actions regroupées par match (à partir de S.allEvents) */
function eventsByMatch(){
  const by = {}; for (const e of (S.allEvents || [])) (by[e.matchId] ||= []).push(e);
  for (const k in by) by[k].sort(evSort);
  return by;
}
/* matchs joués et saisis, du plus ancien au plus récent, avec leurs trophées */
function awardedMatches(filter = () => true){
  const by = eventsByMatch();
  return matchesArr().filter(m => isPlayed(m) && (by[m.id] || []).length && filter(m)).reverse()
    .map(m => ({m, evs:by[m.id], aw:matchAwards(m, by[m.id])}));
}
/* palmarès d'un joueur : {saison: {mvp:[match…], top:[…], …}} et le total toutes saisons */
function playerTrophies(pid){
  const bySeason = {}, all = Object.fromEntries(AWARD_ORDER.map(k => [k, []]));
  for (const {m, aw} of awardedMatches()) for (const k of AWARD_ORDER) if (aw[k] && aw[k].pid === pid){
    const s = bySeason[seasonOf(m)] ||= Object.fromEntries(AWARD_ORDER.map(x => [x, []]));
    s[k].push(m); all[k].push(m);
  }
  return {bySeason, all};
}

/* ---- cartes à collectionner : bronze au 1er trophée, argent au 3e, or au 5e ---- */
/* who : cartes possibles selon le profil (gardien ou joueur de champ, joueuse) */
const CARD_SETS = [
  {key:"mvp", name:"Étoile du match", tiers:[1, 3, 5], icon:"⭐", who:() => true},
  {key:"top", name:"Canonnier", tiers:[1, 3, 5], icon:"🎯", who:(p, gk) => !gk},
  {key:"topF", name:"Reine du filet", tiers:[1, 3, 5], icon:"💫", who:(p, gk) => !gk && p.sex === "F"},
  {key:"gk", name:"Le Mur", tiers:[1, 3, 5], icon:"🧤", who:(p, gk) => gk},
  {key:"donkey", name:"Bonnet d'âne", tiers:[3], icon:"🫏", fun:true, who:(p, gk) => !gk},
];
/* gardien : coché comme tel, poste « Gardien », ou trophée de meilleur gardien déjà gagné */
const isKeeper = (p, all) => !!p.gk || p.poste === "Gardien" || (all && all.gk.length > 0);
const TIER = ["bronze", "argent", "or"];
const CARD_TXT = {
  mvp:["Quand {p} entre sur le terrain, le chrono demande un autographe.", "{n} fois MVP. Rumeur : {p} dort avec le ballon sous l'oreiller.", "Le banc adverse a demandé une copie du plan de jeu de {p}.", "{p} ne joue pas au hand : {p} le raconte."],
  top:["{n} fois en tête des buteurs. Le GPS du filet, c'est {p}.", "Les gardiens adverses font des cauchemars. Motif : {p}.", "{p} tire, le filet tremble. C'est la loi.", "Un tir de {p}, c'est comme un colis : ça finit toujours au fond."],
  topF:["{p} : précision chirurgicale, sourire en option.", "Chaque but de {p} compte double. Et ça se voit au tableau.", "{n} fois devant tout le monde. Tranquille, {p}."],
  gk:["{n} fois, {p} a fermé la boutique. Horaires d'ouverture : jamais.", "Les ballons rebondissent sur {p} comme sur un mur de briques.", "On dit que {p} voit le tir avant que le tireur y pense.", "{p} : un mètre de large, trois mètres d'envergure."],
  donkey:["{n} bonnets d'âne au compteur. Le prochain match, c'est le bon. Promis, {p} !", "{p} vise la lune. Parfois le filet. Souvent la lune.", "{p} fait trembler la tribune plus souvent que le filet. Mais quel panache !"],
};
const hashStr = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
function playerCards(pid, preview){
  const p = pl(pid), {all} = playerTrophies(pid), gk = isKeeper(p, all);
  // aperçu (admin) : toutes les cartes, débloquées au plus haut niveau, pour voir à quoi elles ressemblent
  return CARD_SETS.filter(c => preview || c.who(p, gk) || all[c.key].length).map(c => {
    const n = preview ? c.tiers[c.tiers.length - 1] : all[c.key].length, tier = c.tiers.filter(t => n >= t).length - 1;
    const next = c.tiers.find(t => n < t) || null;
    const tiers3 = c.tiers.length === 1 ? ["or"] : TIER;
    const txts = CARD_TXT[c.key], first = String(p.name || "").split(" ")[0];
    return {...c, n, unlocked:tier >= 0, tier:tier >= 0 ? tiers3[tier] : null, next,
      txt:txts[hashStr(pid + c.key) % txts.length].replaceAll("{p}", first).replaceAll("{n}", n)};
  });
}

/* ---- affichages ---- */
function awardsBlock(m, evs, title = "Les trophées du match"){
  const aw = matchAwards(m, evs), keys = AWARD_ORDER.filter(k => aw[k]);
  if (!keys.length) return "";
  return `<div class="section"><h3>${title}</h3><div class="awards">${keys.map(k => { const a = AWARDS[k], x = aw[k], p = pl(x.pid);
    return `<a class="award aw-${k}" href="#joueur-${x.pid}"><span class="aw-ic">${a.icon}</span><span class="aw-t">${a.label}</span>
      <b>${esc(p.name)}</b><small>${esc(x.why)}</small>${a.sub ? `<em>${a.sub}</em>` : ""}</a>`; }).join("")}</div></div>`;
}
function trophyShelf(pid){
  const {bySeason} = playerTrophies(pid), sel = selSeason();
  const seasons = Object.keys(bySeason).filter(s => sel === "all" || s === sel).sort().reverse();
  if (!seasons.length) return `<div class="section"><h3>Palmarès</h3><p class="muted" style="margin:0">Pas encore de trophée${sel === "all" ? "" : " cette saison"}. MVP, meilleur buteur, meilleur gardien… tout se joue au prochain match !</p></div>`;
  return `<div class="section"><h3>Palmarès</h3>${seasons.map(s => `<div class="shelf"><span class="eyebrow">Saison ${s.replace("-", "–")}</span><div class="shelf-row">
    ${AWARD_ORDER.filter(k => bySeason[s][k].length).map(k => `<span class="trophy aw-${k}" title="${esc(bySeason[s][k].map(m => (m.opponent || "") + " · " + fmtDate(m.date)).join("\n"))}">
      <span class="aw-ic">${AWARDS[k].icon}</span><b>${bySeason[s][k].length}</b><small>${AWARDS[k].short}</small></span>`).join("")}</div></div>`).join("")}</div>`;
}
function cardFace(pid, c, big){
  const p = pl(pid);
  return `<div class="hcard ${c.unlocked ? "t-" + c.tier : "locked"} ${c.fun ? "fun" : ""} ${big ? "big" : ""}">
    <div class="hc-top"><span class="hc-name">${esc(p.name)}</span><span class="hc-ic">${c.icon}</span></div>
    <div class="hc-photo">${p.photo ? `<img src="${esc(p.photo)}" alt="">` : `<span>${esc(initials(p.name))}</span>`}</div>
    <div class="hc-title">${esc(c.name)}${c.unlocked && c.tiers.length > 1 ? ` · ${c.tier}` : ""}</div>
    ${big ? `<p class="hc-txt">${esc(c.txt)}</p>` : ""}
    <div class="hc-foot"><span>${esc(teamIdByName(p.team) ? teamName(teamIdByName(p.team), curSeason()) : p.team || "HBCL")}</span><span>${c.n}× ${c.icon}</span></div>
    ${c.unlocked ? '<i class="hc-shine"></i>' : `<div class="hc-lock">🔒<small>${c.n}/${c.next} ${c.icon}</small></div>`}
  </div>`;
}
function cardsBlock(pid){
  const cards = playerCards(pid), got = cards.filter(c => c.unlocked).length, pv = S.ui.cardPreview === pid;
  const prev = pv ? CARD_SETS.flatMap(c => (c.tiers.length > 1 ? c.tiers : [c.tiers[0]]).map(n => {
    const x = playerCards(pid, true).find(y => y.key === c.key); const tier = c.tiers.filter(t => n >= t).length - 1;
    return {...x, n, tier:c.tiers.length > 1 ? TIER[tier] : "or"}; })) : [];
  return `<div class="section"><h3>Cartes <span class="muted" style="font-size:13px;font-weight:500">${got}/${cards.length} débloquée${got > 1 ? "s" : ""}</span>
    ${isAdmin() ? `<button class="btn small" data-act="card-preview" data-id="${pid}" style="float:right">${pv ? "Fermer l'aperçu" : "👀 Aperçu de toutes les cartes"}</button>` : ""}</h3>
    <div class="cardrow">${cards.map(c => `<button class="cardbtn" data-act="${c.unlocked ? "card-open" : "card-locked"}" data-id="${pid}" data-k="${c.key}" aria-label="Carte ${esc(c.name)}">${cardFace(pid, c, false)}</button>`).join("")}</div>
    <p class="muted" style="font-size:12px;margin:8px 0 0">Bronze au 1er trophée, argent au 3e, or au 5e. Touche une carte débloquée pour l'agrandir.</p>
    ${pv ? `<div class="cardpreview"><span class="eyebrow">Aperçu admin : toutes les cartes et tous les niveaux (rien n'est attribué pour de vrai)</span>
      <div class="cardrow">${prev.map(c => `<button class="cardbtn" data-act="card-open" data-id="${pid}" data-k="${c.key}" data-n="${c.n}">${cardFace(pid, c, false)}</button>`).join("")}</div></div>` : ""}</div>`;
}
function cardHost(){ let h = document.getElementById("cardlayer"); if (!h){ h = document.createElement("div"); h.id = "cardlayer"; document.body.appendChild(h); } return h; }
function cardModal(pid, key, n){
  let c = playerCards(pid, n != null).find(x => x.key === key); if (!c) return "";
  if (n != null){ const tier = c.tiers.filter(t => n >= t).length - 1; c = {...c, n, tier:c.tiers.length > 1 ? TIER[tier] : "or"}; }
  return `<div class="scrim cardscrim" data-act="card-close"><div class="cardstage" data-stop>${cardFace(pid, c, true)}
    <button class="btn small" data-act="card-close" style="margin-top:14px">Fermer</button></div></div>`;
}
