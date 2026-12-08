/* HBCL · Formulaire de match et convocation */
"use strict";
function draftFor(){
  if (S.ui.draft) return S.ui.draft;
  if (S.route.view === "edit"){
    const m = S.matches[S.route.id]; if (!m) return null;
    S.ui.draft = {team:m.team || "", opponent:m.opponent || "", date:m.date || "", time:m.time || "", rdv:m.rdv || "", place:m.place || "", address:m.address || "", ref1:(m.refs || [])[0] || "", ref2:(m.refs || [])[1] || "", halfLen:m.halfLen || 30, femaleDouble:m.femaleDouble !== false, lineup:[...(m.lineup || [])], gks:[...matchGks(m)], season:seasonOf(m), derby:!!m.derby};
  } else {
    const today = new Date(); const iso = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    S.ui.draft = {team:"lillicoptere", opponent:"", date:iso, place:"Domicile", halfLen:30, femaleDouble:true, lineup:[], gks:[], season:seasonFromDate(iso)};
  }
  return S.ui.draft;
}
function viewForm(){
  const d = draftFor(); const edit = S.route.view === "edit";
  if (!d) return `<div class="empty"><b>Match introuvable</b><a class="btn" href="#accueil">Retour aux matchs</a></div>`;
  const ps = lineupPool(d);
  const others = playersArr().filter(p => p.active !== false && !inTeam(p, d.team)).length;
  return `<div class="eyebrow">${edit ? "Modifier" : "Nouveau match"}</div><h1>${edit ? "Réglages du match" : "Avant le coup d'envoi"}</h1>
  <form class="form" id="mform" style="margin-top:16px">
    <div class="fgrid">
      <label class="f">Notre équipe<select id="f-team" data-k="team">${TEAMS.map(t => `<option value="${t.id}" ${d.team === t.id ? "selected" : ""}>${esc(teamOpt(t.id, d.season))}</option>`).join("")}<option value="" ${!d.team ? "selected" : ""}>À préciser</option></select></label>
      <label class="f">Adversaire<input id="f-opp" data-k="opponent" value="${esc(d.derby && d.team ? teamName(otherTeam(d.team), d.season) : d.opponent)}" placeholder="ex. Hazebrouck" required ${d.derby && d.team ? "readonly" : ""}>
        <span class="toggle derbytog" style="margin-top:6px;padding:6px 10px"><input type="checkbox" id="f-derby" data-k="derby" ${d.derby ? "checked" : ""} ${d.team ? "" : "disabled"}> 🔥 Derby : contre ${d.team ? esc(teamName(otherTeam(d.team), d.season)) : "l'autre équipe du club"}</span></label>
      <label class="f">Date<input id="f-date" type="date" data-k="date" value="${esc(d.date)}"></label>
      <label class="f">Rendez-vous à la salle<input id="f-rdv" type="time" data-k="rdv" value="${esc(d.rdv || "")}"><span class="muted" style="font-size:12px;font-weight:400">Heure de convocation (ex. 30 min avant)</span></label>
      <label class="f">Heure du coup d'envoi<input id="f-time" type="time" data-k="time" value="${esc(d.time || "")}"></label>
      <label class="f">Saison<select id="f-season" data-k="season">${[...new Set([d.season, ...seasonsList(), (() => { const [a, b] = curSeason().split("-").map(Number); return `${a + 1}-${b + 1}`; })()])].filter(Boolean).sort().reverse().map(x => `<option value="${x}" ${d.season === x ? "selected" : ""}>${x.replace("-", "–")}</option>`).join("")}</select></label>
      <label class="f">Lieu<select id="f-place" data-k="place">${["Domicile","Extérieur","Terrain neutre"].map(x => `<option ${d.place === x ? "selected" : ""}>${x}</option>`).join("")}</select></label>
      ${d.place === "Domicile" ? `<label class="f">Arbitre 1<input id="f-ref1" data-k="ref1" list="ref-list" value="${esc(d.ref1 || "")}" placeholder="nom, de n'importe quelle équipe"></label>
      <label class="f">Arbitre 2<input id="f-ref2" data-k="ref2" list="ref-list" value="${esc(d.ref2 || "")}" placeholder="facultatif"></label>
      <datalist id="ref-list">${[...new Set([...playersArr().filter(p => p.active !== false).map(p => p.name), ...Object.values(S.matches).flatMap(x => x.refs || [])].filter(Boolean))].map(n => `<option value="${esc(n)}">`).join("")}</datalist>` : ""}
      <label class="f" style="grid-column:1/-1">Adresse de la salle<input id="f-addr" data-k="address" list="addr-list" value="${esc(d.address || "")}" placeholder="ex. Salle Jean Zay, 4 rue …, Lille"><datalist id="addr-list">${[...new Set(Object.values(S.matches).map(x => x.address).filter(Boolean))].map(a => `<option value="${esc(a)}">`).join("")}</datalist></label>
      <label class="f">Durée d'une mi-temps (min)<input id="f-half" type="number" min="5" max="45" data-k="halfLen" value="${d.halfLen}"></label>
    </div>
    <label class="toggle"><input id="f-dbl" type="checkbox" data-k="femaleDouble" ${d.femaleDouble ? "checked" : ""}> Les buts des filles comptent double au score</label>
    <div class="stack" style="gap:8px">
      <div class="row"><h3>Joueurs présents · ${d.lineup.length} · dont ${d.lineup.filter(id => pl(id).gk).length} gardien${d.lineup.filter(id => pl(id).gk).length > 1 ? "s" : ""}</h3><button type="button" class="btn small sp" data-act="lineup-all">Tout cocher</button><button type="button" class="btn small" data-act="lineup-none">Tout décocher</button></div>
      ${typeof dispoTools === "function" ? dispoTools(d) : ""}
      <p class="muted" style="font-size:13px;margin:0">Coche les présents. Les gardiens (marqués G, d'après l'effectif) auront leurs boutons à part pendant la saisie.</p>
      ${ps.length ? `<div class="lineup">${ps.map(p => { const inL = d.lineup.includes(p.id);
        return `<div class="lu ${inL ? "on" : ""}"><label><input type="checkbox" data-lineup="${p.id}" ${inL ? "checked" : ""}>${typeof dispoBadge === "function" ? dispoBadge(p.id) : ""}${esc(p.name)} ${p.sex === "F" ? '<span class="chip f">F</span>' : ""}</label>${p.gk ? `<span class="gkt" aria-pressed="${inL}" title="Gardien (défini dans l'effectif)">G</span>` : ""}</div>`; }).join("")}</div>` :
      `<div class="empty"><span>${playersArr().length ? `Aucun joueur rattaché à ${esc(teamName(d.team, d.season))}. Indique l'équipe de chacun dans l'Effectif, ou coche la case ci-dessous pour voir tout le monde.` : "L'effectif est vide."}</span><a class="btn" href="#effectif">Aller à l'effectif</a></div>`}
      ${d.team && others ? `<label class="toggle" style="margin:0"><input type="checkbox" id="all-players" ${S.ui.allPlayers ? "checked" : ""}> Afficher aussi les ${others} joueurs des autres équipes ou sans équipe (renforts)</label>` : ""}
      <a href="#effectif" class="muted" style="font-size:13px">Un joueur manque ? Ajoute-le dans l'effectif, avec son équipe.</a>
    </div>
    <div class="row"><button class="btn primary" type="submit">${edit ? "Enregistrer" : d.date > todayIso() ? "Programmer le match" : "Créer et commencer la saisie"}</button><a class="btn" href="${edit ? "#live-" + S.route.id : "#accueil"}">Annuler</a>
    ${edit ? `<button type="button" class="btn danger sp" data-act="del-match">${S.ui.confirm === "del-match" ? "Confirmer : supprimer le match et ses stats" : "Supprimer le match"}</button>` : ""}</div>
  </form>`;
}
