/* HBCL · Effectif */
"use strict";
/* ---- roster ---- */
function viewRosterPublic(){
  const rt = S.ui.rosterTeam || "all";
  const ps = playersArr().filter(p => p.active !== false && (rt === "all" || (rt === "none" ? !teamIdByName(p.team) : teamIdByName(p.team) === rt)));
  const card = p => { const tid = teamIdByName(p.team);
    return `<a class="pcard-mini${isSelf(p.id) ? " me" : ""}" href="#joueur-${p.id}">
      ${tid ? `<span class="pm-team" title="${esc(teamName(tid, selSeason()))}">${LOGO[logoKey(tid, selSeason())]}</span>` : ""}
      <span class="pm-photo">${p.photo ? `<img src="${esc(p.photo)}" alt="">` : `<b>${esc(initials(p.name))}</b>`}</span>
      <span class="pm-txt"><b>${esc(p.name)}${p.num ? ` <small class="num">#${esc(p.num)}</small>` : ""}</b>
      <small>${esc(p.poste || (p.gk ? "Gardien" : "Poste à préciser"))}${p.hand ? " · " + esc(p.hand) : ""}${tid ? "" : " · Équipe à définir"}</small></span></a>`; };
  const gks = ps.filter(p => p.gk), field = ps.filter(p => !p.gk);
  return `<div class="eyebrow">Club</div><h1>Effectif</h1>
  <p class="muted" style="max-width:60ch">Touche un nom pour voir sa fiche : buts, réussite, arrêts, saison par saison et match par match.</p>
  <div class="row filters"><div class="seg">${[["all", "Tout le club"], ...TEAMS.map(t => [t.id, teamName(t.id, curSeason())])].map(([k, v]) => `<button class="${rt === k ? "on" : ""}" data-act="roster-team" data-v="${k}">${k !== "all" ? `<span class="seg-logo">${LOGO[logoKey(k, curSeason())]}</span>` : ""}${esc(v)}</button>`).join("")}</div></div>
  ${ps.length ? `${gks.length ? `<div class="section"><h3>Gardiens · ${gks.length}</h3><div class="pgrid">${gks.map(card).join("")}</div></div>` : ""}
  ${field.length ? `<div class="section"><h3>Joueurs de champ · ${field.length}</h3><div class="pgrid">${field.map(card).join("")}</div></div>` : ""}` : `<div class="empty" style="margin-top:16px">${rt === "all" ? "L'effectif n'est pas encore en ligne." : "Personne dans cette équipe pour l'instant."}</div>`}`;
}
function viewRoster(){
  if (PUB) return viewRosterPublic();
  const all = playersArr(), nArch = all.filter(p => p.active === false).length;
  const rt = S.ui.rosterTeam || "all";
  const ps = (S.ui.showArch ? all : all.filter(p => p.active !== false)).filter(p => rt === "all" || (rt === "none" ? !teamIdByName(p.team) : teamIdByName(p.team) === rt));
  const row = p => `<tr style="${p.active === false ? "opacity:.5" : ""}"><td class="name"><span class="nm-av">${avatar(p.id)}<a class="plink" href="#joueur-${p.id}">${esc(p.name)}</a></span></td>
    <td><button class="btn small" data-act="toggle-sex" data-id="${p.id}">${sexLabel(p.sex || "H")}</button></td>
    <td><button class="btn small" data-act="toggle-gk" data-id="${p.id}">${p.gk ? "Gardien·ne" : "Joueur·se de champ"}</button></td>
    <td>${posteSel(`data-poste="${p.id}" class="possel" aria-label="Poste de ${esc(p.name)}"`, p.poste || "")}</td>
    <td><select class="possel" data-teamfor="${p.id}" aria-label="Équipe de ${esc(p.name)}"><option value="">Équipe à définir</option>${TEAMS.map(t => `<option value="${t.id}" ${teamIdByName(p.team) === t.id ? "selected" : ""}>${esc(teamName(t.id, curSeason()))}</option>`).join("")}</select></td>
    ${isAdmin() ? `<td>${accountSel(p.id)}</td>` : ""}
    <td><button class="btn small" data-act="toggle-active" data-id="${p.id}">${p.active === false ? "Réactiver" : "Archiver"}</button></td></tr>`;
  return `<div class="eyebrow">Club</div><h1>Effectif</h1>
  <form class="form" id="pform" style="margin-top:16px">
    <div class="fgrid">
      <label class="f">Prénom ou surnom<input id="p-name" required placeholder="ex. Saucisse"></label>
      <label class="f">Catégorie<select id="p-sex">${sexOpts("H")}</select></label>
      <label class="f">Rôle<select id="p-gk"><option value="0">Joueur·se de champ</option><option value="1">Gardien·ne</option></select></label>
      <label class="f">Poste${posteSel('id="p-poste"', "")}</label>
      <label class="f">Équipe<select id="p-team"><option value="">Équipe à définir</option>${TEAMS.map(t => `<option value="${t.id}">${esc(teamName(t.id, curSeason()))}</option>`).join("")}</select></label>
    </div>
    <div><button class="btn primary" type="submit">Ajouter à l'effectif</button></div>
  </form>
  <div class="section"><div class="row" style="align-items:center"><h3 style="margin:0">${all.length - nArch} joueurs actifs</h3>
    <select id="roster-team" class="possel sp"><option value="all">Toutes les équipes</option>${TEAMS.map(t => `<option value="${t.id}" ${rt === t.id ? "selected" : ""}>${esc(teamName(t.id, curSeason()))}</option>`).join("")}<option value="none" ${rt === "none" ? "selected" : ""}>Équipe à définir</option></select>
    <label class="toggle" style="margin:0"><input type="checkbox" id="show-arch" ${S.ui.showArch ? "checked" : ""} ${nArch ? "" : "disabled"}> Afficher les archivés (${nArch})</label></div>
  ${ps.length ? `<div class="tablewrap"><table><thead><tr><th>Nom</th><th>Catégorie</th><th>Rôle</th><th>Poste</th><th>Équipe</th>${isAdmin() ? "<th>Compte</th>" : ""}<th>Statut</th></tr></thead><tbody>${ps.map(row).join("")}</tbody></table></div>` : `<div class="empty">Ajoute les joueurs du club ci-dessus. Ils seront proposés à chaque nouveau match.</div>`}
  <p class="muted" style="font-size:13px">Archiver retire un joueur des listes de présence sans effacer ses stats passées.</p></div>`;
}
