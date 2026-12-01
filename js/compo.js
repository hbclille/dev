/* HBCL · Compo sur le terrain */
"use strict";
/* ---- compo placée sur un terrain de handball ---- */
const SLOTS = [
  {k:"AG",  name:"Ailier gauche",  poste:"Ailier gauche",  x:9,  y:16},
  {k:"ARG", name:"Arrière gauche", poste:"Arrière gauche", x:25, y:45},
  {k:"PIV", name:"Pivot",          poste:"Pivot",          x:50, y:22},
  {k:"DC",  name:"Demi-centre",    poste:"Demi-centre",    x:50, y:55},
  {k:"ARD", name:"Arrière droit",  poste:"Arrière droit",  x:75, y:45},
  {k:"AD",  name:"Ailier droit",   poste:"Ailier droit",   x:91, y:16},
  {k:"GB",  name:"Gardien",        poste:"Gardien",        x:50, y:86}];
/* mise en place automatique : chacun à son poste, puis on remplit les postes vides
   (joueurs sans poste d'abord, puis le surplus d'un poste voisin ; gauchers de préférence à droite) */
const FIELD = ["AG","ARG","DC","ARD","AD","PIV"];
const NEAR = {AD:["AG","ARD"], AG:["AD","ARG"], ARD:["ARG","DC","AD"], ARG:["ARD","DC","AG"], DC:["ARG","ARD","PIV"], PIV:["DC","ARG","ARD"]};
const slotOf = id => { const p = pl(id); return p.gk || p.poste === "Gardien" ? "GB" : (SLOTS.find(x => x.poste === p.poste) || {}).k; };
function placeIds(c, ids, movable){
  const free = [], mv = movable || new Set(ids);
  for (const i of ids){ const k = slotOf(i); if (k) c[k].push(i); else free.push(i); }
  const right = k => k === "AD" || k === "ARD";
  for (const k of FIELD){
    if (c[k].length) continue;
    if (free.length){ c[k].push(free.shift()); continue; }
    for (const src of NEAR[k]){
      const cand = c[src].filter(i => mv.has(i));
      if (c[src].length > 1 && cand.length){
        const pick = cand.find(i => right(k) === (pl(i).hand === "Gaucher")) || cand[cand.length - 1];
        c[src] = c[src].filter(i => i !== pick); c[k].push(pick); break;
      }
    }
  }
  for (const i of free){ const k = [...FIELD].sort((a, b) => c[a].length - c[b].length)[0]; c[k].push(i); }
  return c;
}
function autoCompo(m){ return placeIds(Object.fromEntries(SLOTS.map(x => [x.k, []])), m.lineup || []); }
const convIds = m => m.compo ? [...new Set(Object.values(compoOf(m)).flat())] : (m.lineup || []);
const refsLine = m => m.place === "Domicile" && (m.refs || []).filter(Boolean).length ? `<div class="muted" style="font-size:13px">🟨 Arbitres : ${(m.refs || []).filter(Boolean).map(esc).join(" · ")}</div>` : "";
const compoOf = m => { const base = m.compo || autoCompo(m); return Object.fromEntries(SLOTS.map(x => [x.k, [...(base[x.k] || [])]])); };
const avatar = (id, big) => { const p = pl(id); return `<span class="av-c${big ? " big" : ""}${shinyCls(id)}" title="${esc(p.name)}">${p.photo ? `<img src="${esc(p.photo)}" alt="">` : esc(initials(p.name))}</span>`; };
function viewCompo(){
  const m = S.matches[S.route.id];
  if (!m) return `<div class="empty"><b>Match introuvable</b><a class="btn" href="#direct">Retour</a></div>`;
  const c = compoOf(m), edit = canCompo(m), placed = new Set(Object.values(c).flat());
  const avail = [...new Set([...(m.lineup || []).filter(id => !placed.has(id)), ...playersArr().filter(p => p.active !== false && !placed.has(p.id) && inTeam(p, m.team)).map(p => p.id)])]
    .sort((a, b) => pl(a).name.localeCompare(pl(b).name, "fr"));
  const slotHtml = x => `<div class="slot" style="left:${x.x}%;top:${x.y}%">
      <div class="avs">${c[x.k].length ? c[x.k].slice(0, 4).map((id, i) => avatar(id, i === 0)).join("") : `<span class="av-c empty">?</span>`}</div>
      <div class="slot-n">${x.k}</div></div>`;
  const list = x => `<div class="slot-l"><b>${x.name}</b>
      <div class="chips">${c[x.k].map(id => `<span class="pchip"><a class="plink" href="#joueur-${id}">${esc(pl(id).name)}</a>${edit ? `<button class="x" data-act="compo-rm" data-slot="${x.k}" data-id="${id}" aria-label="Retirer ${esc(pl(id).name)}">×</button>` : ""}</span>`).join("") || `<span class="muted">—</span>`}
      ${edit ? `<select class="possel" data-compoadd="${x.k}"><option value="">+ Ajouter</option>${[...placed].filter(id => !c[x.k].includes(id)).map(id => `<option value="${id}">${esc(pl(id).name)} (actuellement ${SLOTS.find(x => c[x.k].includes(id)).k})</option>`).join("")}${avail.length ? `<optgroup label="Non convoqués">${avail.map(id => `<option value="${id}">${esc(pl(id).name)}</option>`).join("")}</optgroup>` : ""}</select>` : ""}</div></div>`;
  return `<div class="eyebrow">${esc(fmtLongDate(m.date, m.time))}${m.place ? " · " + esc(m.place) : ""}</div>${rdvLine(m)}
  <h1>Compo · ${esc(mTeamName(m))} – ${esc(m.opponent || "")} ${derbyTag(m)}</h1>
  ${!isPlayed(m) && convIds(m).length ? `<div class="row" style="margin-top:8px">${shareNextBtn(m)}</div>` : ""}
  ${twinOf(m) ? `<div class="row derbysw" style="margin-top:6px">${[m, twinOf(m)].sort((a, b) => tIdx(a.team) - tIdx(b.team)).map(x => `<a class="btn small ${x.id === m.id ? "primary" : ""}" href="#compo-${x.id}">Compo ${esc(mTeamName(x))}${convIds(x).length ? "" : " · à faire"}</a>`).join("")}</div>` : ""}
  ${addrLine(m)}${refsLine(m)}
  ${edit ? `<div class="row" style="margin-top:8px"><a class="btn small" href="#edit-${m.id}">Modifier la convocation</a><button class="btn small" data-act="compo-reset">Repartir des postes de l'effectif</button><span class="muted sp" style="font-size:12px">${m.compo ? "Compo modifiée à la main" : "Compo proposée d'après les postes"}</span></div>` : ""}
  ${(m.lineup || []).length || avail.length ? `<div class="compowrap"><div class="court">
    <svg viewBox="0 0 400 300" preserveAspectRatio="none" aria-hidden="true">
      <rect x="1" y="1" width="398" height="298" rx="6" fill="#2F6FB0" stroke="#fff" stroke-width="2"/>
      <path d="M90 1 A110 110 0 0 0 200 111 A110 110 0 0 0 310 1" fill="#3E86CC" stroke="#fff" stroke-width="2"/>
      <path d="M40 1 A160 160 0 0 0 200 161 A160 160 0 0 0 360 1" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="7 6"/>
      <rect x="170" y="1" width="60" height="7" fill="#fff"/><line x1="185" y1="70" x2="215" y2="70" stroke="#fff" stroke-width="2"/>
      <line x1="1" y1="299" x2="399" y2="299" stroke="#fff" stroke-width="3"/>
    </svg>
    ${SLOTS.map(slotHtml).join("")}
  </div>
  <div class="slotgrid">${SLOTS.map(list).join("")}</div></div>
  <div class="section"><h3>Non convoqués · ${esc(mTeamName(m))} · ${avail.length}</h3>
    ${edit ? `<p class="muted" style="margin:0 0 6px;font-size:13px">Sont convoqués les joueurs placés sur un poste (${placed.size}). Pour convoquer quelqu'un, choisis son poste dans le menu à côté de son nom ; pour le retirer, touche × sur son poste.</p>` : ""}
    <div class="chips">${avail.map(id => `<span class="pchip off">${avatar(id)}<a class="plink" href="#joueur-${id}">${esc(pl(id).name)}</a>${edit ? `<select class="possel mini" data-placeid="${id}" aria-label="Convoquer ${esc(pl(id).name)} à un poste"><option value="">+ poste</option>${SLOTS.map(x => `<option value="${x.k}">${x.k} · ${x.name}${(pl(id).gk || pl(id).poste === "Gardien" ? "GB" : (SLOTS.find(y => y.poste === pl(id).poste) || {}).k) === x.k ? " ★" : ""}</option>`).join("")}</select>` : ""}</span>`).join("") || `<span class="muted">Toute l'équipe est convoquée.</span>`}</div></div>`
  : `<div class="empty" style="margin-top:16px"><b>Aucun joueur dans cette équipe</b>${edit ? `<a class="btn" href="#edit-${m.id}">Choisir les joueurs</a>` : `<span>Les capitaines n'ont pas encore fait la compo.</span>`}</div>`}`;
}
