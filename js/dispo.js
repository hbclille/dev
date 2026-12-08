/* HBCL · Dispos en 1 clic (lot « dispo ») : remplace le sondage WhatsApp.
   Le capitaine colle dans le groupe WhatsApp un lien par match ; chaque joueur touche le lien, choisit son prénom
   (retenu sur son téléphone) et répond ✅ / ❌ / 🤔, sans compte. Le capitaine voit les réponses dans la convocation.
   Base : dispos/{match}_{joueur} = {matchId, pid, r:"oui"|"non"|"peut", at} (règles dans firestore.rules). */
"use strict";

const DISPO = {oui:{ic:"✅", l:"Dispo"}, non:{ic:"❌", l:"Pas dispo"}, peut:{ic:"🤔", l:"Peut-être"}};
let dispoSub = null, dispoMid = null;
function ensureDispos(mid){
  if (!feat("dispo") || !mid || dispoMid === mid) return;
  if (dispoSub) dispoSub(); dispoMid = mid; S.dispos = [];
  dispoSub = Store.sub("dispos", ["matchId", mid], d => { S.dispos = d; render(); }, () => { S.dispos = []; });
}
const dispoOf = (mid, pid) => ((S.dispos || []).find(d => d.matchId === mid && d.pid === pid) || {}).r || "";
const dispoMe = () => { try { return localStorage.getItem("hbcl-me") || AUTH.pid || ""; } catch(e){ return AUTH.pid || ""; } };
const dispoUrl = m => location.origin + location.pathname.replace(/index\.html$/, "") + "#dispo-" + m.id;
const dispoDay = m => m.date ? new Date(m.date + "T12:00").toLocaleDateString("fr-FR", {weekday:"long", day:"numeric", month:"long"}) : "date à venir";
const dispoPool = m => playersArr().filter(p => p.active !== false && (inTeam(p, m.team) || (m.lineup || []).includes(p.id))).sort((a, b) => a.name.localeCompare(b.name, "fr"));

/* la page publique, ouverte depuis WhatsApp : #dispo-<match> */
function viewDispo(){
  const m = S.matches[S.route.id];
  if (!m) return `<div class="empty"><b>Match introuvable</b><a class="btn" href="#accueil">Voir les matchs</a></div>`;
  ensureDispos(m.id);
  const me = dispoMe(), p = me && S.players[me], tn = teamName(m.team, m.season), mine = p ? dispoOf(m.id, me) : "";
  const done = m.status === "done";
  const head = `<div class="dispo-head"><div class="eyebrow">Dispo pour le match ?</div>
    <h1>${esc(tn)} – ${esc(m.opponent || "?")}</h1>
    <p class="muted">📅 ${esc(dispoDay(m))}${m.rdv ? ` · rendez-vous ${esc(m.rdv)}` : ""}${m.time ? ` · coup d'envoi ${esc(m.time)}` : ""} · ${esc(m.place || "")}</p>${addrLine(m)}</div>`;
  if (done) return head + `<div class="empty">Ce match est déjà joué. <a href="#stats-${m.id}">Voir les stats</a></div>`;
  let body;
  if (!p || S.ui.dispoPick){
    const pool = dispoPool(m), others = playersArr().filter(x => x.active !== false && !pool.includes(x)).sort((a, b) => a.name.localeCompare(b.name, "fr"));
    body = `<div class="section"><h3>👋 Qui es-tu ?</h3><p class="muted" style="margin-top:-4px">Touche ton prénom, ton téléphone s'en souviendra pour les prochaines fois.</p>
      <div class="dispo-names">${pool.map(x => `<button class="tag" data-act="dispo-me" data-id="${x.id}">${esc(x.name)}</button>`).join("")}</div>
      ${others.length ? `<details style="margin-top:10px"><summary class="muted">Je ne suis pas dans la liste (renfort, autre équipe)</summary><div class="dispo-names" style="margin-top:8px">${others.map(x => `<button class="tag" data-act="dispo-me" data-id="${x.id}">${esc(x.name)}</button>`).join("")}</div></details>` : ""}</div>`;
  } else {
    body = `<div class="section dispo-ask"><p style="margin:0 0 10px">Salut <b>${esc(p.name)}</b> <button class="linkbtn muted" data-act="dispo-notme">(pas toi ?)</button></p>
      <div class="dispo-btns">${Object.entries(DISPO).map(([k, v]) => `<button class="dbtn ${k}${mine === k ? " on" : ""}" data-act="dispo-set" data-r="${k}">${v.ic}<span>${v.l}</span></button>`).join("")}</div>
      ${mine ? `<p class="dispo-ok">${DISPO[mine].ic} C'est noté${mine === "oui" ? ", à " + (m.rdv || m.time || "bientôt") + " !" : mine === "non" ? ". Dommage, la prochaine fois !" : ". Confirme dès que tu sais !"} Tu peux changer jusqu'au match.</p>` : ""}</div>`;
  }
  return head + body + dispoSummary(m);
}
/* qui a répondu quoi (comme un sondage WhatsApp, tout le monde voit) */
function dispoSummary(m){
  const pool = dispoPool(m), ans = (S.dispos || []).filter(d => d.matchId === m.id);
  const of = r => ans.filter(d => d.r === r).map(d => pl(d.pid).name).sort((a, b) => a.localeCompare(b, "fr"));
  const none = pool.filter(p => !ans.some(d => d.pid === p.id)).map(p => p.name);
  const line = (ic, l, names) => `<div class="dsum"><b>${ic} ${l} · ${names.length}</b><span>${names.map(esc).join(", ") || "–"}</span></div>`;
  return `<div class="section"><h3>Les réponses</h3>${line("✅", "Dispos", of("oui"))}${line("🤔", "Peut-être", of("peut"))}${line("❌", "Pas dispos", of("non"))}${line("⏳", "Pas encore répondu", none)}</div>`;
}

