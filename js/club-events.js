/* HBCL · Événements du club et heures de rendez-vous */
"use strict";
/* ---- événements du club (soirées, sorties…) : pas de convocation, juste un bandeau ; stockés dans config/site.events ---- */
const EV_EMO = ["🎉","🎄","🍻","🍕","🏆","🎳","🥳","📣","🏖️","🎂"];
const clubEvents = () => ((S.site || {}).events || []).filter(e => e && e.date);
function evBanner(e){
  const d = new Date(e.date + "T12:00:00").toLocaleDateString("fr-FR", {weekday:"long", day:"numeric", month:"long"});
  return `<div class="evbanner" id="ev-${esc(e.id)}"><span class="evemo">${esc(e.emoji || "🎉")}</span><div class="evtxt"><b>${esc(e.title)}</b>
    <span>${esc(d.charAt(0).toUpperCase() + d.slice(1))}${e.time ? " · " + esc(e.time.replace(":", "h")) : ""}${e.place ? " · " + esc(e.place) : ""}</span>${e.note ? `<em>${esc(e.note)}</em>` : ""}</div>
    ${isAdmin() ? `<div class="row sp"><button class="btn small" data-act="ev-edit" data-id="${esc(e.id)}">Modifier</button></div>` : ""}</div>`;
}
function evForm(){
  const e = S.ui.evEdit === "new" ? {emoji:"🎉"} : clubEvents().find(x => x.id === S.ui.evEdit) || {};
  return `<form class="form section" id="evform" style="max-width:720px"><h3 style="margin:0">${e.id ? "Modifier l'événement" : "Nouvel événement du club"}</h3>
    <div class="row" style="gap:6px">${EV_EMO.map(x => `<label class="emopick"><input type="radio" name="ev-emo" value="${x}" ${x === (e.emoji || "🎉") ? "checked" : ""}><span>${x}</span></label>`).join("")}</div>
    <div class="fgrid"><label class="f">Titre<input id="ev-title" required maxlength="80" value="${esc(e.title || "")}" placeholder="ex. Soirée de Noël"></label>
      <label class="f">Date<input id="ev-date" type="date" required value="${esc(e.date || "")}"></label>
      <label class="f">Heure (facultatif)<input id="ev-time" type="time" value="${esc(e.time || "")}"></label>
      <label class="f">Lieu (facultatif)<input id="ev-place" maxlength="100" value="${esc(e.place || "")}"></label></div>
    <label class="f">Petit mot (facultatif)<input id="ev-note" maxlength="160" value="${esc(e.note || "")}" placeholder="ex. Chacun ramène un truc à grignoter"></label>
    <div class="row"><button class="btn primary" type="submit">Enregistrer</button><button type="button" class="btn" data-act="ev-cancel">Annuler</button>
      ${e.id ? `<button type="button" class="btn sp ${S.ui.confirm === "ev-" + e.id ? "danger" : ""}" data-act="ev-del" data-id="${esc(e.id)}">${S.ui.confirm === "ev-" + e.id ? "Confirmer la suppression" : "Supprimer"}</button>` : ""}</div></form>`;
}
async function saveEvents(list){ const sd = {...(S.site || {}), events:list}; delete sd.id; await Store.put("config", "site", sd); }
/* heure de rendez-vous (convocation) + heure du coup d'envoi */
const hh = t => t ? t.replace(":", "h") : "";
const rdvLine = m => m.rdv && !isPlayed(m) ? `<div class="rdvline">🕒 Rendez-vous à la salle <b>${esc(hh(m.rdv))}</b>${m.time ? ` · coup d'envoi <b>${esc(hh(m.time))}</b>` : ""}</div>` : "";
function calStrip(team){
  const sn = curSeason(), y0 = +sn.slice(0, 4), today = todayIso();
  const ms0 = matchesArr().filter(m => m.date && seasonOf(m) === sn && (team === "all" || m.team === team));
  const ms = team === "all" ? oneDerby(ms0) : ms0;
  const byDay = {}; for (const m of ms) (byDay[m.date] ||= []).push(m);
  let months = []; for (let i = 0; i < 12; i++){ const d = new Date(y0, 6 + i, 1); months.push([d.getFullYear(), d.getMonth()]); }
  // juillet / août seulement s'il y a un match
  months = months.filter(([y, mo]) => !(mo === 6 || mo === 7) || ms.some(m => m.date.startsWith(`${y}-${String(mo + 1).padStart(2, "0")}`)));
  const curKey = today.slice(0, 7);
  const evByDay = {}; for (const e of clubEvents()) (evByDay[e.date] ||= []).push(e);
  const cell = (iso, dnum) => {
    const list = byDay[iso] || [], isT = iso === today, ev = evByDay[iso] || [];
    const evTip = ev.map(e => `${e.emoji || "🎉"} ${e.title}${e.time ? " · " + e.time.replace(":", "h") : ""}`).join("\n");
    if (!list.length && ev.length) return `<a class="cd ev${isT ? " today" : ""}" href="#accueil" data-act="ev-goto" data-id="${esc(ev[0].id)}" title="${esc(evTip)}"><b>${dnum}</b><i>${esc(ev[0].emoji || "🎉")}</i></a>`;
    if (!list.length) return `<span class="cd${isT ? " today" : ""}">${dnum}</span>`;
    const m = list[0], played = isPlayed(m), sc = m.score || {};
    const res = played ? (sc.us > sc.them ? "w" : sc.us < sc.them ? "l" : "n") : "";
    const tip = list.map(x => `${mTeamName(x)} – ${x.opponent || "?"}${x.time ? " · " + x.time.replace(":", "h") : ""}${isPlayed(x) ? ` · ${(x.score || {}).us ?? "–"}-${(x.score || {}).them ?? "–"}` : ""}`).join("\n");
    return `<a class="cd m t-${m.team || "club"}${played ? " played " + res : ""}${isT ? " today" : ""}${list.some(isDerby) ? " derby" : ""}${list.length > 1 ? " multi" : ""}${ev.length ? " hasev" : ""}" href="#${played ? "stats" : "compo"}-${m.id}" title="${esc(tip + (ev.length ? "\n" + evTip : ""))}"><b>${dnum}</b>${played ? `<i>${sc.us ?? ""}-${sc.them ?? ""}</i>` : `<i>${esc((m.opponent || "?").slice(0, 6))}</i>`}</a>`;
  };
  const monthHtml = ([y, mo]) => {
    const key = `${y}-${String(mo + 1).padStart(2, "0")}`, first = new Date(y, mo, 1), nd = new Date(y, mo + 1, 0).getDate();
    const off = (first.getDay() + 6) % 7, n = ms.filter(m => m.date.startsWith(key)).length;
    const lab = first.toLocaleDateString("fr-FR", {month:"long"}); 
    let cells = ""; for (let i = 0; i < off; i++) cells += `<span class="cd e"></span>`;
    for (let d = 1; d <= nd; d++) cells += cell(`${key}-${String(d).padStart(2, "0")}`, d);
    return `<div class="calm${key === curKey ? " cur" : ""}${key < curKey ? " past" : ""}"><div class="calh"><b>${lab.charAt(0).toUpperCase() + lab.slice(1)}</b> <span class="muted">${y}${n ? ` · ${n} match${n > 1 ? "s" : ""}` : ""}</span></div>
      <div class="calg">${["L","M","M","J","V","S","D"].map(x => `<span class="cw">${x}</span>`).join("")}${cells}</div></div>`;
  };
  const tot = ms.length, done = ms.filter(isPlayed).length;
  return `<div class="section calwrap"><div class="row"><h3 style="margin:0">Saison ${sn.replace("-", "–")} en un coup d'œil</h3><span class="muted" style="font-size:13px">${tot} match${tot > 1 ? "s" : ""} · ${done} joué${done > 1 ? "s" : ""}</span>
      <div class="row sp calnav"><button class="btn small" data-act="cal-scroll" data-d="-1" aria-label="Mois précédents">◀</button><button class="btn small" data-act="cal-today">Aujourd'hui</button><button class="btn small" data-act="cal-scroll" data-d="1" aria-label="Mois suivants">▶</button></div></div>
    <div class="calstrip" id="calstrip">${months.map(monthHtml).join("")}</div>
    <div class="callegend muted">${TEAMS.filter(t => team === "all" || t.id === team).map(t => `<span><i class="sw t-${t.id}"></i>${esc(teamName(t.id, sn))}</span>`).join("")}<span><i class="sw t-ev"></i>Événement du club</span><span><i class="sw rw"></i>Victoire</span><span><i class="sw rl"></i>Défaite</span><span>Touche un jour de match pour la compo ou les stats</span></div></div>`;
}
function calPlace(force){
  const el = document.getElementById("calstrip"); if (!el) return;
  if (!el._bound){ el._bound = true;
    const mark = () => { S.ui.calUser = true; }; ["pointerdown", "wheel", "touchstart"].forEach(ev => el.addEventListener(ev, mark, {passive:true}));
    el.addEventListener("scroll", () => { if (S.ui.calUser) S.ui.calScroll = el.scrollLeft; }, {passive:true}); }
  if (force) S.ui.calUser = false;
  if (S.ui.calUser && S.ui.calScroll != null){ el.scrollLeft = S.ui.calScroll; return; }
  // position par défaut : le mois en cours (et le mois d'avant sur ordinateur)
  const go = () => { const el = document.getElementById("calstrip"); if (!el || !el.clientWidth) return;
    let cur = el.querySelector(".calm.cur") || el.querySelector(".calm:not(.past)"); if (!cur) return;
    if (el.clientWidth > 700 && cur.previousElementSibling) cur = cur.previousElementSibling;
    el.scrollLeft = cur.getBoundingClientRect().left - el.getBoundingClientRect().left + el.scrollLeft - 2; };
  go(); requestAnimationFrame(go);
}
function fmtDate(d){ if (!d) return "Date à préciser"; const [y, mo, da] = d.split("-"); return `${da}/${mo}/${y}`; }