/* côté capitaine : dans les réglages du match (convocation) */
function dispoTools(d){
  const mid = S.route.view === "edit" ? S.route.id : null; if (!feat("dispo") || !mid) return "";
  ensureDispos(mid);
  const m = S.matches[mid], ans = (S.dispos || []).filter(x => x.matchId === mid), n = r => ans.filter(x => x.r === r).length;
  return `<div class="dispo-tools"><b>📲 Dispos</b> <span class="muted">${n("oui")} ✅ · ${n("peut")} 🤔 · ${n("non")} ❌ · ${Math.max(0, dispoPool(m).length - ans.length)} sans réponse</span>
    <div class="row" style="flex-wrap:wrap;gap:6px;margin-top:6px">
      <button type="button" class="btn small" data-act="dispo-share">📲 Envoyer le sondage sur WhatsApp</button>
      <button type="button" class="btn small" data-act="dispo-check">✅ Cocher les dispos</button>
      <button type="button" class="btn small" data-act="dispo-remind">👀 Relancer ceux qui n'ont pas répondu</button>
      <a class="btn small" href="#dispo-${mid}">Voir la page</a></div></div>`;
}
const dispoBadge = pid => { if (!feat("dispo") || S.route.view !== "edit") return ""; const r = dispoOf(S.route.id, pid); return r ? `<span class="dbadge" title="${DISPO[r].l}">${DISPO[r].ic}</span>` : `<span class="dbadge none" title="Pas répondu">·</span>`; };

function waShare(text){
  const url = "https://wa.me/?text=" + encodeURIComponent(text);
  try { navigator.clipboard && navigator.clipboard.writeText(text); } catch(e){}
  window.open(url, "_blank", "noopener");
  toast("WhatsApp s'ouvre avec le message (il est aussi copié, au cas où)");
}
async function dispoAct(act, t){
  const m = S.matches[S.route.id]; if (!m) return;
  if (act === "dispo-me"){ try { localStorage.setItem("hbcl-me", t.dataset.id); } catch(e){} S.ui.dispoPick = false; render(); window.scrollTo(0, 0); }
  if (act === "dispo-notme"){ S.ui.dispoPick = true; render(); }
  if (act === "dispo-set"){
    const me = dispoMe(); if (!me) return;
    try { await Store.put("dispos", `${m.id}_${me}`, {matchId:m.id, pid:me, r:t.dataset.r, at:Date.now()}, {self:true}); toast(`${DISPO[t.dataset.r].ic} ${DISPO[t.dataset.r].l}, c'est noté !`); }
    catch(e){ toast("Réponse pas enregistrée, réessaie dans un instant."); }
  }
  if (act === "dispo-share") waShare(`🤾 ${teamName(m.team, m.season)} – ${m.opponent || "?"}\n📅 ${dispoDay(m)}${m.rdv ? ` · RDV ${m.rdv}` : ""}${m.time ? ` · coup d'envoi ${m.time}` : ""}\n\nTu es dispo ? Réponds en 1 clic 👇\n${dispoUrl(m)}`);
  if (act === "dispo-remind"){
    const ans = new Set((S.dispos || []).filter(d => d.matchId === m.id).map(d => d.pid));
    const none = dispoPool(m).filter(p => !ans.has(p.id)).map(p => p.name);
    if (!none.length){ toast("Tout le monde a répondu 🎉"); return; }
    waShare(`👀 Il manque la réponse de ${none.join(", ")} pour ${teamName(m.team, m.season)} – ${m.opponent || "?"} (${dispoDay(m)}).\nEn 1 clic 👉 ${dispoUrl(m)}`);
  }
  if (act === "dispo-check"){
    const d = S.ui.draft; if (!d) return;
    const yes = (S.dispos || []).filter(x => x.matchId === m.id && x.r === "oui").map(x => x.pid).filter(id => S.players[id]);
    d.lineup = [...new Set([...d.lineup, ...yes])]; d.gks = [...new Set([...(d.gks || []), ...yes.filter(id => pl(id).gk)])];
    toast(`${yes.length} dispo${yes.length > 1 ? "s" : ""} coché${yes.length > 1 ? "s" : ""} (n'oublie pas d'enregistrer)`); render();
  }
}
